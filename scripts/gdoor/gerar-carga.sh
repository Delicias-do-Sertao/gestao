#!/usr/bin/env bash
# Gera o SQL de carga do faturamento do Gdoor para o Supabase, a partir do banco
# Firebird da loja aberto no container Docker (veja "Atualizar os dados" no CLAUDE.md).
#
# Uso (Git Bash):
#   scripts/gdoor/gerar-carga.sh [DATA_INICIAL] > carga.sql
#
# DATA_INICIAL (AAAA-MM-DD, padrão 2025-01-01): a carga apaga e recarrega só os dias
# a partir dessa data. Para um backup novo, use o primeiro dia do mês do último dado
# já carregado (ex.: 2026-10-01) — assim o mês que estava incompleto é refeito.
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

# Regra do faturamento bruto (não mude sem conferir com o dono):
#   VENDAS de saída (SAIDA='X'), NFC-e (MODELO 65) + pré-venda (PV),
#   finalizadas (PROCESSADA=1), não canceladas e não denegadas.
#   Ficam de fora as NF-e 55 "Operação também registrada em NFC-e" (duplicariam),
#   notas de entrada e devoluções.
CONSULTA="SET HEADING OFF;
SELECT '  (''entrada'', ''' || CAST(CAST(DATA_EMISSAO AS DATE) AS VARCHAR(10)) || ''', '
       || CAST(CAST(SUM(VALOR_TOT_NOTA) AS NUMERIC(15,2)) AS VARCHAR(20))
       || ', ''Vendas (Gdoor)'', ''Vendas do dia (Gdoor)'', ''importado'', ' || COUNT(*) || '),'
FROM VENDAS
WHERE SAIDA = 'X' AND MODELO IN ('65', 'PV')
  AND COALESCE(CANCELADA, 0) = 0 AND COALESCE(DENEGADA, 0) = 0 AND PROCESSADA = 1
  AND CAST(DATA_EMISSAO AS DATE) >= DATE '$INICIO'
GROUP BY CAST(DATA_EMISSAO AS DATE)
ORDER BY CAST(DATA_EMISSAO AS DATE);"

LINHAS="$(printf '%s\n' "$CONSULTA" \
  | docker exec -i "$CONTAINER" /opt/firebird/bin/isql -q -u "$USUARIO" -p "$SENHA" "$BANCO" \
  | tr -d '\r' | grep "^ *('entrada'" | sed -E 's/[[:space:]]+$//')"

[ -n "$LINHAS" ] || { echo "Nenhuma venda a partir de $INICIO. O container $CONTAINER está rodando com o backup certo?" >&2; exit 1; }

PRIMEIRO="$(printf '%s\n' "$LINHAS" | head -1 | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}')"
ULTIMO="$(printf '%s\n' "$LINHAS" | tail -1 | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}')"
DIAS="$(printf '%s\n' "$LINHAS" | wc -l | tr -d ' ')"

cat <<SQL
-- Faturamento bruto do Gdoor por dia, de $PRIMEIRO a $ULTIMO ($DIAS dias com venda).
-- Gerado por scripts/gdoor/gerar-carga.sh em $(date +%Y-%m-%d). Cole no SQL Editor do Supabase e rode.
-- Apaga e recarrega só os dias a partir de $INICIO: pode rodar de novo sem duplicar.

begin;

delete from public.lancamentos
where origem = 'importado' and categoria = 'Vendas (Gdoor)' and data >= '$INICIO';

insert into public.lancamentos (tipo, data, valor, categoria, descricao, origem, vendas) values
$(printf '%s\n' "$LINHAS" | sed '$ s/,$/;/')

commit;

-- Conferência: uma linha por mês com vendas e faturamento.
select mes, sum(vendas) as vendas, sum(total) as faturamento
from public.lancamentos_mensal where tipo = 'entrada' and mes >= date_trunc('month', date '$INICIO')
group by mes order by mes;
SQL

echo "OK: $DIAS dias, de $PRIMEIRO a $ULTIMO." >&2
