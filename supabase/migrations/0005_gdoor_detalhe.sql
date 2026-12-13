-- Dados detalhados do Gdoor para as páginas Horários, Produtos e Saúde dos dados.
-- Tudo já chega resumido pelo scripts/gdoor/gerar-carga.sh (nada de cupom a cupom).
-- Leitura: quem tem acesso a Finanças. Escrita: só pelo SQL Editor (a carga roda como postgres).

-- 1. Vendas por ano, dia da semana e hora.
create table public.gdoor_horario (
  ano smallint not null,
  dia_semana smallint not null check (dia_semana between 0 and 6), -- 0 = domingo
  hora smallint not null check (hora between 0 and 23),
  dias integer not null check (dias > 0), -- dias daquele dia da semana com venda no ano (para a média)
  vendas integer not null check (vendas >= 0),
  valor numeric(14, 2) not null,
  primary key (ano, dia_semana, hora)
);

-- 2. Produtos vendidos por ano. custo = custo cadastrado no Gdoor × quantidade (estimativa).
create table public.gdoor_produtos_ano (
  ano smallint not null,
  codigo text not null,
  descricao text not null,
  grupo text, -- nulo = produto sem grupo no cadastro
  und text,
  qtd numeric(14, 3) not null,
  valor numeric(14, 2) not null,
  custo numeric(14, 2) not null,
  vendas integer not null check (vendas >= 0), -- cupons em que o produto aparece
  primary key (ano, codigo)
);

-- 3. Produtos com problema no cadastro (foto do dia do backup).
create table public.gdoor_cadastro_alertas (
  codigo text primary key,
  descricao text not null,
  grupo text,
  ativo boolean not null,
  qtd numeric(14, 3),
  preco_custo numeric(14, 4),
  preco_venda numeric(14, 4),
  ultima_venda date,
  estoque_negativo boolean not null,
  sem_grupo boolean not null,
  sem_custo boolean not null,
  custo_acima_venda boolean not null
);

-- 4. Contas a pagar lançadas no Gdoor que nunca foram baixadas.
create table public.gdoor_pagar_abertos (
  id integer primary key,
  fornecedor text,
  documento text,
  emissao date,
  vencimento date,
  valor numeric(14, 2) not null
);

-- 5. Uma linha por carga: até quando vai o backup e números gerais do cadastro.
create table public.gdoor_cargas (
  backup_ate date primary key,
  carregado_em timestamptz not null default now(),
  produtos_total integer not null,
  produtos_ativos integer not null,
  vendas_total integer not null,
  vendas_com_cliente integer not null
);

alter table public.gdoor_horario enable row level security;
alter table public.gdoor_produtos_ano enable row level security;
alter table public.gdoor_cadastro_alertas enable row level security;
alter table public.gdoor_pagar_abertos enable row level security;
alter table public.gdoor_cargas enable row level security;

create policy gdoor_horario_select on public.gdoor_horario for select using (public.nivel_financas() in ('leitura', 'edicao'));
create policy gdoor_produtos_ano_select on public.gdoor_produtos_ano for select using (public.nivel_financas() in ('leitura', 'edicao'));
create policy gdoor_cadastro_alertas_select on public.gdoor_cadastro_alertas for select using (public.nivel_financas() in ('leitura', 'edicao'));
create policy gdoor_pagar_abertos_select on public.gdoor_pagar_abertos for select using (public.nivel_financas() in ('leitura', 'edicao'));
create policy gdoor_cargas_select on public.gdoor_cargas for select using (public.nivel_financas() in ('leitura', 'edicao'));
