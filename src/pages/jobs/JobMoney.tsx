import { useEffect, useState } from 'react';
import { Plus, Save, Trash2, Receipt as ReceiptIcon, ShoppingCart } from 'lucide-react';
import type { Profile } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/UIContext';
import { formatBRL } from '../../lib/format';
import { listCategories, type ExpenseCategory } from '../../services/membersService';
import {
  deleteExpense,
  deleteReceipt,
  isoToBR,
  saveExpense,
  saveReceipt,
  todayISO,
  type Expense,
  type Receipt,
} from '../../services/jobsService';
import { MoneyInput } from '../../components/MoneyInput';
import { useWhatsAppShare, WhatsAppButton } from '../../components/WhatsAppShare';
import { expenseMessage, expensesHistoryMessage, receiptMessage, receiptsHistoryMessage } from '../../lib/whatsappMessages';
import { Button, Card, EmptyState, Field, Sheet, useConfirm } from '../../components/ui';
import { cx, inputClass } from '../../components/ui/styles';

/* ======================= Gastos ======================= */

export function JobExpenses({
  jobId,
  jobTitle,
  expenses,
  members,
  canAdd,
  onChanged,
}: {
  jobId: string;
  jobTitle: string;
  expenses: Expense[];
  members: Profile[];
  canAdd: boolean;
  onChanged: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<Expense | 'new' | null>(null);
  const [share, shareElement] = useWhatsAppShare();
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const shareExpense = (e: Expense) => {
    setEditing(null);
    share(
      expenseMessage({
        title: jobTitle,
        amount: e.amount,
        description: e.description,
        category: e.expense_categories?.name || null,
        date: e.expense_date,
        paidBy: e.paid_by ? members.find(m => m.id === e.paid_by)?.name || null : null,
        totalExpenses: total,
      })
    );
  };

  // total por categoria
  const byCat = new Map<string, number>();
  expenses.forEach(e => {
    const k = e.expense_categories?.name || 'Sem categoria';
    byCat.set(k, (byCat.get(k) || 0) + e.amount);
  });

  return (
    <>
      <Card className="p-4 mb-4">
        <p className="text-sm text-muted">Total de gastos</p>
        <p className="text-2xl font-bold text-expense num">{formatBRL(total)}</p>
        {byCat.size > 0 && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm">
            {[...byCat.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([k, v]) => (
                <span key={k} className="text-muted">
                  {k}: <strong className="text-ink num font-semibold">{formatBRL(v)}</strong>
                </span>
              ))}
          </div>
        )}
      </Card>

      {expenses.length > 0 && (
        <div className="mb-3">
          <WhatsAppButton
            size="md"
            label="Enviar todos os gastos"
            onClick={() =>
              share(
                expensesHistoryMessage({
                  title: jobTitle,
                  date: todayISO(),
                  expenses: expenses.map(e => ({
                    date: e.expense_date,
                    description: e.description,
                    category: e.expense_categories?.name || null,
                    amount: e.amount,
                    paidBy: e.paid_by ? members.find(m => m.id === e.paid_by)?.name || null : null,
                  })),
                })
              )
            }
          />
        </div>
      )}

      {canAdd && (
        <Button onClick={() => setEditing('new')} className="mb-4">
          <Plus size={20} /> Lançar gasto
        </Button>
      )}

      {expenses.length === 0 ? (
        <EmptyState icon={<ShoppingCart size={24} />} title="Nenhum gasto lançado" text="Material, combustível, alimentação… tudo o que sai do lucro." />
      ) : (
        <Card className="divide-y divide-line">
          {expenses.map(e => (
            <button
              key={e.id}
              type="button"
              disabled={!canAdd}
              onClick={() => setEditing(e)}
              className="w-full flex items-center gap-3 p-3.5 text-left active:bg-surface-2"
            >
              <span className="flex-1 min-w-0">
                <span className="block text-base font-medium text-ink truncate">{e.description || e.expense_categories?.name || 'Gasto'}</span>
                <span className="block text-sm text-muted truncate">
                  {isoToBR(e.expense_date)} · {e.expense_categories?.name || 'Sem categoria'}
                  {e.paid_by && ` · pago por ${members.find(m => m.id === e.paid_by)?.name || '—'}`}
                </span>
              </span>
              <span className="num text-base font-semibold text-expense whitespace-nowrap">{formatBRL(e.amount)}</span>
            </button>
          ))}
        </Card>
      )}

      <ExpenseSheet jobId={jobId} editing={editing} onClose={() => setEditing(null)} members={members} onSaved={onChanged} onShare={shareExpense} />
      {shareElement}
    </>
  );
}

