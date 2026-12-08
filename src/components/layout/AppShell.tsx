import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  FolderOpen,
  Users,
  Plus,
  LayoutGrid,
  UserRound,
  LogOut,
  Briefcase,
  FileText,
  Package,
  Zap,
  UserPlus,
  WifiOff,
  Sun,
  Moon,
  SunMoon,
  Settings,
  ChevronRight,
  HardHat,
  BarChart3,
  Wallet,
} from 'lucide-react';
import { useUI } from '../../contexts/UIContext';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme, type ThemeChoice } from '../../contexts/ThemeContext';
import { syncOfflineData } from '../../services/offlineSync';
import { Avatar, Segmented, Sheet, useConfirm } from '../ui';
import { cx } from '../ui/styles';

type NavEntry = { to: string; label: string; icon: React.ElementType; match?: string[] };

// Telas principais (barra de baixo no celular, menu lateral no tablet)
const NAV: NavEntry[] = [
  { to: '/', label: 'Início', icon: Home },
  {
    to: '/documentos',
    label: 'Documentos',
    icon: FolderOpen,
    match: ['/documentos', '/propostas', '/proposta', '/orcamentos', '/orcamento', '/listas', '/lista', '/qdc'],
  },
  { to: '/clientes', label: 'Clientes', icon: Users },
];
const JOBS_NAV: NavEntry = { to: '/obras', label: 'Obras', icon: HardHat, match: ['/obras', '/obra/'] };

// O que o "+" cria
const CREATE_JOB = { to: '/obra/nova', label: 'Obra', hint: 'Para marcar dias, gastos e recebimentos', icon: HardHat, tone: 'bg-gold text-[#1a2b4b]' };
const CREATE = [
  { to: '/proposta/nova', label: 'Proposta comercial', hint: 'Serviços, valores e condições', icon: Briefcase, tone: 'bg-gold-soft text-gold-ink' },
  { to: '/orcamento/novo', label: 'Orçamento', hint: 'Itens com quantidade e preço', icon: FileText, tone: 'bg-primary-soft text-accent' },
  { to: '/lista/nova', label: 'Lista de materiais', hint: 'Materiais sem preço', icon: Package, tone: 'bg-income-soft text-income' },
  { to: '/qdc/novo', label: 'Quadro QDC', hint: 'Circuitos, cabos e disjuntores', icon: Zap, tone: 'bg-hero text-white' },
  { to: '/clientes?novo=1', label: 'Cliente', hint: 'Nome, telefone e endereço', icon: UserPlus, tone: 'bg-surface-2 text-ink' },
];

