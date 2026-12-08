import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Wallet } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { formatBRL, firstName } from '../../lib/format';
import { loadMyEarnings, type MyEarning } from '../../services/financeService';
import { isoToBR, statusInfo } from '../../services/jobsService';
import { Badge, Card, EmptyState, ListSkeleton, Page, SectionTitle, TopBar } from '../../components/ui';
import { cx } from '../../components/ui/styles';

// Cada um vê a própria parte em cada obra (pelos dias), quanto já recebeu e quanto falta.
export default function MyEarnings() {
  const navigate = useNavigate();
  const { displayName } = useAuth();
  const [rows, setRows] = useState<MyEarning[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadMyEarnings()
      .then(setRows)
      .catch(err => {
        setRows([]);
        setError(err.message === 'FALTA_SQL' ? 'Esta tela ainda está sendo ligada no banco. Peça ao dono para rodar o script 04.' : err.message);
      });
  }, []);

  const total = (k: 'share' | 'paid' | 'my_days') => (rows || []).reduce((s, r) => s + Number(r[k]), 0);
  const share = total('share');
  const paid = total('paid');
  const due = Math.max(0, Math.round((share - paid) * 100) / 100);

  return (
    <>
      <TopBar title="Meus ganhos" subtitle={firstName(displayName) || undefined} back="/" />
      <Page>
        {!rows ? (
          <ListSkeleton rows={3} />
        ) : error ? (
          <EmptyState icon={<Wallet size={24} />} title="Não foi possível carregar" text={error} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<Wallet size={24} />} title="Nenhuma obra com você ainda" text="Quando marcarem seus dias numa obra, a sua parte aparece aqui." />
        ) : (
          <>
            <div className="bg-hero rounded-3xl p-5 text-white">
              <p className="text-sm text-hero-muted">Falta você receber</p>
              <p className="text-3xl font-bold num mt-0.5">{formatBRL(due)}</p>
              <div className="flex gap-6 mt-3 text-sm">
                <span>
                  <span className="block text-hero-muted">Sua parte</span>
                  <span className="num font-semibold">{formatBRL(share)}</span>
                </span>
                <span>
                  <span className="block text-hero-muted">Já recebeu</span>
                  <span className="num font-semibold">{formatBRL(paid)}</span>
                </span>
                <span>
                  <span className="block text-hero-muted">Dias</span>
                  <span className="num font-semibold">{total('my_days')}</span>
                </span>
              </div>
            </div>
            <p className="text-xs text-muted mt-2 ml-1">
              Sua parte = lucro da obra (recebido − gastos), menos a % da empresa, dividido pelos dias de cada um.
            </p>

            <div className="mt-5">
              <SectionTitle>Por obra</SectionTitle>
              <div className="space-y-2.5">
                {rows.map(r => {
                  const st = statusInfo(r.status);
                  const rDue = Math.max(0, Math.round((r.share - r.paid) * 100) / 100);
                  return (
                    <Card key={r.job_id} onClick={() => navigate(`/obra/${r.job_id}`)} className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-base font-semibold text-ink truncate">{r.title}</p>
                          <p className="text-sm text-muted">
                            {r.my_days} de {r.total_days} {r.total_days === 1 ? 'diária' : 'diárias'}
                            {r.last_day && ` · último dia ${isoToBR(r.last_day).slice(0, 5)}`}
                          </p>
                        </div>
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </div>
                      <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-line text-sm">
                        <Cell label="Sua parte" value={formatBRL(r.share)} />
                        <Cell label="Recebeu" value={formatBRL(r.paid)} />
                        <Cell label="Falta" value={formatBRL(rDue)} tone={rDue > 0 ? 'text-warn' : 'text-income'} />
                      </div>
                      {r.share_full > r.share && (
                        <p className="text-xs text-muted mt-2 flex items-center gap-1">
                          Se o cliente pagar tudo, sua parte vai para <strong className="num text-ink">{formatBRL(r.share_full)}</strong>
                          <ChevronRight size={14} className="ml-auto" />
                        </p>
                      )}
                    </Card>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </Page>
    </>
  );
}

function Cell({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted">{label}</p>
      <p className={cx('num font-semibold truncate', tone || 'text-ink')}>{value}</p>
    </div>
  );
}
