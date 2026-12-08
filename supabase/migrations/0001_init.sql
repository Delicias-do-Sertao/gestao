-- Delícias do Sertão · Gestão
-- Esquema inicial: perfis, permissões por área, memória (notas), conversas, ações e indicadores.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type public.area as enum ('comercial', 'operacional', 'financeiro', 'estrategico');
create type public.papel as enum ('admin', 'gestor', 'colaborador');
create type public.nivel_acesso as enum ('nenhum', 'leitura', 'edicao');
create type public.prioridade as enum ('urgente', 'alta', 'media', 'baixa');
create type public.status_acao as enum ('proposta', 'aprovada', 'em_andamento', 'concluida', 'descartada');
create type public.origem as enum ('humano', 'ia');

-- ---------------------------------------------------------------------------
-- Perfis e acesso
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null default '',
  email text not null default '',
  papel public.papel not null default 'colaborador',
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.area_access (
  user_id uuid not null references public.profiles (id) on delete cascade,
  area public.area not null,
  nivel public.nivel_acesso not null default 'nenhum',
  primary key (user_id, area)
);

-- O primeiro usuário vira admin. Os demais entram como colaborador, sem acesso, até o admin liberar.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  primeiro boolean;
begin
  select not exists (select 1 from public.profiles) into primeiro;
  insert into public.profiles (id, nome, email, papel)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nome', split_part(new.email, '@', 1)),
    new.email,
    case when primeiro then 'admin'::public.papel else 'colaborador'::public.papel end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Funções de permissão (security definer para não recursar nas políticas)
create or replace function public.is_active()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and ativo);
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and ativo and papel = 'admin');
$$;

create or replace function public.is_gestor()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and ativo and papel in ('admin', 'gestor'));
$$;

create or replace function public.nivel_area(a public.area)
returns public.nivel_acesso language sql stable security definer set search_path = public as $$
  select case
    when public.is_admin() then 'edicao'::public.nivel_acesso
    when not public.is_active() then 'nenhum'::public.nivel_acesso
    else coalesce((select nivel from public.area_access where user_id = auth.uid() and area = a), 'nenhum'::public.nivel_acesso)
  end;
$$;

create or replace function public.pode_ler(a public.area)
returns boolean language sql stable security definer set search_path = public as $$
  select case when a is null then public.is_active() else public.nivel_area(a) in ('leitura', 'edicao') end;
$$;

create or replace function public.pode_editar(a public.area)
returns boolean language sql stable security definer set search_path = public as $$
  select case when a is null then public.is_gestor() else public.nivel_area(a) = 'edicao' end;
$$;

-- ---------------------------------------------------------------------------
-- Memória: notas em Markdown, compatíveis com Obsidian
-- area nula = nota da empresa (contexto geral), lida por todos os usuários ativos.
-- ---------------------------------------------------------------------------
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  path text not null unique check (path ~ '^[a-z0-9][a-z0-9/_\-.]*\.md$'),
  area public.area,
  title text not null,
  content text not null default '',
  tags text[] not null default '{}',
  fixada boolean not null default false,
  origem public.origem not null default 'humano',
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notes_area_idx on public.notes (area);
create index notes_busca_idx on public.notes using gin (to_tsvector('portuguese', title || ' ' || content));

create table public.note_versions (
  id bigserial primary key,
  note_id uuid not null references public.notes (id) on delete cascade,
  content text not null,
  updated_by uuid,
  origem public.origem not null,
  created_at timestamptz not null default now()
);

create or replace function public.notes_versionar()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old.content is distinct from new.content then
    insert into public.note_versions (note_id, content, updated_by, origem)
    values (old.id, old.content, old.updated_by, old.origem);
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger notes_before_update before update on public.notes
  for each row execute function public.notes_versionar();

-- ---------------------------------------------------------------------------
-- Conversas com os especialistas
-- ---------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  area public.area not null,
  title text not null default 'Nova conversa',
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index conversations_area_idx on public.conversations (area, updated_at desc);

