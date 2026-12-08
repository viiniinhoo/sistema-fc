import { supabase } from '../lib/supabase';
import { getCompanySettings } from '../lib/company';
import { splitProfit } from '../lib/profitSplit';

// Financeiro (só para quem tem "Ver o financeiro"): carrega tudo de uma vez
// e faz as contas no aparelho. O volume de uma empresa pequena é baixo.

export interface FinanceData {
  jobs: { id: string; title: string; status: string; contract_value: number; company_pct: number | null }[];
  receipts: { job_id: string; receipt_date: string; amount: number }[];
  expenses: { job_id: string; expense_date: string; amount: number; category: string }[];
  payments: { job_id: string; profile_id: string; payment_date: string; amount: number }[];
  attendance: { job_id: string; work_date: string; profile_id: string }[];
  defaultPct: number;
}

export async function loadFinance(): Promise<FinanceData> {
  const [j, r, e, p, a, company] = await Promise.all([
    supabase.from('jobs').select('id, title, status, contract_value, company_pct'),
    supabase.from('job_receipts').select('job_id, receipt_date, amount'),
    supabase.from('job_expenses').select('job_id, expense_date, amount, expense_categories(name)'),
    supabase.from('member_payments').select('job_id, profile_id, payment_date, amount'),
    supabase.from('job_attendance').select('job_id, work_date, profile_id'),
    getCompanySettings(),
  ]);
  const err = j.error || r.error || e.error || p.error || a.error;
  if (err) throw new Error(/row-level security|permission/i.test(err.message) ? 'Você não tem acesso ao financeiro.' : err.message);
  return {
    jobs: (j.data || []).map(x => ({ ...x, contract_value: Number(x.contract_value), company_pct: x.company_pct === null ? null : Number(x.company_pct) })),
    receipts: (r.data || []).map(x => ({ ...x, amount: Number(x.amount) })),
    expenses: (e.data || []).map(x => {
      const cat = x.expense_categories as unknown as { name: string } | { name: string }[] | null;
      const name = Array.isArray(cat) ? cat[0]?.name : cat?.name;
      return { job_id: x.job_id, expense_date: x.expense_date, amount: Number(x.amount), category: name || 'Sem categoria' };
    }),
    payments: (p.data || []).map(x => ({ ...x, amount: Number(x.amount) })),
    attendance: a.data || [],
    defaultPct: company?.company_pct ?? 20,
  };
}

/* ---------------- Contas ---------------- */

