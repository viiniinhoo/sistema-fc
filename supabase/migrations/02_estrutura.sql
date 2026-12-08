-- 02_estrutura.sql
-- Tabelas novas: membros (perfis), dados da empresa, categorias de gasto, obras, dias,
-- gastos, recebimentos e pagamentos. Também acrescenta status e total nas propostas.
-- NÃO mexe em nenhum dado existente (só acrescenta). Tudo ou nada: se algo falhar, nada fica pela metade.
--
-- ANTES DE RODAR: troque COLOQUE_SEU_EMAIL_AQUI (perto do fim) pelo e-mail com que o dono entra no sistema.

begin;

-- ───────────────────────── Funções de apoio ─────────────────────────

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ───────────────────────── Membros (perfis) ─────────────────────────

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  name        text not null default '',
  phone       text,
  job_title   text,                                   -- cargo: Eletricista, Ajudante, Encarregado…
  tags        text[] not null default '{}',           -- etiquetas livres
  role        text not null default 'member' check (role in ('owner', 'member')),
  permissions jsonb not null default '{
    "obras_ver": true,
    "obras_editar": false,
    "dias_marcar": false,
    "gastos_lancar": false,
    "financeiro": false,
    "ganhos_outros": false,
    "documentos_excluir": true
  }'::jsonb,
  active      boolean not null default true,
  prefs       jsonb not null default '{}'::jsonb,     -- tema e outras preferências
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Quem é membro ativo / dono / tem uma permissão. "security definer" para poder ler
-- a tabela de perfis de dentro das regras de acesso sem entrar em laço.
create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active);
$$;

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active and role = 'owner');
$$;

create or replace function public.has_perm(perm text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and active
      and (role = 'owner' or coalesce((permissions ->> perm)::boolean, false))
  );
$$;

-- Membro comum só pode mudar o próprio nome, telefone e preferências.
-- Cargo, etiquetas, papel, permissões e ativo: só o dono (ou o servidor, pela rota /api/admin-users).
create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or coalesce(auth.jwt() ->> 'role', '') = 'service_role' then
    return new;  -- SQL Editor ou servidor
  end if;
  if not public.is_owner() and (
       new.role        is distinct from old.role
    or new.permissions is distinct from old.permissions
    or new.active      is distinct from old.active
    or new.tags        is distinct from old.tags
    or new.job_title   is distinct from old.job_title
    or new.email       is distinct from old.email
  ) then
    raise exception 'Só o dono pode alterar cargo, etiquetas, permissões ou acesso.';
  end if;
  if new.id = auth.uid() and old.role = 'owner' and (new.role <> 'owner' or not new.active) then
    raise exception 'O dono não pode tirar o próprio acesso de dono.';
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

-- Todo usuário novo do login ganha um perfil automaticamente.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name, phone)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data ->> 'name', ''),
          new.raw_user_meta_data ->> 'phone')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Perfis das contas que já existem (nome e telefone vêm do cadastro atual).
insert into public.profiles (id, email, name, phone)
select u.id, u.email,
       coalesce(u.raw_user_meta_data ->> 'name', ''),
       u.raw_user_meta_data ->> 'phone'
from auth.users u
on conflict (id) do nothing;

-- ───────────────────────── Empresa ─────────────────────────

create table if not exists public.company_settings (
  id                 int primary key default 1 check (id = 1),   -- uma linha só
  name               text not null default 'LVC Elétrica',
  document           text,           -- CNPJ ou MEI
  responsible_name   text,           -- nome do responsável nos PDFs (vazio = nome de quem gerou)
  phone              text,
  email              text,
  address            text,
  pix_key            text,
  pdf_validity_days  text,           -- texto padrão de validade (vazio = o texto de hoje)
  pdf_payment_terms  text,           -- texto padrão de pagamento (vazio = o texto de hoje)
  company_pct        numeric(5,2) not null default 20 check (company_pct between 0 and 100),
  updated_at         timestamptz not null default now()
);
insert into public.company_settings (id) values (1) on conflict (id) do nothing;

drop trigger if exists company_settings_updated_at on public.company_settings;
create trigger company_settings_updated_at before update on public.company_settings
  for each row execute function public.set_updated_at();

create table if not exists public.expense_categories (
  id        uuid primary key default gen_random_uuid(),
  name      text not null unique,
  icon      text,
  position  int not null default 0,
  active    boolean not null default true
);
insert into public.expense_categories (name, icon, position) values
  ('Material',    'package',  1),
  ('Combustível', 'fuel',     2),
  ('Alimentação', 'utensils', 3),
  ('Ferramentas', 'wrench',   4),
  ('Outros',      'circle',   5)
