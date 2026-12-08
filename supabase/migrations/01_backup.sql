-- 01_backup.sql
-- Cópia de segurança de TODAS as tabelas atuais e das regras de acesso, antes de qualquer mudança.
-- Não altera nada nas tabelas originais. Pode rodar mais de uma vez (só copia o que ainda não existe).

create schema if not exists backup_20261207;

do $$
declare
  t text;
begin
  foreach t in array array[
    'clients', 'budgets', 'budget_items', 'material_lists', 'material_list_items',
    'commercial_proposals', 'proposal_services', 'proposal_investments',
    'qdc_panels', 'qdc_circuits', 'photos'
  ] loop
    if to_regclass('public.' || t) is not null
       and to_regclass('backup_20261207.' || t) is null then
      execute format('create table backup_20261207.%I as table public.%I', t, t);
    end if;
  end loop;

  if to_regclass('backup_20261207.regras_de_acesso') is null then
    create table backup_20261207.regras_de_acesso as
      select * from pg_policies where schemaname = 'public';
  end if;
end $$;

-- Conferência: quantas linhas foram copiadas de cada tabela.
select 'clients' as tabela, count(*) from backup_20261207.clients
union all select 'budgets', count(*) from backup_20261207.budgets
union all select 'budget_items', count(*) from backup_20261207.budget_items
union all select 'material_lists', count(*) from backup_20261207.material_lists
union all select 'material_list_items', count(*) from backup_20261207.material_list_items
union all select 'commercial_proposals', count(*) from backup_20261207.commercial_proposals
union all select 'proposal_services', count(*) from backup_20261207.proposal_services
union all select 'proposal_investments', count(*) from backup_20261207.proposal_investments
union all select 'qdc_panels', count(*) from backup_20261207.qdc_panels
union all select 'qdc_circuits', count(*) from backup_20261207.qdc_circuits
union all select 'photos', count(*) from backup_20261207.photos
union all select 'regras_de_acesso', count(*) from backup_20261207.regras_de_acesso;
