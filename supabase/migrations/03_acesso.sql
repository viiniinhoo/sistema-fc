-- 03_acesso.sql
-- Regras de acesso (RLS) do sistema único da LVC. Rode DEPOIS do 02_estrutura.sql.
--
-- O que muda:
--   • Tabelas atuais (clientes, orçamentos, listas, propostas, QDC, fotos): todo MEMBRO ATIVO vê e edita tudo.
--       - Propostas deixam de ser separadas por pessoa (antes cada um só via as suas).
--       - QDC deixa de estar aberto para quem NÃO está logado.
--       - Excluir um documento inteiro pede a permissão "documentos_excluir" (todos têm, por padrão).
--       - Membro desativado pelo dono perde o acesso a tudo.
--   • Tabelas novas: conforme as permissões de cada membro, definidas pelo dono.
-- As regras antigas ficam guardadas em backup_20261207.regras_de_acesso.

begin;

-- 1) Apaga todas as regras atuais das tabelas do sistema.
do $$
declare
  r record;
begin
  for r in
    select tablename, policyname from pg_policies
    where schemaname = 'public'
      and tablename in ('clients', 'budgets', 'budget_items', 'material_lists', 'material_list_items',
                        'commercial_proposals', 'proposal_services', 'proposal_investments',
                        'qdc_panels', 'qdc_circuits', 'photos',
                        'profiles', 'company_settings', 'expense_categories',
                        'jobs', 'job_attendance', 'job_expenses', 'job_receipts', 'member_payments')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- 2) Tabelas atuais: documentos "pai" (excluir pede permissão) …
do $$
declare
  t text;
begin
  foreach t in array array['clients', 'budgets', 'material_lists', 'commercial_proposals', 'qdc_panels', 'photos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy membros_ver on public.%I for select to authenticated using (public.is_member())', t);
    execute format('create policy membros_criar on public.%I for insert to authenticated with check (public.is_member())', t);
    execute format('create policy membros_editar on public.%I for update to authenticated using (public.is_member()) with check (public.is_member())', t);
    execute format('create policy membros_excluir on public.%I for delete to authenticated using (public.has_perm(''documentos_excluir''))', t);
  end loop;

  -- … e itens "filho" (o app apaga e regrava os itens a cada salvamento, então todo membro pode).
  foreach t in array array['budget_items', 'material_list_items', 'proposal_services', 'proposal_investments', 'qdc_circuits'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy membros_tudo on public.%I for all to authenticated using (public.is_member()) with check (public.is_member())', t);
  end loop;
end $$;

-- 3) Membros
alter table public.profiles enable row level security;
create policy perfis_ver on public.profiles for select to authenticated
  using (public.is_member() or id = auth.uid());
create policy perfis_editar on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_owner())
  with check (id = auth.uid() or public.is_owner());
-- Criar e apagar contas: só pela rota /api/admin-users (servidor).

-- 4) Empresa e categorias: todos leem (vão nos PDFs), só o dono muda.
alter table public.company_settings enable row level security;
create policy empresa_ver on public.company_settings for select to authenticated using (public.is_member());
create policy empresa_editar on public.company_settings for update to authenticated
  using (public.is_owner()) with check (public.is_owner());

alter table public.expense_categories enable row level security;
create policy categorias_ver on public.expense_categories for select to authenticated using (public.is_member());
create policy categorias_dono on public.expense_categories for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

-- 5) Obras
alter table public.jobs enable row level security;
create policy obras_ver on public.jobs for select to authenticated using (public.has_perm('obras_ver'));
create policy obras_criar on public.jobs for insert to authenticated with check (public.has_perm('obras_editar'));
create policy obras_editar on public.jobs for update to authenticated
  using (public.has_perm('obras_editar')) with check (public.has_perm('obras_editar'));
create policy obras_excluir on public.jobs for delete to authenticated using (public.is_owner());

-- 6) Dias: quem vê obras vê os dias; marcar é do dono ou de quem tem "dias_marcar" (encarregado).
alter table public.job_attendance enable row level security;
create policy dias_ver on public.job_attendance for select to authenticated
  using (public.has_perm('obras_ver') or profile_id = auth.uid());
create policy dias_marcar on public.job_attendance for all to authenticated
  using (public.has_perm('dias_marcar')) with check (public.has_perm('dias_marcar'));

-- 7) Gastos da obra
alter table public.job_expenses enable row level security;
create policy gastos_ver on public.job_expenses for select to authenticated
  using (public.has_perm('financeiro') or public.has_perm('gastos_lancar'));
create policy gastos_lancar on public.job_expenses for all to authenticated
  using (public.has_perm('gastos_lancar')) with check (public.has_perm('gastos_lancar'));

-- 8) Recebimentos do cliente: só quem vê o financeiro.
alter table public.job_receipts enable row level security;
create policy recebimentos_financeiro on public.job_receipts for all to authenticated
  using (public.has_perm('financeiro')) with check (public.has_perm('financeiro'));

-- 9) Pagamentos aos membros: cada um vê os seus; ver os dos outros pede "ganhos_outros"; registrar é do dono.
alter table public.member_payments enable row level security;
create policy pagamentos_ver on public.member_payments for select to authenticated
  using (profile_id = auth.uid() or public.has_perm('ganhos_outros'));
create policy pagamentos_dono on public.member_payments for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

commit;

-- Conferência: regras por tabela.
select tablename, count(*) as regras
from pg_policies where schemaname = 'public'
group by tablename order by tablename;
