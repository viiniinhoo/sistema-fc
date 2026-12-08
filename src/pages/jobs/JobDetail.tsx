import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Briefcase, CalendarDays, Check, HandCoins, LayoutList, MapPin, MessageCircle, Pencil, PieChart, Save, ShoppingCart, Trash2, Wallet } from 'lucide-react';
import { useAuth, type Profile } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/UIContext';
import { getCompanySettings } from '../../lib/company';
import { formatBRL } from '../../lib/format';
import { splitProfit } from '../../lib/profitSplit';
import { divisionMessage, paymentsHistoryMessage, updateMessage } from '../../lib/whatsappMessages';
import { useWhatsAppShare, WhatsAppButton } from '../../components/WhatsAppShare';
import { listProfiles } from '../../services/membersService';
import {
  deletePayment,
  getJob,
  getJobBundle,
  isoToBR,
  savePayment,
  statusInfo,
  todayISO,
  type Job,
  type JobBundle,
  type MemberPayment,
} from '../../services/jobsService';
import { MoneyInput } from '../../components/MoneyInput';
import { Avatar, Badge, Button, Card, EditorLoading, EmptyState, Field, Page, SectionTitle, Segmented, Sheet, TopBar, useConfirm } from '../../components/ui';
import { cx, inputClass } from '../../components/ui/styles';
import { JobDays } from './JobDays';
import { JobExpenses, JobReceipts } from './JobMoney';

type Tab = 'resumo' | 'dias' | 'gastos' | 'recebido' | 'divisao';

