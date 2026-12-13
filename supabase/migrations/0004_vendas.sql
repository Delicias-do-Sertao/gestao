-- Quantidade de vendas (cupons) em cada lançamento de entrada, para o dashboard mostrar
-- vendas por mês e ticket médio. Nula nos lançamentos manuais e nas saídas.
alter table public.lancamentos
  add column vendas integer check (vendas >= 0);

-- Mesma view, com a soma de vendas no fim (create or replace só aceita colunas novas no final).
create or replace view public.lancamentos_mensal with (security_invoker = true) as
  select date_trunc('month', data)::date as mes, tipo, categoria,
         sum(valor)::numeric(14, 2) as total, count(*)::int as qtd,
         bool_or(origem = 'simulado') as simulado,
         sum(vendas)::int as vendas
  from public.lancamentos
  group by 1, 2, 3;
