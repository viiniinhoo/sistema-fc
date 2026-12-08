import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ChevronRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { formatBRL } from '../../lib/format';
import { isoToBR, listPendingReceivables, type PendingReceivable } from '../../services/jobsService';
import { Card } from '../../components/ui';

// Aviso: obras concluídas com valor do cliente ainda a receber (Início e Financeiro)
export function PendingReceivables({ className = 'mt-5' }: { className?: string }) {
  const navigate = useNavigate();
  const { can } = useAuth();
  const allowed = can('financeiro');
  const [list, setList] = useState<PendingReceivable[]>([]);

  useEffect(() => {
    if (!allowed) return;
    listPendingReceivables()
      .then(setList)
      .catch(() => setList([]));
  }, [allowed]);

  if (!allowed || list.length === 0) return null;
  const total = list.reduce((s, j) => s + j.due, 0);

  return (
    <div className={className}>
      <Card className="bg-warn-soft! border-warn-line! overflow-hidden">
        <div className="flex gap-3 p-4 pb-3">
          <AlertTriangle size={22} className="text-warn shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-base font-semibold text-ink">
              {list.length === 1 ? 'Obra concluída com valor a receber' : `${list.length} obras concluídas com valor a receber`}
            </p>
            <p className="text-sm text-muted">
              Total pendente: <strong className="num text-warn">{formatBRL(total)}</strong>
            </p>
          </div>
        </div>
        <div className="divide-y divide-warn-line border-t border-warn-line">
          {list.map(j => (
            <button
              key={j.id}
              type="button"
              onClick={() => navigate(`/obra/${j.id}?aba=recebido`)}
              className="w-full flex items-center gap-3 px-4 py-3 text-left active:bg-surface/50"
            >
              <span className="flex-1 min-w-0">
                <span className="block text-base font-semibold text-ink truncate">{j.client || 'Sem cliente'}</span>
                <span className="block text-sm text-muted truncate">
                  {j.title}
                  {j.endDate ? ` · concluída ${isoToBR(j.endDate).slice(0, 5)}` : ''}
                </span>
                <span className="block text-xs text-muted num">
                  Recebido {formatBRL(j.received)} de {formatBRL(j.contract)}
                </span>
              </span>
              <span className="text-right shrink-0">
                <span className="block text-xs text-muted">Falta</span>
                <span className="block num text-base font-bold text-warn">{formatBRL(j.due)}</span>
              </span>
              <ChevronRight size={18} className="text-muted shrink-0" />
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
