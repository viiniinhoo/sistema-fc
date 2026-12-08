import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, FileText, Package, Zap, Users, ChevronRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { firstName, formatBRL, formatRelativeDate } from '../lib/format';
import { ActiveJobs } from './jobs/ActiveJobs';
import { HomeFinance } from './finance/HomeFinance';
import { PendingReceivables } from './finance/PendingReceivables';
import { Card, EmptyState, IconTile, ListSkeleton, MyAvatar, Page, SectionLink, SectionTitle, TopBar, type Tone } from '../components/ui';

interface ActivityItem {
  id: string;
  type: 'budget' | 'proposal' | 'qdc' | 'material';
  title: string;
  subtitle?: string;
  value?: number;
  created_at: string;
  created_by?: string;
}

const TYPE_INFO: Record<ActivityItem['type'], { label: string; icon: React.ElementType; tone: Tone; path: string }> = {
  proposal: { label: 'Proposta', icon: Briefcase, tone: 'gold', path: '/proposta/' },
  budget: { label: 'Orçamento', icon: FileText, tone: 'primary', path: '/orcamento/' },
  material: { label: 'Materiais', icon: Package, tone: 'income', path: '/lista/' },
  qdc: { label: 'Quadro QDC', icon: Zap, tone: 'hero', path: '/qdc/' },
};

