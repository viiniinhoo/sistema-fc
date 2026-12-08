// Mensagens-padrão para o grupo do WhatsApp (decididas em 08/12/2026).
// Regra: o título em negrito começa sempre com "Obra <nome>", para achar fácil no grupo.
// O texto abre num painel editável antes de enviar.

import { formatBRL, firstName } from './format';
import type { SplitResult } from './profitSplit';

const MAX_TITLE = 36;
// "Rafael - Adequação do Padrão…" vira "Obra Rafael": só a parte antes do " - "
export const jobLabel = (title: string) => {
  const t = (title.split(' - ')[0] || title).trim();
  return `Obra ${t.length > MAX_TITLE ? t.slice(0, MAX_TITLE - 1).trim() + '…' : t}`;
};

const ddmm = (iso: string) => {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
};
const weekday = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const w = new Date(y, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '');
  return w.charAt(0).toUpperCase() + w.slice(1);
};
const names = (list: string[]) => list.map(n => firstName(n) || n).join(', ');

/* 1. Presença do dia */
export function dayMessage(o: {
  title: string;
  date: string;
  people: string[];
  expenses?: { description: string; amount: number }[] | null;
}) {
  const lines = [`📍 *${jobLabel(o.title)}*`, `📅 ${weekday(o.date)}, ${ddmm(o.date)}`, ''];
  lines.push(o.people.length ? `👷 Na obra: ${names(o.people)}` : '👷 Ninguém na obra');
  const isToday = o.date === new Date().toLocaleDateString('sv-SE');
  lines.push(isToday ? '🔧 Feito hoje: ' : '🔧 Feito no dia: ');
  if (o.expenses?.length) {
    const total = o.expenses.reduce((s, e) => s + e.amount, 0);
    const what = o.expenses.map(e => e.description).filter(Boolean).join(', ');
    lines.push(`🛒 Gasto do dia: ${formatBRL(total)}${what ? ` – ${what}` : ''}`);
  }
  return lines.join('\n');
}

/* 2. Atualização da obra */
export function updateMessage(o: {
  title: string;
  date: string;
  status: string;
  workDays: number;
  personDays: number;
  perPerson: { name: string; days: number }[];
  money?: { contract: number; received: number; expenses: number } | null;
}) {
  const lines = [`🏗️ *${jobLabel(o.title)} – Atualização ${ddmm(o.date)}*`, `Situação: ${o.status}`, ''];
  lines.push(`📆 ${o.workDays} ${o.workDays === 1 ? 'dia' : 'dias'} de obra · ${o.personDays} ${o.personDays === 1 ? 'diária' : 'diárias'}`);
  if (o.perPerson.length) lines.push(`👷 ${o.perPerson.map(p => `${firstName(p.name) || p.name} ${p.days}`).join(' · ')}`);
  if (o.money) {
    const { contract, received, expenses } = o.money;
    lines.push('');
    if (contract > 0) lines.push(`💰 Contratado: ${formatBRL(contract)}`);
    lines.push(`✅ Recebido: ${formatBRL(received)}`);
    if (contract > 0) lines.push(`⏳ Falta receber: ${formatBRL(Math.max(0, contract - received))}`);
    lines.push(`🧾 Gastos: ${formatBRL(expenses)}`);
    lines.push(`📈 Lucro até agora: ${formatBRL(received - expenses)}`);
  }
  return lines.join('\n');
}

/* 3. Recebimento do cliente */
export function receiptMessage(o: {
  title: string;
  amount: number;
  method: string | null;
  date: string;
  totalReceived: number;
  contract: number;
}) {
  const lines = [
    `💵 *${jobLabel(o.title)} – Recebido*`,
    `${formatBRL(o.amount)}${o.method ? ` em ${o.method.toLowerCase()}` : ''} (${ddmm(o.date)})`,
    '',
  ];
  if (o.contract > 0) {
    lines.push(`Total recebido: ${formatBRL(o.totalReceived)} de ${formatBRL(o.contract)}`);
    const left = Math.max(0, Math.round((o.contract - o.totalReceived) * 100) / 100);
    lines.push(left > 0 ? `Falta: ${formatBRL(left)}` : '🎉 Obra quitada!');
  } else {
    lines.push(`Total recebido: ${formatBRL(o.totalReceived)}`);
  }
  return lines.join('\n');
}

