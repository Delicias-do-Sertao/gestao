-- Produtos que não contam no painel: cadastro que nunca vendeu desde o começo dos dados do Gdoor,
-- ou que vendeu quase nada e está parado. A regra fica em scripts/gdoor/gerar-carga.sh e roda a
-- cada carga; esta tabela só guarda o resultado, para conferir na Saúde dos dados.
create table public.gdoor_produtos_ignorados (
  codigo text primary key,
  descricao text not null,
  grupo text,
  ativo boolean not null,
  motivo text not null check (motivo in ('nunca_vendeu', 'venda_irrelevante')),
  qtd numeric(14, 3),
  preco_custo numeric(14, 4),
  vendido numeric(14, 2) not null default 0,
  ultima_venda date
);

alter table public.gdoor_produtos_ignorados enable row level security;
create policy gdoor_produtos_ignorados_select on public.gdoor_produtos_ignorados for select using (public.nivel_financas() in ('leitura', 'edicao'));
