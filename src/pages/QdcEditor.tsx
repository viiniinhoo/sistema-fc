import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { Plus, Trash2, Download, Loader2, Save, ListOrdered, ArrowUp, ArrowDown, Zap } from 'lucide-react';
import type { QdcCircuit, QdcPanelData } from '../types';
import { generateQdcPDF } from '../utils/qdcPdfGenerator';
import { saveQdcPanel, getQdcPanelById } from '../services/qdcService';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/UIContext';
import { ClientPicker } from '../components/ClientPicker';
import { ActionBar, AddRowButton, Button, EditorLoading, EmptyState, Field, Page, RowButton, Section, TopBar } from '../components/ui';
import { inputClass, inputCardClass } from '../components/ui/styles';

const CABLE_PRESETS = ['1,50mm²', '2,50mm²', '4,00mm²', '6,00mm²', '10,00mm²', '16,00mm²', '25,00mm²', '35,00mm²'];

const BREAKER_PRESETS = [
  '10A - unipolar',
  '16A - unipolar',
  '20A - unipolar',
  '25A - unipolar',
  '25A - bipolar',
  '32A - bipolar',
  '40A - bipolar',
  '50A - bipolar',
  '63A - bipolar',
  '70A - tripolar',
  '100A - tripolar',
];

// Campo de texto livre + lista de valores prontos ao lado
function PresetInput({
  label,
  value,
  onChange,
  presets,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  presets: string[];
  placeholder: string;
}) {
  return (
    <Field label={label}>
      <div className="flex gap-2">
        <input type="text" value={value} onChange={e => onChange(e.target.value)} className={`${inputCardClass} flex-1 min-w-0`} placeholder={placeholder} />
        <select
          onChange={e => e.target.value && onChange(e.target.value)}
          value=""
          aria-label={`${label}: escolher da lista`}
          className="h-12 w-[104px] shrink-0 rounded-2xl bg-primary-soft text-accent text-[16px] font-semibold px-3 outline-none appearance-none text-center"
        >
          <option value="">Lista ▾</option>
          {presets.map(p => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>
    </Field>
  );
}

function QdcCircuitItem({
  circuit,
  idx,
  total,
  moveCircuit,
  removeCircuit,
  updateCircuit,
}: {
  circuit: QdcCircuit;
  idx: number;
  total: number;
  moveCircuit: (index: number, direction: 'up' | 'down') => void;
  removeCircuit: (circuitId: string) => void;
  updateCircuit: (circuitId: string, field: keyof QdcCircuit, value: string | number) => void;
}) {
  return (
    <div className="bg-surface-2 rounded-2xl p-3">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-8 px-2.5 rounded-xl bg-hero text-white text-sm font-semibold flex items-center num">
            Nº {circuit.identification || idx + 1}
          </span>
          <span className="text-sm text-muted">Posição {idx + 1}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <RowButton label="Subir" onClick={() => moveCircuit(idx, 'up')} disabled={idx === 0}>
            <ArrowUp size={18} />
          </RowButton>
          <RowButton label="Descer" onClick={() => moveCircuit(idx, 'down')} disabled={idx === total - 1}>
            <ArrowDown size={18} />
          </RowButton>
          <RowButton label="Excluir circuito" danger onClick={() => removeCircuit(circuit.id)}>
            <Trash2 size={18} />
          </RowButton>
        </div>
      </div>

      <div className="grid grid-cols-[88px_1fr] gap-2.5">
        <Field label="Nº">
          <input
            type="text"
            inputMode="numeric"
            value={circuit.identification}
            onChange={e => updateCircuit(circuit.id, 'identification', e.target.value)}
            className={`${inputCardClass} text-center font-semibold px-2`}
            placeholder="01"
          />
        </Field>
        <Field label="O que o circuito atende">
          <input
            type="text"
            value={circuit.description}
            onChange={e => updateCircuit(circuit.id, 'description', e.target.value)}
            className={`${inputCardClass}`}
            placeholder="Ex.: Chuveiro suíte"
          />
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-2.5 mt-2.5 sm:grid-cols-2">
        <PresetInput
          label="Cabo (bitola)"
          value={circuit.cableSize}
          onChange={v => updateCircuit(circuit.id, 'cableSize', v)}
          presets={CABLE_PRESETS}
          placeholder="Ex.: 2,50mm²"
        />
        <PresetInput
          label="Disjuntor"
          value={circuit.breakerRating}
          onChange={v => updateCircuit(circuit.id, 'breakerRating', v)}
          presets={BREAKER_PRESETS}
          placeholder="Ex.: 25A - unipolar"
        />
      </div>
    </div>
  );
}

export default function QdcEditor() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { user, displayName } = useAuth();
  const showToast = useToast();

  const [panel, setPanel] = useState<QdcPanelData>({
    name: '',
    clientId: '',
    clientName: '',
    workAddress: '',
    observations: '',
    circuits: [],
  });

  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      try {
        const loaded = await getQdcPanelById(id);
        if (loaded) setPanel(loaded);
      } catch (err) {
        console.error(err);
        showToast('Não foi possível abrir o quadro.', 'error');
      } finally {
        setLoading(false);
      }
    })();
  }, [id, showToast]);

  const handleReorder = (newCircuits: QdcCircuit[]) =>
    setPanel(prev => ({ ...prev, circuits: newCircuits.map((c, idx) => ({ ...c, positionOrder: idx + 1 })) }));

  const autoRenumber = () => {
    setPanel(prev => ({
      ...prev,
      circuits: prev.circuits.map((c, idx) => ({ ...c, identification: (idx + 1).toString().padStart(2, '0') })),
    }));
    showToast('Circuitos renumerados: 01, 02, 03…', 'info');
  };

  const addCircuit = () => {
    const nextNum = (panel.circuits.length + 1).toString().padStart(2, '0');
    setPanel(prev => ({
      ...prev,
      circuits: [
        ...prev.circuits,
        { id: uuidv4(), identification: nextNum, cableSize: '2,50mm²', description: '', breakerRating: '20A - unipolar', positionOrder: prev.circuits.length + 1 },
      ],
    }));
  };

  const removeCircuit = (circuitId: string) => setPanel(prev => ({ ...prev, circuits: prev.circuits.filter(c => c.id !== circuitId) }));

  const updateCircuit = (circuitId: string, field: keyof QdcCircuit, value: string | number) =>
    setPanel(prev => ({ ...prev, circuits: prev.circuits.map(c => (c.id === circuitId ? { ...c, [field]: value } : c)) }));

  const moveCircuit = (index: number, direction: 'up' | 'down') => {
    const next = [...panel.circuits];
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    handleReorder(next);
  };

  const handleSave = async () => {
    if (!panel.name.trim()) return showToast('Escreva o nome do quadro antes de salvar.', 'info');
    setSaving(true);
    try {
      const saved = await saveQdcPanel(panel, user?.id, displayName || undefined);
      setPanel(saved);
      showToast(navigator.onLine ? 'Quadro salvo.' : 'Sem internet: quadro guardado no aparelho.', navigator.onLine ? 'success' : 'info');
      if (!id && saved.id) navigate(`/qdc/${saved.id}`, { replace: true });
    } catch (err: any) {
      console.error(err);
      showToast('Não foi possível salvar: ' + (err.message || 'tente de novo.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleGeneratePDF = async () => {
    if (panel.circuits.length === 0) return showToast('Adicione circuitos antes de gerar o PDF.', 'info');
    setIsGenerating(true);
    try {
      await generateQdcPDF(panel);
    } catch (error) {
      console.error(error);
      showToast('Não foi possível gerar o PDF.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  if (loading) return <EditorLoading title="Quadro QDC" />;

  return (
    <>
      <TopBar title={panel.id ? panel.name || 'Quadro QDC' : 'Novo quadro'} subtitle="Quadro de distribuição (QDC)" back="/documentos?tipo=qdc" />
      <Page actionBar>
        <Section title="Dados do quadro">
          <div className="space-y-4 md:grid md:grid-cols-2 md:gap-4 md:space-y-0">
            <div className="md:col-span-2">
              <Field label="Nome do quadro *">
                <input
                  type="text"
                  placeholder="Ex.: Quadro principal (residência)"
                  value={panel.name}
                  onChange={e => setPanel({ ...panel, name: e.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>
            <ClientPicker
              value={panel.clientId}
              onChange={c =>
                setPanel(prev => ({ ...prev, clientId: c?.id || '', clientName: c?.name || '', workAddress: c?.address || prev.workAddress }))
              }
            />
            <Field label="Endereço da obra">
              <input
                type="text"
                placeholder="Ex.: Rua A, 123 – Centro"
                value={panel.workAddress || ''}
                onChange={e => setPanel({ ...panel, workAddress: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
        </Section>

        <Section
          title="Circuitos e disjuntores"
          subtitle={`${panel.circuits.length} ${panel.circuits.length === 1 ? 'circuito' : 'circuitos'}`}
          right={
            panel.circuits.length > 1 ? (
              <button
                type="button"
                onClick={autoRenumber}
                className="h-10 px-3 rounded-xl bg-primary-soft text-accent text-sm font-semibold flex items-center gap-1.5 active:scale-95"
              >
                <ListOrdered size={18} /> Renumerar
              </button>
            ) : undefined
          }
        >
          <div className="space-y-3">
            {panel.circuits.length === 0 ? (
              <EmptyState icon={<Zap size={24} />} title="Nenhum circuito ainda" text="Toque no botão abaixo para adicionar o primeiro." />
            ) : (
              panel.circuits.map((circuit, idx) => (
                <QdcCircuitItem
                  key={circuit.id}
                  circuit={circuit}
                  idx={idx}
                  total={panel.circuits.length}
                  moveCircuit={moveCircuit}
                  removeCircuit={removeCircuit}
                  updateCircuit={updateCircuit}
                />
              ))
            )}
            <AddRowButton onClick={addCircuit}>
              <Plus size={20} /> Adicionar circuito
            </AddRowButton>
          </div>
        </Section>
      </Page>

      <ActionBar>
        <Button variant="outline" onClick={handleGeneratePDF} disabled={isGenerating} className="flex-1">
          {isGenerating ? <Loader2 size={20} className="animate-spin" /> : <Download size={20} />} Gerar PDF
        </Button>
        <Button onClick={handleSave} disabled={saving} className="flex-[1.4]">
          {saving ? <Loader2 size={20} className="animate-spin" /> : <Save size={20} />} {panel.id ? 'Salvar' : 'Salvar quadro'}
        </Button>
      </ActionBar>
    </>
  );
}