const QUICK = [
  { to: '/proposta/nova', label: 'Nova proposta', icon: Briefcase, tone: 'gold' as Tone },
  { to: '/orcamento/novo', label: 'Novo orçamento', icon: FileText, tone: 'primary' as Tone },
  { to: '/lista/nova', label: 'Nova lista', icon: Package, tone: 'income' as Tone },
  { to: '/qdc/novo', label: 'Novo QDC', icon: Zap, tone: 'hero' as Tone },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const { displayName } = useAuth();
  const [stats, setStats] = useState({ budgets: 0, proposals: 0, qdcs: 0, materials: 0, clients: 0 });
  const [recent, setRecent] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  const today = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

  useEffect(() => {
    (async () => {
      try {
        const [b, c, m, p, q, bR, mR, pR, qR] = await Promise.all([
          supabase.from('budgets').select('*', { count: 'exact', head: true }),
          supabase.from('clients').select('*', { count: 'exact', head: true }),
          supabase.from('material_lists').select('*', { count: 'exact', head: true }),
          supabase.from('commercial_proposals').select('*', { count: 'exact', head: true }),
          supabase.from('qdc_panels').select('*', { count: 'exact', head: true }),
          supabase.from('budgets').select('id, client_name, total_value, created_at, created_by').order('created_at', { ascending: false }).limit(5),
          supabase.from('material_lists').select('id, name, created_at, created_by, clients(name)').order('created_at', { ascending: false }).limit(5),
          supabase.from('commercial_proposals').select('id, name, total_value, created_at, created_by, clients(name)').order('created_at', { ascending: false }).limit(5),
          supabase.from('qdc_panels').select('id, name, created_at, created_by, clients(name)').order('created_at', { ascending: false }).limit(5),
        ]);

        const clientName = (x: any) => (Array.isArray(x?.clients) ? x.clients[0]?.name : x?.clients?.name) || undefined;

        const combined: ActivityItem[] = [
          ...(bR.data || []).map((x: any) => ({ id: x.id, type: 'budget' as const, title: x.client_name || 'Orçamento', value: Number(x.total_value || 0), created_at: x.created_at, created_by: x.created_by })),
          ...(mR.data || []).map((x: any) => ({ id: x.id, type: 'material' as const, title: x.name || 'Lista de materiais', subtitle: clientName(x), created_at: x.created_at, created_by: x.created_by })),
          ...(pR.data || []).map((x: any) => ({ id: x.id, type: 'proposal' as const, title: x.name || 'Proposta comercial', subtitle: clientName(x), value: Number(x.total_value || 0), created_at: x.created_at, created_by: x.created_by })),
          ...(qR.data || []).map((x: any) => ({ id: x.id, type: 'qdc' as const, title: x.name || 'Quadro QDC', subtitle: clientName(x), created_at: x.created_at, created_by: x.created_by })),
        ]
          .sort((a, z) => new Date(z.created_at).getTime() - new Date(a.created_at).getTime())
          .slice(0, 6);

        setStats({ budgets: b.count || 0, clients: c.count || 0, materials: m.count || 0, proposals: p.count || 0, qdcs: q.count || 0 });
        setRecent(combined);
      } catch (err) {
        console.error('Erro ao carregar o início:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const counters = [
    { label: 'Propostas', value: stats.proposals, icon: Briefcase, tone: 'gold' as Tone, to: '/documentos?tipo=propostas' },
    { label: 'Orçamentos', value: stats.budgets, icon: FileText, tone: 'primary' as Tone, to: '/documentos?tipo=orcamentos' },
    { label: 'Listas', value: stats.materials, icon: Package, tone: 'income' as Tone, to: '/documentos?tipo=listas' },
    { label: 'Quadros QDC', value: stats.qdcs, icon: Zap, tone: 'hero' as Tone, to: '/documentos?tipo=qdc' },
    { label: 'Clientes', value: stats.clients, icon: Users, tone: 'neutral' as Tone, to: '/clientes' },
  ];

  return (
    <>
      <TopBar title="Início" right={<MyAvatar className="md:hidden" />} />
      <Page wide>
        <div className="md:grid md:grid-cols-2 md:gap-6">
          <div>
            {/* Saudação */}
            <div className="bg-hero rounded-3xl p-5 text-white relative overflow-hidden">
              <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-primary/25 blur-2xl pointer-events-none" />
              <div className="absolute -left-8 -bottom-12 w-36 h-36 rounded-full bg-gold/15 blur-2xl pointer-events-none" />
              <p className="relative text-sm text-hero-muted first-letter:uppercase">{today}</p>
              <h2 className="relative text-2xl font-semibold mt-1">
                Olá, <span className="text-gold">{firstName(displayName) || 'equipe'}</span>
              </h2>
              <p className="relative text-sm text-hero-muted mt-1">LVC Elétrica · o que vamos fazer hoje?</p>
            </div>

            <PendingReceivables />
            <ActiveJobs />
            <HomeFinance />

            {/* Criar rápido */}
            <div className="mt-5">
              <SectionTitle>Criar</SectionTitle>
              <div className="grid grid-cols-2 gap-2.5">
                {QUICK.map(q => (
                  <Card key={q.to} onClick={() => navigate(q.to)} className="p-3.5 flex items-center gap-3 min-h-[72px]">
                    <IconTile tone={q.tone}>
                      <q.icon size={20} />
                    </IconTile>
                    <span className="text-base font-semibold text-ink leading-tight">{q.label}</span>
                  </Card>
                ))}
              </div>
            </div>

            {/* Resumo */}
            <div className="mt-5">
              <SectionTitle>Resumo</SectionTitle>
              <div className="grid grid-cols-2 gap-2.5">
                {counters.map((c, i) => (
                  <Card key={c.label} onClick={() => navigate(c.to)} className={`p-3.5 ${i === counters.length - 1 ? 'col-span-2' : ''}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted font-medium">{c.label}</span>
                      <c.icon size={18} className="text-muted" />
                    </div>
                    <p className="num text-2xl font-semibold text-ink mt-1">{loading ? '–' : c.value}</p>
                  </Card>
                ))}
              </div>
            </div>
          </div>

          {/* Últimos documentos */}
          <div className="mt-5 md:mt-0">
            <SectionTitle action={<SectionLink to="/documentos">Ver todos</SectionLink>}>Últimos documentos</SectionTitle>
            {loading ? (
              <ListSkeleton />
            ) : recent.length === 0 ? (
              <EmptyState title="Nada criado ainda" text="Use os botões de Criar para começar." />
            ) : (
              <Card className="divide-y divide-line overflow-hidden">
                {recent.map(item => {
                  const info = TYPE_INFO[item.type];
                  return (
                    <button
                      key={`${item.type}-${item.id}`}
                      type="button"
                      onClick={() => navigate(info.path + item.id)}
                      className="w-full flex items-center gap-3 p-3.5 text-left active:bg-surface-2 transition"
                    >
                      <IconTile tone={info.tone} size={40}>
                        <info.icon size={18} />
                      </IconTile>
                      <div className="min-w-0 flex-1">
                        <p className="text-base font-semibold text-ink truncate">{item.title}</p>
                        <p className="text-sm text-muted truncate">
                          {[info.label, item.subtitle, formatRelativeDate(item.created_at)].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      {item.value ? <span className="num text-sm font-semibold text-income shrink-0">{formatBRL(item.value)}</span> : null}
                      <ChevronRight size={18} className="text-muted shrink-0" />
                    </button>
                  );
                })}
              </Card>
            )}
          </div>
        </div>
      </Page>
    </>
  );
}