export const monthKey = (iso: string) => iso.slice(0, 7); // "2026-12"
export const MONTH_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const MONTH_LONG = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export const shiftMonth = (key: string, n: number) => {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const sum = (xs: { amount: number }[]) => Math.round(xs.reduce((s, x) => s + x.amount, 0) * 100) / 100;

export interface FinanceView {
  month: { received: number; expenses: number; paid: number; balance: number };
  series: { key: string; label: string; received: number; expenses: number }[]; // 6 meses até o mês escolhido
  byCategory: { name: string; amount: number }[]; // gastos do mês
  daysByPerson: { profileId: string; days: number }[]; // dias no mês
  byJob: { id: string; title: string; profit: number; received: number; expenses: number }[]; // lucro por obra (tudo)
  totals: { companyCash: number; toReceive: number; toPayTeam: number };
  dueByPerson: { profileId: string; due: number }[]; // a pagar para cada um (tudo)
}

export function buildView(d: FinanceData, month: string, jobId: string | 'all'): FinanceView {
  const inJob = <T extends { job_id: string }>(xs: T[]) => (jobId === 'all' ? xs : xs.filter(x => x.job_id === jobId));
  const receipts = inJob(d.receipts);
  const expenses = inJob(d.expenses);
  const payments = inJob(d.payments);
  const attendance = inJob(d.attendance);
  const jobs = jobId === 'all' ? d.jobs : d.jobs.filter(j => j.id === jobId);

  const mRec = receipts.filter(x => monthKey(x.receipt_date) === month);
  const mExp = expenses.filter(x => monthKey(x.expense_date) === month);
  const mPay = payments.filter(x => monthKey(x.payment_date) === month);
  const received = sum(mRec);
  const exp = sum(mExp);
  const paid = sum(mPay);

  const series = Array.from({ length: 6 }, (_, i) => {
    const key = shiftMonth(month, i - 5);
    const [, m] = key.split('-').map(Number);
    return {
      key,
      label: MONTH_SHORT[m - 1],
      received: sum(receipts.filter(x => monthKey(x.receipt_date) === key)),
      expenses: sum(expenses.filter(x => monthKey(x.expense_date) === key)),
    };
  });

  const cat = new Map<string, number>();
  mExp.forEach(x => cat.set(x.category, (cat.get(x.category) || 0) + x.amount));
  const byCategory = [...cat.entries()].map(([name, amount]) => ({ name, amount: Math.round(amount * 100) / 100 })).sort((a, b) => b.amount - a.amount);

  const dp = new Map<string, number>();
  attendance.filter(x => monthKey(x.work_date) === month).forEach(x => dp.set(x.profile_id, (dp.get(x.profile_id) || 0) + 1));
  const daysByPerson = [...dp.entries()].map(([profileId, days]) => ({ profileId, days })).sort((a, b) => b.days - a.days);

  // Por obra (todo o período): lucro, parte da empresa e quanto falta pagar a cada um
  let companyCash = 0;
  let toReceive = 0;
  const due = new Map<string, number>();
  const byJob = jobs.map(j => {
    const rec = sum(d.receipts.filter(x => x.job_id === j.id));
    const ex = sum(d.expenses.filter(x => x.job_id === j.id));
    const days: Record<string, number> = {};
    d.attendance.filter(x => x.job_id === j.id).forEach(x => (days[x.profile_id] = (days[x.profile_id] || 0) + 1));
    const paidMap: Record<string, number> = {};
    d.payments.filter(x => x.job_id === j.id).forEach(x => (paidMap[x.profile_id] = (paidMap[x.profile_id] || 0) + x.amount));
    const split = splitProfit({ received: rec, expenses: ex, companyPct: j.company_pct ?? d.defaultPct, days, paid: paidMap });
    companyCash += split.company;
    if (j.status !== 'cancelada') toReceive += Math.max(0, j.contract_value - rec);
    split.shares.forEach(s => s.due > 0 && due.set(s.profileId, (due.get(s.profileId) || 0) + s.due));
    return { id: j.id, title: j.title, profit: split.profit, received: rec, expenses: ex };
  });

  const r2 = (v: number) => Math.round(v * 100) / 100;
  return {
    month: { received, expenses: exp, paid, balance: r2(received - exp - paid) },
    series,
    byCategory,
    daysByPerson,
    byJob: byJob.filter(j => j.received || j.expenses).sort((a, b) => b.profit - a.profit),
    totals: {
      companyCash: r2(companyCash),
      toReceive: r2(toReceive),
      toPayTeam: r2([...due.values()].reduce((s, v) => s + v, 0)),
    },
    dueByPerson: [...due.entries()].map(([profileId, v]) => ({ profileId, due: r2(v) })).sort((a, b) => b.due - a.due),
  };
}

/* ---------------- Meus ganhos ---------------- */

export interface MyEarning {
  job_id: string;
  title: string;
  status: string;
  my_days: number;
  total_days: number;
  share: number;
  share_full: number;
  paid: number;
  last_day: string | null;
}

export async function loadMyEarnings(): Promise<MyEarning[]> {
  const { data, error } = await supabase.rpc('my_earnings');
  if (error) {
    if (/my_earnings|function|schema cache/i.test(error.message)) throw new Error('FALTA_SQL');
    throw new Error(error.message);
  }
  return (data || []).map((x: MyEarning) => ({
    ...x,
    share: Number(x.share),
    share_full: Number(x.share_full),
    paid: Number(x.paid),
  }));
}
