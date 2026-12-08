import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarCheck, ChevronRight, HardHat } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { listJobs, statusInfo, todayISO, type JobListItem } from '../../services/jobsService';
import { Badge, Card, SectionLink, SectionTitle } from '../../components/ui';

// Bloco do Início: obras a iniciar / em andamento, com quem foi hoje
export function ActiveJobs() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const [jobs, setJobs] = useState<JobListItem[] | null>(null);
  const [todayCount, setTodayCount] = useState<Record<string, number>>({});

  const canSee = can('obras_ver');
  useEffect(() => {
    if (!canSee) return;
    listJobs()
      .then(list => setJobs(list.filter(j => j.status === 'em_andamento' || j.status === 'a_iniciar').slice(0, 4)))
      .catch(() => setJobs([]));
    supabase
      .from('job_attendance')
      .select('job_id')
      .eq('work_date', todayISO())
      .then(({ data }) => {
        const c: Record<string, number> = {};
        (data || []).forEach(a => (c[a.job_id] = (c[a.job_id] || 0) + 1));
        setTodayCount(c);
      });
  }, [canSee]);

  if (!canSee || !jobs || jobs.length === 0) return null;
  const canMark = can('dias_marcar');

  return (
    <div className="mt-5">
      <SectionTitle action={<SectionLink to="/obras">Ver todas</SectionLink>}>Obras ativas</SectionTitle>
      <div className="space-y-2.5">
        {jobs.map(j => {
          const st = statusInfo(j.status);
          const n = todayCount[j.id] || 0;
          return (
            <Card key={j.id} onClick={() => navigate(`/obra/${j.id}${canMark && !n ? '?aba=dias' : ''}`)} className="p-3.5 flex items-center gap-3">
              <span className="w-11 h-11 rounded-xl bg-gold-soft text-gold-ink flex items-center justify-center shrink-0">
                <HardHat size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold text-ink truncate">{j.title}</span>
                <span className="flex items-center gap-1.5 text-sm text-muted">
                  {n > 0 ? (
                    <span className="text-income font-medium flex items-center gap-1">
                      <CalendarCheck size={15} /> Hoje: {n} {n === 1 ? 'pessoa' : 'pessoas'}
                    </span>
                  ) : canMark ? (
                    <span className="text-warn font-medium">Hoje ainda sem marcar</span>
                  ) : (
                    <span className="truncate">{j.clients?.name || `${j.days} dias`}</span>
                  )}
                </span>
              </span>
              <span className="hidden sm:block shrink-0">
                <Badge tone={st.tone}>{st.label}</Badge>
              </span>
              <ChevronRight size={20} className="text-muted shrink-0" />
            </Card>
          );
        })}
      </div>
    </div>
  );
}
