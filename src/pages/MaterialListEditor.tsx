import { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Trash2, Download, Loader2, Save, ArrowUp, ArrowDown, Package } from 'lucide-react';
import type { BudgetData, BudgetItem } from '../types';
import { generateMaterialListPDF } from '../utils/pdfGenerator';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/UIContext';
import { ClientPicker } from '../components/ClientPicker';
import { ActionBar, AddRowButton, Button, EditorLoading, EmptyState, Field, Page, RowButton, Section, TopBar } from '../components/ui';
import { inputClass, inputCardClass } from '../components/ui/styles';

const CATEGORIES = ['Elétrica', 'Hidráulica', 'Infraestrutura', 'Acabamento', 'Geral'];
const UNITS = ['un', 'm', 'pç', 'cx', 'kit', 'm²'];

export default function MaterialListEditor() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { user, displayName } = useAuth();
  const showToast = useToast();

  const [data, setData] = useState({
    id: '',
    name: '',
    client_id: '',
    clientName: '',
    items: [] as BudgetItem[],
  });

  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      try {
        const { data: list, error } = await supabase
          .from('material_lists')
          .select('*, clients(*), material_list_items(*)')
          .eq('id', id)
          .single();
        if (!error && list) {
          setData({
            id: list.id,
            name: list.name,
            client_id: list.client_id || '',
            clientName: list.clients?.name || '',
            items: (list.material_list_items || []).map((item: any) => ({
              id: item.id,
              description: item.description,
              quantity: Number(item.quantity),
              unit: item.unit,
              category: item.category || 'Geral',
              unitPrice: 0,
              total: 0,
            })),
          });
        } else {
          showToast('Não foi possível abrir a lista.', 'error');
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, [id, showToast]);

  const handleSave = async () => {
    if (!data.name.trim()) return showToast('Escreva o nome da lista antes de salvar.', 'info');
    setSaving(true);
    try {
      const listId = data.id || uuidv4();
      const { error: listError } = await supabase.from('material_lists').upsert({
        id: listId,
        name: data.name,
        client_id: data.client_id || null,
        user_id: user?.id,
        created_by: displayName || null,
        updated_at: new Date().toISOString(),
      });
      if (listError) throw listError;

      if (data.id) await supabase.from('material_list_items').delete().eq('material_list_id', listId);

      if (data.items.length > 0) {
        const { error: itemsError } = await supabase.from('material_list_items').insert(
          data.items.map(it => ({
            id: it.id || uuidv4(),
            material_list_id: listId,
            description: it.description,
            quantity: it.quantity,
            unit: it.unit,
            category: it.category || 'Geral',
          }))
        );
        if (itemsError) throw itemsError;
      }

      setData(prev => ({ ...prev, id: listId }));
      showToast('Lista salva.');
      if (!data.id) navigate(`/lista/${listId}`, { replace: true });
    } catch (err) {
      console.error(err);
      showToast('Não foi possível salvar: ' + ((err as any).message || 'tente de novo.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const addItem = () =>
    setData(prev => ({
      ...prev,
      items: [...prev.items, { id: uuidv4(), description: '', category: 'Geral', unit: 'un', quantity: 1, unitPrice: 0, total: 0 }],
    }));

  const removeItem = (itemId: string) => setData(prev => ({ ...prev, items: prev.items.filter(item => item.id !== itemId) }));

  const moveItem = (index: number, direction: 'up' | 'down') => {
    const next = [...data.items];
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setData(prev => ({ ...prev, items: next }));
  };

  const updateItem = (itemId: string, field: keyof BudgetItem, value: string | number) =>
    setData(prev => ({ ...prev, items: prev.items.map(item => (item.id === itemId ? { ...item, [field]: value } : item)) }));

  const handleGenerate = async () => {
    if (data.items.length === 0) return showToast('Adicione materiais antes de gerar o PDF.', 'info');
    setIsGenerating(true);
    try {
      const pdfData: BudgetData = {
        clientName: data.name + (data.clientName ? ` - ${data.clientName}` : ''),
        whatsapp: '',
        workAddress: '',
        validityDays: '',
        paymentTerms: '',
        items: data.items,
        observations: '',
      };
      await generateMaterialListPDF(pdfData, data.clientName || '');
    } catch (error) {
      console.error(error);
      showToast('Não foi possível gerar o PDF.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  if (loading) return <EditorLoading title="Lista de materiais" />;

  return (
    <>
      <TopBar title={data.id ? data.name || 'Lista de materiais' : 'Nova lista'} subtitle="Lista de materiais" back="/documentos?tipo=listas" />
      <Page actionBar>
        <Section title="Dados da lista">
          <div className="space-y-4 md:grid md:grid-cols-2 md:gap-4 md:space-y-0">
            <Field label="Nome da lista *">
              <input
                type="text"
                placeholder="Ex.: Lista área externa"
                value={data.name}
                onChange={e => setData({ ...data, name: e.target.value })}
                className={inputClass}
              />
            </Field>
            <ClientPicker
              value={data.client_id}
              emptyLabel="Sem cliente"
              onChange={c => setData(prev => ({ ...prev, client_id: c?.id || '', clientName: c?.name || '' }))}
            />
          </div>
        </Section>

        <Section title="Materiais" subtitle={`${data.items.length} ${data.items.length === 1 ? 'item' : 'itens'}`}>
          <div className="space-y-3">
            {data.items.length === 0 && (
              <EmptyState icon={<Package size={24} />} title="Nenhum material ainda" text="Toque no botão abaixo para adicionar." />
            )}
            {data.items.map((item, idx) => (
              <div key={item.id} className="bg-surface-2 rounded-2xl p-3">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-sm font-semibold text-income">Material {idx + 1}</span>
                  <div className="flex items-center gap-1.5">
                    <RowButton label="Subir" onClick={() => moveItem(idx, 'up')} disabled={idx === 0}>
                      <ArrowUp size={18} />
                    </RowButton>
                    <RowButton label="Descer" onClick={() => moveItem(idx, 'down')} disabled={idx === data.items.length - 1}>
                      <ArrowDown size={18} />
                    </RowButton>
                    <RowButton label="Excluir material" danger onClick={() => removeItem(item.id)}>
                      <Trash2 size={18} />
                    </RowButton>
                  </div>
                </div>
                <input
                  type="text"
                  value={item.description}
                  onChange={e => updateItem(item.id, 'description', e.target.value)}
                  className={`${inputCardClass}`}
                  placeholder="Descrição do material"
                  aria-label="Descrição do material"
                />
                <div className="grid grid-cols-2 sm:grid-cols-[110px_120px_1fr] gap-2 mt-2">
                  <Field label="Qtd.">
                    <input
                      type="number"
                      inputMode="decimal"
                      placeholder="0"
                      value={item.quantity || ''}
                      onChange={e => updateItem(item.id, 'quantity', e.target.value)}
                      className={`${inputCardClass} text-center font-semibold px-2 num`}
                    />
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
                  <div className="col-span-2 sm:col-span-1">
                  <Field label="Categoria">
                    <select value={item.category} onChange={e => updateItem(item.id, 'category', e.target.value)} className={`${inputCardClass} px-3`}>
                      {CATEGORIES.map(c => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </Field>
                  </div>
                </div>
              </div>
            ))}
            <AddRowButton onClick={addItem}>
              <Plus size={20} /> Adicionar material
            </AddRowButton>
          </div>
        </Section>
      </Page>

      <ActionBar>
        <Button variant="outline" onClick={handleGenerate} disabled={isGenerating} className="flex-1">
          {isGenerating ? <Loader2 size={20} className="animate-spin" /> : <Download size={20} />} Gerar PDF
        </Button>
        <Button onClick={handleSave} disabled={saving} className="flex-[1.4]">
          {saving ? <Loader2 size={20} className="animate-spin" /> : <Save size={20} />} {data.id ? 'Salvar' : 'Salvar lista'}
        </Button>
      </ActionBar>
    </>
  );
}
