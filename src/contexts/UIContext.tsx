import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'info';
interface Toast { id: number; msg: string; kind: ToastKind }

interface UIContextType {
  // Barra inferior escondida enquanto um painel está aberto
  isBottomNavVisible: boolean;
  setBottomNavVisible: (v: boolean) => void;
  // Avisos rápidos no topo (substituem o alert)
  showToast: (msg: string, kind?: ToastKind) => void;
}

const UIContext = createContext<UIContextType | undefined>(undefined);

export function UIProvider({ children }: { children: React.ReactNode }) {
  const [hiddenCount, setHiddenCount] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  // Contador: vários painéis abertos ao mesmo tempo não brigam entre si
  const setBottomNavVisible = useCallback((v: boolean) => {
    setHiddenCount(c => Math.max(0, c + (v ? -1 : 1)));
  }, []);

  const showToast = useCallback((msg: string, kind: ToastKind = 'success') => {
    const id = nextId.current++;
    setToasts(t => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4000);
  }, []);

  return (
    <UIContext.Provider value={{ isBottomNavVisible: hiddenCount === 0, setBottomNavVisible, showToast }}>
      {children}
      <div
        className="fixed top-0 inset-x-0 z-[300] flex flex-col items-center gap-2 px-4 pointer-events-none"
        style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
        aria-live="polite"
      >
        {toasts.map(t => {
          const Icon = t.kind === 'success' ? CheckCircle2 : t.kind === 'error' ? AlertCircle : Info;
          const tone =
            t.kind === 'success' ? 'text-income' : t.kind === 'error' ? 'text-expense' : 'text-accent';
          return (
            <div
              key={t.id}
              className="anim-down pointer-events-auto max-w-md w-full bg-surface border border-line shadow-lg rounded-2xl px-4 py-3 flex items-start gap-3"
              onClick={() => setToasts(x => x.filter(y => y.id !== t.id))}
            >
              <Icon size={20} className={`${tone} shrink-0 mt-px`} />
              <span className="text-base text-ink">{t.msg}</span>
            </div>
          );
        })}
      </div>
    </UIContext.Provider>
  );
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useUI must be used within UIProvider');
  return ctx;
}

export const useToast = () => useUI().showToast;
