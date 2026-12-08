import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CalendarDays, ChevronRight, HardHat, MapPin, Plus } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/UIContext';
import { JOB_STATUS, listJobs, listPendingReceivables, statusInfo, isoToBR, type JobListItem, type JobStatus } from '../../services/jobsService';
import { formatBRL } from '../../lib/format';
import { Badge, Button, Card, Chip, ChipRow, EmptyState, ListSkeleton, Page, SearchInput, TopBar } from '../../components/ui';

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
type Filter = 'ativas' | JobStatus | 'todas' | 'receber';

export default function JobsList() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const showToast = useToast();
  const [jobs, setJobs] = useState<JobListItem[] | null>(null);
  const [filter, setFilter] = useState<Filter>('ativas');
  const [search, setSearch] = useState('');
  // Concluídas com valor do cliente ainda a receber (id → quanto falta)
  const [pending, setPending] = useState<Map<string, number>>(new Map());
  const seeMoney = can('financeiro');

  useEffect(() => {
    if (!seeMoney) return;
    listPendingReceivables()
      .then(list => setPending(new Map(list.map(j => [j.id, j.due]))))
      .catch(() => setPending(new Map()));
  }, [seeMoney]);

  useEffect(() => {
    listJobs()
      .then(setJobs)
      .catch(err => {
        setJobs([]);
        showToast(err.message || 'Não foi possível carregar as obras.', 'error');
      });
  }, [showToast]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { todas: jobs?.length || 0, ativas: 0 };
    jobs?.forEach(j => {
      c[j.status] = (c[j.status] || 0) + 1;
      if (j.status === 'a_iniciar' || j.status === 'em_andamento') c.ativas += 1;
    });
    return c;
  }, [jobs]);

  const shown = useMemo(() => {
    const q = norm(search.trim());
    return (jobs || [])
      .filter(j =>
        filter === 'todas'
          ? true
          : filter === 'receber'
            ? pending.has(j.id)
            : filter === 'ativas'
              ? j.status === 'a_iniciar' || j.status === 'em_andamento'
              : j.status === filter
      )
      .filter(j => !q || norm(`${j.title} ${j.clients?.name || ''} ${j.address || ''}`).includes(q));
  }, [jobs, filter, search, pending]);

  return (
    <>
      <TopBar title="Obras" />
      <Page wide>
        {can('obras_editar') && (
          <Button onClick={() => navigate('/obra/nova')} className="mb-4">
            <Plus size={20} /> Nova obra
          </Button>
        )}
        <SearchInput value={search} onChange={setSearch} placeholder="Buscar obra ou cliente" />
        <div className="mt-3">
          <ChipRow>
            <Chip active={filter === 'ativas'} onClick={() => setFilter('ativas')} count={counts.ativas}>
              Ativas
            </Chip>
            {pending.size > 0 && (
              <Chip active={filter === 'receber'} onClick={() => setFilter('receber')} count={pending.size}>
                Falta receber
              </Chip>
            )}
            {JOB_STATUS.map(s => (
              <Chip key={s.value} active={filter === s.value} onClick={() => setFilter(s.value)} count={counts[s.value] || 0}>
                {s.label}
              </Chip>
            ))}
            <Chip active={filter === 'todas'} onClick={() => setFilter('todas')} count={counts.todas}>
              Todas
            </Chip>
          </ChipRow>
        </div>

        <div className="mt-4">
          {!jobs ? (
            <ListSkeleton rows={3} />
          ) : shown.length === 0 ? (
            <EmptyState
              icon={<HardHat size={24} />}
              title={jobs.length === 0 ? 'Nenhuma obra ainda' : 'Nenhuma obra neste filtro'}
              text={
                jobs.length === 0
                  ? 'Crie uma obra aqui ou abra uma proposta e toque em “Aprovar e virar obra”.'
                  : 'Troque o filtro ou a busca.'
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {shown.map(j => {
                const st = statusInfo(j.status);
                return (
                  <Card key={j.id} onClick={() => navigate(`/obra/${j.id}`)} className="p-4">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-base font-semibold text-ink truncate">{j.title}</p>
                        <p className="text-sm text-muted truncate">{j.clients?.name || 'Sem cliente'}</p>
                      </div>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </div>
                    {pending.has(j.id) && (
                      <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-warn">
                        <AlertTriangle size={15} className="shrink-0" /> Concluída, falta receber <span className="num">{formatBRL(pending.get(j.id)!)}</span>
                      </p>
                    )}
                    {j.address && (
                      <p className="text-sm text-muted mt-1.5 flex items-center gap-1.5 truncate">
                        <MapPin size={15} className="shrink-0" /> <span className="truncate">{j.address}</span>
                      </p>
                    )}
                    <div className="flex items-center gap-3 mt-3 pt-3 border-t border-line text-sm">
                      <span className="flex items-center gap-1.5 text-ink">
                        <CalendarDays size={16} className="text-accent" />
                        <strong className="num">{j.days}</strong> {j.days === 1 ? 'dia' : 'dias'}
                      </span>
                      {j.lastDay && <span className="text-muted">último {isoToBR(j.lastDay).slice(0, 5)}</span>}
                      <span className="ml-auto num font-semibold text-ink">{can('financeiro') && j.contract_value ? formatBRL(j.contract_value) : ''}</span>
                      <ChevronRight size={18} className="text-muted" />
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </Page>
    </>
  );
}
