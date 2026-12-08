import { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import CurrencyInput from 'react-currency-input-field';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Trash2, Download, Loader2, Save, FileText } from 'lucide-react';
import type { BudgetData, BudgetItem } from '../types';
import { generateCommercialPDF } from '../utils/pdfGenerator';
import { saveBudget, getBudgetById } from '../services/supabaseService';
import { executeOrQueue } from '../services/offlineSync';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/UIContext';
import { formatBRL, formatPhone } from '../lib/format';
import { ClientPicker } from '../components/ClientPicker';
import { ActionBar, AddRowButton, Button, EditorLoading, EmptyState, Field, Page, RowButton, Section, TopBar } from '../components/ui';
import { inputClass, textareaClass, inputCardClass, textareaCardClass } from '../components/ui/styles';

const CATEGORIES = ['Elétrica', 'Hidráulica', 'Infraestrutura', 'Acabamento', 'Geral'];
const UNITS = ['un', 'm', 'pç', 'cx', 'kit', 'm²'];
const DRAFT_KEY = '@LVCEletrica:current';

const INITIAL_DATA: BudgetData = {
  clientName: '',
  whatsapp: '',
  workAddress: '',
  validityDays: '5',
  paymentTerms: '',
  items: [],
  observations: '',
};

export default function LegacyBudgetEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, displayName } = useAuth();
  const showToast = useToast();
  const [data, setData] = useState<BudgetData>(INITIAL_DATA);
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Abrir orçamento existente, ou recuperar o rascunho de um novo
  useEffect(() => {
    if (id) {
      (async () => {
        setLoading(true);
        try {
          const b = await getBudgetById(id);
          setData(b as BudgetData);
          if ((b as any).client_id) setSelectedClientId((b as any).client_id);
        } catch (err) {
          console.error(err);
          showToast('Não foi possível abrir o orçamento.', 'error');
        } finally {
          setLoading(false);
        }
      })();
    } else {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) {
        try {
          const draft = JSON.parse(saved);
          // Rascunho que já foi salvo não volta como "novo"
          if (!draft.id) setData(draft);
        } catch { /* rascunho inválido */ }
      }
    }
  }, [id, showToast]);

  // Rascunho do orçamento novo fica guardado no aparelho enquanto se digita
  useEffect(() => {
    if (!id) localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
  }, [data, id]);

  const totalItemsValue = data.items.reduce((acc, curr) => acc + (Number(curr.total) || 0), 0);

  const handleSave = async () => {
    if (!data.clientName.trim()) return showToast('Escolha um cliente ou escreva o nome antes de salvar.', 'info');
    setSaving(true);
    try {
      const budgetPayload = { ...data };
      let savedId = (data as any).id as string | undefined;

      if (navigator.onLine) {
        const saved = await saveBudget(budgetPayload, totalItemsValue, user?.id, selectedClientId, displayName || undefined);
        savedId = saved.id;
        showToast('Orçamento salvo.');
      } else {
        // Sem internet: guarda o orçamento COM os itens e envia quando a internet voltar
        savedId = savedId || crypto.randomUUID();
        await executeOrQueue({
          id: crypto.randomUUID(),
          type: 'UPDATE_BUDGET',
          payload: {
            id: savedId,
            client_name: data.clientName,
            whatsapp: data.whatsapp,
            work_address: data.workAddress,
            validity_days: data.validityDays,
            observations: data.observations,
            total_value: totalItemsValue,
            client_id: selectedClientId || null,
            user_id: user?.id,
            created_by: displayName || null,
            updated_at: new Date().toISOString(),
            items: data.items.map(item => ({
              budget_id: savedId,
              description: item.description,
              category: item.category,
              unit: item.unit,
              quantity: item.quantity,
              unit_price: item.unitPrice,
              total: item.total,
            })),
          },
          created_at: Date.now(),
        });
        showToast('Sem internet: orçamento guardado no aparelho. Será enviado quando a internet voltar.', 'info');
      }

      setData(prev => ({ ...prev, id: savedId } as BudgetData));
      if (!id && savedId) {
        localStorage.removeItem(DRAFT_KEY);
        navigate(`/orcamento/${savedId}`, { replace: true });
      }
    } catch (err) {
      console.error(err);
      showToast('Não foi possível salvar o orçamento.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const addItem = () =>
    setData(prev => ({
      ...prev,
      items: [...prev.items, { id: uuidv4(), description: '', category: 'Elétrica', unit: 'un', quantity: 1, unitPrice: 0, total: 0 }],
    }));

  const removeItem = (itemId: string) => setData(prev => ({ ...prev, items: prev.items.filter(item => item.id !== itemId) }));

  const updateItem = (itemId: string, field: keyof BudgetItem, value: string | number) =>
    setData(prev => ({
      ...prev,
      items: prev.items.map(item => {
        if (item.id !== itemId) return item;
        const updated = { ...item, [field]: value };
        if (field === 'quantity' || field === 'unitPrice') {
          updated.total = (Number(updated.quantity) || 0) * (Number(updated.unitPrice) || 0);
        }
        return updated;
      }),
    }));

  const handleGenerate = async () => {
    if (!data.clientName) return showToast('Escolha um cliente ou escreva o nome antes de gerar o PDF.', 'info');
    if (data.items.length === 0) return showToast('Adicione itens antes de gerar o PDF.', 'info');
    setIsGenerating(true);
    try {
      await generateCommercialPDF(data);
    } catch (error) {
      console.error(error);
      showToast('Não foi possível gerar o PDF.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  if (loading) return <EditorLoading title="Orçamento" />;

  const isSaved = !!(data as any).id;

  return (
    <>
      <TopBar title={isSaved ? data.clientName || 'Orçamento' : 'Novo orçamento'} subtitle="Orçamento" back="/documentos?tipo=orcamentos" />
      <Page actionBar>
        <Section title="Dados do orçamento">
          <div className="space-y-4 md:grid md:grid-cols-2 md:gap-4 md:space-y-0">
            <ClientPicker
              value={selectedClientId}
              emptyLabel="Escolha um cliente…"
              onChange={c => {
                setSelectedClientId(c?.id || '');
                if (c)
                  setData(prev => ({
                    ...prev,
                    clientName: c.name,
                    whatsapp: prev.whatsapp || (c.phone ? formatPhone(c.phone) : ''),
                    workAddress: prev.workAddress || c.address || '',
                  }));
              }}
            />
            <Field label="Ou escreva o nome do cliente (avulso)">
              <input
                type="text"
                placeholder="Nome do cliente"
                value={data.clientName}
                onChange={e => {
                  setData({ ...data, clientName: e.target.value });
                  setSelectedClientId('');
                }}
                className={inputClass}
              />
            </Field>
            <Field label="WhatsApp">
              <input
                type="tel"
                inputMode="tel"
                value={data.whatsapp}
                onChange={e => setData({ ...data, whatsapp: formatPhone(e.target.value) })}
                maxLength={13}
                placeholder="21 90000-0000"
                className={inputClass}
              />
            </Field>
            <Field label="Validade (dias)">
              <input
                type="number"
                inputMode="numeric"
                value={data.validityDays}
                onChange={e => setData({ ...data, validityDays: e.target.value })}
                className={inputClass}
              />
            </Field>
            <div className="md:col-span-2">
              <Field label="Endereço da obra">
                <input
                  type="text"
                  value={data.workAddress}
                  onChange={e => setData({ ...data, workAddress: e.target.value })}
                  placeholder="Onde o serviço será feito"
                  className={inputClass}
                />
              </Field>
            </div>
          </div>
        </Section>

        <Section
          title="Materiais e serviços"
          subtitle={`${data.items.length} ${data.items.length === 1 ? 'item' : 'itens'}`}
          right={<span className="num text-base font-semibold text-income">{formatBRL(totalItemsValue)}</span>}
        >
          <div className="space-y-3">
            {data.items.length === 0 && <EmptyState icon={<FileText size={24} />} title="Nenhum item ainda" text="Toque no botão abaixo para adicionar." />}
            {data.items.map((item, idx) => (
              <div key={item.id} className="bg-surface-2 rounded-2xl p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-accent">Item {idx + 1}</span>
                  <RowButton label="Remover" danger withText onClick={() => removeItem(item.id)}>
                    <Trash2 size={16} />
                  </RowButton>
                </div>
                <textarea
                  value={item.description}
                  onChange={e => updateItem(item.id, 'description', e.target.value)}
                  className={`${textareaCardClass} min-h-[64px]`}
                  placeholder="Descrição do item"
                  aria-label="Descrição"
                />
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <Field label="Categoria">
                    <select value={item.category} onChange={e => updateItem(item.id, 'category', e.target.value)} className={`${inputCardClass} px-3`}>
                      {CATEGORIES.map(c => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Unidade">
                    <select value={item.unit} onChange={e => updateItem(item.id, 'unit', e.target.value)} className={`${inputCardClass} px-3`}>
                      {UNITS.map(u => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Quantidade">
                    <input
                      type="number"
                      inputMode="decimal"
                      value={item.quantity || ''}
                      onChange={e => updateItem(item.id, 'quantity', e.target.value)}
                      className={`${inputCardClass} text-center font-semibold num`}
                    />
                  </Field>
                  <Field label="Preço unitário">
                    <CurrencyInput
                      value={item.unitPrice || undefined}
                      onValueChange={val => updateItem(item.id, 'unitPrice', val || 0)}
                      placeholder="R$ 0,00"
                      inputMode="decimal"
                      onFocus={e => e.target.select()}
                      className={`${inputCardClass} text-right font-semibold num`}
                    />
                  </Field>
                </div>
                <div className="flex items-center justify-between mt-2.5 px-1">
                  <span className="text-sm text-muted">Total do item</span>
                  <span className="num text-base font-semibold text-ink">{formatBRL(item.total)}</span>
                </div>
              </div>
            ))}
            <AddRowButton onClick={addItem}>
              <Plus size={20} /> Adicionar item
            </AddRowButton>
          </div>
        </Section>

        <Section title="Observações" subtitle="Opcional">
          <textarea
            value={data.observations}
            onChange={e => setData({ ...data, observations: e.target.value })}
            placeholder="Observações para o cliente"
            className={textareaClass}
          />
        </Section>
      </Page>

      <ActionBar>
        <div className="flex flex-col justify-center min-w-0 pr-1">
          <span className="text-xs text-muted leading-none">Total</span>
          <span className="num text-lg font-semibold text-ink leading-tight whitespace-nowrap">{formatBRL(totalItemsValue)}</span>
        </div>
        <Button variant="outline" onClick={handleGenerate} disabled={isGenerating} className="flex-1 px-3">
          {isGenerating ? <Loader2 size={20} className="animate-spin" /> : <Download size={20} />} PDF
        </Button>
        <Button onClick={handleSave} disabled={saving} className="flex-1 px-3">
          {saving ? <Loader2 size={20} className="animate-spin" /> : <Save size={20} />} Salvar
        </Button>
      </ActionBar>
    </>
  );
}
