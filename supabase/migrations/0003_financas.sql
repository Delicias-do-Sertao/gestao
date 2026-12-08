-- Finanças: lançamentos de entrada e saída, permissão própria para o dashboard financeiro,
-- troca de senha obrigatória no primeiro acesso e pré-cadastro de pessoas.

-- 1. Perfis: permissão de finanças e troca de senha obrigatória
alter table public.profiles
  add column financas public.nivel_acesso not null default 'nenhum',
  add column trocar_senha boolean not null default false;

create or replace function public.nivel_financas()
returns public.nivel_acesso language sql stable security definer set search_path = public as $$
  select case
    when public.is_admin() then 'edicao'::public.nivel_acesso
    else coalesce((select financas from public.profiles where id = auth.uid() and ativo), 'nenhum'::public.nivel_acesso)
  end;
$$;

-- Notas da empresa (área nula) só para quem tem acesso a pelo menos uma área.
-- Quem só vê o dashboard financeiro não lê a memória geral.
create or replace function public.tem_alguma_area()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or (public.is_active() and exists (
    select 1 from public.area_access where user_id = auth.uid() and nivel in ('leitura', 'edicao')
  ));
$$;

create or replace function public.pode_ler(a public.area)
returns boolean language sql stable security definer set search_path = public as $$
  select case when a is null then public.tem_alguma_area() else public.nivel_area(a) in ('leitura', 'edicao') end;
$$;

-- A própria pessoa marca que já trocou a senha (perfis só são editáveis pelo admin).
create or replace function public.marcar_senha_trocada()
returns void language sql security definer set search_path = public as $$
  update public.profiles set trocar_senha = false where id = auth.uid();
$$;

-- 2. Pré-cadastro: o admin define papel e acessos antes de a pessoa existir no Auth.
create table public.pre_cadastro (
  email text primary key check (email = lower(email)),
  nome text not null,
  papel public.papel not null default 'colaborador',
  financas public.nivel_acesso not null default 'nenhum',
  acessos jsonb not null default '{}',
  trocar_senha boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.pre_cadastro enable row level security;
create policy pre_admin on public.pre_cadastro for all using (public.is_admin()) with check (public.is_admin());

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  primeiro boolean;
  pre public.pre_cadastro;
  a public.area;
begin
  select not exists (select 1 from public.profiles) into primeiro;
  select * into pre from public.pre_cadastro where email = lower(new.email);

  insert into public.profiles (id, nome, email, papel, financas, trocar_senha)
  values (
    new.id,
    coalesce(pre.nome, new.raw_user_meta_data ->> 'nome', split_part(new.email, '@', 1)),
    new.email,
    coalesce(pre.papel, case when primeiro then 'admin'::public.papel else 'colaborador'::public.papel end),
    coalesce(pre.financas, 'nenhum'::public.nivel_acesso),
    coalesce(pre.trocar_senha, false)
  );

  if pre.email is not null then
    foreach a in array enum_range(null::public.area) loop
      insert into public.area_access (user_id, area, nivel)
      values (new.id, a, coalesce((pre.acessos ->> a::text)::public.nivel_acesso, 'nenhum'));
    end loop;
    delete from public.pre_cadastro where email = pre.email;
  end if;
  return new;
end;
$$;

-- 3. Lançamentos (entradas e saídas)
create type public.tipo_lancamento as enum ('entrada', 'saida');

create table public.lancamentos (
  id uuid primary key default gen_random_uuid(),
  tipo public.tipo_lancamento not null,
  data date not null,
  valor numeric(12, 2) not null check (valor > 0),
  categoria text not null,
  descricao text not null default '',
  origem text not null default 'manual' check (origem in ('manual', 'importado', 'simulado')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index lancamentos_data_idx on public.lancamentos (data, tipo);
alter table public.lancamentos enable row level security;

create policy lanc_select on public.lancamentos for select using (public.nivel_financas() in ('leitura', 'edicao'));
create policy lanc_insert on public.lancamentos for insert with check (public.nivel_financas() = 'edicao');
create policy lanc_update on public.lancamentos for update using (public.nivel_financas() = 'edicao') with check (public.nivel_financas() = 'edicao');
create policy lanc_delete on public.lancamentos for delete using (public.nivel_financas() = 'edicao');

-- Resumo mensal por categoria, respeitando o RLS de quem consulta.
create view public.lancamentos_mensal with (security_invoker = true) as
  select date_trunc('month', data)::date as mes, tipo, categoria,
         sum(valor)::numeric(14, 2) as total, count(*)::int as qtd,
         bool_or(origem = 'simulado') as simulado
  from public.lancamentos
  group by 1, 2, 3;

-- 4. Permissões de execução (mesmo padrão da migration 0002)
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.nivel_financas() from public, anon;
revoke execute on function public.tem_alguma_area() from public, anon;
revoke execute on function public.marcar_senha_trocada() from public, anon;
grant execute on function public.nivel_financas() to authenticated;
grant execute on function public.tem_alguma_area() to authenticated;
grant execute on function public.marcar_senha_trocada() to authenticated;
