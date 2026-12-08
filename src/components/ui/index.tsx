import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, Search, X } from 'lucide-react';
import { useUI } from '../../contexts/UIContext';
import { useAuth } from '../../contexts/AuthContext';
import { formatBRL, initials } from '../../lib/format';
import { cx, inputCardClass } from './styles';

/* =====================================================================
   COMPONENTES DA INTERFACE — LVC ELÉTRICA
   Regras: toque mínimo de 44 px, botões com ícone + texto, letras da
   escala fixa (text-xs … text-3xl), cores só pelos nomes de papel.
   ===================================================================== */

/* ---------------- Estrutura da página ---------------- */

// Cabeçalho único de 56 px, fixo no topo.
// Sem "back": mostra a logo (telas principais). Com "back": botão "Voltar" grande.
export function TopBar({
  title,
  subtitle,
  back,
  right,
}: {
  title: string;
  subtitle?: string;
  back?: string | true;
  right?: React.ReactNode;
}) {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const goBack = () => {
    if (typeof back === 'string') navigate(back);
    else if (window.history.length > 1) navigate(-1);
    else navigate('/');
  };

  return (
    <header
      className={cx(
        'sticky top-0 z-30 bg-app/90 backdrop-blur-xl border-b transition-[border-color]',
        scrolled ? 'border-line' : 'border-transparent'
      )}
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
    >
      <div className="h-14 max-w-5xl mx-auto w-full px-3 md:px-6 flex items-center gap-2">
        {back ? (
          <button
            type="button"
            onClick={goBack}
            className="h-11 pl-1 pr-3 -ml-1 rounded-full flex items-center gap-0.5 text-accent font-semibold text-base active:opacity-60 shrink-0"
          >
            <ChevronLeft size={24} strokeWidth={2.4} />
            Voltar
          </button>
        ) : (
          <img src="/logo-app.png" alt="LVC Elétrica" className="w-9 h-9 rounded-xl md:hidden shrink-0" />
        )}
        <div className="flex-1 min-w-0">
          <h1 className={cx('font-semibold text-ink truncate', back ? 'text-base' : 'text-lg')}>{title}</h1>
          {subtitle && <p className="text-xs text-muted truncate -mt-0.5">{subtitle}</p>}
        </div>
        {right && <div className="flex items-center gap-1 shrink-0">{right}</div>}
      </div>
    </header>
  );
}

// Corpo da tela. "actionBar" deixa espaço para a barra fixa de ações dos editores.
export function Page({
  children,
  className,
  actionBar,
  wide,
}: {
  children: React.ReactNode;
  className?: string;
  actionBar?: boolean;
  wide?: boolean;
}) {
  return (
    <div
      className={cx(
        'mx-auto w-full px-4 md:px-6 pt-3',
        wide ? 'max-w-5xl' : 'max-w-3xl',
        actionBar ? 'pb-36' : 'pb-28 md:pb-10',
        className
      )}
    >
      {children}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-2.5 mt-1 min-h-9">
      <h2 className="text-base font-semibold text-ink">{children}</h2>
      {action}
    </div>
  );
}

export function SectionLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="text-sm font-semibold text-accent h-9 px-2 -mr-2 flex items-center">
      {children}
    </Link>
  );
}

/* ---------------- Controles pequenos ---------------- */

export function Avatar({ name, size = 36, className }: { name?: string; size?: number; className?: string }) {
  return (
    <div
      className={cx('rounded-full flex items-center justify-center text-white font-semibold shrink-0 bg-hero', className)}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      aria-hidden
    >
      {initials(name)}
    </div>
  );
}

export function MyAvatar({ size = 36, className }: { size?: number; className?: string }) {
  const { displayName } = useAuth();
  return (
    <Link to="/perfil" aria-label="Meu perfil" className={cx('active:scale-95 transition', className)}>
      <Avatar name={displayName} size={size} />
    </Link>
  );
}

// Botão só de ícone: usar apenas no cabeçalho, sempre com "label" (lido pelo leitor de tela)
export function IconButton({
  label,
  onClick,
  children,
  className,
}: {
  label: string;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cx('w-11 h-11 rounded-full flex items-center justify-center text-muted active:scale-95 transition', className)}
    >
      {children}
    </button>
  );
}

export function Amount({ value, className }: { value: number | string | null | undefined; className?: string }) {
  return <span className={cx('num whitespace-nowrap', className)}>{formatBRL(value)}</span>;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: React.ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={cx('flex bg-surface-2 rounded-2xl p-1 gap-1', className)} role="tablist">
      {options.map(o => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cx(
              'flex-1 h-10 rounded-xl text-sm transition flex items-center justify-center gap-1.5 min-w-0 px-2',
              active ? 'bg-surface text-ink font-semibold shadow-sm' : 'text-muted font-medium'
            )}
          >
            <span className="truncate">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Chip({
  active,
  onClick,
  children,
  count,
}: {
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  count?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'h-10 px-4 rounded-full text-sm whitespace-nowrap border transition active:scale-95 shrink-0 flex items-center gap-1.5',
        active ? 'bg-primary border-primary text-white font-semibold' : 'bg-surface border-line text-ink font-medium'
      )}
    >
      {children}
      {count !== undefined && (
        <span className={cx('num text-xs rounded-full px-1.5 min-w-5 h-5 flex items-center justify-center', active ? 'bg-white/25' : 'bg-surface-2 text-muted')}>
          {count}
        </span>
      )}
    </button>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-4 px-4 md:mx-0 md:px-0 pb-1">{children}</div>;
}

export function Card({
  children,
  className,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cx('bg-surface border border-line rounded-2xl text-left w-full min-w-0 block', onClick && 'active:scale-[0.99] transition', className)}
    >
      {children}
    </Tag>
  );
}

