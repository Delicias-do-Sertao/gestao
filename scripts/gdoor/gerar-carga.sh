#!/usr/bin/env bash
# Gera o SQL de carga do Gdoor para o Supabase, a partir do banco Firebird da loja
# aberto no container Docker (veja "Atualizar os dados" no CLAUDE.md).
#
# Uso (Git Bash):
#   scripts/gdoor/gerar-carga.sh [DATA_INICIAL] > carga.sql
#
# DATA_INICIAL (AAAA-MM-DD, padrão 2025-01-01) vale para o faturamento diário
# (tabela lancamentos): a carga apaga e recarrega só os dias a partir dessa data.
# Para um backup novo, use o primeiro dia do mês do último dado já carregado.
# As tabelas de detalhe (horários, produtos, cadastro, contas a pagar) são
# sempre recarregadas inteiras: já chegam resumidas e são pequenas.
#
# O SQL gerado tem dados do caixa da loja: NUNCA commite (o repositório é público).
#
# Variáveis opcionais: FB_CONTAINER (fb-loja), FB_BANCO, FB_USUARIO, FB_SENHA.
set -euo pipefail
export MSYS_NO_PATHCONV=1

INICIO="${1:-2025-01-01}"
[[ "$INICIO" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || { echo "Data inválida: $INICIO (use AAAA-MM-DD)" >&2; exit 1; }
CONTAINER="${FB_CONTAINER:-fb-loja}"
BANCO="${FB_BANCO:-/var/lib/firebird/data/DATAGES.FDB}"
USUARIO="${FB_USUARIO:-SYSDBA}"
SENHA="${FB_SENHA:-masterkey}"

# Roda uma consulta no Firebird e devolve só as linhas de dados (que começam com "(").
fb() {
  printf 'SET HEADING OFF;\n%s\n' "$1" \
    | docker exec -i "$CONTAINER" /opt/firebird/bin/isql -q -ch WIN1252 -u "$USUARIO" -p "$SENHA" "$BANCO" \
    | iconv -f WINDOWS-1252 -t UTF-8 | tr -d '\r' | sed -E 's/^[[:space:]]+//; s/[[:space:]]+$//' | grep '^(' || true
}

# Expressões Firebird que viram literais SQL (texto com aspas escapadas, ou null).
txt() { echo "IIF($1 IS NULL, 'null', '''' || REPLACE(TRIM($1), '''', '''''') || '''')"; }
num() { echo "COALESCE(CAST($1 AS VARCHAR(30)), 'null')"; }
dat() { echo "IIF($1 IS NULL, 'null', '''' || CAST(CAST($1 AS DATE) AS VARCHAR(10)) || '''')"; }
boo() { echo "IIF($1, 'true', 'false')"; }

# Imprime "insert ... values" com as linhas, trocando a vírgula da última por ponto e vírgula.
inserir() {
  local tabela="$1" colunas="$2" linhas="$3"
  [ -n "$linhas" ] || { echo "-- $tabela: nada a carregar."; return; }
  echo "insert into public.$tabela ($colunas) values"
  printf '%s\n' "$linhas" | sed -E 's/^/  /; s/\)$/),/' | sed '$ s/,$/;/'
}

# Regra do faturamento bruto (não mude sem conferir com o dono):
#   VENDAS de saída (SAIDA='X'), NFC-e (MODELO 65) + pré-venda (PV),
#   finalizadas (PROCESSADA=1), não canceladas e não denegadas.
#   A pré-venda que foi convertida em NFC-e (ligação na tabela PREVENDA_VENDA:
#   ID_PREVENDA -> ID_VENDA) fica de fora: a NFC-e já conta essa venda. Sem isso,
#   toda venda passada no caixa a partir de uma pré-venda entrava em dobro.
#   Pré-venda sem NFC-e (concluída sem nota) conta uma vez.
#   Ficam de fora as NF-e 55 "Operação também registrada em NFC-e" (duplicariam),
#   notas de entrada e devoluções. Nos itens, contam só os não cancelados:
#   a soma de ITEVENDAS.VALOR_TOTAL bate com VENDAS.VALOR_TOT_NOTA.
VIROU_NFCE="EXISTS (SELECT 1 FROM PREVENDA_VENDA PVV JOIN VENDAS NF ON NF.ID = PVV.ID_VENDA WHERE PVV.ID_PREVENDA = V.ID AND NF.SAIDA = 'X' AND NF.PROCESSADA = 1 AND COALESCE(NF.CANCELADA, 0) = 0 AND COALESCE(NF.DENEGADA, 0) = 0)"
VALIDA="V.SAIDA = 'X' AND V.MODELO IN ('65', 'PV') AND COALESCE(V.CANCELADA, 0) = 0 AND COALESCE(V.DENEGADA, 0) = 0 AND V.PROCESSADA = 1 AND NOT (V.MODELO = 'PV' AND $VIROU_NFCE)"
GRUPO="NULLIF(TRIM(TRAILING ':' FROM TRIM(G.DESCRICAO)), '')"

# 1. Faturamento por dia (a partir de INICIO).
DIARIO="$(fb "SELECT '(''entrada'', ' || $(dat "D") || ', ' || CAST(CAST(T AS NUMERIC(15,2)) AS VARCHAR(20))
       || ', ''Vendas (Gdoor)'', ''Vendas do dia (Gdoor)'', ''importado'', ' || N || ')'
FROM (SELECT CAST(V.DATA_EMISSAO AS DATE) D, SUM(V.VALOR_TOT_NOTA) T, COUNT(*) N FROM VENDAS V
      WHERE $VALIDA AND CAST(V.DATA_EMISSAO AS DATE) >= DATE '$INICIO' GROUP BY 1)
ORDER BY D;")"
[ -n "$DIARIO" ] || { echo "Nenhuma venda a partir de $INICIO. O container $CONTAINER está rodando com o backup certo?" >&2; exit 1; }

# 2. Por ano, dia da semana (0 = domingo) e hora, com quantos dias daquele dia da semana tiveram venda.
HORARIO="$(fb "SELECT '(' || X.A || ', ' || X.DS || ', ' || X.H || ', ' || D.DIAS || ', ' || X.N || ', ' || CAST(CAST(X.T AS NUMERIC(15,2)) AS VARCHAR(20)) || ')'
FROM (SELECT EXTRACT(YEAR FROM V.DATA_EMISSAO) A, EXTRACT(WEEKDAY FROM V.DATA_EMISSAO) DS, EXTRACT(HOUR FROM V.HORA_SAIDA) H,
             COUNT(*) N, SUM(V.VALOR_TOT_NOTA) T
      FROM VENDAS V WHERE $VALIDA AND V.HORA_SAIDA IS NOT NULL GROUP BY 1, 2, 3) X
JOIN (SELECT EXTRACT(YEAR FROM DD) A, EXTRACT(WEEKDAY FROM DD) DS, COUNT(*) DIAS
      FROM (SELECT DISTINCT CAST(V.DATA_EMISSAO AS DATE) DD FROM VENDAS V WHERE $VALIDA) GROUP BY 1, 2) D
  ON D.A = X.A AND D.DS = X.DS
ORDER BY X.A, X.DS, X.H;")"

# 3. Produtos por ano (valor, quantidade, custo cadastrado × quantidade, cupons).
PRODUTOS="$(fb "SELECT '(' || P.A || ', ' || $(txt "P.CODIGO") || ', ' || $(txt "E.DESCRICAO") || ', ' || $(txt "$GRUPO") || ', ' || $(txt "E.UND") || ', '
       || CAST(CAST(P.Q AS NUMERIC(15,3)) AS VARCHAR(30)) || ', ' || CAST(CAST(P.T AS NUMERIC(15,2)) AS VARCHAR(30)) || ', '
       || CAST(CAST(P.C AS NUMERIC(15,2)) AS VARCHAR(30)) || ', ' || P.N || ')'
FROM (SELECT EXTRACT(YEAR FROM I.DATA_EMISSAO) A, I.CODIGO, SUM(I.QTD) Q, SUM(I.VALOR_TOTAL) T,
             SUM(COALESCE(I.VALOR_CUSTO, 0) * I.QTD) C, COUNT(DISTINCT I.ID_VENDAS) N
      FROM ITEVENDAS I JOIN VENDAS V ON V.ID = I.ID_VENDAS
      WHERE $VALIDA AND COALESCE(I.CANCELADA, 0) = 0 GROUP BY 1, 2) P
JOIN ESTOQUE E ON E.CODIGO = P.CODIGO
LEFT JOIN GRUPOS G ON G.ID = E.ID_GRUPO
ORDER BY P.A, P.T DESC;")"

# 4. Produtos com problema no cadastro.
ALERTAS="$(fb "SELECT '(' || $(txt "E.CODIGO") || ', ' || $(txt "E.DESCRICAO") || ', ' || $(txt "$GRUPO") || ', '
       || $(boo "TRIM(E.SITUACAO) = 'Ativo'") || ', ' || $(num "E.QTD") || ', ' || $(num "E.PRECO_CUSTO") || ', ' || $(num "E.PRECO_VENDA") || ', '
       || $(dat "E.ULTIMA_VENDA") || ', ' || $(boo "E.QTD < 0") || ', ' || $(boo "$GRUPO IS NULL") || ', '
       || $(boo "COALESCE(E.PRECO_CUSTO, 0) <= 0") || ', ' || $(boo "E.PRECO_VENDA > 0 AND E.PRECO_CUSTO > E.PRECO_VENDA") || ')'
FROM ESTOQUE E LEFT JOIN GRUPOS G ON G.ID = E.ID_GRUPO
WHERE E.QTD < 0 OR $GRUPO IS NULL OR COALESCE(E.PRECO_CUSTO, 0) <= 0 OR (E.PRECO_VENDA > 0 AND E.PRECO_CUSTO > E.PRECO_VENDA)
ORDER BY E.CODIGO;")"

# 5. Contas a pagar lançadas e nunca baixadas.
PAGAR="$(fb "SELECT '(' || P.ID || ', ' || $(txt "P.NOM_FORNECEDOR") || ', ' || $(txt "P.DOCUMENTO") || ', ' || $(dat "P.EMISSAO") || ', '
       || $(dat "P.VENCIMENTO") || ', ' || CAST(CAST(P.VALOR_DUP AS NUMERIC(15,2)) AS VARCHAR(30)) || ')'
FROM PAGAR P WHERE COALESCE(P.CANCELADA, 0) = 0 AND P.PAGAMENTO IS NULL AND P.VALOR_DUP > 0
ORDER BY P.VENCIMENTO;")"

# 6. Resumo da carga: até quando vai o backup e números gerais.
CARGA="$(fb "SELECT '(' || $(dat "(SELECT MAX(CAST(V.DATA_EMISSAO AS DATE)) FROM VENDAS V WHERE $VALIDA)") || ', '
       || (SELECT COUNT(*) FROM ESTOQUE) || ', ' || (SELECT COUNT(*) FROM ESTOQUE WHERE TRIM(SITUACAO) = 'Ativo') || ', '
       || (SELECT COUNT(*) FROM VENDAS V WHERE $VALIDA) || ', '
       || (SELECT COUNT(*) FROM VENDAS V WHERE $VALIDA AND COALESCE(V.CLIENTE, 0) <> 0) || ')'
FROM RDB\$DATABASE;")"

PRIMEIRO="$(printf '%s\n' "$DIARIO" | head -1 | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}')"
ULTIMO="$(printf '%s\n' "$DIARIO" | tail -1 | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}')"
conta() { [ -n "$1" ] && printf '%s\n' "$1" | wc -l | tr -d ' ' || echo 0; }

cat <<SQL
-- Carga do Gdoor gerada por scripts/gdoor/gerar-carga.sh em $(date +%Y-%m-%d).
-- Faturamento diário de $PRIMEIRO a $ULTIMO ($(conta "$DIARIO") dias com venda), mais horários,
-- produtos, alertas do cadastro e contas a pagar em aberto.
-- Cole no SQL Editor do Supabase e rode. Pode rodar de novo sem duplicar.
-- CONTÉM DADOS DO CAIXA DA LOJA: não commite.

begin;

delete from public.lancamentos
where origem = 'importado' and categoria = 'Vendas (Gdoor)' and data >= '$INICIO';
$(inserir lancamentos "tipo, data, valor, categoria, descricao, origem, vendas" "$DIARIO")

delete from public.gdoor_horario;
$(inserir gdoor_horario "ano, dia_semana, hora, dias, vendas, valor" "$HORARIO")

delete from public.gdoor_produtos_ano;
$(inserir gdoor_produtos_ano "ano, codigo, descricao, grupo, und, qtd, valor, custo, vendas" "$PRODUTOS")

delete from public.gdoor_cadastro_alertas;
$(inserir gdoor_cadastro_alertas "codigo, descricao, grupo, ativo, qtd, preco_custo, preco_venda, ultima_venda, estoque_negativo, sem_grupo, sem_custo, custo_acima_venda" "$ALERTAS")

delete from public.gdoor_pagar_abertos;
$(inserir gdoor_pagar_abertos "id, fornecedor, documento, emissao, vencimento, valor" "$PAGAR")

delete from public.gdoor_cargas;
$(inserir gdoor_cargas "backup_ate, produtos_total, produtos_ativos, vendas_total, vendas_com_cliente" "$CARGA")

commit;

-- Conferência: uma linha por tabela e o faturamento por mês carregado.
select 'lancamentos (Gdoor)' as tabela, count(*) as linhas from public.lancamentos where categoria = 'Vendas (Gdoor)'
union all select 'gdoor_horario', count(*) from public.gdoor_horario
union all select 'gdoor_produtos_ano', count(*) from public.gdoor_produtos_ano
union all select 'gdoor_cadastro_alertas', count(*) from public.gdoor_cadastro_alertas
union all select 'gdoor_pagar_abertos', count(*) from public.gdoor_pagar_abertos
union all select 'gdoor_cargas', count(*) from public.gdoor_cargas;
SQL

echo "OK: faturamento $(conta "$DIARIO") dias ($PRIMEIRO a $ULTIMO); horário $(conta "$HORARIO"); produtos $(conta "$PRODUTOS"); alertas $(conta "$ALERTAS"); contas a pagar $(conta "$PAGAR")." >&2
