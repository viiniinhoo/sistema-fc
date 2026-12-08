import { useEffect, useState } from 'react';
import { cx, inputClass } from './ui/styles';

// Campo de dinheiro: aceita "1.234,56", "1234,56" ou "1234.56". Mostra "R$" na frente.
export const parseMoney = (s: string) => {
  const t = s.trim();
  if (!t) return 0;
  const normalized = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
  const n = Number(normalized.replace(/[^\d.-]/g, ''));
  return isNaN(n) ? 0 : Math.round(n * 100) / 100;
};

const show = (v: number) => (v ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '');

export function MoneyInput({
  value,
  onChange,
  className,
  autoFocus,
  placeholder = '0,00',
}: {
  value: number;
  onChange: (v: number) => void;
  className?: string;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  const [text, setText] = useState(show(value));
  const [focused, setFocused] = useState(false);

  // Valor trocado de fora (ex.: "preencher com o que falta")
  useEffect(() => {
    if (!focused) setText(show(value));
  }, [value, focused]);

  return (
    <div className="relative">
      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted font-semibold pointer-events-none">R$</span>
      <input
        inputMode="decimal"
        autoFocus={autoFocus}
        value={text}
        placeholder={placeholder}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setText(show(parseMoney(text)));
        }}
        onChange={e => {
          const t = e.target.value.replace(/[^\d.,]/g, '');
          setText(t);
          onChange(parseMoney(t));
        }}
        className={cx(inputClass, 'pl-12 num font-semibold', className)}
      />
    </div>
  );
}
