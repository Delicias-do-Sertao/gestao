@AGENTS.md

# Gestão Delícias do Sertão

Painel interno em https://gestao.deliciasdosertaorn.com.br: tela inicial Receita x Custo (`/`: receita, custo, lucro e margem do ano, gráfico e mês a mês, com o ano anterior; segue o design da marca, cores creme/laranja e letreiro Londrina Solid), quando a loja vende (`/horarios`: média por dia, mapa dia da semana × hora e média por dia da semana contra o ano anterior, no mesmo design), curva ABC dos produtos (`/produtos`: classes A/B/C, os 10 que mais vendem, produtos que podem sair e lista completa contra o ano anterior, no mesmo design), DRE gerencial (`/dre`: receita bruta → impostos → CMV → variáveis → margem de contribuição → fixas → resultado → retirada, mês a mês, com ponto de equilíbrio; a categoria `Impostos` sai como dedução da receita), formas de pagamento e caixa (`/pagamentos`: peso de cada forma, taxas, simulação crédito→Pix e estimativa do que entra no caixa a cada mês), custos com lançamento manual de despesas (`/custos`), saúde dos dados (`/saude`) e troca de senha (`/conta`). Todas exigem acesso a Finanças. Contexto do negócio em `CONTEXTO.md`; instalação em `README.md`.

## Stack e deploy

- Next.js 16 (App Router, `src/proxy.ts`), React 19, Tailwind v4 (cores em `src/app/globals.css`).
- Supabase (projeto `yneblchzcfeaacftrihm`). Migrations em `supabase/migrations/0001`–`0008`, rodadas à mão no SQL Editor.
- Vercel, projeto `delicias-gestao`. **Não é ligado ao Git**: push no GitHub não publica. Para publicar: `npx vercel deploy --prod` (pede `npx vercel login` uma vez).
- Antes de publicar: `npm run build`. Os erros de `PageProps`/`LayoutProps` no `tsc` puro são tipos gerados pelo Next e somem no build.

## Os dados

- Tabela `public.lancamentos`: uma linha por lançamento (`tipo` entrada/saída, `data`, `valor`, `categoria`, `origem` manual/importado/simulado, `vendas` = quantidade de vendas).
- View `public.lancamentos_mensal`: soma por mês e categoria; é o que o dashboard lê. RLS por `nivel_financas` do usuário.
- **Entradas** vêm do Gdoor: uma linha por dia com venda, `categoria = 'Vendas (Gdoor)'`, `origem = 'importado'`, desde 05/02/2025.
- **Saídas** (migration 0006): toda saída tem categoria cadastrada em `categorias_custo` (trigger `lancamentos_categoria` barra categoria desconhecida), com `natureza` mercadoria / fixo / variável / retirada.
  - `Custo das mercadorias (Gdoor)`: uma linha por dia, `origem = 'importado'`, = custo cadastrado do item × quantidade, nas mesmas vendas do faturamento. Categoria `automatica`: só a carga lança.
  - O resto é lançado à mão em `/custos` (`origem = 'manual'`, data = dia 1 do mês). Um custo lançado em vários meses de uma vez gera uma linha por mês com o mesmo `grupo` (uuid), para excluir junto.
  - Resultado em `/custos` = faturamento − mercadorias − (fixo + variável). Retirada do dono fica à parte.
- Tabelas de detalhe do Gdoor (migration 0005, só leitura para quem tem Finanças; recarregadas inteiras a cada carga):
  - `gdoor_horario`: vendas por ano × dia da semana (0 = domingo) × hora, com `dias` = dias daquele dia da semana com venda (para médias).
  - `gdoor_produtos_ano`: valor, quantidade, cupons e `custo` (custo cadastrado × quantidade, **estimativa**) por produto e ano.
  - `gdoor_cadastro_alertas`: produtos com estoque negativo, sem grupo, sem custo ou custo acima da venda.
  - `gdoor_pagar_abertos`: contas a pagar lançadas e nunca baixadas.
  - `gdoor_cargas`: data final do backup e contagens gerais.
  - `gdoor_produtos_ignorados` (migration 0007): cadastro que não conta. Ver abaixo.
  - `gdoor_pagamentos_mes` (migration 0008): valor e nº de vendas por ano × mês × forma (credito/debito/pix/dinheiro/fiado/outras), do `MOV_OPERADORES` (dinheiro já sem troco). Taxas usadas na tela ficam em `src/lib/taxas.ts`.

### Produtos ignorados (cadastro que não conta)

Os dados do Gdoor começam em 05/02/2025; o cadastro veio de um sistema antigo, com estoque inicial que nunca mexeu. Por isso mais de dois terços dos produtos cadastrados nunca venderam. A carga aplica uma regra (variáveis `IGNORADO`, `IRRELEVANTE_VALOR` e `IRRELEVANTE_DIAS` em `scripts/gdoor/gerar-carga.sh`):

- **Nunca vendeu**: nenhuma venda válida desde o começo dos dados.
- **Venda irrelevante**: vendeu menos de R$ 50 no total e a última venda tem mais de 180 dias.