export default function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { can, isOwner } = useAuth();
  const showToast = useToast();
  const [params, setParams] = useSearchParams();
  const [job, setJob] = useState<Job | null | undefined>(undefined);
  const [bundle, setBundle] = useState<JobBundle | null>(null);
  const [members, setMembers] = useState<Profile[]>([]);
  const [defaultPct, setDefaultPct] = useState(20);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [share, shareElement] = useWhatsAppShare();

  const seeExpenses = can('financeiro') || can('gastos_lancar');
  const seeReceipts = can('financeiro');
  const seeSplit = can('financeiro') && can('ganhos_outros');

  const tabs = useMemo(() => {
    const t: { value: Tab; label: string; icon: React.ElementType }[] = [
      { value: 'resumo', label: 'Resumo', icon: LayoutList },
      { value: 'dias', label: 'Dias', icon: CalendarDays },
    ];
    if (seeExpenses) t.push({ value: 'gastos', label: 'Gastos', icon: ShoppingCart });
    if (seeReceipts) t.push({ value: 'recebido', label: 'Recebido', icon: Wallet });
    if (seeSplit) t.push({ value: 'divisao', label: 'Divisão', icon: PieChart });
    return t;
  }, [seeExpenses, seeReceipts, seeSplit]);

  const tab = (tabs.find(t => t.value === params.get('aba'))?.value || 'resumo') as Tab;
  const setTab = (t: Tab) => setParams(t === 'resumo' ? {} : { aba: t }, { replace: true });

  const reload = useCallback(async () => {
    if (!id) return;
    const b = await getJobBundle(id, { expenses: seeExpenses, receipts: seeReceipts });
    setBundle(b);
  }, [id, seeExpenses, seeReceipts]);

  useEffect(() => {
    if (!id) return;
    getJob(id)
      .then(setJob)
      .catch(() => setJob(null));
    reload().catch(err => showToast(err.message, 'error'));
    listProfiles().then(setMembers).catch(() => setMembers([]));
    getCompanySettings().then(c => c && setDefaultPct(c.company_pct));
  }, [id, reload, showToast]);

  if (job === undefined || !bundle) return <EditorLoading title="Obra" />;
  if (!job) {
    return (
      <>
        <TopBar title="Obra" back="/obras" />
        <Page>
          <EmptyState title="Obra não encontrada" text="Ela pode ter sido excluída, ou você não tem acesso às obras." />
        </Page>
      </>
    );
  }

  const st = statusInfo(job.status);
  const pct = job.company_pct ?? defaultPct;
  const totalExpenses = bundle.expenses?.reduce((s, e) => s + e.amount, 0) ?? 0;
  const totalReceived = bundle.receipts?.reduce((s, r) => s + r.amount, 0) ?? 0;
  const workDays = new Set(bundle.attendance.map(a => a.work_date)).size;
  const phone = job.clients?.phone?.replace(/\D/g, '');

  return (
    <>
      <TopBar
        title={job.title}
        subtitle={job.clients?.name || undefined}
        back="/obras"
        right={
          can('obras_editar') ? (
            <button
              type="button"
              onClick={() => navigate(`/obra/${job.id}/editar`)}
              className="h-11 px-3 rounded-full flex items-center gap-1.5 text-accent font-semibold active:opacity-60"
            >
              <Pencil size={18} /> Editar
            </button>
          ) : undefined
        }
      />
      <Page wide>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Badge tone={st.tone}>{st.label}</Badge>
          {job.start_date && (
            <span className="text-sm text-muted">
              {isoToBR(job.start_date)}
              {job.end_date ? ` até ${isoToBR(job.end_date)}` : ''}
            </span>
          )}
        </div>

        {(job.address || phone) && (
          <div className="flex gap-2 mb-4">
            {job.address && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.address)}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 min-w-0 h-12 px-3 rounded-2xl bg-surface border border-line flex items-center gap-2 text-sm text-ink active:scale-[0.98]"
              >
                <MapPin size={18} className="text-accent shrink-0" /> <span className="truncate">{job.address}</span>
              </a>
            )}
            {phone && (
              <a
                href={`https://wa.me/55${phone}`}
                target="_blank"
                rel="noreferrer"
                className="h-12 px-4 rounded-2xl bg-income-soft text-income font-semibold flex items-center gap-1.5 text-sm shrink-0 active:scale-[0.98]"
              >
                <MessageCircle size={18} /> Cliente
              </a>
            )}
          </div>
        )}

        {/* Abas: ícone + nome, todas visíveis mesmo no celular */}
        <div className="mb-4 flex bg-surface-2 rounded-2xl p-1 gap-1" role="tablist">
          {tabs.map(t => {
            const active = t.value === tab;
            return (
              <button
                key={t.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.value)}
                className={cx(
                  'flex-1 min-w-0 h-14 rounded-xl flex flex-col items-center justify-center gap-0.5 transition',
                  active ? 'bg-surface text-accent shadow-sm' : 'text-muted'
                )}
              >
                <t.icon size={20} />
                <span className={cx('text-xs truncate max-w-full px-0.5', active ? 'font-semibold' : 'font-medium')}>{t.label}</span>
              </button>
            );
          })}
        </div>

        {tab === 'resumo' && (
          <Summary
            job={job}
            workDays={workDays}
            personDays={bundle.attendance.length}
            people={new Set(bundle.attendance.map(a => a.profile_id)).size}
            totalExpenses={seeExpenses ? totalExpenses : null}
            totalReceived={seeReceipts ? totalReceived : null}
            pct={pct}
            canMark={can('dias_marcar')}
            onMarkToday={() => {
              setTab('dias');
              setOpenDay(todayISO());
            }}
            onOpenProposal={job.proposal_id ? () => navigate(`/proposta/${job.proposal_id}`) : undefined}
            onReceive={seeReceipts ? () => setTab('recebido') : undefined}
            onShare={() => {
              const count = new Map<string, number>();
              bundle.attendance.forEach(a => count.set(a.profile_id, (count.get(a.profile_id) || 0) + 1));
              share(
                updateMessage({
                  title: job.title,
                  date: todayISO(),
                  status: st.label,
                  workDays,
                  personDays: bundle.attendance.length,
                  perPerson: [...count.entries()]
                    .sort((a, b) => b[1] - a[1])
                    .map(([pid, days]) => ({ name: members.find(m => m.id === pid)?.name || 'Ex-membro', days })),
                  money:
                    seeReceipts && seeExpenses ? { contract: job.contract_value, received: totalReceived, expenses: totalExpenses } : null,
                })
              );
            }}
          />
        )}

        {tab === 'dias' && (
          <JobDays
            jobId={job.id}
            jobTitle={job.title}
            expenses={bundle.expenses}
            attendance={bundle.attendance}
            members={members}
            canMark={can('dias_marcar')}
            onChanged={reload}
            openDay={openDay}
            setOpenDay={setOpenDay}
          />
        )}

        {tab === 'gastos' && bundle.expenses && (
          <JobExpenses jobId={job.id} jobTitle={job.title} expenses={bundle.expenses} members={members} canAdd={can('gastos_lancar')} onChanged={reload} />
        )}

        {tab === 'recebido' && bundle.receipts && (
          <JobReceipts jobId={job.id} jobTitle={job.title} receipts={bundle.receipts} contractValue={job.contract_value} onChanged={reload} />
        )}

        {tab === 'divisao' && bundle.receipts && bundle.expenses && (
          <Division
            job={job}
            bundle={bundle}
            members={members}
            pct={pct}
            customPct={job.company_pct !== null}
            canPay={isOwner}
            onChanged={reload}
            onShare={share}
          />
        )}
        {shareElement}
      </Page>
    </>
  );
}

