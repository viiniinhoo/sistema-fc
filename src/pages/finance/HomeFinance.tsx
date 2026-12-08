import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { formatBRL } from '../../lib/format';
import { buildView, loadFinance, type FinanceView } from '../../services/financeService';
import { todayISO } from '../../services/jobsService';
import { Card, SectionLink, SectionTitle } from '../../components/ui';

// Bloco do Início (só quem vê o financeiro): caixa, a receber e a pagar
export function HomeFinance() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const allowed = can('financeiro');
  const [view, setView] = useState<FinanceView | null>(null);

  useEffect(() => {
    if (!allowed) return;
    loadFinance()
      .then(d => (d.jobs.length ? setView(buildView(d, todayISO().slice(0, 7), 'all')) : setView(null)))
      .catch(() => setView(null));
  }, [allowed]);

  if (!allowed || !view) return null;
  const items = [
    { label: 'Caixa da LVC', value: view.totals.companyCash, tone: 'text-gold-ink' },
    { label: 'A receber', value: view.totals.toReceive, tone: 'text-accent' },
    { label: 'A pagar à equipe', value: view.totals.toPayTeam, tone: view.totals.toPayTeam > 0 ? 'text-warn' : 'text-ink' },
  ];

  return (
    <div className="mt-5">
      <SectionTitle action={<SectionLink to="/financeiro">Abrir</SectionLink>}>Financeiro</SectionTitle>
      <Card onClick={() => navigate('/financeiro')} className="p-4">
        <div className="grid grid-cols-3 gap-2">
          {items.map(i => (
            <div key={i.label} className="min-w-0">
              <p className="text-xs text-muted leading-tight">{i.label}</p>
              <p className={`num text-base font-bold truncate ${i.tone}`}>{formatBRL(i.value)}</p>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted mt-3 pt-3 border-t border-line flex items-center">
          Recebido no mês: <strong className="num text-ink ml-1">{formatBRL(view.month.received)}</strong>
          <ChevronRight size={18} className="ml-auto" />
        </p>
      </Card>
    </div>
  );
}