export default function AppShell() {
  const { isBottomNavVisible, showToast } = useUI();
  const { signOut, displayName, profile, isOwner, can } = useAuth();
  const showJobs = can('obras_ver');
  const [home, docs, clients] = NAV;
  // Celular: Início · Obras · Criar · Documentos · Mais (sem acesso a obras: Clientes no lugar)
  const bottom = showJobs ? [home, JOBS_NAV, docs] : [home, docs, clients];
  const rail = showJobs ? [home, JOBS_NAV, docs, clients] : NAV;
  const createItems = can('obras_editar') ? [CREATE_JOB, ...CREATE] : CREATE;
  const { choice, setChoice } = useTheme();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [createOpen, setCreateOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [confirm, confirmElement] = useConfirm();

  // Volta ao topo ao trocar de tela
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  // Internet: aviso no topo e envio do que ficou guardado no aparelho
  useEffect(() => {
    syncOfflineData();
    const on = () => {
      setIsOnline(true);
      syncOfflineData();
      showToast('Internet de volta. Enviando o que ficou guardado.', 'info');
    };
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, [showToast]);

  const isActive = (item: NavEntry) =>
    item.to === '/' ? pathname === '/' : (item.match || [item.to]).some(m => pathname.startsWith(m));
  const moreActive = pathname.startsWith('/perfil') || (showJobs && pathname.startsWith('/clientes'));
  const settingsActive = pathname.startsWith('/configuracoes');
  const financeActive = pathname.startsWith('/financeiro') || pathname.startsWith('/meus-ganhos');
  const canFinance = can('financeiro');

  const go = (to: string) => {
    setCreateOpen(false);
    setMoreOpen(false);
    navigate(to);
  };

  const handleSignOut = async () => {
    setMoreOpen(false);
    if (await confirm({ title: 'Sair do sistema?', text: 'Você vai precisar do e-mail e da senha para entrar de novo.', confirmLabel: 'Sair' })) {
      await signOut();
      navigate('/login');
    }
  };

  return (
    <div className="min-h-[100dvh] bg-app">
      {!isOnline && (
        <div
          className="sticky top-0 z-40 bg-warn-soft border-b border-warn-line text-warn text-sm font-medium flex items-center justify-center gap-2 px-4 py-2"
          style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 8px)' }}
        >
          <WifiOff size={16} /> Sem internet: o que salvar fica guardado no aparelho
        </div>
      )}

      {/* Tablet e maior: menu lateral */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 z-40 w-[88px] flex-col items-center gap-1 py-4 bg-hero text-white">
        <img src="/logo-app.png" alt="LVC Elétrica" className="w-11 h-11 rounded-xl mb-3" />
        {rail.map(item => (
          <RailItem key={item.to} item={item} active={isActive(item)} />
        ))}
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="mt-2 w-[72px] py-2 rounded-2xl flex flex-col items-center gap-1 text-[#1a2b4b] bg-gold active:scale-95"
        >
          <Plus size={22} strokeWidth={2.6} />
          <span className="text-xs font-semibold">Criar</span>
        </button>
        <div className="mt-auto flex flex-col items-center gap-1">
          {showJobs && (
            <RailItem
              item={canFinance ? { to: '/financeiro', label: 'Finanças', icon: BarChart3 } : { to: '/meus-ganhos', label: 'Ganhos', icon: Wallet }}
              active={financeActive}
            />
          )}
          {isOwner && (
            <RailItem item={{ to: '/configuracoes', label: 'Ajustes', icon: Settings }} active={settingsActive} />
          )}
          <RailItem item={{ to: '/perfil', label: 'Perfil', icon: UserRound }} active={moreActive} />
          <button
            type="button"
            onClick={handleSignOut}
            className="w-[72px] py-2 rounded-2xl flex flex-col items-center gap-1 text-hero-muted active:opacity-60"
          >
            <LogOut size={20} />
            <span className="text-xs font-medium">Sair</span>
          </button>
        </div>
      </aside>

      <main className="md:pl-[88px] min-w-0">
        <Outlet />
      </main>

      {/* Celular: barra de baixo */}
      {isBottomNavVisible && (
        <nav
          className="md:hidden fixed bottom-0 inset-x-0 z-[110] bg-surface/95 backdrop-blur-xl border-t border-line"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          <div className="h-16 flex items-center justify-around px-1">
            <TabItem item={bottom[0]} active={isActive(bottom[0])} />
            <TabItem item={bottom[1]} active={isActive(bottom[1])} />
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="flex flex-col items-center gap-0.5 w-[72px] -mt-5"
            >
              <span className="w-14 h-14 rounded-full bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/30 active:scale-95 border-4 border-app">
                <Plus size={26} strokeWidth={2.6} />
              </span>
              <span className="text-xs font-semibold text-accent">Criar</span>
            </button>
            <TabItem item={bottom[2]} active={isActive(bottom[2])} />
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className={cx('flex flex-col items-center justify-center gap-0.5 w-[72px] h-14', moreActive || settingsActive || financeActive || moreOpen ? 'text-accent' : 'text-muted')}
            >
              <LayoutGrid size={22} />
              <span className="text-xs font-medium">Mais</span>
            </button>
          </div>
        </nav>
      )}

      {/* "+": o que criar */}
      <Sheet open={createOpen} onClose={() => setCreateOpen(false)} title="O que você quer criar?">
        <div className="space-y-2 pb-2">
          {createItems.map(c => (
            <button
              key={c.to}
              type="button"
              onClick={() => go(c.to)}
              className="w-full flex items-center gap-3.5 p-3 rounded-2xl bg-surface-2 active:scale-[0.98] transition text-left"
            >
              <span className={cx('w-12 h-12 rounded-xl flex items-center justify-center shrink-0', c.tone)}>
                <c.icon size={22} />
              </span>
              <span className="min-w-0">
                <span className="block text-base font-semibold text-ink">{c.label}</span>
                <span className="block text-sm text-muted">{c.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </Sheet>

      {/* "Mais" */}
      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title="Mais">
        <div className="pb-2 space-y-4">
          <button
            type="button"
            onClick={() => go('/perfil')}
            className="w-full flex items-center gap-3 p-3 rounded-2xl bg-surface-2 active:scale-[0.98] text-left"
          >
            <Avatar name={displayName} size={48} />
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold text-ink truncate">{displayName || 'Meu perfil'}</span>
              <span className="block text-sm text-muted">
                {profile?.role === 'owner' ? 'Dono' : profile?.job_title || 'Membro'} · Ver meu perfil
              </span>
            </span>
          </button>

          <div className="space-y-2">
            {canFinance && (
              <MoreRow icon={BarChart3} tone="bg-income-soft text-income" title="Financeiro" hint="Caixa, a receber, a pagar e gráficos" onClick={() => go('/financeiro')} />
            )}
            {showJobs && (
              <MoreRow icon={Wallet} tone="bg-gold-soft text-gold-ink" title="Meus ganhos" hint="Sua parte em cada obra" onClick={() => go('/meus-ganhos')} />
            )}
            {showJobs && (
              <MoreRow icon={Users} tone="bg-primary-soft text-accent" title="Clientes" hint="Cadastro, WhatsApp e documentos" onClick={() => go('/clientes')} />
            )}
            {isOwner && (
              <MoreRow icon={Settings} tone="bg-surface-2 text-ink" title="Configurações" hint="Empresa, membros e regras do lucro" onClick={() => go('/configuracoes')} />
            )}
          </div>

          <div>
            <p className="text-sm font-medium text-muted mb-1.5 ml-1">Aparência</p>
            <Segmented<ThemeChoice>
              value={choice}
              onChange={setChoice}
              options={[
                { value: 'light', label: <><Sun size={16} /> Claro</> },
                { value: 'dark', label: <><Moon size={16} /> Escuro</> },
                { value: 'auto', label: <><SunMoon size={16} /> Auto</> },
              ]}
            />
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="w-full h-12 rounded-2xl bg-expense-soft text-expense font-semibold flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <LogOut size={20} /> Sair do sistema
          </button>
        </div>
      </Sheet>

      {confirmElement}
    </div>
  );
}

function TabItem({ item, active }: { item: NavEntry; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      className={cx('flex flex-col items-center justify-center gap-0.5 w-[72px] h-14', active ? 'text-accent' : 'text-muted')}
      aria-current={active ? 'page' : undefined}
    >
      <Icon size={22} strokeWidth={active ? 2.4 : 2} />
      <span className={cx('text-xs', active ? 'font-semibold' : 'font-medium')}>{item.label}</span>
    </Link>
  );
}

function RailItem({ item, active }: { item: NavEntry; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      aria-current={active ? 'page' : undefined}
      className={cx(
        'w-[72px] py-2 rounded-2xl flex flex-col items-center gap-1 transition',
        active ? 'bg-white/12 text-white' : 'text-hero-muted active:opacity-60'
      )}
    >
      <Icon size={22} strokeWidth={active ? 2.4 : 2} />
      <span className="text-xs font-medium leading-tight text-center">{item.label}</span>
    </Link>
  );
}

function MoreRow({
  icon: Icon,
  tone,
  title,
  hint,
  onClick,
}: {
  icon: React.ElementType;
  tone: string;
  title: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="w-full flex items-center gap-3 p-3 rounded-2xl bg-surface-2 active:scale-[0.98] text-left">
      <span className={cx('w-11 h-11 rounded-xl flex items-center justify-center shrink-0', tone)}>
        <Icon size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold text-ink">{title}</span>
        <span className="block text-sm text-muted truncate">{hint}</span>
      </span>
      <ChevronRight size={22} className="text-muted shrink-0" />
    </button>
  );
}
