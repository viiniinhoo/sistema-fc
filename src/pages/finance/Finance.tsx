import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Landmark, HandCoins, Users } from 'lucide-react';
import type { Profile } from '../../contexts/AuthContext';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/UIContext';
import { formatBRL } from '../../lib/format';
import { listProfiles } from '../../services/membersService';
import { buildView, loadFinance, MONTH_LONG, shiftMonth, type FinanceData } from '../../services/financeService';
import { todayISO } from '../../services/jobsService';
import { Avatar, Card, EmptyState, ListSkeleton, Page, SectionTitle, TopBar } from '../../components/ui';
import { cx, inputCardClass } from '../../components/ui/styles';
import { BarList, MonthColumns } from './FinanceCharts';
import { PendingReceivables } from './PendingReceivables';

export default function Finance() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const showToast = useToast();
  const [data, setData] = useState<FinanceData | null>(null);
  const [members, setMembers] = useState<Profile[]>([]);
  const [month, setMonth] = useState(() => todayISO().slice(0, 7));
  const [jobId, setJobId] = useState<string>('all');

  useEffect(() => {
    loadFinance()
      .then(setData)
      .catch(err => {
        showToast(err.message, 'error');
        setData({ jobs: [], receipts: [], expenses: [], payments: [], attendance: [], defaultPct: 20 });
      });
    listProfiles().then(setMembers).catch(() => setMembers([]));
  }, [showToast]);

  const view = useMemo(() => (data ? buildView(data, month, jobId) : null), [data, month, jobId]);
  const nameOf = (id: string) => members.find(m => m.id === id)?.name || members.find(m => m.id === id)?.email || 'Ex-membro';
  const [y, m] = month.split('-').map(Number);
  const isCurrent = month === todayISO().slice(0, 7);

  return (
    <>
      <TopBar title="Financeiro" subtitle="Obras: recebido, gastos e equipe" back="/" />
      <Page wide>
        {/* Filtros numa linha só, acima de tudo */}
        <div className="flex flex-col md:flex-row gap-2.5">
          <div className="flex items-center bg-surface border border-line rounded-2xl h-12 md:w-72 shrink-0">
            <button type="button" aria-label="Mês anterior" onClick={() => setMonth(k => shiftMonth(k, -1))} className="w-12 h-12 flex items-center justify-center text-ink">
              <ChevronLeft size={22} />
            </button>
            <span className="flex-1 text-center text-base font-semibold text-ink first-letter:uppercase">
              {MONTH_LONG[m - 1]} {y}
            </span>
            <button
              type="button"
              aria-label="Próximo mês"
              disabled={isCurrent}
              onClick={() => setMonth(k => shiftMonth(k, 1))}
              className="w-12 h-12 flex items-center justify-center text-ink disabled:opacity-30"
            >
              <ChevronRight size={22} />
            </button>
          </div>
          <select value={jobId} onChange={e => setJobId(e.target.value)} className={cx(inputCardClass, 'md:flex-1')} aria-label="Filtrar por obra">
            <option value="all">Todas as obras</option>
            {data?.jobs.map(j => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
        </div>

        {!view ? (
          <div className="mt-4">
            <ListSkeleton rows={4} />
          </div>
        ) : data!.jobs.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="Ainda não há obras" text="O financeiro nasce das obras: recebimentos, gastos e pagamentos lançados em cada uma." />
          </div>
        ) : (
          <>
            {/* Situação geral (todas as datas) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-4">
              <BigTile icon={Landmark} tone="bg-gold-soft text-gold-ink" label="Caixa da LVC" hint="parte da empresa nas obras" value={view.totals.companyCash} />
              <BigTile icon={HandCoins} tone="bg-primary-soft text-accent" label="A receber de clientes" hint="contratado − recebido" value={view.totals.toReceive} />
              <BigTile icon={Users} tone="bg-surface-2 text-ink" label="A pagar à equipe" hint="parte de cada um − pago" value={view.totals.toPayTeam} />
            </div>

            <PendingReceivables className="mt-4" />

            <div className="md:grid md:grid-cols-2 md:gap-5">
              <div>
                {/* Mês escolhido */}
                <SectionTitle>
                  <span className="first-letter:uppercase inline-block">No mês de {MONTH_LONG[m - 1]}</span>
                </SectionTitle>
                <Card className="p-4 space-y-2 text-base">
                  <Line label="Recebido" value={formatBRL(view.month.received)} tone="text-income" />
                  <Line label="Gastos das obras" value={`− ${formatBRL(view.month.expenses)}`} tone="text-expense" />
                  <Line label="Pago à equipe" value={`− ${formatBRL(view.month.paid)}`} tone="text-expense" />
                  <div className="pt-2 border-t border-line">
                    <Line label="Sobrou no mês" value={formatBRL(view.month.balance)} tone={view.month.balance >= 0 ? 'text-ink' : 'text-expense'} bold />
                  </div>
                </Card>

                <div className="mt-5">
                  <SectionTitle>Recebido × gastos (6 meses)</SectionTitle>
                  <Card className="p-4">
                    <MonthColumns data={view.series} selected={month} onSelect={setMonth} />
                  </Card>
                </div>
              </div>

              <div>
                <div className="mt-5 md:mt-1">
                  <SectionTitle>Gastos por categoria no mês</SectionTitle>
                  <Card className="p-4">
                    <BarList
                      items={view.byCategory.map(c => ({ key: c.name, label: c.name, value: c.amount }))}
                      empty="Nenhum gasto lançado neste mês."
                    />
                  </Card>
                </div>

                <div className="mt-5">
                  <SectionTitle>Lucro por obra (até hoje)</SectionTitle>
                  <Card className="p-4">
                    <BarList
                      items={view.byJob.map(j => ({ key: j.id, label: j.title, value: j.profit, negative: j.profit < 0 }))}
                      empty="Nenhuma obra com recebimento ou gasto ainda."
                    />
                    {view.byJob.some(j => j.profit < 0) && <p className="text-xs text-muted mt-3">Barra laranja com “−” = prejuízo até agora.</p>}
                  </Card>
                </div>

                <div className="mt-5">
                  <SectionTitle>Dias trabalhados no mês</SectionTitle>
                  <Card className="p-4">
                    <BarList
                      items={view.daysByPerson.map(p => ({ key: p.profileId, label: nameOf(p.profileId), value: p.days }))}
                      format={v => `${v} ${v === 1 ? 'dia' : 'dias'}`}
                      empty="Nenhum dia marcado neste mês."
                    />
                  </Card>
                </div>

                {can('ganhos_outros') && view.dueByPerson.length > 0 && (
                  <div className="mt-5">
                    <SectionTitle>A pagar para cada um</SectionTitle>
                    <Card className="divide-y divide-line">
                      {view.dueByPerson.map(p => (
                        <div key={p.profileId} className="flex items-center gap-3 p-3">
                          <Avatar name={nameOf(p.profileId)} size={36} />
                          <span className="flex-1 text-base text-ink truncate">{nameOf(p.profileId)}</span>
                          <span className="num text-base font-semibold text-warn">{formatBRL(p.due)}</span>
                        </div>
                      ))}
                    </Card>
                    <p className="text-xs text-muted mt-1.5 ml-1">Para pagar, abra a obra → aba Divisão.</p>
                  </div>
                )}

                <button type="button" onClick={() => navigate('/obras')} className="mt-5 text-sm font-semibold text-accent h-10 px-1">
                  Ver as obras →
                </button>
              </div>
            </div>
          </>
        )}
      </Page>
    </>
  );
}

function BigTile({ icon: Icon, tone, label, hint, value }: { icon: React.ElementType; tone: string; label: string; hint: string; value: number }) {
  return (
    <Card className="p-4 flex items-center gap-3">
      <span className={cx('w-11 h-11 rounded-xl flex items-center justify-center shrink-0', tone)}>
        <Icon size={22} />
      </span>
      <span className="min-w-0">
        <span className="block text-sm text-muted">{label}</span>
        <span className={cx('block text-xl font-bold num', value < 0 ? 'text-expense' : 'text-ink')}>{formatBRL(value)}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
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