create table public.messages (
  id bigserial primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  eventos jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index messages_conv_idx on public.messages (conversation_id, id);

-- ---------------------------------------------------------------------------
-- Plano de ação (formato de recomendação do consultor)
-- ---------------------------------------------------------------------------
create table public.actions (
  id uuid primary key default gen_random_uuid(),
  area public.area not null,
  titulo text not null,
  diagnostico text not null default '',
  impacto text not null default '',
  recomendacao text not null default '',
  justificativa text not null default '',
  implementacao text not null default '',
  indicador text not null default '',
  prioridade public.prioridade not null default 'media',
  status public.status_acao not null default 'proposta',
  responsavel uuid references public.profiles (id) on delete set null,
  prazo date,
  origem public.origem not null default 'humano',
  conversation_id uuid references public.conversations (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index actions_area_idx on public.actions (area, status);

-- ---------------------------------------------------------------------------
-- Indicadores (KPIs)
-- ---------------------------------------------------------------------------
create table public.kpis (
  id uuid primary key default gen_random_uuid(),
  area public.area not null,
  nome text not null,
  unidade text not null default '',
  meta numeric,
  direcao text not null default 'maior' check (direcao in ('maior', 'menor')),
  descricao text not null default '',
  created_at timestamptz not null default now(),
  unique (area, nome)
);

create table public.kpi_values (
  id bigserial primary key,
  kpi_id uuid not null references public.kpis (id) on delete cascade,
  periodo date not null,
  valor numeric not null,
  nota text not null default '',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (kpi_id, periodo)
);

-- updated_at genérico
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end;
$$;
create trigger actions_touch before update on public.actions for each row execute function public.touch_updated_at();
create trigger conversations_touch before update on public.conversations for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.area_access enable row level security;
alter table public.notes enable row level security;
alter table public.note_versions enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.actions enable row level security;
alter table public.kpis enable row level security;
alter table public.kpi_values enable row level security;

-- Perfis: cada um vê o próprio; usuários ativos veem nomes da equipe; só admin altera.
create policy profiles_select on public.profiles for select using (id = auth.uid() or public.is_active());
create policy profiles_admin_update on public.profiles for update using (public.is_admin()) with check (public.is_admin());

create policy access_select on public.area_access for select using (user_id = auth.uid() or public.is_admin());
create policy access_admin_all on public.area_access for all using (public.is_admin()) with check (public.is_admin());

create policy notes_select on public.notes for select using (public.pode_ler(area));
create policy notes_insert on public.notes for insert with check (public.pode_editar(area));
create policy notes_update on public.notes for update using (public.pode_editar(area)) with check (public.pode_editar(area));
create policy notes_delete on public.notes for delete using (public.pode_editar(area));

create policy versions_select on public.note_versions for select
  using (exists (select 1 from public.notes n where n.id = note_id and public.pode_ler(n.area)));

-- Conversas são compartilhadas na área (a memória é da empresa, não de uma pessoa).
create policy conv_select on public.conversations for select using (public.pode_ler(area));
create policy conv_insert on public.conversations for insert with check (public.pode_ler(area) and user_id = auth.uid());
create policy conv_update on public.conversations for update using (user_id = auth.uid() or public.is_admin());
create policy conv_delete on public.conversations for delete using (user_id = auth.uid() or public.is_admin());

create policy msg_select on public.messages for select
  using (exists (select 1 from public.conversations c where c.id = conversation_id and public.pode_ler(c.area)));
create policy msg_insert on public.messages for insert
  with check (exists (select 1 from public.conversations c where c.id = conversation_id and c.user_id = auth.uid()));

create policy actions_select on public.actions for select using (public.pode_ler(area));
create policy actions_insert on public.actions for insert with check (public.pode_editar(area));
create policy actions_update on public.actions for update using (public.pode_editar(area)) with check (public.pode_editar(area));
create policy actions_delete on public.actions for delete using (public.pode_editar(area));

create policy kpis_select on public.kpis for select using (public.pode_ler(area));
create policy kpis_write on public.kpis for all using (public.pode_editar(area)) with check (public.pode_editar(area));

create policy kv_select on public.kpi_values for select
  using (exists (select 1 from public.kpis k where k.id = kpi_id and public.pode_ler(k.area)));
create policy kv_write on public.kpi_values for all
  using (exists (select 1 from public.kpis k where k.id = kpi_id and public.pode_editar(k.area)))
  with check (exists (select 1 from public.kpis k where k.id = kpi_id and public.pode_editar(k.area)));
