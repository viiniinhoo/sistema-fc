import { useState } from 'react';
import { formatBRL } from '../../lib/format';
import { cx } from '../../components/ui/styles';

// Gráficos simples em HTML (leves no celular), regras do guia de gráficos:
// barras finas (≤ 24 px) com ponta arredondada só na ponta, legenda sempre que há 2 séries,
// texto sempre na cor de texto (nunca na cor da série), linhas de grade discretas,
// e os números também em tabela.

const compact = (v: number) =>
  Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : v.toLocaleString('pt-BR', { maximumFractionDigits: 0 });

/* ---------- Colunas agrupadas: recebido × gastos por mês ---------- */

export function MonthColumns({
  data,
  selected,
  onSelect,
}: {
  data: { key: string; label: string; received: number; expenses: number }[];
  selected: string;
  onSelect: (key: string) => void;
}) {
  const [table, setTable] = useState(false);
  const max = Math.max(1, ...data.flatMap(d => [d.received, d.expenses]));
  // Escala "redonda" para a linha de cima
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / step) * step;
  const H = 150;

  return (
    <div>
      <Legend items={[{ label: 'Recebido', color: 'bg-chart-1' }, { label: 'Gastos', color: 'bg-chart-2' }]} />
      <div className="relative mt-3" style={{ height: H + 26 }}>
        {/* grade: topo, meio e base */}
        {[1, 0.5, 0].map(f => (
          <div key={f} className="absolute left-0 right-0 border-t border-line" style={{ top: H - H * f }}>
            <span className="absolute -top-2.5 left-0 text-[11px] text-muted bg-surface pr-1 num">{f === 0 ? '0' : compact(top * f)}</span>
          </div>
        ))}
        <div className="absolute inset-x-0 top-0 pl-9 flex items-end" style={{ height: H }}>
          {data.map(d => {
            const active = d.key === selected;
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => onSelect(d.key)}
                aria-label={`${d.label}: recebido ${formatBRL(d.received)}, gastos ${formatBRL(d.expenses)}`}
                title={`Recebido ${formatBRL(d.received)} · Gastos ${formatBRL(d.expenses)}`}
                className={cx('flex-1 h-full flex items-end justify-center gap-0.5 rounded-t-lg transition', active && 'bg-primary-soft/70')}
              >
                <span className="w-[clamp(8px,3.2vw,20px)] rounded-t-[4px] bg-chart-1" style={{ height: `${(d.received / top) * 100}%`, minHeight: d.received ? 3 : 0 }} />
                <span className="w-[clamp(8px,3.2vw,20px)] rounded-t-[4px] bg-chart-2" style={{ height: `${(d.expenses / top) * 100}%`, minHeight: d.expenses ? 3 : 0 }} />
              </button>
            );
          })}
        </div>
        <div className="absolute inset-x-0 pl-9 flex" style={{ top: H + 6 }}>
          {data.map(d => (
            <span key={d.key} className={cx('flex-1 text-center text-xs', d.key === selected ? 'text-ink font-semibold' : 'text-muted')}>
              {d.label}
            </span>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between mt-1">
        <p className="text-xs text-muted">Toque num mês para ver os números dele.</p>
        <button type="button" onClick={() => setTable(t => !t)} className="text-sm font-semibold text-accent h-9 px-1 whitespace-nowrap shrink-0">
          {table ? 'Esconder tabela' : 'Ver tabela'}
        </button>
      </div>
      {table && (
        <table className="w-full text-sm mt-1">
          <thead>
            <tr className="text-muted text-left">
              <th className="font-medium py-1.5">Mês</th>
              <th className="font-medium py-1.5 text-right">Recebido</th>
              <th className="font-medium py-1.5 text-right">Gastos</th>
            </tr>
          </thead>
          <tbody>
            {data.map(d => (
              <tr key={d.key} className="border-t border-line">
                <td className="py-1.5 text-ink">{d.label}</td>
                <td className="py-1.5 text-right num text-ink">{formatBRL(d.received)}</td>
                <td className="py-1.5 text-right num text-ink">{formatBRL(d.expenses)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

/* ---------- Barras deitadas (uma série) com valor na ponta ---------- */

export function BarList({
  items,
  format = formatBRL,
  empty,
}: {
  items: { key: string; label: string; value: number; negative?: boolean }[];
  format?: (v: number) => string;
  empty: string;
}) {
  if (!items.length) return <p className="text-sm text-muted py-2">{empty}</p>;
  const max = Math.max(1, ...items.map(i => Math.abs(i.value)));
  return (
    <div className="space-y-3">
      {items.map(i => (
        <div key={i.key}>
          <div className="flex items-baseline justify-between gap-3 mb-1">
            <span className="text-sm text-ink truncate">{i.label}</span>
            <span className="text-sm num font-semibold text-ink whitespace-nowrap">
              {i.negative ? '− ' : ''}
              {format(Math.abs(i.value))}
            </span>
          </div>
          <div className="h-3 flex items-center">
            <div
              className={cx('h-3 rounded-r-[4px]', i.negative ? 'bg-chart-2' : 'bg-chart-1')}
              style={{ width: `${Math.max(1.5, (Math.abs(i.value) / max) * 100)}%` }}
              title={`${i.label}: ${i.negative ? '−' : ''}${format(Math.abs(i.value))}`}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1">
      {items.map(i => (
        <span key={i.label} className="flex items-center gap-1.5 text-sm text-muted">
          <span className={cx('w-3 h-3 rounded-[3px]', i.color)} /> {i.label}
        </span>
      ))}
    </div>
  );
}
