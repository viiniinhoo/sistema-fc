import { supabase } from '../lib/supabase';

// Obras, dias trabalhados, gastos, recebimentos e pagamentos aos membros.
// O que cada pessoa consegue ler/gravar é decidido pelas regras do banco (03_acesso.sql):
// se a pessoa não tem a permissão, a consulta volta vazia ou dá erro, e a tela esconde a parte.

export type JobStatus = 'a_iniciar' | 'em_andamento' | 'concluida' | 'cancelada';

export const JOB_STATUS: { value: JobStatus; label: string; tone: 'primary' | 'warn' | 'income' | 'neutral' }[] = [
  { value: 'a_iniciar', label: 'A iniciar', tone: 'primary' },
  { value: 'em_andamento', label: 'Em andamento', tone: 'warn' },
  { value: 'concluida', label: 'Concluída', tone: 'income' },
  { value: 'cancelada', label: 'Cancelada', tone: 'neutral' },
];
export const statusInfo = (s: string) => JOB_STATUS.find(x => x.value === s) || JOB_STATUS[0];

export interface Job {
  id: string;
  title: string;
  client_id: string | null;
  proposal_id: string | null;
  address: string | null;
  status: JobStatus;
  contract_value: number;
  company_pct: number | null; // nulo = padrão da empresa
  start_date: string | null;
  end_date: string | null;
  notes: string | null;
  created_at: string;
  clients?: { name: string; phone: string | null } | null;
}

export interface JobListItem extends Job {
  days: number; // dias com alguém trabalhando
  personDays: number; // soma de dias de todas as pessoas
  lastDay: string | null;
}

export interface Attendance {
  id: string;
  job_id: string;
  work_date: string;
  profile_id: string;
}

export interface Expense {
  id: string;
  job_id: string;
  expense_date: string;
  category_id: string | null;
  description: string;
  amount: number;
  paid_by: string | null;
  expense_categories?: { name: string } | null;
}

export interface Receipt {
  id: string;
  job_id: string;
  receipt_date: string;
  amount: number;
  method: string | null;
  notes: string | null;
}

export interface MemberPayment {
  id: string;
  job_id: string;
  profile_id: string;
  amount: number;
  payment_date: string;
  notes: string | null;
}

const num = <T extends { amount: number }>(rows: T[] | null) => (rows || []).map(r => ({ ...r, amount: Number(r.amount) }));
const jobNum = (j: Job): Job => ({ ...j, contract_value: Number(j.contract_value), company_pct: j.company_pct === null ? null : Number(j.company_pct) });

function friendly(err: { message: string } | null) {
  if (!err) return;
  if (/row-level security|permission denied/i.test(err.message)) throw new Error('Você não tem permissão para isso.');
  if (/job_attendance_job_id_work_date_profile_id_key|duplicate/i.test(err.message)) throw new Error('Essa pessoa já está marcada nesse dia.');
  if (/violates foreign key.*job_attendance|violates foreign key.*member_payments/i.test(err.message))
    throw new Error('Essa obra tem dias ou pagamentos ligados a ela.');
  throw new Error(err.message);
}

/* ---------------- Obras ---------------- */

export async function listJobs(): Promise<JobListItem[]> {
  const [{ data: jobs, error }, { data: att }] = await Promise.all([
    supabase.from('jobs').select('*, clients(name, phone)').order('created_at', { ascending: false }),
    supabase.from('job_attendance').select('job_id, work_date'),
  ]);
  friendly(error);
  const byJob = new Map<string, { dates: Set<string>; personDays: number; last: string | null }>();
  (att || []).forEach(a => {
    const e = byJob.get(a.job_id) || { dates: new Set<string>(), personDays: 0, last: null };
    e.dates.add(a.work_date);
    e.personDays += 1;
    if (!e.last || a.work_date > e.last) e.last = a.work_date;
    byJob.set(a.job_id, e);
  });
  return (jobs || []).map(j => {
    const e = byJob.get(j.id);
    return { ...jobNum(j as Job), days: e?.dates.size || 0, personDays: e?.personDays || 0, lastDay: e?.last || null };
  });
}

// Obras concluídas que ainda têm valor a receber do cliente (só quem vê o financeiro)
export interface PendingReceivable {
  id: string;
  title: string;
  client: string | null;
  contract: number;
  received: number;
  due: number;
  endDate: string | null;
}

export async function listPendingReceivables(): Promise<PendingReceivable[]> {
  const [{ data: jobs, error }, { data: rec, error: recError }] = await Promise.all([
    supabase.from('jobs').select('id, title, contract_value, end_date, clients(name)').eq('status', 'concluida').gt('contract_value', 0),
    supabase.from('job_receipts').select('job_id, amount'),
  ]);
  friendly(error || recError);
  const got = new Map<string, number>();
  (rec || []).forEach(r => got.set(r.job_id, (got.get(r.job_id) || 0) + Number(r.amount)));
  return (jobs || [])
    .map(j => {
      const c = j.clients as unknown as { name: string } | { name: string }[] | null;
      const contract = Number(j.contract_value);
      const received = Math.round((got.get(j.id) || 0) * 100) / 100;
      return {
        id: j.id,
        title: j.title,
        client: (Array.isArray(c) ? c[0]?.name : c?.name) || null,
        contract,
        received,
        due: Math.max(0, Math.round((contract - received) * 100) / 100),
        endDate: j.end_date,
      };
    })
    .filter(j => j.due > 0)
    .sort((a, b) => b.due - a.due);
}