/* ======================= Resumo ======================= */

function Summary({
  job,
  workDays,
  personDays,
  people,
  totalExpenses,
  totalReceived,
  pct,
  canMark,
  onMarkToday,
  onOpenProposal,
  onShare,
  onReceive,
}: {
  job: Job;
  workDays: number;
  personDays: number;
  people: number;
  totalExpenses: number | null;
  totalReceived: number | null;
  pct: number;
  canMark: boolean;
  onMarkToday: () => void;
  onOpenProposal?: () => void;
  onShare: () => void;
  onReceive?: () => void;
}) {
  const profit = totalReceived !== null && totalExpenses !== null ? totalReceived - totalExpenses : null;
  const missing = totalReceived !== null && job.contract_value > 0 ? Math.max(0, Math.round((job.contract_value - totalReceived) * 100) / 100) : 0;
  return (
    <div className="space-y-4">
      {job.status === 'concluida' && missing > 0 && (
        <Card className="p-4 bg-warn-soft! border-warn-line!">
          <div className="flex gap-3">
            <AlertTriangle size={22} className="text-warn shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-base font-semibold text-ink">Obra concluída, mas falta receber</p>
              <p className="text-sm text-ink mt-0.5">
                {job.clients?.name || 'O cliente'} ainda deve <strong className="num text-warn">{formatBRL(missing)}</strong> de {formatBRL(job.contract_value)}.
              </p>
            </div>
          </div>
          {onReceive && (
            <Button variant="outline" size="md" onClick={onReceive} className="mt-3">
              <Wallet size={18} /> Lançar recebimento
            </Button>
          )}
        </Card>
      )}

      <div className="grid grid-cols-3 gap-2.5">
        <Stat label="Dias de obra" value={String(workDays)} />
        <Stat label="Pessoas" value={String(people)} />
        <Stat label="Diárias" value={String(personDays)} hint="soma dos dias de cada um" />
      </div>

      {canMark && job.status !== 'concluida' && job.status !== 'cancelada' && (
        <Button onClick={onMarkToday}>
          <CalendarDays size={20} /> Marcar quem foi hoje
        </Button>
      )}

      {totalReceived !== null && (
        <Card className="p-4">
          <SectionTitle>Dinheiro da obra</SectionTitle>
          <div className="space-y-2 text-base">
            <Line label="Valor contratado" value={formatBRL(job.contract_value)} />
            <Line label="Recebido" value={formatBRL(totalReceived)} tone="text-income" />
            {job.contract_value > 0 && (
              <Line label="Falta receber" value={formatBRL(Math.max(0, job.contract_value - totalReceived))} tone="text-warn" />
            )}
            {totalExpenses !== null && <Line label="Gastos" value={`− ${formatBRL(totalExpenses)}`} tone="text-expense" />}
            {profit !== null && (
              <div className="pt-2 mt-1 border-t border-line">
                <Line label="Lucro até agora" value={formatBRL(profit)} tone={profit >= 0 ? 'text-ink' : 'text-expense'} bold />
                <p className="text-sm text-muted mt-1">
                  Empresa fica com {String(pct).replace('.', ',')}%{job.company_pct !== null ? ' (só nesta obra)' : ''}. O resto é da equipe, pelos dias.
                </p>
              </div>
            )}
          </div>
        </Card>
      )}

      {totalReceived === null && totalExpenses !== null && (
        <Card className="p-4">
          <Line label="Gastos lançados" value={formatBRL(totalExpenses)} tone="text-expense" bold />
        </Card>
      )}

      {job.notes && (
        <Card className="p-4">
          <SectionTitle>Observações</SectionTitle>
          <p className="text-base text-ink whitespace-pre-wrap">{job.notes}</p>
        </Card>
      )}

      <WhatsAppButton onClick={onShare} label="Enviar atualização no WhatsApp" />

      {onOpenProposal && (
        <Button variant="outline" onClick={onOpenProposal}>
          <Briefcase size={20} /> Ver a proposta desta obra
        </Button>
      )}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="p-3 text-center">
      <p className="text-2xl font-bold text-ink num">{value}</p>
      <p className="text-xs text-muted leading-tight">{label}</p>
      {hint && <p className="text-[11px] text-muted/80 leading-tight mt-0.5 hidden md:block">{hint}</p>}
    </Card>
  );
}

