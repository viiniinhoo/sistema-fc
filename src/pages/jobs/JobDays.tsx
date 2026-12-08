import { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, CalendarCheck } from 'lucide-react';
import type { Profile } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/UIContext';
import { setDayAttendance, todayISO, isoToBR, type Attendance, type Expense } from '../../services/jobsService';
import { dayMessage, daysHistoryMessage } from '../../lib/whatsappMessages';
import { useWhatsAppShare, WhatsAppButton } from '../../components/WhatsAppShare';
import { Avatar, Button, Card, EmptyState, SectionTitle, Sheet } from '../../components/ui';
import { cx } from '../../components/ui/styles';

const WEEK = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export const weekdayName = (isoDate: string) => {
  const [y, m, d] = isoDate.split('-').map(Number);
  const s = new Date(y, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

// Aba "Dias": calendário do mês + total por pessoa
export function JobDays({
  jobId,
  jobTitle,
  expenses,
  attendance,
  members,
  canMark,
  onChanged,
  openDay,
  setOpenDay,
}: {
  jobId: string;
  jobTitle: string;
  expenses: Expense[] | null;
  attendance: Attendance[];
  members: Profile[];
  canMark: boolean;
  onChanged: () => Promise<void>;
  openDay: string | null;
  setOpenDay: (d: string | null) => void;
}) {
  const lastDay = attendance.length ? attendance[attendance.length - 1].work_date : null;
  const start = lastDay || todayISO();
  const [ym, setYm] = useState(() => {
    const [y, m] = start.split('-').map(Number);
    return { y, m: m - 1 };
  });

  const byDate = useMemo(() => {
    const map = new Map<string, string[]>();
    attendance.forEach(a => map.set(a.work_date, [...(map.get(a.work_date) || []), a.profile_id]));
    return map;
  }, [attendance]);

  const perPerson = useMemo(() => {
    const c = new Map<string, number>();
    attendance.forEach(a => c.set(a.profile_id, (c.get(a.profile_id) || 0) + 1));
    return [...c.entries()].sort((a, b) => b[1] - a[1]);
  }, [attendance]);
  const maxDays = perPerson[0]?.[1] || 1;
  const [share, shareElement] = useWhatsAppShare();
  const nameOf = (id: string) => members.find(m => m.id === id)?.name || members.find(m => m.id === id)?.email || 'Ex-membro';

  const first = new Date(ym.y, ym.m, 1).getDay();
  const daysInMonth = new Date(ym.y, ym.m + 1, 0).getDate();
  const today = todayISO();
  const monthDays = [...byDate.keys()].filter(d => d.startsWith(iso(ym.y, ym.m, 1).slice(0, 7))).length;

  const shiftMonth = (n: number) =>
    setYm(({ y, m }) => {
      const d = new Date(y, m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  return (
    <>
      {canMark && (
        <Button onClick={() => setOpenDay(today)} className="mb-4">
          <CalendarCheck size={20} /> Marcar quem foi hoje
        </Button>
      )}

      <Card className="p-3">
        <div className="flex items-center justify-between mb-2">
          <button type="button" aria-label="Mês anterior" onClick={() => shiftMonth(-1)} className="w-11 h-11 rounded-xl flex items-center justify-center text-ink active:bg-surface-2">
            <ChevronLeft size={22} />
          </button>
          <div className="text-center">
            <p className="text-base font-semibold text-ink">
              {MONTHS[ym.m]} {ym.y}
            </p>
            <p className="text-xs text-muted">
              {monthDays} {monthDays === 1 ? 'dia trabalhado' : 'dias trabalhados'}
            </p>
          </div>
          <button type="button" aria-label="Próximo mês" onClick={() => shiftMonth(1)} className="w-11 h-11 rounded-xl flex items-center justify-center text-ink active:bg-surface-2">
            <ChevronRight size={22} />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEK.map((w, i) => (
            <span key={i} className="text-xs font-semibold text-muted py-1">
              {w}
            </span>
          ))}
          {Array.from({ length: first }).map((_, i) => (
            <span key={`e${i}`} />
          ))}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const d = iso(ym.y, ym.m, i + 1);
            const people = byDate.get(d)?.length || 0;
            return (
              <button
                key={d}
                type="button"
                onClick={() => (canMark || people ? setOpenDay(d) : undefined)}
                aria-label={`${isoToBR(d)}: ${people} ${people === 1 ? 'pessoa' : 'pessoas'}`}
                className={cx(
                  'h-12 rounded-xl flex flex-col items-center justify-center transition active:scale-95',
                  people ? 'bg-primary text-white' : 'bg-surface-2 text-ink',
                  d === today && !people && 'ring-2 ring-primary',
                  d === today && people > 0 && 'ring-2 ring-gold'
                )}
              >
                <span className="text-sm font-semibold num leading-none">{i + 1}</span>
                {people > 0 && (
                  <span className="flex gap-0.5 mt-1" aria-hidden>
                    {Array.from({ length: Math.min(people, 4) }).map((_, k) => (
                      <span key={k} className="w-1.5 h-1.5 rounded-full bg-white/90" />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted mt-2.5 text-center">
          {canMark ? 'Toque no dia para marcar quem foi.' : 'Toque num dia azul para ver quem foi.'}
        </p>
      </Card>

      <div className="mt-5">
        <SectionTitle>Dias por pessoa</SectionTitle>
        {perPerson.length === 0 ? (
          <EmptyState title="Nenhum dia marcado" text={canMark ? 'Use o calendário ou “Marcar quem foi hoje”.' : 'O encarregado marca os dias.'} />
        ) : (
          <Card className="divide-y divide-line">
            {perPerson.map(([id, n]) => (
              <div key={id} className="flex items-center gap-3 p-3">
                <Avatar name={nameOf(id)} size={40} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-base font-medium text-ink truncate">{nameOf(id)}</span>
                    <span className="num text-base font-semibold text-ink whitespace-nowrap">
                      {n} {n === 1 ? 'dia' : 'dias'}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-2 mt-1.5 overflow-hidden">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${(n / maxDays) * 100}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </Card>
        )}
        {perPerson.length > 0 && (
          <div className="mt-3">
            <WhatsAppButton
              size="md"
              label="Enviar histórico de dias"
              onClick={() => share(daysHistoryMessage({ title: jobTitle, days: [...byDate.entries()].map(([date, ids]) => ({ date, people: ids.map(nameOf) })) }))}
            />
          </div>
        )}
      </div>

      <DaySheet
        jobId={jobId}
        date={openDay}
        onClose={() => setOpenDay(null)}
        attendance={attendance}
        members={members}
        canMark={canMark}
        onSaved={onChanged}
        onShare={(date, ids) => {
          setOpenDay(null);
          share(
            dayMessage({
              title: jobTitle,
              date,
              people: ids.map(nameOf),
              expenses: expenses?.filter(e => e.expense_date === date).map(e => ({ description: e.description || e.expense_categories?.name || '', amount: e.amount })),
            })
          );
        }}
      />
      {shareElement}
    </>
  );
}

// Painel de um dia: marcar/desmarcar quem foi
function DaySheet({
  jobId,
  date,
  onClose,
  attendance,
  members,
  canMark,
  onSaved,
  onShare,
}: {
  jobId: string;
  date: string | null;
  onClose: () => void;
  attendance: Attendance[];
  members: Profile[];
  canMark: boolean;
  onSaved: () => Promise<void>;
  onShare: (date: string, profileIds: string[]) => void;
}) {
  const showToast = useToast();
  const [picked, setPicked] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  // Ao abrir um dia, começa com quem já está marcado
  if (date && loadedFor !== date) {
    setLoadedFor(date);
    setPicked(attendance.filter(a => a.work_date === date).map(a => a.profile_id));
  }
  if (!date && loadedFor) setLoadedFor(null);

  const marked = date ? attendance.filter(a => a.work_date === date).map(a => a.profile_id) : [];
  // Ativos + quem já estava marcado (mesmo que tenha saído da empresa)
  const list = members.filter(m => m.active || marked.includes(m.id));
  const toggle = (id: string) => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id]));
  const changed = JSON.stringify([...picked].sort()) !== JSON.stringify([...marked].sort());

  const save = async () => {
    if (!date) return;
    setSaving(true);
    try {
      await setDayAttendance(jobId, date, attendance, picked);
      await onSaved();
      showToast(picked.length ? `Dia ${isoToBR(date).slice(0, 5)}: ${picked.length} ${picked.length === 1 ? 'pessoa' : 'pessoas'}.` : 'Dia desmarcado.', 'success');
      // Com gente marcada, o painel fica aberto para poder avisar o grupo
      if (!picked.length) onClose();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={!!date}
      onClose={onClose}
      title={date ? weekdayName(date) : ''}
      footer={
        canMark && (changed || !marked.length) ? (
          <Button onClick={save} disabled={saving || !changed}>
            <Check size={20} /> {saving ? 'Salvando…' : changed ? `Salvar (${picked.length} ${picked.length === 1 ? 'pessoa' : 'pessoas'})` : 'Nada mudou'}
          </Button>
        ) : date && marked.length ? (
          <WhatsAppButton onClick={() => onShare(date, marked)} label="Avisar o grupo no WhatsApp" />
        ) : undefined
      }
    >
      {canMark && date && <p className="text-sm text-muted mb-3">Toque em cada pessoa que trabalhou neste dia.</p>}
      <div className="space-y-2 pb-2">
        {(canMark ? list : list.filter(m => marked.includes(m.id))).map(m => {
          const on = picked.includes(m.id);
          return (
            <button
              key={m.id}
              type="button"
              disabled={!canMark}
              onClick={() => toggle(m.id)}
              aria-pressed={on}
              className={cx(
                'w-full flex items-center gap-3 p-3 rounded-2xl border-2 text-left transition active:scale-[0.98]',
                on ? 'border-primary bg-primary-soft' : 'border-line bg-surface'
              )}
            >
              <Avatar name={m.name || m.email || '?'} size={40} />
              <span className="flex-1 min-w-0">
                <span className="block text-base font-semibold text-ink truncate">{m.name || m.email}</span>
                <span className="block text-sm text-muted truncate">{m.role === 'owner' ? 'Dono' : m.job_title || 'Membro'}</span>
              </span>
              <span
                className={cx(
                  'w-8 h-8 rounded-full flex items-center justify-center shrink-0',
                  on ? 'bg-primary text-white' : 'bg-surface-2 text-transparent'
                )}
              >
                <Check size={18} strokeWidth={3} />
              </span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
