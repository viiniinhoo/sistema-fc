import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Save, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/UIContext';
import { getCompanySettings } from '../../lib/company';
import { deleteJob, getJob, JOB_STATUS, saveJob, todayISO, type JobInput } from '../../services/jobsService';
import { ClientPicker } from '../../components/ClientPicker';
import { MoneyInput } from '../../components/MoneyInput';
import { ActionBar, Button, EditorLoading, Field, Page, Section, Switch, TopBar, useConfirm } from '../../components/ui';
import { cx, inputClass, textareaClass } from '../../components/ui/styles';

const EMPTY: JobInput = {
  title: '',
  client_id: null,
  proposal_id: null,
  address: '',
  status: 'a_iniciar',
  contract_value: 0,
  company_pct: null,
  start_date: null,
  end_date: null,
  notes: '',
};

// Criar ou editar uma obra
export default function JobForm() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isOwner, can } = useAuth();
  const showToast = useToast();
  const [confirm, confirmElement] = useConfirm();
  const [form, setForm] = useState<JobInput>(EMPTY);
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [defaultPct, setDefaultPct] = useState(20);
  const [pctText, setPctText] = useState('');

  useEffect(() => {
    getCompanySettings().then(c => c && setDefaultPct(c.company_pct));
    if (!id) return;
    getJob(id)
      .then(j => {
        if (j) {
          const { id: _id, created_at: _c, clients: _cl, ...rest } = j;
          void _id; void _c; void _cl;
          setForm(rest);
          setPctText(j.company_pct === null ? '' : String(j.company_pct).replace('.', ','));
        }
      })
      .catch(() => showToast('Não foi possível abrir a obra.', 'error'))
      .finally(() => setLoading(false));
  }, [id, showToast]);

  const set = <K extends keyof JobInput>(k: K, v: JobInput[K]) => setForm(f => ({ ...f, [k]: v }));
  const customPct = form.company_pct !== null;

  const handleSave = async () => {
    if (!form.title.trim()) return showToast('Escreva o nome da obra.', 'info');
    if (customPct) {
      const n = Number(pctText.replace(',', '.'));
      if (pctText.trim() === '' || isNaN(n) || n < 0 || n > 100) return showToast('A % da empresa precisa ser de 0 a 100.', 'info');
    }
    if (form.start_date && form.end_date && form.end_date < form.start_date)
      return showToast('A data de fim está antes do início.', 'info');
    setSaving(true);
    try {
      const payload: JobInput = {
        ...form,
        title: form.title.trim(),
        address: form.address?.trim() || null,
        notes: form.notes?.trim() || null,
        company_pct: customPct ? Number(pctText.replace(',', '.')) : null,
      };
      const savedId = await saveJob(payload, id);
      showToast(id ? 'Obra salva.' : 'Obra criada.', 'success');
      navigate(`/obra/${savedId}`, { replace: true });
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    const ok = await confirm({
      title: 'Excluir esta obra?',
      text: 'Apaga a obra com todos os dias, gastos, recebimentos e pagamentos dela. Não dá para desfazer.',
      confirmLabel: 'Excluir obra',
    });
    if (!ok) return;
    try {
      await deleteJob(id);
      showToast('Obra excluída.', 'success');
      navigate('/obras', { replace: true });
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  if (loading) return <EditorLoading title="Obra" />;

  return (
    <>
      <TopBar title={id ? 'Editar obra' : 'Nova obra'} back={id ? `/obra/${id}` : '/obras'} />
      <Page actionBar>
        <Section title="Obra">
          <div className="space-y-3">
            <Field label="Nome da obra">
              <input
                value={form.title}
                onChange={e => set('title', e.target.value)}
                className={inputClass}
                placeholder="Ex.: Reforma elétrica casa Maria"
                autoFocus={!id}
              />
            </Field>
            <ClientPicker
              value={form.client_id}
              onChange={c => {
                set('client_id', c?.id || null);
                if (c?.address && !form.address) set('address', c.address);
              }}
            />
            <Field label="Endereço da obra">
              <input value={form.address || ''} onChange={e => set('address', e.target.value)} className={inputClass} placeholder="Rua, número, bairro" />
            </Field>
          </div>
        </Section>

        <Section title="Situação">
          <div className="grid grid-cols-2 gap-2">
            {JOB_STATUS.map(s => (
              <button
                key={s.value}
                type="button"
                onClick={() => {
                  set('status', s.value);
                  // Ao concluir, já preenche a data de fim com hoje (se estiver vazia)
                  if (s.value === 'concluida' && !form.end_date) set('end_date', todayISO());
                }}
                className={cx(
                  'h-12 rounded-2xl text-base font-semibold transition active:scale-95',
                  form.status === s.value ? 'bg-primary text-white' : 'bg-surface-2 text-ink'
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
          {form.status === 'concluida' && can('financeiro') && (
            <p className="text-sm text-muted mt-2.5">
              Se o cliente ainda não pagou tudo, a obra aparece no aviso <strong className="text-warn">“falta receber”</strong> do Início até ser quitada.
              Os recebimentos continuam sendo lançados normalmente.
            </p>
          )}
          <div className="grid grid-cols-2 gap-3 mt-3">
            <Field label="Início">
              <input type="date" value={form.start_date || ''} onChange={e => set('start_date', e.target.value || null)} className={inputClass} />
            </Field>
            <Field label="Fim">
              <input type="date" value={form.end_date || ''} onChange={e => set('end_date', e.target.value || null)} className={inputClass} />
            </Field>
          </div>
        </Section>

        {can('financeiro') && (
          <Section title="Valores" subtitle="O valor fechado com o cliente. Os recebimentos você lança na obra.">
            <Field label="Valor contratado">
              <MoneyInput value={form.contract_value} onChange={v => set('contract_value', v)} />
            </Field>
            <div className="flex items-center gap-3 mt-4">
              <div className="flex-1 min-w-0">
                <p className="text-base font-medium text-ink">% da empresa diferente nesta obra</p>
                <p className="text-sm text-muted">Desligado = padrão da empresa ({String(defaultPct).replace('.', ',')}%).</p>
              </div>
              <Switch
                label="% da empresa diferente"
                checked={customPct}
                onChange={v => {
                  set('company_pct', v ? defaultPct : null);
                  setPctText(v ? String(defaultPct).replace('.', ',') : '');
                }}
              />
            </div>
            {customPct && (
              <div className="relative mt-2.5">
                <input
                  inputMode="decimal"
                  value={pctText}
                  onChange={e => setPctText(e.target.value.replace(/[^\d,.]/g, ''))}
                  className={cx(inputClass, 'pr-10 num font-semibold')}
                  aria-label="% da empresa nesta obra"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted font-semibold">%</span>
              </div>
            )}
          </Section>
        )}

        <Section title="Observações">
          <textarea
            rows={3}
            value={form.notes || ''}
            onChange={e => set('notes', e.target.value)}
            className={textareaClass}
            placeholder="Ex.: chave com o porteiro, horário permitido…"
          />
        </Section>

        {id && isOwner && (
          <Button variant="dangerSoft" onClick={handleDelete}>
            <Trash2 size={20} /> Excluir obra
          </Button>
        )}
      </Page>
      <ActionBar>
        <Button onClick={handleSave} disabled={saving}>
          <Save size={20} /> {saving ? 'Salvando…' : id ? 'Salvar obra' : 'Criar obra'}
        </Button>
      </ActionBar>
      {confirmElement}
    </>
  );
}