on conflict (name) do nothing;

-- ───────────────────────── Obras ─────────────────────────

create table if not exists public.jobs (
  id              uuid primary key default gen_random_uuid(),
  title           text not null,
  client_id       uuid references public.clients(id) on delete set null,
  proposal_id     uuid references public.commercial_proposals(id) on delete set null,
  address         text,
  status          text not null default 'a_iniciar'
                  check (status in ('a_iniciar', 'em_andamento', 'concluida', 'cancelada')),
  contract_value  numeric(12,2) not null default 0 check (contract_value >= 0),
  company_pct     numeric(5,2) check (company_pct is null or company_pct between 0 and 100), -- vazio = padrão da empresa
  start_date      date,
  end_date        date,
  notes           text,
  created_by      uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists jobs_client_idx on public.jobs(client_id);
create index if not exists jobs_status_idx on public.jobs(status);

drop trigger if exists jobs_updated_at on public.jobs;
create trigger jobs_updated_at before update on public.jobs
  for each row execute function public.set_updated_at();

-- Quem foi em cada dia (uma linha por pessoa por dia; todo dia vale 1).
create table if not exists public.job_attendance (
  id          uuid primary key default gen_random_uuid(),
  job_id      uuid not null references public.jobs(id) on delete cascade,
  work_date   date not null,
  profile_id  uuid not null references public.profiles(id) on delete restrict,
  notes       text,
  created_by  uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  unique (job_id, work_date, profile_id)
);
create index if not exists job_attendance_job_idx on public.job_attendance(job_id, work_date);
create index if not exists job_attendance_profile_idx on public.job_attendance(profile_id, work_date);

-- Gastos da obra (descontados do lucro).
create table if not exists public.job_expenses (
  id            uuid primary key default gen_random_uuid(),
  job_id        uuid not null references public.jobs(id) on delete cascade,
  expense_date  date not null default current_date,
  category_id   uuid references public.expense_categories(id) on delete set null,
  description   text not null default '',
  amount        numeric(12,2) not null check (amount > 0),
  paid_by       uuid references public.profiles(id) on delete set null,  -- quem pagou do bolso (para reembolso)
  created_by    uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now()
);
create index if not exists job_expenses_job_idx on public.job_expenses(job_id, expense_date);

-- Recebimentos do cliente.
create table if not exists public.job_receipts (
  id            uuid primary key default gen_random_uuid(),
  job_id        uuid not null references public.jobs(id) on delete cascade,
  receipt_date  date not null default current_date,
  amount        numeric(12,2) not null check (amount > 0),
  method        text,             -- Pix, dinheiro, transferência, cartão…
  notes         text,
  created_by    uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now()
);
create index if not exists job_receipts_job_idx on public.job_receipts(job_id, receipt_date);

-- Pagamentos feitos aos membros (a parte de cada um).
create table if not exists public.member_payments (
  id            uuid primary key default gen_random_uuid(),
  job_id        uuid not null references public.jobs(id) on delete cascade,
  profile_id    uuid not null references public.profiles(id) on delete restrict,
  amount        numeric(12,2) not null check (amount > 0),
  payment_date  date not null default current_date,
  notes         text,
  created_by    uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now()
);
create index if not exists member_payments_job_idx on public.member_payments(job_id);
create index if not exists member_payments_profile_idx on public.member_payments(profile_id);

-- ───────────────────────── Propostas: status e total ─────────────────────────

alter table public.commercial_proposals add column if not exists status text not null default 'Pendente';
alter table public.commercial_proposals add column if not exists total_value numeric(12,2) not null default 0;

update public.commercial_proposals p
set total_value = coalesce((
  select sum(i.amount)::numeric(12,2) from public.proposal_investments i where i.proposal_id = p.id
), 0);

-- ───────────────────────── Dono ─────────────────────────

do $$
declare
  owner_email text := 'COLOQUE_SEU_EMAIL_AQUI';
  achou int;
begin
  update public.profiles set role = 'owner'
  where lower(email) = lower(trim(owner_email));
  get diagnostics achou = row_count;
  if achou <> 1 then
    raise exception 'Não achei a conta "%". Troque COLOQUE_SEU_EMAIL_AQUI pelo e-mail do dono e rode de novo.', owner_email;
  end if;
end $$;

commit;

-- Conferência: os membros e quem é o dono.
select name, email, role, active from public.profiles order by role desc, name;