export type Tone = 'primary' | 'gold' | 'income' | 'expense' | 'warn' | 'neutral' | 'hero';

const TONES: Record<Tone, string> = {
  primary: 'bg-primary-soft text-accent',
  gold: 'bg-gold-soft text-gold-ink',
  income: 'bg-income-soft text-income',
  expense: 'bg-expense-soft text-expense',
  warn: 'bg-warn-soft text-warn',
  neutral: 'bg-surface-2 text-muted',
  hero: 'bg-hero text-white',
};

// Ícone em quadrado arredondado
export function IconTile({ children, tone = 'primary', size = 44 }: { children: React.ReactNode; tone?: Tone; size?: number }) {
  return (
    <div className={cx('rounded-xl flex items-center justify-center shrink-0', TONES[tone])} style={{ width: size, height: size }}>
      {children}
    </div>
  );
}

// Etiqueta pequena (tipo do documento, status)
export function Badge({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: Tone }) {
  return (
    <span className={cx('inline-flex items-center h-6 px-2 rounded-lg text-xs font-semibold whitespace-nowrap', TONES[tone])}>
      {children}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="text-center py-10 px-6 bg-surface border border-dashed border-line rounded-2xl">
      {icon && <div className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-surface-2 text-muted flex items-center justify-center">{icon}</div>}
      <p className="text-base font-semibold text-ink">{title}</p>
      {text && <p className="text-sm text-muted mt-1">{text}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2.5" aria-label="Carregando">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-24 rounded-2xl bg-surface border border-line animate-pulse" />
      ))}
    </div>
  );
}

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'dangerSoft' | 'ghost' | 'gold';

export function Button({
  children,
  onClick,
  variant = 'primary',
  type = 'button',
  disabled,
  className,
  full = true,
  size = 'lg',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: ButtonVariant;
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
  full?: boolean;
  size?: 'lg' | 'md';
}) {
  const styles: Record<ButtonVariant, string> = {
    primary: 'bg-primary text-white',
    secondary: 'bg-surface-2 text-ink',
    outline: 'bg-surface border border-line text-ink',
    danger: 'bg-expense text-white',
    dangerSoft: 'bg-expense-soft text-expense',
    ghost: 'text-muted',
    gold: 'bg-gold text-[#1a2b4b]',
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cx(
        'rounded-2xl font-semibold flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100',
        size === 'lg' ? 'h-12 px-5 text-base' : 'h-11 px-4 text-sm',
        full && 'w-full',
        styles[variant],
        className
      )}
    >
      {children}
    </button>
  );
}

// Campo de formulário: rótulo + caixa cinza (letra de 16 px no campo evita zoom no iPhone)
export function Field({ label, children, hint }: { label?: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      {label && <span className="block text-sm font-medium text-muted mb-1.5 ml-1">{label}</span>}
      {children}
      {hint && <span className="block text-xs text-muted mt-1 ml-1">{hint}</span>}
    </label>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Buscar…',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
      <input
        type="search"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className={cx(inputCardClass, 'pl-12 pr-12')}
      />
      {value && (
        <button
          type="button"
          aria-label="Limpar busca"
          onClick={() => onChange('')}
          className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full text-muted flex items-center justify-center"
        >
          <X size={18} />
        </button>
      )}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx('w-13 h-8 rounded-full p-1 transition shrink-0', checked ? 'bg-primary' : 'bg-line')}
    >
      <span className={cx('block w-6 h-6 rounded-full bg-white shadow transition-transform', checked && 'translate-x-5')} />
    </button>
  );
}

/* ---------------- Barra fixa de ações (editores) ---------------- */

// Fica sempre visível embaixo, ao alcance do polegar. No tablet, respeita o menu lateral.
export function ActionBar({ children }: { children: React.ReactNode }) {
  const { setBottomNavVisible } = useUI();
  useEffect(() => {
    setBottomNavVisible(false);
    return () => setBottomNavVisible(true);
  }, [setBottomNavVisible]);

  return (
    <div
      className="fixed bottom-0 inset-x-0 md:left-[88px] z-[105] bg-surface/95 backdrop-blur-xl border-t border-line"
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)' }}
    >
      <div className="max-w-3xl mx-auto px-4 md:px-6 pt-2.5 flex gap-2.5">{children}</div>
    </div>
  );
}