function ExpenseSheet({
  jobId,
  editing,
  onClose,
  members,
  onSaved,
  onShare,
}: {
  jobId: string;
  editing: Expense | 'new' | null;
  onClose: () => void;
  members: Profile[];
  onSaved: () => Promise<void>;
  onShare: (e: Expense) => void;
}) {
  const showToast = useToast();
  const [confirm, confirmElement] = useConfirm();
  const [cats, setCats] = useState<ExpenseCategory[]>([]);
  const [date, setDate] = useState(todayISO());
  const [catId, setCatId] = useState<string | null>(null);
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState(0);
  const [paidBy, setPaidBy] = useState<string>('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listCategories().then(setCats).catch(() => setCats([]));
  }, []);

  useEffect(() => {
    if (!editing) return;
    const e = editing === 'new' ? null : editing;
    setDate(e?.expense_date || todayISO());
    setCatId(e?.category_id || null);
    setDesc(e?.description || '');
    setAmount(e?.amount || 0);
    setPaidBy(e?.paid_by || '');
  }, [editing]);

  const save = async () => {
    if (amount <= 0) return showToast('Escreva o valor do gasto.', 'info');
    setSaving(true);
    try {
      await saveExpense(
        { job_id: jobId, expense_date: date, category_id: catId, description: desc.trim(), amount, paid_by: paidBy || null },
        editing && editing !== 'new' ? editing.id : undefined
      );
      await onSaved();
      showToast('Gasto salvo.', 'success');
      onClose();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!editing || editing === 'new') return;
    if (!(await confirm({ title: 'Excluir este gasto?', text: `${formatBRL(editing.amount)} · ${isoToBR(editing.expense_date)}`, confirmLabel: 'Excluir' }))) return;
    try {
      await deleteExpense(editing.id);
      await onSaved();
      showToast('Gasto excluído.', 'success');
      onClose();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const visibleCats = cats.filter(c => c.active || c.id === catId);

  return (
    <>
      <Sheet
        open={!!editing}
        onClose={onClose}
        title={editing === 'new' ? 'Lançar gasto' : 'Editar gasto'}
        footer={
          <Button onClick={save} disabled={saving}>
            <Save size={20} /> {saving ? 'Salvando…' : 'Salvar gasto'}
          </Button>
        }
      >
        <div className="space-y-3 pb-2">
          <Field label="Valor">
            <MoneyInput value={amount} onChange={setAmount} autoFocus={editing === 'new'} />
          </Field>
          <div>
            <p className="text-sm font-medium text-muted mb-1.5 ml-1">Categoria</p>
            <div className="flex flex-wrap gap-2">
              {visibleCats.map(c => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCatId(catId === c.id ? null : c.id)}
                  className={cx(
                    'h-11 px-4 rounded-xl text-sm font-semibold transition active:scale-95',
                    catId === c.id ? 'bg-primary text-white' : 'bg-surface-2 text-ink'
                  )}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
          <Field label="Descrição (opcional)">
            <input value={desc} onChange={e => setDesc(e.target.value)} className={inputClass} placeholder="Ex.: 3 rolos de cabo 2,5 mm" />
          </Field>
          <Field label="Data">
            <input type="date" value={date} onChange={e => setDate(e.target.value || todayISO())} className={inputClass} />
          </Field>
          <Field label="Quem pagou" hint="Se alguém pagou do próprio bolso, marque para lembrar do reembolso.">
            <select value={paidBy} onChange={e => setPaidBy(e.target.value)} className={inputClass}>
              <option value="">Caixa da empresa</option>
              {members
                .filter(m => m.active || m.id === paidBy)
                .map(m => (
                  <option key={m.id} value={m.id}>
                    {m.name || m.email}
                  </option>
                ))}
            </select>
          </Field>
          {editing && editing !== 'new' && <WhatsAppButton onClick={() => onShare(editing)} label="Avisar o grupo no WhatsApp" />}
          {editing && editing !== 'new' && (
            <Button variant="dangerSoft" onClick={remove}>
              <Trash2 size={20} /> Excluir gasto
            </Button>
          )}
        </div>
      </Sheet>
      {confirmElement}
    </>
  );
}

/* ======================= Recebimentos ======================= */

const METHODS = ['Pix', 'Dinheiro', 'Transferência', 'Cartão', 'Boleto'];

export function JobReceipts({
  jobId,
  jobTitle,
  receipts,
  contractValue,
  onChanged,
}: {
  jobId: string;
  jobTitle: string;
  receipts: Receipt[];
  contractValue: number;
  onChanged: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<Receipt | 'new' | null>(null);
  const [share, shareElement] = useWhatsAppShare();
  const total = receipts.reduce((s, r) => s + r.amount, 0);
  const shareReceipt = (r: Receipt) => {
    setEditing(null);
    share(
      receiptMessage({ title: jobTitle, amount: r.amount, method: r.method, date: r.receipt_date, totalReceived: total, contract: contractValue })
    );
  };
  const missing = Math.max(0, Math.round((contractValue - total) * 100) / 100);
  const pct = contractValue > 0 ? Math.min(100, (total / contractValue) * 100) : 0;

  return (
    <>
      <Card className="p-4 mb-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-sm text-muted">Recebido</p>
            <p className="text-2xl font-bold text-income num">{formatBRL(total)}</p>
          </div>
          {contractValue > 0 && (
            <div className="text-right">
              <p className="text-sm text-muted">Falta receber</p>
              <p className={cx('text-lg font-semibold num', missing > 0 ? 'text-warn' : 'text-income')}>{formatBRL(missing)}</p>
            </div>
          )}
        </div>
        {contractValue > 0 && (
          <>
            <div className="h-2.5 rounded-full bg-surface-2 mt-3 overflow-hidden">
              <div className="h-full rounded-full bg-income" style={{ width: `${pct}%` }} />
            </div>
            <p className="text-xs text-muted mt-1.5">
              {Math.round(pct)}% de {formatBRL(contractValue)} contratado
            </p>
          </>
        )}
      </Card>

      {receipts.length > 0 && (
        <div className="mb-3">
          <WhatsAppButton
            size="md"
            label="Enviar todos os recebimentos"
            onClick={() =>
              share(
                receiptsHistoryMessage({
                  title: jobTitle,
                  date: todayISO(),
                  contract: contractValue,
                  receipts: receipts.map(r => ({ date: r.receipt_date, amount: r.amount, method: r.method, notes: r.notes })),
                })
              )
            }
          />
        </div>
      )}

      <Button onClick={() => setEditing('new')} className="mb-4">
        <Plus size={20} /> Registrar recebimento
      </Button>

      {receipts.length === 0 ? (
        <EmptyState icon={<ReceiptIcon size={24} />} title="Nada recebido ainda" text="Registre cada pagamento do cliente (sinal, parcelas, final)." />
      ) : (
        <Card className="divide-y divide-line">
          {receipts.map(r => (
            <button key={r.id} type="button" onClick={() => setEditing(r)} className="w-full flex items-center gap-3 p-3.5 text-left active:bg-surface-2">
              <span className="flex-1 min-w-0">
                <span className="block text-base font-medium text-ink truncate">{r.method || 'Recebimento'}</span>
                <span className="block text-sm text-muted truncate">
                  {isoToBR(r.receipt_date)}
                  {r.notes && ` · ${r.notes}`}
                </span>
              </span>
              <span className="num text-base font-semibold text-income whitespace-nowrap">{formatBRL(r.amount)}</span>
            </button>
          ))}
        </Card>
      )}

      <ReceiptSheet jobId={jobId} editing={editing} missing={missing} onClose={() => setEditing(null)} onSaved={onChanged} onShare={shareReceipt} />
      {shareElement}
    </>
  );
}

function ReceiptSheet({
  jobId,
  editing,
  missing,
  onClose,
  onSaved,
  onShare,
}: {
  jobId: string;
  editing: Receipt | 'new' | null;
  missing: number;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onShare: (r: Receipt) => void;
}) {
  const showToast = useToast();
  const [confirm, confirmElement] = useConfirm();
  const [date, setDate] = useState(todayISO());
  const [amount, setAmount] = useState(0);
  const [method, setMethod] = useState<string>('Pix');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing) return;
    const r = editing === 'new' ? null : editing;
    setDate(r?.receipt_date || todayISO());
    setAmount(r?.amount || 0);
    setMethod(r?.method || 'Pix');
    setNotes(r?.notes || '');
  }, [editing]);

  const save = async () => {
    if (amount <= 0) return showToast('Escreva o valor recebido.', 'info');
    setSaving(true);
    try {
      await saveReceipt(
        { job_id: jobId, receipt_date: date, amount, method: method || null, notes: notes.trim() || null },
        editing && editing !== 'new' ? editing.id : undefined
      );
      await onSaved();
      showToast('Recebimento salvo.', 'success');
      onClose();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!editing || editing === 'new') return;
    if (!(await confirm({ title: 'Excluir este recebimento?', text: `${formatBRL(editing.amount)} · ${isoToBR(editing.receipt_date)}`, confirmLabel: 'Excluir' }))) return;
    try {
      await deleteReceipt(editing.id);
      await onSaved();
      showToast('Recebimento excluído.', 'success');
      onClose();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  return (
    <>
      <Sheet
        open={!!editing}
        onClose={onClose}
        title={editing === 'new' ? 'Registrar recebimento' : 'Editar recebimento'}
        footer={
          <Button onClick={save} disabled={saving}>
            <Save size={20} /> {saving ? 'Salvando…' : 'Salvar recebimento'}
          </Button>
        }
      >
        <div className="space-y-3 pb-2">
          <Field label="Valor recebido">
            <MoneyInput value={amount} onChange={setAmount} autoFocus={editing === 'new'} />
          </Field>
          {editing === 'new' && missing > 0 && amount !== missing && (
            <button type="button" onClick={() => setAmount(missing)} className="text-sm font-semibold text-accent h-9 px-1">
              Usar o que falta: {formatBRL(missing)}
            </button>
          )}
          <div>
            <p className="text-sm font-medium text-muted mb-1.5 ml-1">Forma</p>
            <div className="flex flex-wrap gap-2">
              {METHODS.map(m => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={cx('h-11 px-4 rounded-xl text-sm font-semibold transition active:scale-95', method === m ? 'bg-primary text-white' : 'bg-surface-2 text-ink')}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          <Field label="Data">
            <input type="date" value={date} onChange={e => setDate(e.target.value || todayISO())} className={inputClass} />
          </Field>
          <Field label="Observação (opcional)">
            <input value={notes} onChange={e => setNotes(e.target.value)} className={inputClass} placeholder="Ex.: sinal de 50%" />
          </Field>
          {editing && editing !== 'new' && <WhatsAppButton onClick={() => onShare(editing)} label="Avisar o grupo no WhatsApp" />}
          {editing && editing !== 'new' && (
            <Button variant="dangerSoft" onClick={remove}>
              <Trash2 size={20} /> Excluir recebimento
            </Button>
          )}
        </div>
      </Sheet>
      {confirmElement}
    </>
  );
}
