import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { 
  FileText, 
  Users, 
  Package, 
  PlusCircle, 
  ArrowRight, 
  Zap, 
  Briefcase, 
  ChevronRight,
  Clock,
  Sparkles,
  TrendingUp,
  UserCheck
} from 'lucide-react';
import { syncOfflineData } from '../services/offlineSync';
import { useAuth } from '../contexts/AuthContext';

interface ActivityItem {
  id: string;
  type: 'budget' | 'proposal' | 'qdc' | 'material';
  title: string;
  subtitle?: string;
  value?: number;
  status?: string;
  created_at: string;
  created_by?: string;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const userName = user?.user_metadata?.name?.split(' ')[0] || 'Mestre';
  const [stats, setStats] = useState({
    budgets: 0,
    proposals: 0,
    qdcs: 0,
    materials: 0,
    clients: 0
  });
  const [recentActivities, setRecentActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Formatted Current Date (pt-BR)
  const currentDateFormatted = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long'
  });

  useEffect(() => {
    // Sync offline data then fetch counts & recent items
    syncOfflineData().then(() => {
      fetchDashboardData();
    });
  }, []);

  const fetchDashboardData = async () => {
    try {
      // Parallel fetches for speed & resilience
      const [
        { count: budgetsCount },
        { count: clientsCount },
        { count: materialsCount },
        { count: proposalsCount },
        { count: qdcsCount },
        { data: budgetRecents },
        { data: materialRecents },
        { data: proposalRecents },
        { data: qdcRecents }
      ] = await Promise.all([
        supabase.from('budgets').select('*', { count: 'exact', head: true }),
        supabase.from('clients').select('*', { count: 'exact', head: true }),
        supabase.from('material_lists').select('*', { count: 'exact', head: true }),
        supabase.from('commercial_proposals').select('*', { count: 'exact', head: true }),
        supabase.from('qdc_panels').select('*', { count: 'exact', head: true }),
        supabase.from('budgets').select('id, client_name, total_value, status, created_at, created_by').order('created_at', { ascending: false }).limit(4),
        supabase.from('material_lists').select('id, name, created_at, created_by').order('created_at', { ascending: false }).limit(4),
        supabase.from('commercial_proposals').select('id, title, client_name, total_value, created_at').order('created_at', { ascending: false }).limit(4),
        supabase.from('qdc_panels').select('id, name, client_name, created_at').order('created_at', { ascending: false }).limit(4)
      ]);

      const combined: ActivityItem[] = [
        ...(budgetRecents || []).map(b => ({
          id: b.id,
          type: 'budget' as const,
          title: b.client_name || 'Orçamento sem nome',
          value: b.total_value,
          status: b.status || 'Pendente',
          created_at: b.created_at,
          created_by: b.created_by
        })),
        ...(materialRecents || []).map(m => ({
          id: m.id,
          type: 'material' as const,
          title: m.name || 'Lista de Materiais',
          created_at: m.created_at,
          created_by: m.created_by
        })),
        ...(proposalRecents || []).map(p => ({
          id: p.id,
          type: 'proposal' as const,
          title: p.title || p.client_name || 'Proposta Comercial',
          subtitle: p.client_name,
          value: p.total_value,
          created_at: p.created_at
        })),
        ...(qdcRecents || []).map(q => ({
          id: q.id,
          type: 'qdc' as const,
          title: q.name || 'Quadro de Luz (QDC)',
          subtitle: q.client_name,
          created_at: q.created_at
        }))
      ]
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 6);

      setStats({
        budgets: budgetsCount || 0,
        proposals: proposalsCount || 0,
        qdcs: qdcsCount || 0,
        materials: materialsCount || 0,
        clients: clientsCount || 0
      });
      setRecentActivities(combined);
    } catch (err) {
      console.error('Erro ao carregar dados do dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-4xl mx-auto pb-12 font-sans antialiased">

      {/* Hero Welcome Header */}
      <div className="bg-gradient-to-br from-[#1a2b4b] via-[#0f1a30] to-[#07101f] text-white p-5 sm:p-6 rounded-3xl border border-white/10 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#009ee3]/15 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-amber-500/10 rounded-full blur-2xl pointer-events-none -ml-16 -mb-16"></div>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="bg-[#009ee3]/20 text-[#009ee3] border border-[#009ee3]/40 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                <Sparkles size={10} /> LVC ELÉTRICA SYSTEM
              </span>
              <span className="flex items-center gap-1 text-[10px] font-extrabold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                Operacional
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Fala, <span className="text-[#009ee3]">{userName}</span>! 👋
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm font-medium capitalize mt-1 flex items-center gap-1.5">
              <Clock size={13} className="text-amber-400 shrink-0" />
              {currentDateFormatted}
            </p>
          </div>

          <div className="flex items-center gap-2 pt-2 sm:pt-0">
            <button
              onClick={() => navigate('/clientes')}
              className="bg-white/10 hover:bg-white/20 active:scale-95 text-white px-3.5 py-2 rounded-xl text-xs font-bold transition-all border border-white/10 flex items-center gap-1.5"
            >
              <UserCheck size={14} className="text-amber-400" />
              <span>Clientes</span>
            </button>
            <button
              onClick={() => navigate('/perfil')}
              className="bg-[#009ee3] hover:bg-blue-500 active:scale-95 text-white px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-md"
            >
              <span>Meu Perfil</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Quick Action Grid (4 Primary Creation Hubs) */}
      <div className="space-y-2">
        <h2 className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest px-1 flex items-center gap-1.5">
          <Zap size={13} className="text-amber-500 fill-amber-500/20" /> Ações Rápidas de Criação
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Action 1: Novo Orçamento */}
          <button
            onClick={() => navigate('/orcamento/novo')}
            className="group relative bg-slate-900 dark:bg-[#1a2b4b] hover:bg-slate-800 dark:hover:bg-[#20365e] text-white p-4 rounded-2xl flex flex-col justify-between h-32 border border-slate-800 dark:border-white/10 transition-all active:scale-95 shadow-lg overflow-hidden text-left"
          >
            <div className="absolute -right-3 -bottom-3 text-white/5 group-hover:scale-110 transition-transform">
              <FileText size={70} />
            </div>
            <div className="flex justify-between items-start">
              <div className="p-2.5 rounded-xl bg-[#009ee3]/20 border border-[#009ee3]/30 text-[#009ee3]">
                <PlusCircle size={20} />
              </div>
              <ChevronRight size={16} className="text-slate-500 group-hover:translate-x-1 transition-transform" />
            </div>
            <div>
              <span className="text-[10px] font-black text-[#009ee3] uppercase tracking-wider block">1. Orçamento</span>
              <span className="font-extrabold text-sm text-white leading-tight block">Novo Orçamento</span>
            </div>
          </button>

          {/* Action 2: Nova Proposta Comercial */}
          <button
            onClick={() => navigate('/proposta/nova')}
            className="group relative bg-amber-600 dark:bg-amber-500 hover:bg-amber-500 dark:hover:bg-amber-400 text-slate-950 p-4 rounded-2xl flex flex-col justify-between h-32 border border-amber-400/20 transition-all active:scale-95 shadow-lg overflow-hidden text-left"
          >
            <div className="absolute -right-3 -bottom-3 text-slate-950/10 group-hover:scale-110 transition-transform">
              <Briefcase size={70} />
            </div>
            <div className="flex justify-between items-start">
              <div className="p-2.5 rounded-xl bg-slate-950/20 text-slate-950 border border-slate-950/20">
                <Briefcase size={20} />
              </div>
              <ChevronRight size={16} className="text-slate-900 group-hover:translate-x-1 transition-transform" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider block opacity-75">2. Comercial</span>
              <span className="font-extrabold text-sm leading-tight block">Nova Proposta</span>
            </div>
          </button>

          {/* Action 3: Novo Quadro QDC */}
          <button
            onClick={() => navigate('/qdc/novo')}
            className="group relative bg-[#009ee3] hover:bg-blue-500 text-white p-4 rounded-2xl flex flex-col justify-between h-32 border border-blue-400/30 transition-all active:scale-95 shadow-lg overflow-hidden text-left"
          >
            <div className="absolute -right-3 -bottom-3 text-white/10 group-hover:scale-110 transition-transform">
              <Zap size={70} />
            </div>
            <div className="flex justify-between items-start">
              <div className="p-2.5 rounded-xl bg-white/20 text-white border border-white/20">
                <Zap size={20} />
              </div>
              <ChevronRight size={16} className="text-white/70 group-hover:translate-x-1 transition-transform" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider block opacity-80">3. Elétrica</span>
              <span className="font-extrabold text-sm leading-tight block">Novo QDC</span>
            </div>
          </button>

          {/* Action 4: Nova Lista de Materiais */}
          <button
            onClick={() => navigate('/lista/nova')}
            className="group relative bg-emerald-600 hover:bg-emerald-500 text-white p-4 rounded-2xl flex flex-col justify-between h-32 border border-emerald-400/30 transition-all active:scale-95 shadow-lg overflow-hidden text-left"
          >
            <div className="absolute -right-3 -bottom-3 text-white/10 group-hover:scale-110 transition-transform">
              <Package size={70} />
            </div>
            <div className="flex justify-between items-start">
              <div className="p-2.5 rounded-xl bg-white/20 text-white border border-white/20">
                <Package size={20} />
              </div>
              <ChevronRight size={16} className="text-white/70 group-hover:translate-x-1 transition-transform" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider block opacity-80">4. Suprimentos</span>
              <span className="font-extrabold text-sm leading-tight block">Nova Lista</span>
            </div>
          </button>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="space-y-2">
        <h2 className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest px-1 flex items-center gap-1.5">
          <TrendingUp size={13} className="text-[#009ee3]" /> Resumo do Sistema
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Budgets Count */}
          <div
            onClick={() => navigate('/orcamentos')}
            className="bg-white/90 dark:bg-[#1a2b4b]/90 border border-slate-900/10 dark:border-white/5 rounded-2xl p-4 flex flex-col justify-between h-24 shadow-md cursor-pointer hover:border-[#009ee3]/50 transition-all active:scale-95"
          >
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Orçamentos</span>
              <FileText size={16} className="text-[#009ee3]" />
            </div>
            <span className="text-2xl font-black text-slate-900 dark:text-white">{stats.budgets}</span>
          </div>

          {/* Proposals Count */}
          <div
            onClick={() => navigate('/propostas')}
            className="bg-white/90 dark:bg-[#1a2b4b]/90 border border-slate-900/10 dark:border-white/5 rounded-2xl p-4 flex flex-col justify-between h-24 shadow-md cursor-pointer hover:border-amber-500/50 transition-all active:scale-95"
          >
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Propostas</span>
              <Briefcase size={16} className="text-amber-500" />
            </div>
            <span className="text-2xl font-black text-slate-900 dark:text-white">{stats.proposals}</span>
          </div>

          {/* QDC Count */}
          <div
            onClick={() => navigate('/qdc')}
            className="bg-white/90 dark:bg-[#1a2b4b]/90 border border-slate-900/10 dark:border-white/5 rounded-2xl p-4 flex flex-col justify-between h-24 shadow-md cursor-pointer hover:border-amber-400/50 transition-all active:scale-95"
          >
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Quadros QDC</span>
              <Zap size={16} className="text-amber-400" />
            </div>
            <span className="text-2xl font-black text-slate-900 dark:text-white">{stats.qdcs}</span>
          </div>

          {/* Clients Count */}
          <div
            onClick={() => navigate('/clientes')}
            className="bg-white/90 dark:bg-[#1a2b4b]/90 border border-slate-900/10 dark:border-white/5 rounded-2xl p-4 flex flex-col justify-between h-24 shadow-md cursor-pointer hover:border-emerald-500/50 transition-all active:scale-95"
          >
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Clientes</span>
              <Users size={16} className="text-emerald-500" />
            </div>
            <span className="text-2xl font-black text-slate-900 dark:text-white">{stats.clients}</span>
          </div>
        </div>
      </div>

      {/* Unified Activity Feed */}
      <div className="space-y-3">
        <div className="flex justify-between items-center px-1">
          <h3 className="text-sm font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
            <Clock size={15} className="text-[#009ee3]" /> Últimos Lançamentos
          </h3>
          <button
            onClick={() => navigate('/orcamentos')}
            className="text-[#009ee3] hover:text-blue-400 font-extrabold text-xs uppercase flex items-center gap-1 transition-colors"
          >
            Ver Todos <ArrowRight size={14} />
          </button>
        </div>

        <div className="space-y-2">
          {loading ? (
            <div className="space-y-2">
              <div className="animate-pulse bg-slate-200 dark:bg-[#1a2b4b]/60 h-16 rounded-2xl"></div>
              <div className="animate-pulse bg-slate-200 dark:bg-[#1a2b4b]/60 h-16 rounded-2xl"></div>
            </div>
          ) : recentActivities.length === 0 ? (
            <div className="text-center py-8 text-slate-400 dark:text-slate-500 text-xs font-semibold border border-dashed border-slate-900/15 dark:border-white/10 rounded-2xl bg-slate-100/50 dark:bg-slate-900/20">
              Nenhum registro encontrado ainda no sistema.
            </div>
          ) : (
            recentActivities.map((item) => {
              const navigatePath =
                item.type === 'budget' ? `/orcamento/${item.id}` :
                item.type === 'proposal' ? `/proposta/${item.id}` :
                item.type === 'qdc' ? `/qdc/${item.id}` :
                `/lista/${item.id}`;

              const typeBadge =
                item.type === 'budget' ? { label: 'ORÇAMENTO', color: 'bg-[#009ee3]/10 text-[#009ee3] border-[#009ee3]/20' } :
                item.type === 'proposal' ? { label: 'PROPOSTA', color: 'bg-amber-500/10 text-amber-500 border-amber-500/20' } :
                item.type === 'qdc' ? { label: 'QUADRO QDC', color: 'bg-purple-500/10 text-purple-400 border-purple-500/20' } :
                { label: 'MATERIAIS', color: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' };

              return (
                <div
                  key={`${item.type}-${item.id}`}
                  onClick={() => navigate(navigatePath)}
                  className="bg-white/90 dark:bg-[#1a2b4b]/80 hover:bg-slate-100 dark:hover:bg-[#1e3256] border border-slate-900/10 dark:border-white/5 rounded-2xl p-3.5 flex items-center justify-between cursor-pointer active:scale-[0.99] transition-all shadow-sm group"
                >
                  <div className="flex-1 min-w-0 pr-3">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-wider border ${typeBadge.color}`}>
                        {typeBadge.label}
                      </span>
                      {item.subtitle && (
                        <span className="text-[10px] text-slate-400 font-bold truncate">
                          {item.subtitle}
                        </span>
                      )}
                    </div>

                    <h4 className="font-extrabold text-slate-900 dark:text-white text-sm truncate group-hover:text-[#009ee3] transition-colors">
                      {item.title}
                    </h4>

                    {item.value !== undefined && item.value > 0 && (
                      <span className="text-xs font-black text-emerald-500 block mt-0.5">
                        {Number(item.value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-white/5 group-hover:bg-[#009ee3]/10 text-slate-400 group-hover:text-[#009ee3] flex items-center justify-center transition-colors">
                      <ArrowRight size={16} />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

    </div>
  );
}
