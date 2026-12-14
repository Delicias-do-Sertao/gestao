-- Custos: toda saída tem uma categoria cadastrada (com natureza: mercadoria, fixo,
-- variável ou retirada), um custo pode ser lançado em vários meses de uma vez
-- (mesmo "grupo") e o custo das mercadorias vendidas vem do Gdoor pela carga.

create type public.natureza_custo as enum ('mercadoria', 'fixo', 'variavel', 'retirada');

create table public.categorias_custo (
  nome text primary key,
  natureza public.natureza_custo not null,
  ordem integer not null default 0,
  -- Só a carga do Gdoor lança nessa categoria; não aparece no formulário.
  automatica boolean not null default false,
  ativa boolean not null default true
);
alter table public.categorias_custo enable row level security;
create policy cat_custo_select on public.categorias_custo for select using (public.nivel_financas() in ('leitura', 'edicao'));
create policy cat_custo_admin on public.categorias_custo for all using (public.is_admin()) with check (public.is_admin());

insert into public.categorias_custo (nome, natureza, ordem, automatica) values
  ('Custo das mercadorias (Gdoor)', 'mercadoria', 0, true),
  ('Perdas e produtos vencidos', 'mercadoria', 1, false),
  ('Aluguel', 'fixo', 10, false),
  ('Salários e encargos', 'fixo', 11, false),
  ('Energia', 'fixo', 12, false),
  ('Água', 'fixo', 13, false),
  ('Internet e telefone', 'fixo', 14, false),
  ('Sistema e software', 'fixo', 15, false),
  ('Contador', 'fixo', 16, false),
  ('Marketing e agência', 'fixo', 17, false),
  ('Manutenção', 'fixo', 18, false),
  ('Impostos', 'variavel', 20, false),
  ('Taxas da maquininha', 'variavel', 21, false),
  ('Embalagens', 'variavel', 22, false),
  ('Frete e entregas', 'variavel', 23, false),
  ('Limpeza e material de uso', 'variavel', 24, false),
  ('Outras despesas', 'variavel', 29, false),
  ('Retirada do dono', 'retirada', 30, false);

-- Saídas que já existam com outra categoria continuam valendo: entram como variável.
insert into public.categorias_custo (nome, natureza, ordem)
select distinct categoria, 'variavel'::public.natureza_custo, 99 from public.lancamentos where tipo = 'saida'
on conflict (nome) do nothing;

-- Toda saída nova precisa de uma categoria cadastrada.
create or replace function public.lancamento_categoria_valida()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.tipo = 'saida' and not exists (select 1 from public.categorias_custo where nome = new.categoria) then
    raise exception 'Categoria de custo não cadastrada: %', new.categoria using errcode = '23503';
  end if;
  return new;
end;
$$;
create trigger lancamentos_categoria before insert or update of tipo, categoria on public.lancamentos
  for each row execute function public.lancamento_categoria_valida();

-- Lançamentos criados juntos (um custo em vários meses) compartilham o grupo.
alter table public.lancamentos add column grupo uuid;
create index lancamentos_grupo_idx on public.lancamentos (grupo) where grupo is not null;

revoke execute on function public.lancamento_categoria_valida() from public, anon;