function Line({ label, value, tone, bold }: { label: string; value: string; tone?: string; bold?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className={cx('text-muted', bold && 'text-ink font-semibold')}>{label}</span>
      <span className={cx('num whitespace-nowrap', bold ? 'font-bold text-lg' : 'font-semibold', tone || 'text-ink')}>{value}</span>
    </div>
  );
}

/* ======================= Divisão ======================= */

function Division({
  job,
  bundle,
  members,
  pct,
  customPct,
  canPay,
  onChanged,
  onShare,
}: {
  job: Job;
  bundle: JobBundle;
  members: Profile[];
  pct: number;
  customPct: boolean;
  canPay: boolean;
  onChanged: () => Promise<void>;
  onShare: (text: string) => void;
}) {
  const [mode, setMode] = useState<'agora' | 'tudo'>('agora');
  const [paying, setPaying] = useState<{ profileId: string; due: number; payment?: MemberPayment } | null>(null);

  const days: Record<string, number> = {};
  bundle.attendance.forEach(a => (days[a.profile_id] = (days[a.profile_id] || 0) + 1));
  const paid: Record<string, number> = {};
  bundle.payments.forEach(p => (paid[p.profile_id] = (paid[p.profile_id] || 0) + p.amount));
  const received = bundle.receipts!.reduce((s, r) => s + r.amount, 0);
  const expenses = bundle.expenses!.reduce((s, e) => s + e.amount, 0);
  const base = mode === 'agora' ? received : job.contract_value;
  const r = splitProfit({ received: base, expenses, companyPct: pct, days, paid });
  const nameOf = (id: string) => members.find(m => m.id === id)?.name || members.find(m => m.id === id)?.email || 'Ex-membro';
  const pctLabel = String(pct).replace('.', ',');

  return (
    <div className="space-y-4">
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { value: 'agora', label: 'Com o recebido' },
          { value: 'tudo', label: 'Se receber tudo' },
        ]}
      />

      <Card className="p-4">
        <div className="space-y-2 text-base">
          <Line label={mode === 'agora' ? 'Recebido' : 'Valor contratado'} value={formatBRL(base)} tone="text-income" />
          <Line label="Gastos" value={`− ${formatBRL(expenses)}`} tone="text-expense" />
          <div className="pt-2 border-t border-line">
            <Line label="Lucro" value={formatBRL(r.profit)} tone={r.profit >= 0 ? 'text-ink' : 'text-expense'} bold />
          </div>
          <Line
            label={`Caixa da LVC (${pctLabel}%${customPct ? ', desta obra' : ''})`}
            value={formatBRL(r.company)}
            tone="text-gold-ink"
          />
          <Line label="Equipe (pelos dias)" value={formatBRL(r.team)} />
        </div>
        {r.roundingLeftover > 0 && (
          <p className="text-xs text-muted mt-2">Inclui {formatBRL(r.roundingLeftover)} de centavos que sobraram na divisão.</p>
        )}
      </Card>

      {r.profit <= 0 && (
        <Card className="p-4 flex gap-3 bg-warn-soft! border-warn-line!">
          <AlertTriangle size={22} className="text-warn shrink-0" />
          <p className="text-sm text-ink">
            {mode === 'agora'
              ? 'Ainda não tem lucro: os gastos são maiores ou iguais ao recebido. Ninguém tem parte a receber por enquanto.'
              : 'Mesmo recebendo tudo, a obra não dá lucro com os gastos lançados.'}
          </p>
        </Card>
      )}

      {r.noDays && (
        <Card className="p-4 flex gap-3 bg-warn-soft! border-warn-line!">
          <AlertTriangle size={22} className="text-warn shrink-0" />
          <p className="text-sm text-ink">Nenhum dia marcado: a parte da equipe ({formatBRL(r.team)}) só é dividida quando houver dias.</p>
        </Card>
      )}

      {r.shares.length > 0 && (
        <div>
          <SectionTitle>Parte de cada um</SectionTitle>
          <div className="space-y-2.5">
            {r.shares.map(s => (
              <Card key={s.profileId} className="p-3.5">
                <div className="flex items-center gap-3">
                  <Avatar name={nameOf(s.profileId)} size={40} />
                  <div className="flex-1 min-w-0">
                    <p className="text-base font-semibold text-ink truncate">{nameOf(s.profileId)}</p>
                    <p className="text-sm text-muted">
                      {s.days} {s.days === 1 ? 'dia' : 'dias'} · {Math.round(s.pct)}% da equipe
                    </p>
                  </div>
                  <p className="num text-lg font-bold text-ink whitespace-nowrap">{formatBRL(s.share)}</p>
                </div>
                {mode === 'agora' && (
                  <div className="flex items-center gap-3 mt-3 pt-3 border-t border-line">
                    <div className="flex-1 text-sm">
                      <span className="text-muted">Pago </span>
                      <span className="num font-semibold text-ink">{formatBRL(s.paid)}</span>
                      <span className="text-muted"> · Falta </span>
                      <span className={cx('num font-semibold', s.due > 0 ? 'text-warn' : 'text-income')}>{formatBRL(s.due)}</span>
                    </div>
                    {canPay && s.due > 0 && (
                      <Button size="md" full={false} variant="gold" onClick={() => setPaying({ profileId: s.profileId, due: s.due })}>
                        <HandCoins size={18} /> Pagar
                      </Button>
                    )}
                    {s.due === 0 && s.share > 0 && (
                      <Badge tone="income">
                        <Check size={13} className="mr-1" /> Quitado
                      </Badge>
                    )}
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      <WhatsAppButton
        onClick={() => onShare(divisionMessage({ title: job.title, pct, split: r, nameOf, withPaid: mode === 'agora' }))}
        label="Enviar divisão no WhatsApp"
      />

      {bundle.payments.length > 0 && (
        <div>
          <SectionTitle>Pagamentos feitos</SectionTitle>
          <Card className="divide-y divide-line">
            {bundle.payments.map(p => (
              <button
                key={p.id}
                type="button"
                disabled={!canPay}
                onClick={() => setPaying({ profileId: p.profile_id, due: 0, payment: p })}
                className="w-full flex items-center gap-3 p-3.5 text-left active:bg-surface-2"
              >
                <span className="flex-1 min-w-0">
                  <span className="block text-base font-medium text-ink truncate">{nameOf(p.profile_id)}</span>
                  <span className="block text-sm text-muted truncate">
                    {isoToBR(p.payment_date)}
                    {p.notes && ` · ${p.notes}`}
                  </span>
                </span>
                <span className="num text-base font-semibold text-ink whitespace-nowrap">{formatBRL(p.amount)}</span>
              </button>
            ))}
          </Card>
          <div className="mt-3">
            <WhatsAppButton
              size="md"
              label="Enviar pagamentos feitos"
              onClick={() => {
                // "Falta pagar" sempre pelo recebido (não pela simulação "se receber tudo")
                const now = splitProfit({ received, expenses, companyPct: pct, days, paid });
                onShare(
                  paymentsHistoryMessage({
                    title: job.title,
                    date: todayISO(),
                    payments: bundle.payments.map(p => ({ date: p.payment_date, name: nameOf(p.profile_id), amount: p.amount, notes: p.notes })),
                    due: now.shares.map(s => ({ name: nameOf(s.profileId), due: s.due })),
                  })
                );
              }}
            />
          </div>
        </div>
      )}

      <PaymentSheet jobId={job.id} paying={paying} nameOf={nameOf} onClose={() => setPaying(null)} onSaved={onChanged} />
    </div>
  );
}

function PaymentSheet({
  jobId,
  paying,
  nameOf,
  onClose,
  onSaved,
}: {
  jobId: string;
  paying: { profileId: string; due: number; payment?: MemberPayment } | null;
  nameOf: (id: string) => string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const showToast = useToast();
  const [confirm, confirmElement] = useConfirm();
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!paying) return;
    setAmount(paying.payment?.amount ?? paying.due);
    setDate(paying.payment?.payment_date || todayISO());
    setNotes(paying.payment?.notes || '');
  }, [paying]);

  const save = async () => {
    if (!paying) return;
    if (amount <= 0) return showToast('Escreva o valor pago.', 'info');
    setSaving(true);
    try {
      await savePayment(
        { job_id: jobId, profile_id: paying.profileId, amount, payment_date: date, notes: notes.trim() || null },
        paying.payment?.id
      );
      await onSaved();
      showToast(`Pagamento a ${nameOf(paying.profileId)} registrado.`, 'success');
      onClose();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const p = paying?.payment;
    if (!p) return;
    if (!(await confirm({ title: 'Excluir este pagamento?', text: `${nameOf(p.profile_id)} · ${formatBRL(p.amount)}`, confirmLabel: 'Excluir' }))) return;
    try {
      await deletePayment(p.id);
      await onSaved();
      showToast('Pagamento excluído.', 'success');
      onClose();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  return (
    <>
      <Sheet
        open={!!paying}
        onClose={onClose}
        title={paying ? `${paying.payment ? 'Pagamento de' : 'Pagar'} ${nameOf(paying.profileId)}` : ''}
        footer={
          <Button onClick={save} disabled={saving}>
            <Save size={20} /> {saving ? 'Salvando…' : 'Salvar pagamento'}
          </Button>
        }
      >
        <div className="space-y-3 pb-2">
          <Field label="Valor pago" hint={paying && !paying.payment ? `Falta pagar ${formatBRL(paying.due)}. Pode pagar uma parte.` : undefined}>
            <MoneyInput value={amount} onChange={setAmount} />
          </Field>
          <Field label="Data">
            <input type="date" value={date} onChange={e => setDate(e.target.value || todayISO())} className={inputClass} />
          </Field>
          <Field label="Observação (opcional)">
            <input value={notes} onChange={e => setNotes(e.target.value)} className={inputClass} placeholder="Ex.: Pix, adiantamento" />
          </Field>
          {paying?.payment && (
            <Button variant="dangerSoft" onClick={remove}>
              <Trash2 size={20} /> Excluir pagamento
            </Button>
          )}
        </div>
      </Sheet>
      {confirmElement}
    </>
  );
}
