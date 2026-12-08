import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { Save, Download, Loader2, Plus, Trash2, HardHat, CheckCircle2, ChevronRight } from 'lucide-react';
import type { CommercialProposalData, InvestmentItem } from '../types';
import { getProposalById, saveProposal } from '../services/proposalService';
import { generateProposalPDF } from '../utils/proposalPdfGenerator';
import { getCompanySettings } from '../lib/company';
import { supabase } from '../lib/supabase';
import { findJobByProposal, saveJob } from '../services/jobsService';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/UIContext';
import { formatBRL } from '../lib/format';
import { ClientPicker } from '../components/ClientPicker';
import { ActionBar, AddRowButton, Badge, Button, EditorLoading, Field, Page, RowButton, Section, TopBar, useConfirm } from '../components/ui';
import { inputClass, textareaClass, inputCardClass, textareaCardClass } from '../components/ui/styles';

const INVESTMENT_CATEGORIES = ['Mão de Obra', 'Materiais', 'Equipamentos', 'Projetos', 'Geral'];

export default function ProposalEditor() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { user, displayName, can } = useAuth();
  const [confirm, confirmElement] = useConfirm();
  const [jobId, setJobId] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);
  const showToast = useToast();

  const [data, setData] = useState<CommercialProposalData>({
    name: '',
    clientId: '',
    clientName: '',
    workAddress: '',
    executionDays: '',
    validityDays: '15',
    paymentTerms: '',
    materialObservations: '',
    observations: '',
    services: [{ id: uuidv4(), description: '', positionOrder: 1 }],
    investments: [
      { id: uuidv4(), category: 'Mão de Obra', description: 'Execução dos serviços elétricos conforme escopo', amount: 0, positionOrder: 1 },
    ],
  });

  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  // Proposta nova: validade padrão vem de Configurações → Empresa
  useEffect(() => {
    if (id) return;
    getCompanySettings().then(c => {
      const v = c?.pdf_validity_days?.trim();
      if (v) setData(prev => (prev.validityDays === '15' ? { ...prev, validityDays: v } : prev));
    });
  }, [id]);

  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      try {
        const existing = await getProposalById(id);
        if (existing) {
          setData({
            ...existing,
            services: existing.services?.length ? existing.services : [{ id: uuidv4(), description: '', positionOrder: 1 }],
            investments: existing.investments?.length
              ? existing.investments
              : [{ id: uuidv4(), category: 'Mão de Obra', description: '', amount: 0, positionOrder: 1 }],
          });
        }
      } catch (err) {
        console.error('Erro ao carregar proposta:', err);
        showToast('Não foi possível abrir a proposta.', 'error');
      } finally {
        setLoading(false);
      }
    })();
  }, [id, showToast]);

  // Esta proposta já virou obra?
  useEffect(() => {
    if (!data.id) return;
    findJobByProposal(data.id).then(setJobId).catch(() => setJobId(null));
  }, [data.id]);

  // Aprovar: salva a proposta, marca "Aprovado" e cria a obra com cliente, endereço e valor
  const handleApprove = async () => {
    if (!data.name.trim()) return showToast('Escreva o título da proposta antes.', 'info');
    if (!navigator.onLine) return showToast('Precisa de internet para criar a obra.', 'info');
    const total = (data.investments || []).reduce((s, i) => s + Number(i.amount || 0), 0);
    const ok = await confirm({
      title: 'Aprovar e virar obra?',
      text: `A proposta fica como aprovada e é criada a obra "${data.name.trim()}" com o cliente, o endereço e o valor de ${formatBRL(total)}.`,
      confirmLabel: 'Aprovar e criar obra',
      danger: false,
    });
    if (!ok) return;
    setApproving(true);
    try {
      const saved = await saveProposal(data, user?.id, displayName || user?.email || 'Usuário');
      const proposalId = saved.id || data.id;
      if (!proposalId) throw new Error('Não foi possível salvar a proposta.');
      await supabase.from('commercial_proposals').update({ status: 'Aprovado' }).eq('id', proposalId);
      const existing = await findJobByProposal(proposalId);
      const newJobId =
        existing ||
        (await saveJob({
          title: data.name.trim(),
          client_id: data.clientId || null,
          proposal_id: proposalId,
          address: data.workAddress?.trim() || null,
          status: 'a_iniciar',
          contract_value: total,
          company_pct: null,
          start_date: null,
          end_date: null,
          notes: null,
        }));
      showToast('Proposta aprovada. Obra criada.', 'success');
      navigate(`/obra/${newJobId}`);
    } catch (err) {
      showToast((err as Error).message || 'Não foi possível criar a obra.', 'error');
    } finally {
      setApproving(false);
    }
  };

  const handleSave = async () => {
    if (!data.name.trim()) return showToast('Escreva o título da proposta antes de salvar.', 'info');
    setSaving(true);
    try {
      const saved = await saveProposal(data, user?.id, displayName || user?.email || 'Usuário');
      setData(prev => ({ ...prev, ...saved }));
      showToast(navigator.onLine ? 'Proposta salva.' : 'Sem internet: proposta guardada no aparelho.', navigator.onLine ? 'success' : 'info');
      if (!data.id && saved.id) navigate(`/proposta/${saved.id}`, { replace: true });
    } catch (err: any) {
      console.error('Erro ao salvar proposta:', err);
      showToast('Não foi possível salvar: ' + (err.message || 'tente de novo.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!data.name.trim()) return showToast('Escreva o título da proposta antes de gerar o PDF.', 'info');
    setGeneratingPdf(true);
    try {
      await generateProposalPDF(data);
    } catch (err) {
      console.error('Erro ao gerar PDF:', err);
      showToast('Não foi possível gerar o PDF.', 'error');
    } finally {
      setGeneratingPdf(false);
    }
  };

  /* Serviços */
  const addService = () =>
    setData(prev => ({ ...prev, services: [...prev.services, { id: uuidv4(), description: '', positionOrder: prev.services.length + 1 }] }));
  const updateService = (serviceId: string, description: string) =>
    setData(prev => ({ ...prev, services: prev.services.map(s => (s.id === serviceId ? { ...s, description } : s)) }));
  const removeService = (serviceId: string) => {
    if (data.services.length <= 1) return showToast('A proposta precisa de pelo menos um serviço.', 'info');
    setData(prev => ({ ...prev, services: prev.services.filter(s => s.id !== serviceId) }));
  };

  /* Investimentos */
  const addInvestment = () =>
    setData(prev => ({
      ...prev,
      investments: [
        ...(prev.investments || []),
        { id: uuidv4(), category: 'Mão de Obra', description: '', amount: 0, positionOrder: (prev.investments?.length || 0) + 1 },
      ],
    }));
  const updateInvestment = (invId: string, field: keyof InvestmentItem, value: any) =>
    setData(prev => ({ ...prev, investments: (prev.investments || []).map(inv => (inv.id === invId ? { ...inv, [field]: value } : inv)) }));
  const removeInvestment = (invId: string) =>
    setData(prev => ({ ...prev, investments: (prev.investments || []).filter(inv => inv.id !== invId) }));

  const totalInvestment = (data.investments || []).reduce((sum, item) => sum + Number(item.amount || 0), 0);

  if (loading) return <EditorLoading title="Proposta comercial" />;

  return (
    <>
      <TopBar title={data.id ? data.name || 'Proposta comercial' : 'Nova proposta'} subtitle="Proposta comercial" back="/documentos?tipo=propostas" />
      <Page actionBar>
        <Section title="Dados da proposta">
          <div className="space-y-4 md:grid md:grid-cols-2 md:gap-4 md:space-y-0">
            <div className="md:col-span-2">
              <Field label="Título da proposta *">
                <input
                  type="text"
                  placeholder="Ex.: Instalação elétrica residencial – Casa 02"
                  value={data.name}
                  onChange={e => setData({ ...data, name: e.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>
            <ClientPicker
              value={data.clientId}
              onChange={c =>
                setData(prev => ({
                  ...prev,
                  clientId: c?.id || '',
                  clientName: c?.name || '',
                  workAddress: c?.address ? c.address : prev.workAddress,
                }))
              }
            />
            <Field label="Endereço da obra">
              <input
                type="text"
                placeholder="Onde o serviço será feito"
                value={data.workAddress || ''}
                onChange={e => setData({ ...data, workAddress: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Prazo de execução">
              <input
                type="text"
                placeholder="Ex.: 5 a 7 dias úteis"
                value={data.executionDays || ''}
                onChange={e => setData({ ...data, executionDays: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Validade da proposta (dias)">
              <input
                type="text"
                inputMode="numeric"
                placeholder="Ex.: 15"
                value={data.validityDays || ''}
                onChange={e => setData({ ...data, validityDays: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
        </Section>

        <Section
          title="1. Serviços"
          subtitle="O que está incluído nesta proposta"
          right={<span className="text-sm text-muted">{data.services.length} {data.services.length === 1 ? 'item' : 'itens'}</span>}
        >
          <div className="space-y-3">
            {data.services.map((service, index) => (
              <div key={service.id} className="bg-surface-2 rounded-2xl p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-accent">Serviço {index + 1}</span>
                  <RowButton label="Remover" danger withText onClick={() => removeService(service.id)}>
                    <Trash2 size={16} />
                  </RowButton>
                </div>
                <textarea
                  rows={2}
                  value={service.description}
                  onChange={e => updateService(service.id, e.target.value)}
                  placeholder="Ex.: Instalação do quadro de distribuição (QDC) trifásico com disjuntores DIN e DPS…"
                  className={`${textareaCardClass} min-h-[72px]`}
                />
              </div>
            ))}
            <AddRowButton onClick={addService}>
              <Plus size={20} /> Adicionar serviço
            </AddRowButton>
          </div>
        </Section>

        <Section
          title="2. Investimento"
          subtitle="Valores de mão de obra e serviços"
          right={<span className="num text-base font-semibold text-income">{formatBRL(totalInvestment)}</span>}
        >
          <div className="space-y-3">
            {(data.investments || []).map((inv, index) => (
              <div key={inv.id} className="bg-surface-2 rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-gold-ink">Valor {index + 1}</span>
                  <RowButton label="Remover" danger withText onClick={() => removeInvestment(inv.id)}>
                    <Trash2 size={16} />
                  </RowButton>
                </div>
                <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                  <select
                    value={inv.category}
                    onChange={e => updateInvestment(inv.id, 'category', e.target.value)}
                    className={`${inputCardClass} col-span-2 md:col-span-1`}
                    aria-label="Categoria"
                  >
                    {INVESTMENT_CATEGORIES.map(cat => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={inv.description}
                    onChange={e => updateInvestment(inv.id, 'description', e.target.value)}
                    placeholder="Descrição do valor"
                    className={`${inputCardClass} col-span-2`}
                    aria-label="Descrição"
                  />
                  <div className="relative col-span-2 md:col-span-1">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-base font-semibold text-muted">R$</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      value={inv.amount || ''}
                      onChange={e => updateInvestment(inv.id, 'amount', parseFloat(e.target.value) || 0)}
                      placeholder="0,00"
                      className={`${inputCardClass} pl-12 font-semibold num`}
                      aria-label="Valor"
                    />
                  </div>
                </div>
              </div>
            ))}
            <AddRowButton onClick={addInvestment}>
              <Plus size={20} /> Adicionar valor
            </AddRowButton>
          </div>
        </Section>

        <Section title="3. Observação sobre materiais" subtitle="Em branco, o PDF usa o texto padrão da LVC.">
          <textarea
            rows={3}
            value={data.materialObservations || ''}
            onChange={e => setData({ ...data, materialObservations: e.target.value })}
            placeholder="Texto padrão da LVC sobre levantamento de materiais"
            className={textareaClass}
          />
        </Section>

        <Section title="4. Condições de pagamento" subtitle="Em branco, o PDF usa o texto padrão da LVC.">
          <textarea
            rows={3}
            value={data.paymentTerms || ''}
            onChange={e => setData({ ...data, paymentTerms: e.target.value })}
            placeholder="Texto padrão da LVC sobre pagamento"
            className={textareaClass}
          />
        </Section>

        <Section title="5. Observações gerais" subtitle="Opcional">
          <textarea
            rows={2}
            value={data.observations || ''}
            onChange={e => setData({ ...data, observations: e.target.value })}
            placeholder="Notas adicionais para o cliente"
            className={textareaClass}
          />
        </Section>

        {data.id && (jobId || can('obras_editar')) && (
          <Section
            title="Obra"
            subtitle={jobId ? 'Esta proposta já virou obra.' : 'Quando o cliente fechar, transforme em obra para marcar dias, gastos e recebimentos.'}
            right={data.status === 'Aprovado' ? <Badge tone="income">Aprovada</Badge> : undefined}
          >
            {jobId ? (
              <Button variant="outline" onClick={() => navigate(`/obra/${jobId}`)}>
                <HardHat size={20} /> Abrir a obra <ChevronRight size={18} className="ml-auto" />
              </Button>
            ) : (
              <Button variant="gold" onClick={handleApprove} disabled={approving}>
                {approving ? <Loader2 size={20} className="animate-spin" /> : <CheckCircle2 size={20} />} Aprovar e virar obra
              </Button>
            )}
          </Section>
        )}
      </Page>

      <ActionBar>
        <Button variant="outline" onClick={handleDownloadPDF} disabled={generatingPdf} className="flex-1">
          {generatingPdf ? <Loader2 size={20} className="animate-spin" /> : <Download size={20} />} Gerar PDF
        </Button>
        <Button onClick={handleSave} disabled={saving} className="flex-[1.4]">
          {saving ? <Loader2 size={20} className="animate-spin" /> : <Save size={20} />} {data.id ? 'Salvar' : 'Salvar proposta'}
        </Button>
      </ActionBar>
      {confirmElement}
    </>
  );
}