/* 4. Gasto da obra */
export function expenseMessage(o: {
  title: string;
  amount: number;
  description: string;
  category: string | null;
  date: string;
  paidBy: string | null;
  totalExpenses: number;
}) {
  const what = o.description || o.category || 'Gasto';
  return [
    `🧾 *${jobLabel(o.title)} – Gasto*`,
    `${formatBRL(o.amount)} – ${what} (${ddmm(o.date)})`,
    `Pago por: ${o.paidBy ? firstName(o.paidBy) || o.paidBy : 'caixa da empresa'}`,
    '',
    `Total de gastos da obra: ${formatBRL(o.totalExpenses)}`,
  ].join('\n');
}

/* 5. Divisão e pagamento da equipe */
export function divisionMessage(o: { title: string; pct: number; split: SplitResult; nameOf: (id: string) => string; withPaid: boolean }) {
  const { split } = o;
  const pctLabel = String(o.pct).replace('.', ',');
  const lines = [`💸 *${jobLabel(o.title)} – Divisão${o.withPaid ? "" : " (se receber tudo)"}*`, `Lucro: ${formatBRL(split.profit)}`];
  if (split.profit <= 0) {
    lines.push('Ainda sem lucro para dividir.');
    return lines.join('\n');
  }
  lines.push(`Caixa LVC (${pctLabel}%): ${formatBRL(split.company)}`);
  lines.push(`Equipe: ${formatBRL(split.team)}${split.totalDays && split.team > 0 ? ` · ${formatBRL(split.team / split.totalDays)} por diária` : ''}`);
  if (split.shares.length) {
    lines.push('');
    split.shares.forEach(s => {
      const n = firstName(o.nameOf(s.profileId)) || o.nameOf(s.profileId);
      const base = `${n} – ${s.days} ${s.days === 1 ? 'dia' : 'dias'} – ${formatBRL(s.share)}`;
      lines.push(o.withPaid && s.share > 0 ? `${base} – ${s.due > 0 ? `falta ${formatBRL(s.due)}` : 'quitado ✅'}` : base);
    });
  } else if (split.noDays) {
    lines.push('', 'Nenhum dia marcado ainda.');
  }
  return lines.join('\n');
}

/* ---------- Históricos completos (um botão em cada aba) ---------- */

const shortDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
};
const byDateAsc = <T>(xs: T[], key: (x: T) => string) => [...xs].sort((a, b) => key(a).localeCompare(key(b)));
const fn = (n: string) => firstName(n) || n;