export async function getJob(id: string): Promise<Job | null> {
  const { data, error } = await supabase.from('jobs').select('*, clients(name, phone)').eq('id', id).maybeSingle();
  friendly(error);
  return data ? jobNum(data as Job) : null;
}

export type JobInput = Omit<Job, 'id' | 'created_at' | 'clients'>;

export async function saveJob(input: JobInput, id?: string): Promise<string> {
  if (id) {
    const { error } = await supabase.from('jobs').update(input).eq('id', id);
    friendly(error);
    return id;
  }
  const { data, error } = await supabase.from('jobs').insert(input).select('id').single();
  friendly(error);
  return data!.id;
}

export async function deleteJob(id: string) {
  // Dias e pagamentos seguram a obra (para não perder o histórico de ninguém sem querer):
  // apaga primeiro, depois a obra (gastos e recebimentos saem junto).
  const a = await supabase.from('job_attendance').delete().eq('job_id', id);
  friendly(a.error);
  const p = await supabase.from('member_payments').delete().eq('job_id', id);
  friendly(p.error);
  const { error } = await supabase.from('jobs').delete().eq('id', id);
  friendly(error);
}

export async function findJobByProposal(proposalId: string): Promise<string | null> {
  const { data } = await supabase.from('jobs').select('id').eq('proposal_id', proposalId).limit(1).maybeSingle();
  return data?.id || null;
}

/* ---------------- Detalhe (tudo de uma obra de uma vez) ---------------- */

export interface JobBundle {
  attendance: Attendance[];
  expenses: Expense[] | null; // null = sem permissão para ver
  receipts: Receipt[] | null;
  payments: MemberPayment[];
}

export async function getJobBundle(jobId: string, opts: { expenses: boolean; receipts: boolean }): Promise<JobBundle> {
  const [att, exp, rec, pay] = await Promise.all([
    supabase.from('job_attendance').select('id, job_id, work_date, profile_id').eq('job_id', jobId).order('work_date'),
    opts.expenses
      ? supabase.from('job_expenses').select('*, expense_categories(name)').eq('job_id', jobId).order('expense_date', { ascending: false })
      : Promise.resolve({ data: null, error: null }),
    opts.receipts
      ? supabase.from('job_receipts').select('*').eq('job_id', jobId).order('receipt_date', { ascending: false })
      : Promise.resolve({ data: null, error: null }),
    supabase.from('member_payments').select('*').eq('job_id', jobId).order('payment_date', { ascending: false }),
  ]);
  friendly(att.error);
  return {
    attendance: (att.data || []) as Attendance[],
    expenses: opts.expenses && !exp.error ? (num(exp.data as Expense[]) as Expense[]) : null,
    receipts: opts.receipts && !rec.error ? (num(rec.data as Receipt[]) as Receipt[]) : null,
    payments: num((pay.data || []) as MemberPayment[]) as MemberPayment[],
  };
}

/* ---------------- Dias ---------------- */

// Grava quem foi num dia: acrescenta quem entrou e tira quem saiu.
export async function setDayAttendance(jobId: string, date: string, current: Attendance[], profileIds: string[]) {
  const had = current.filter(a => a.work_date === date);
  const toRemove = had.filter(a => !profileIds.includes(a.profile_id)).map(a => a.id);
  const toAdd = profileIds.filter(p => !had.some(a => a.profile_id === p));
  if (toRemove.length) {
    const { error } = await supabase.from('job_attendance').delete().in('id', toRemove);
    friendly(error);
  }
  if (toAdd.length) {
    const { error } = await supabase
      .from('job_attendance')
      .insert(toAdd.map(profile_id => ({ job_id: jobId, work_date: date, profile_id })));
    friendly(error);
  }
}

/* ---------------- Gastos, recebimentos e pagamentos ---------------- */

export async function saveExpense(e: Omit<Expense, 'id' | 'expense_categories'>, id?: string) {
  const { error } = id ? await supabase.from('job_expenses').update(e).eq('id', id) : await supabase.from('job_expenses').insert(e);
  friendly(error);
}
export async function deleteExpense(id: string) {
  const { error } = await supabase.from('job_expenses').delete().eq('id', id);
  friendly(error);
}

export async function saveReceipt(r: Omit<Receipt, 'id'>, id?: string) {
  const { error } = id ? await supabase.from('job_receipts').update(r).eq('id', id) : await supabase.from('job_receipts').insert(r);
  friendly(error);
}
export async function deleteReceipt(id: string) {
  const { error } = await supabase.from('job_receipts').delete().eq('id', id);
  friendly(error);
}

export async function savePayment(p: Omit<MemberPayment, 'id'>, id?: string) {
  const { error } = id ? await supabase.from('member_payments').update(p).eq('id', id) : await supabase.from('member_payments').insert(p);
  friendly(error);
}
export async function deletePayment(id: string) {
  const { error } = await supabase.from('member_payments').delete().eq('id', id);
  friendly(error);
}

/* ---------------- Datas ---------------- */

// "2026-12-07" no fuso do aparelho (sem pular de dia por causa do UTC)
export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const isoToBR = (iso: string | null | undefined) => (iso ? iso.split('-').reverse().join('/') : '');
