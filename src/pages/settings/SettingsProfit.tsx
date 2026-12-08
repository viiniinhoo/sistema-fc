import { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, Pencil, Plus, Save, X } from 'lucide-react';
import { getCompanySettings, saveCompanySettings } from '../../lib/company';
import { addCategory, listCategories, updateCategory, type ExpenseCategory } from '../../services/membersService';
import { useToast } from '../../contexts/UIContext';
import { formatBRL } from '../../lib/format';
import { Badge, Button, EditorLoading, Page, RowButton, Section, TopBar } from '../../components/ui';
import { cx, inputClass } from '../../components/ui/styles';

const QUICK_PCTS = [10, 15, 20, 25, 30];

export default function SettingsProfit() {
  const showToast = useToast();
  const [pct, setPct] = useState<string>('');
  const [savedPct, setSavedPct] = useState<number | null>(null);
  const [savingPct, setSavingPct] = useState(false);
  const [cats, setCats] = useState<ExpenseCategory[] | null>(null);
  const [newCat, setNewCat] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);

  const loadCats = useCallback(async () => {
    try {
      setCats(await listCategories());
    } catch {
      setCats([]);
    }
  }, []);

  useEffect(() => {
    getCompanySettings(true).then(c => {
      const v = c?.company_pct ?? 20;
      setSavedPct(v);
      setPct(String(v).replace('.', ','));
    });
    loadCats();
  }, [loadCats]);

  const pctNum = Number(pct.replace(',', '.'));
  const pctValid = pct.trim() !== '' && !isNaN(pctNum) && pctNum >= 0 && pctNum <= 100;

  const savePct = async () => {
    if (!pctValid) return showToast('Use um número de 0 a 100.', 'info');
    setSavingPct(true);
    try {
      const c = await saveCompanySettings({ company_pct: Math.round(pctNum * 100) / 100 });
      setSavedPct(c.company_pct);
      showToast('Porcentagem da empresa salva.', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSavingPct(false);
    }
  };

  const run = async (fn: () => Promise<void>, ok?: string) => {
    try {
      await fn();
      await loadCats();
      if (ok) showToast(ok, 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleAdd = () => {
    const name = newCat.trim();
    if (!name) return;
    const pos = (cats?.reduce((m, c) => Math.max(m, c.position), 0) || 0) + 1;
    run(async () => {
      await addCategory(name, pos);
      setNewCat('');
    }, 'Categoria criada.');
  };

  const move = (i: number, dir: -1 | 1) => {
    if (!cats) return;
    const a = cats[i];
    const b = cats[i + dir];
    if (!a || !b) return;
    const order = [...cats];
    order[i] = b;
    order[i + dir] = a;
    run(async () => {
      // renumera 1, 2, 3… e grava só o que mudou
      for (const [idx, c] of order.entries()) {
        if (c.position !== idx + 1) await updateCategory(c.id, { position: idx + 1 });
      }
    });
  };

  if (savedPct === null || cats === null) return <EditorLoading title="Regras do lucro" />;

  // Exemplo com números redondos para a pessoa entender a conta
  const exLucro = 5000;
  const exEmpresa = pctValid ? Math.round(exLucro * pctNum) / 100 : 0;
  const exEquipe = exLucro - exEmpresa;

  return (
    <>
      <TopBar title="Regras do lucro" back="/configuracoes" />
      <Page>
        <Section title="Parte da empresa" subtitle="Sai primeiro do lucro de cada obra e vai para o caixa da LVC. Dá para mudar em cada obra.">
          <div className="flex flex-wrap gap-2 mb-3">
            {QUICK_PCTS.map(v => (
              <button
                key={v}
                type="button"
                onClick={() => setPct(String(v))}
                className={cx(
                  'h-11 min-w-14 px-3 rounded-xl text-base font-semibold num active:scale-95 transition',
                  pctValid && pctNum === v ? 'bg-primary text-white' : 'bg-surface-2 text-ink'
                )}
              >
                {v}%
              </button>
            ))}
          </div>
          <div className="flex gap-2 items-center">
            <div className="relative flex-1">
              <input
                inputMode="decimal"
                value={pct}
                onChange={e => setPct(e.target.value.replace(/[^\d,.]/g, ''))}
                className={cx(inputClass, 'pr-10 num text-lg font-semibold')}
                aria-label="Porcentagem da empresa"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted font-semibold">%</span>
            </div>
            <Button full={false} onClick={savePct} disabled={savingPct || !pctValid || pctNum === savedPct} className="shrink-0">
              <Save size={20} /> Salvar
            </Button>
          </div>

          <div className="mt-4 rounded-2xl bg-surface-2 p-3.5 text-sm">
            <p className="font-semibold text-ink mb-2">Como fica a conta (exemplo)</p>
            <div className="space-y-1.5">
              <Row label="Lucro da obra (recebido − gastos)" value={formatBRL(exLucro)} />
              <Row label={`Caixa da LVC (${pctValid ? pct : '–'}%)`} value={formatBRL(exEmpresa)} tone="text-gold-ink" />
              <Row label="Dividido pela equipe, pelos dias" value={formatBRL(exEquipe)} tone="text-income" />
            </div>
            <p className="text-muted mt-2.5">
              Ex.: se um foi 6 dias e outro 4, o primeiro leva 60% e o segundo 40% de {formatBRL(exEquipe)}.
            </p>
          </div>
        </Section>

        <Section title="Categorias de gasto" subtitle="Aparecem ao lançar um gasto na obra. Escondida não aparece mais, mas os gastos antigos continuam.">
          <div className="divide-y divide-line">
            {cats.map((c, i) =>
              editing?.id === c.id ? (
                <div key={c.id} className="flex gap-2 py-2.5">
                  <input
                    autoFocus
                    value={editing.name}
                    onChange={e => setEditing({ ...editing, name: e.target.value })}
                    className={cx(inputClass, 'flex-1')}
                  />
                  <RowButton
                    label="Salvar nome"
                    onClick={() => {
                      const name = editing.name.trim();
                      if (!name) return;
                      run(async () => {
                        await updateCategory(c.id, { name });
                        setEditing(null);
                      });
                    }}
                  >
                    <Check size={20} />
                  </RowButton>
                  <RowButton label="Cancelar" onClick={() => setEditing(null)}>
                    <X size={20} />
                  </RowButton>
                </div>
              ) : (
                <div key={c.id} className={cx('flex items-center gap-1.5 py-2.5', !c.active && 'opacity-60')}>
                  <span className="flex-1 min-w-0 text-base text-ink truncate">
                    {c.name} {!c.active && <Badge>Escondida</Badge>}
                  </span>
                  <RowButton label="Subir" onClick={() => move(i, -1)} disabled={i === 0}>
                    <ArrowUp size={18} />
                  </RowButton>
                  <RowButton label="Descer" onClick={() => move(i, 1)} disabled={i === cats.length - 1}>
                    <ArrowDown size={18} />
                  </RowButton>
                  <RowButton label="Mudar nome" onClick={() => setEditing({ id: c.id, name: c.name })}>
                    <Pencil size={18} />
                  </RowButton>
                  <RowButton
                    label={c.active ? 'Esconder' : 'Mostrar'}
                    onClick={() => run(() => updateCategory(c.id, { active: !c.active }))}
                  >
                    {c.active ? <EyeOff size={18} /> : <Eye size={18} />}
                  </RowButton>
                </div>
              )
            )}
          </div>
          <div className="flex gap-2 mt-3">
            <input
              value={newCat}
              onChange={e => setNewCat(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAdd();
                }
              }}
              className={cx(inputClass, 'flex-1')}
              placeholder="Nova categoria (ex.: Aluguel de andaime)"
            />
            <Button full={false} variant="secondary" onClick={handleAdd} className="shrink-0">
              <Plus size={20} /> Criar
            </Button>
          </div>
        </Section>
      </Page>
    </>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-muted">{label}</span>
      <span className={cx('num font-semibold text-ink whitespace-nowrap', tone)}>{value}</span>
    </div>
  );
}