/* ---------------- Painel que sobe de baixo / janela no tablet ---------------- */

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const { setBottomNavVisible } = useUI();
  const [dragY, setDragY] = useState(0);
  const startY = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    setBottomNavVisible(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCloseRef.current();
    window.addEventListener('keydown', onKey);
    return () => {
      setBottomNavVisible(true);
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, setBottomNavVisible]);

  if (!open) return null;

  // Arrastar para baixo pela alça fecha o painel
  const onTouchStart = (e: React.TouchEvent) => (startY.current = e.touches[0].clientY);
  const onTouchMove = (e: React.TouchEvent) => {
    if (startY.current === null) return;
    setDragY(Math.max(0, e.touches[0].clientY - startY.current));
  };
  const onTouchEnd = () => {
    if (dragY > 90) onClose();
    setDragY(0);
    startY.current = null;
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-end md:items-center justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-overlay anim-fade" onClick={onClose} />
      <div
        className="relative w-full md:max-w-[520px] md:px-4"
        style={{ transform: dragY ? `translateY(${dragY}px)` : undefined, transition: dragY ? 'none' : 'transform 0.2s' }}
      >
        <div className="bg-surface rounded-t-[28px] md:rounded-[28px] anim-sheet md:anim-pop flex flex-col max-h-[92dvh] border-t md:border border-line">
          <div
            className="pt-2.5 pb-1 md:hidden cursor-grab touch-none"
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
          >
            <div className="w-10 h-1.5 rounded-full bg-line mx-auto" />
          </div>
          {title && (
            <div className="flex items-center justify-between px-5 pt-1 md:pt-5 pb-2 gap-3">
              <h2 className="text-lg font-semibold text-ink">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-3 -mr-2 rounded-full bg-surface-2 text-muted flex items-center gap-1 text-sm font-medium shrink-0"
              >
                <X size={18} /> Fechar
              </button>
            </div>
          )}
          <div className="overflow-y-auto px-5 pb-4 flex-1 overscroll-contain">{children}</div>
          {footer && (
            <div className="px-5 pt-3 border-t border-line" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}>
              {footer}
            </div>
          )}
          {!footer && <div style={{ height: 'env(safe-area-inset-bottom, 0px)' }} />}
        </div>
      </div>
    </div>
  );
}

// Confirmação (substitui o window.confirm)
export function ConfirmSheet({
  open,
  title,
  text,
  confirmLabel = 'Confirmar',
  danger = true,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  text?: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose}>
      <div className="pt-3 pb-1 text-center">
        <p className="text-lg font-semibold text-ink">{title}</p>
        {text && <p className="text-base text-muted mt-2">{text}</p>}
        <div className="mt-6 space-y-2">
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

// Hook para confirmações: const confirm = useConfirm(); if (await confirm({...})) …
export function useConfirm() {
  const [state, setState] = useState<{
    title: string;
    text?: string;
    confirmLabel?: string;
    danger?: boolean;
    resolve: (v: boolean) => void;
  } | null>(null);

  const ask = (opts: { title: string; text?: string; confirmLabel?: string; danger?: boolean }) =>
    new Promise<boolean>(resolve => setState({ ...opts, resolve }));

  const close = (v: boolean) => {
    state?.resolve(v);
    setState(null);
  };

  const element = (
    <ConfirmSheet
      open={!!state}
      title={state?.title || ''}
      text={state?.text}
      confirmLabel={state?.confirmLabel}
      danger={state?.danger ?? true}
      onConfirm={() => close(true)}
      onClose={() => close(false)}
    />
  );

  return [ask, element] as const;
}

/* ---------------- Peças dos editores ---------------- */

// Bloco numerado de um editor: "1. Serviços", com explicação e algo à direita (total, contagem)
export function Section({
  title,
  subtitle,
  right,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cx('bg-surface border border-line rounded-2xl p-4 mb-4', className)}>
      <div className="flex items-start justify-between gap-3 mb-3.5">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          {subtitle && <p className="text-sm text-muted mt-0.5">{subtitle}</p>}
        </div>
        {right && <div className="shrink-0">{right}</div>}
      </div>
      {children}
    </section>
  );
}

// Botão "+ Adicionar …" tracejado, largo, no fim de uma lista de itens
export function AddRowButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full h-12 border-2 border-dashed border-primary/40 rounded-2xl flex items-center justify-center gap-2 text-accent font-semibold text-base active:bg-primary-soft transition"
    >
      {children}
    </button>
  );
}

// Botões pequenos de cada item (subir, descer, remover): 40 px, com rótulo para leitor de tela
export function RowButton({
  label,
  onClick,
  children,
  danger,
  disabled,
  withText,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  withText?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cx(
        'h-10 rounded-xl flex items-center justify-center gap-1 text-sm font-semibold active:scale-95 transition disabled:opacity-30 shrink-0',
        withText ? 'px-3' : 'w-10',
        danger ? 'bg-expense-soft text-expense' : 'bg-surface-2 text-muted'
      )}
    >
      {children}
      {withText && <span>{label}</span>}
    </button>
  );
}

export function EditorLoading({ title }: { title: string }) {
  return (
    <>
      <TopBar title={title} back />
      <Page>
        <ListSkeleton rows={4} />
      </Page>
    </>
  );
}
