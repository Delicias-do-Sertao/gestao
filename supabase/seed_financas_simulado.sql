-- DADOS SIMULADOS de jan/2025 até hoje (07/12/2026), só para testar o dashboard.
-- Faturamento entre R$ 40 e 90 mil/mês; despesas entre R$ 35 e 85 mil/mês.
-- Para apagar quando os dados reais chegarem:
--   delete from public.lancamentos where origem = 'simulado';

select setseed(0.2005);

create temp table _mes as
select m::date as mes,
       row_number() over (order by m) - 1 as idx
from generate_series('2025-01-01'::date, '2026-12-01'::date, interval '1 month') m;

alter table _mes add column fat numeric, add column desp numeric;

update _mes set fat = least(88000, greatest(42000,
  47000 + idx * 900
  + case extract(month from mes)::int when 12 then 17000 when 6 then 9000 when 11 then 4000 when 1 then -4000 when 2 then -6000 else 0 end
  + (random() - 0.5) * 16000));
update _mes set desp = least(83000, greatest(37000, fat * (0.84 + random() * 0.13)));

-- Entradas: vendas diárias por forma de pagamento (sábado e domingo vendem mais)
create temp table _dia as
select d::date as data, date_trunc('month', d)::date as mes,
       (case extract(isodow from d)::int when 6 then 1.35 when 7 then 1.15 when 1 then 0.8 else 1 end) * (0.8 + random() * 0.4) as peso
from generate_series('2025-01-01'::date, '2026-12-31'::date, interval '1 day') d;

-- Fração do mês que cabe a cada dia (calculada sobre o mês inteiro).
alter table _dia add column fracao numeric;
update _dia d set fracao = d.peso / t.soma
from (select mes, sum(peso) soma from _dia group by mes) t where t.mes = d.mes;

insert into public.lancamentos (tipo, data, valor, categoria, descricao, origem)
select 'entrada', d.data,
       round((m.fat * d.fracao * f.parte * (0.9 + random() * 0.2))::numeric, 2),
       f.forma, 'Vendas do dia', 'simulado'
from _dia d
join _mes m using (mes)
cross join (values ('Pix', 0.38), ('Cartão de crédito', 0.27), ('Cartão de débito', 0.22), ('Dinheiro', 0.13)) f(forma, parte)
where d.data <= date '2026-12-07';

-- Saídas: custos do mês distribuídos em datas típicas
insert into public.lancamentos (tipo, data, valor, categoria, descricao, origem)
select 'saida', (m.mes + (c.dia - 1))::date,
       round((m.desp * c.parte * (0.94 + random() * 0.12))::numeric, 2),
       c.categoria, c.descricao, 'simulado'
from _mes m
cross join (values
  (3,  0.16, 'Fornecedores', 'Laticínio (queijos, nata, manteiga)'),
  (10, 0.16, 'Fornecedores', 'Carnes (sol, carneiro, linguiça)'),
  (17, 0.15, 'Fornecedores', 'Mercearia regional e doces'),
  (24, 0.15, 'Fornecedores', 'Reposição geral'),
  (5,  0.13, 'Salários e encargos', '2 funcionários'),
  (10, 0.07, 'Aluguel', 'Aluguel do ponto'),
  (15, 0.04, 'Energia', 'Conta de luz (geladeiras)'),
  (20, 0.06, 'Impostos', 'Simples Nacional'),
  (28, 0.03, 'Taxas da maquininha', 'Taxas de cartão'),
  (12, 0.01, 'Sistema e internet', 'Gdoor + internet'),
  (25, 0.04, 'Embalagens e outros', 'Sacolas, embalagens, manutenção')
) c(dia, parte, categoria, descricao)
where (m.mes + (c.dia - 1))::date <= date '2026-12-07';

drop table _dia;
drop table _mes;