Esses produtos ficam fora de `gdoor_produtos_ano` (curva ABC) e de `gdoor_cadastro_alertas`, e vão para `gdoor_produtos_ignorados`, que a Saúde dos dados lista para o dono inativar no Gdoor. A regra roda a cada carga: produto que voltar a vender volta sozinho. O faturamento e o custo das mercadorias **não** mudam (vêm das vendas, não da lista de produtos). Para mudar os limites, mexa só nessas variáveis.
- **Forma de pagamento**: `VENDAS.ESPECIE_PAG` vem vazio, mas cada venda tem o pagamento em `MOV_OPERADORES` (`ID_VENDA`, `ESPECIE`: Dinheiro, Cartão Crédito, Cartão Débito, Pagamento Instantâneo (PIX), A Prazo / Crédito Loja, Outras, Troco). A NFC-e que veio de pré-venda não tem movimento próprio: o pagamento está na pré-venda ligada (`PREVENDA_VENDA.ID_VENDA` = NFC-e → `ID_PREVENDA`). Juntando os dois, cobre 100% das vendas. Quase nenhuma venda tem cliente identificado (a Saúde dos dados aponta).
- **Taxas da maquininha** (categoria variável): crédito 3,19%, débito 1% e Pix 0,5% sobre o valor pago em cada forma no mês. 2026 foi lançado em 14/12/2026 como um grupo manual de 12 meses (dezembro só até o dia 14); refazer quando chegar backup novo.
- O dashboard marca como **incompleto** o primeiro mês (se não começa no dia 1) e o último (se o dado para antes do fim do mês). Meses incompletos ficam fora das médias e comparações.
- Notas, ações e KPIs vêm do `seed.sql` com a memória do diagnóstico de 07/12/2026 (fora do repositório). Os números ali são estimativas não confirmadas.



### Custos: o que o Gdoor tem e o que não serve

- **Contas a pagar (`PAGAR`) não servem como custo.** Só têm parcelas de NF de fornecedor de um período curto, nunca foram baixadas, cobrem uma fração das compras e não têm tipo, centro de custo nem plano de contas (`TIPO_DOC`, `CTO_CUSTO`, `NUM_CONTA` vazios; `PLACONTA` vazia). Ficam só na Saúde dos dados.
- `COMPRAS`, `CAIXA`, `LANBANCO` e `MOVDIARIO` estão vazias: a loja não registra despesas no Gdoor.
- O custo das mercadorias usa `ITEVENDAS.VALOR_CUSTO` (custo **unitário** no momento da venda) × `QTD`. Mês com muita venda de produto sem custo cadastrado sai com custo baixo: a Saúde dos dados e a consulta de "% vendido sem custo" por mês mostram isso.

### Faturamento bruto (regra combinada com o dono)

Na tabela `VENDAS` do Gdoor: `SAIDA = 'X'`, `MODELO IN ('65', 'PV')` (NFC-e + pré-venda), `PROCESSADA = 1`, não cancelada e não denegada, somando `VALOR_TOT_NOTA` por `DATA_EMISSAO`. **A pré-venda que virou NFC-e fica de fora** (ligação em `PREVENDA_VENDA`: `ID_PREVENDA` → `ID_VENDA`), senão a mesma venda conta duas vezes; pré-venda concluída sem nota conta uma vez. Ficam de fora as NF-e 55 "Operação também registrada em NFC-e" (duplicariam a NFC-e), notas de entrada e devoluções. Ticket médio = faturamento ÷ vendas.

**Por que a exclusão da pré-venda existe (corrigido em 12/2026):** a primeira versão somava NFC-e e pré-venda sem olhar a ligação, e o faturamento saiu inflado em cerca de um quarto. No Gdoor, a pré-venda passada no caixa gera uma NFC-e com o mesmo valor, mas a pré-venda continua `PROCESSADA = 1`; a coluna que liga as duas não fica em `VENDAS`, e sim na tabela `PREVENDA_VENDA` (1 para 1). A tabela `PREVENDA` existe mas fica vazia; não use. Ao mexer na regra, confira: (1) nenhuma NFC-e válida tem duas pré-vendas ligadas; (2) o total de pré-vendas excluídas bate com a soma das NFC-e ligadas a elas; (3) compare o total por ano antes e depois. Os números da loja ficam fora daqui (repositório público).

## Atualizar os dados (backup novo da loja)

Passo a passo completo na skill `atualizar-faturamento-gdoor` (`.claude/skills/`). Resumo:

1. Na loja, faça o backup do Gdoor (`DATAGES.FDB`; vem num `.rar`).
2. Extraia em `C:\Users\Pedro\firebird-loja\db\`, substituindo o `DATAGES.FDB` antigo.
3. Abra o Docker Desktop e suba o Firebird: `docker start fb-loja` (Firebird 5, porta 3050, SYSDBA/masterkey; o container lê essa pasta).
4. Gere a carga, refazendo faturamento e custo das mercadorias a partir do mês do último dado já carregado (as tabelas de detalhe vêm inteiras):
   `bash scripts/gdoor/gerar-carga.sh 2026-10-01 > carga.sql`
5. Cole `carga.sql` no SQL Editor do Supabase e rode (~500 KB; passe pela área de transferência, veja a skill). A consulta do fim mostra quantas linhas cada tabela recebeu.
6. Abra `/`, `/custos`, `/horarios`, `/produtos` e `/saude` e confira. Não precisa publicar nada: o painel lê direto do banco.

Não commite os `carga.sql` gerados (são dados do caixa da loja).