/* 6. Histórico de dias */
export function daysHistoryMessage(o: { title: string; days: { date: string; people: string[] }[] }) {
  const days = byDateAsc(o.days, d => d.date).filter(d => d.people.length);
  const personDays = days.reduce((s, d) => s + d.people.length, 0);
  const lines = [`📆 *${jobLabel(o.title)} – Dias trabalhados*`];
  if (!days.length) return [...lines, 'Nenhum dia marcado ainda.'].join('\n');
  lines.push(`${days.length} ${days.length === 1 ? 'dia' : 'dias'} de obra · ${personDays} ${personDays === 1 ? 'diária' : 'diárias'}`, '');
  days.forEach(d => lines.push(`${ddmm(d.date)} (${shortDay(d.date)}) – ${names(d.people)}`));
  const count = new Map<string, number>();
  days.forEach(d => d.people.forEach(n => count.set(fn(n), (count.get(fn(n)) || 0) + 1)));
  lines.push('', `👷 Por pessoa: ${[...count.entries()].sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n} ${c}`).join(' · ')}`);
  return lines.join('\n');
}

/* 7. Histórico de gastos */
export function expensesHistoryMessage(o: {
  title: string;
  date: string;
  expenses: { date: string; description: string; category: string | null; amount: number; paidBy: string | null }[];
}) {
  const lines = [`🧾 *${jobLabel(o.title)} – Gastos até ${ddmm(o.date)}*`];
  if (!o.expenses.length) return [...lines, 'Nenhum gasto lançado.'].join('\n');
  lines.push('');
  byDateAsc(o.expenses, e => e.date).forEach(e =>
    lines.push(`${ddmm(e.date)} – ${e.description || e.category || 'Gasto'} – ${formatBRL(e.amount)}${e.paidBy ? ` (pago por ${fn(e.paidBy)})` : ''}`)
  );
  const cat = new Map<string, number>();
  o.expenses.forEach(e => cat.set(e.category || 'Sem categoria', (cat.get(e.category || 'Sem categoria') || 0) + e.amount));
  if (cat.size > 1) {
    lines.push('', 'Por categoria:');
    [...cat.entries()].sort((a, b) => b[1] - a[1]).forEach(([k, v]) => lines.push(`• ${k}: ${formatBRL(v)}`));
  }
  const reimb = new Map<string, number>();
  o.expenses.forEach(e => e.paidBy && reimb.set(fn(e.paidBy), (reimb.get(fn(e.paidBy)) || 0) + e.amount));
  if (reimb.size) lines.push('', `↩️ Pago do próprio bolso: ${[...reimb.entries()].map(([n, v]) => `${n} ${formatBRL(v)}`).join(' · ')}`);
  lines.push('', `*Total de gastos: ${formatBRL(o.expenses.reduce((s, e) => s + e.amount, 0))}*`);
  return lines.join('\n');
}

/* 8. Histórico de recebimentos */
export function receiptsHistoryMessage(o: {
  title: string;
  date: string;
  contract: number;
  receipts: { date: string; amount: number; method: string | null; notes: string | null }[];
}) {
  const lines = [`💵 *${jobLabel(o.title)} – Recebimentos até ${ddmm(o.date)}*`];
  const total = Math.round(o.receipts.reduce((s, r) => s + r.amount, 0) * 100) / 100;
  if (o.receipts.length) {
    lines.push('');
    byDateAsc(o.receipts, r => r.date).forEach(r =>
      lines.push(`${ddmm(r.date)} – ${formatBRL(r.amount)}${r.method ? ` – ${r.method.toLowerCase()}` : ''}${r.notes ? ` (${r.notes})` : ''}`)
    );
  } else {
    lines.push('Nada recebido ainda.');
  }
  lines.push('');
  if (o.contract > 0) {
    const left = Math.max(0, Math.round((o.contract - total) * 100) / 100);
    lines.push(`*Recebido: ${formatBRL(total)} de ${formatBRL(o.contract)} (${Math.min(100, Math.round((total / o.contract) * 100))}%)*`);
    lines.push(left > 0 ? `⏳ Falta receber: ${formatBRL(left)}` : '🎉 Obra quitada!');
  } else {
    lines.push(`*Total recebido: ${formatBRL(total)}*`);
  }
  return lines.join('\n');
}

/* 9. Histórico de pagamentos à equipe */
export function paymentsHistoryMessage(o: {
  title: string;
  date: string;
  payments: { date: string; name: string; amount: number; notes: string | null }[];
  due: { name: string; due: number }[];
}) {
  const lines = [`🤝 *${jobLabel(o.title)} – Pagamentos à equipe até ${ddmm(o.date)}*`];
  if (o.payments.length) {
    lines.push('');
    byDateAsc(o.payments, p => p.date).forEach(p => lines.push(`${ddmm(p.date)} – ${fn(p.name)} – ${formatBRL(p.amount)}${p.notes ? ` (${p.notes})` : ''}`));
    lines.push('', `*Total pago: ${formatBRL(o.payments.reduce((s, p) => s + p.amount, 0))}*`);
  } else {
    lines.push('Nenhum pagamento feito ainda.');
  }
  const owed = o.due.filter(d => d.due > 0);
  if (owed.length) lines.push(`⏳ Falta pagar: ${owed.map(d => `${fn(d.name)} ${formatBRL(d.due)}`).join(' · ')}`);
  else if (o.payments.length) lines.push('✅ Equipe toda paga.');
  return lines.join('\n');
}
