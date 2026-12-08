-- 04_meus_ganhos.sql
-- "Meus ganhos": cada membro vê a própria parte em cada obra, SEM ver os recebimentos
-- e gastos da empresa (que continuam fechados para quem não tem "Ver o financeiro").
-- A conta é a mesma do app (src/lib/profitSplit.ts):
--   lucro = recebido − gastos; sai a % da empresa; o resto é dividido pelos dias.
-- Só acrescenta uma função de leitura. Não muda nenhum dado.

begin;

create or replace function public.my_earnings()
returns table (
  job_id      uuid,
  title       text,
  status      text,
  my_days     int,
  total_days  int,
  share       numeric,   -- minha parte com o que já foi recebido
  share_full  numeric,   -- minha parte se o cliente pagar tudo o que foi contratado
  paid        numeric,   -- quanto já me pagaram nesta obra
  last_day    date
)
language sql stable security definer set search_path = public as $$
  with me as (
    select auth.uid() as uid where public.is_member()
  ),
  my_jobs as (
    select a.job_id from public.job_attendance a, me where a.profile_id = me.uid
    union
    select p.job_id from public.member_payments p, me where p.profile_id = me.uid
  ),
  base as (
    select
      j.id, j.title, j.status,
      (select count(*) from public.job_attendance a, me where a.job_id = j.id and a.profile_id = me.uid)::int as my_days,
      (select count(*) from public.job_attendance a where a.job_id = j.id)::int as total_days,
      (select max(a.work_date) from public.job_attendance a, me where a.job_id = j.id and a.profile_id = me.uid) as last_day,
      round(coalesce((select sum(r.amount) from public.job_receipts r where r.job_id = j.id), 0) * 100) as rec_c,
      round(coalesce((select sum(e.amount) from public.job_expenses e where e.job_id = j.id), 0) * 100) as exp_c,
      round(j.contract_value * 100) as contract_c,
      coalesce(j.company_pct, (select c.company_pct from public.company_settings c where c.id = 1), 20) as pct,
      coalesce((select sum(p.amount) from public.member_payments p, me where p.job_id = j.id and p.profile_id = me.uid), 0) as paid
    from public.jobs j
    where j.id in (select job_id from my_jobs)
  )
  select
    b.id, b.title, b.status, b.my_days, b.total_days,
    case when b.rec_c - b.exp_c <= 0 or b.total_days = 0 then 0
         else floor(((b.rec_c - b.exp_c) - round((b.rec_c - b.exp_c) * b.pct / 100)) * b.my_days / b.total_days) / 100
    end as share,
    case when b.contract_c - b.exp_c <= 0 or b.total_days = 0 then 0
         else floor(((b.contract_c - b.exp_c) - round((b.contract_c - b.exp_c) * b.pct / 100)) * b.my_days / b.total_days) / 100
    end as share_full,
    b.paid,
    b.last_day
  from base b
  order by b.last_day desc nulls last;
$$;

revoke all on function public.my_earnings() from public, anon;
grant execute on function public.my_earnings() to authenticated;

commit;

-- Conferência: deve aparecer 1 linha com "my_earnings".
select proname from pg_proc where proname = 'my_earnings';
