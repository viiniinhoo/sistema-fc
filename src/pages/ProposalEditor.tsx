import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import type { CommercialProposalData, ProposalService, InvestmentItem } from '../types';
import { getProposalById, saveProposal } from '../services/proposalService';
import { generateProposalPDF } from '../utils/proposalPdfGenerator';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  ArrowLeft,
  Save,
  Download,
  RefreshCw,
  Briefcase,
  Plus,
  Trash2,
  UserCheck,
  MapPin,
  Clock,
  Calendar,
  DollarSign,
  FileText
} from 'lucide-react';

const INVESTMENT_CATEGORIES = ['Mão de Obra', 'Materiais', 'Equipamentos', 'Projetos', 'Geral'];

export default function ProposalEditor() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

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
    services: [
      { id: uuidv4(), description: '', positionOrder: 1 }
    ],
    investments: [
      { id: uuidv4(), category: 'Mão de Obra', description: 'Execução dos serviços elétricos conforme escopo', amount: 0, positionOrder: 1 }
    ]
  });

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [clients, setClients] = useState<any[]>([]);
  const [isAddingClient, setIsAddingClient] = useState(false);
  const [newClient, setNewClient] = useState({ name: '', phone: '', address: '' });

  const fetchClients = async () => {
    try {
      const { data: d } = await supabase.from('clients').select('id, name, address').order('name');
      if (d) setClients(d);
    } catch (err) {
      console.error('Erro ao carregar clientes:', err);
    }
  };

  useEffect(() => {
    fetchClients();

    if (id) {
      loadProposal(id);
    }
  }, [id]);

  const loadProposal = async (proposalId: string) => {
    setLoading(true);
    try {
      const existing = await getProposalById(proposalId);
      if (existing) {
        setData({
          ...existing,
          services: existing.services && existing.services.length > 0 
            ? existing.services 
            : [{ id: uuidv4(), description: '', positionOrder: 1 }],
          investments: existing.investments && existing.investments.length > 0
            ? existing.investments
            : [{ id: uuidv4(), category: 'Mão de Obra', description: '', amount: 0, positionOrder: 1 }]
        });
      }
    } catch (err) {
      console.error('Erro ao carregar proposta:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickAddClient = async () => {
    if (!newClient.name.trim()) return alert('Informe o nome do cliente.');
    setLoading(true);
    try {
      const { data: savedClient, error } = await supabase
        .from('clients')
        .insert({
          name: newClient.name,
          phone: newClient.phone,
          address: newClient.address,
          user_id: user?.id
        })
        .select()
        .single();

      if (error) throw error;

      await fetchClients();
      setData(prev => ({
        ...prev,
        clientId: savedClient.id,
        clientName: savedClient.name,
        workAddress: prev.workAddress || savedClient.address || ''
      }));
      setIsAddingClient(false);
      setNewClient({ name: '', phone: '', address: '' });
      alert('✅ Cliente cadastrado e vinculado com sucesso!');
    } catch (err) {
      console.error('Erro ao cadastrar cliente:', err);
      alert('❌ Erro ao cadastrar cliente.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!data.name.trim()) {
      return alert('Informe o título/nome da Proposta Comercial.');
    }

    setSaving(true);
    try {
      const saved = await saveProposal(
        data,
        user?.id,
        user?.user_metadata?.name || user?.email || 'Usuário'
      );
      setData(saved);
      alert('✅ Proposta Comercial salva com sucesso!');
      if (!data.id && saved.id) {
        navigate(`/proposta/${saved.id}`, { replace: true });
      }
    } catch (err: any) {
      console.error('Erro ao salvar proposta:', err);
      alert('❌ Erro ao salvar proposta: ' + (err.message || 'Tente novamente.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!data.name.trim()) {
      return alert('Informe o título da Proposta Comercial antes de gerar o PDF.');
    }

    setGeneratingPdf(true);
    try {
      await generateProposalPDF(data);
    } catch (err) {
      console.error('Erro ao gerar PDF:', err);
      alert('❌ Erro ao gerar o PDF da Proposta Comercial.');
    } finally {
      setGeneratingPdf(false);
    }
  };

  // Service list actions
  const addService = () => {
    setData(prev => ({
      ...prev,
      services: [
        ...prev.services,
        { id: uuidv4(), description: '', positionOrder: prev.services.length + 1 }
      ]
    }));
  };

  const updateService = (serviceId: string, description: string) => {
    setData(prev => ({
      ...prev,
      services: prev.services.map(s => (s.id === serviceId ? { ...s, description } : s))
    }));
  };

  const removeService = (serviceId: string) => {
    if (data.services.length <= 1) {
      return alert('A proposta deve conter ao menos um item de serviço.');
    }
    setData(prev => ({
      ...prev,
      services: prev.services.filter(s => s.id !== serviceId)
    }));
  };

  // Investment list actions
  const addInvestment = () => {
    setData(prev => ({
      ...prev,
      investments: [
        ...(prev.investments || []),
        {
          id: uuidv4(),
          category: 'Mão de Obra',
          description: '',
          amount: 0,
          positionOrder: (prev.investments?.length || 0) + 1
        }
      ]
    }));
  };

  const updateInvestment = (invId: string, field: keyof InvestmentItem, value: any) => {
    setData(prev => ({
      ...prev,
      investments: (prev.investments || []).map(inv =>
        inv.id === invId ? { ...inv, [field]: value } : inv
      )
    }));
  };

  const removeInvestment = (invId: string) => {
    setData(prev => ({
      ...prev,
      investments: (prev.investments || []).filter(inv => inv.id !== invId)
    }));
  };

  const totalInvestment = (data.investments || []).reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#030712] flex justify-center items-center text-slate-900 dark:text-white font-bold animate-pulse">
        Carregando Proposta Comercial...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#030712] text-slate-800 dark:text-slate-100 pb-10 touch-pan-y antialiased font-sans">
      <div className="max-w-4xl mx-auto px-3 py-4 space-y-4">
        
        {/* Top Back Navigation */}
        <button
          onClick={() => navigate('/propostas')}
          className="text-[#009ee3] hover:text-blue-400 font-bold uppercase text-xs flex items-center gap-1.5 transition-colors"
        >
          <ArrowLeft size={16} /> Voltar para Propostas
        </button>

        {/* Card: Dados Principais da Proposta */}
        <section className="bg-white/80 dark:bg-[#1a2b4b]/80 backdrop-blur-xl border border-slate-900/10 dark:border-white/5 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-900/5 dark:border-white/5">
            <h2 className="text-xs font-black text-[#009ee3] uppercase tracking-wider flex items-center gap-2">
              <Briefcase size={16} /> Dados da Proposta Comercial
            </h2>
            <button
              onClick={() => setIsAddingClient(!isAddingClient)}
              className="text-xs font-bold text-amber-500 uppercase flex items-center gap-1 hover:opacity-80 transition-opacity"
            >
              {isAddingClient ? 'Cancelar' : <><Plus size={14} /> Novo Cliente</>}
            </button>
          </div>

          {isAddingClient ? (
            <div className="space-y-3 bg-amber-500/10 p-4 rounded-xl border border-amber-500/20">
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-slate-600 dark:text-slate-300 uppercase">
                  Nome do Cliente
                </label>
                <input
                  type="text"
                  value={newClient.name}
                  onChange={e => setNewClient({ ...newClient, name: e.target.value })}
                  placeholder="Ex: João da Silva"
                  className="w-full bg-white dark:bg-black/40 border border-slate-900/10 dark:border-white/10 rounded-xl px-3 py-2 text-sm outline-none focus:border-amber-500"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-extrabold text-slate-600 dark:text-slate-300 uppercase">
                    Telefone / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={newClient.phone}
                    onChange={e => setNewClient({ ...newClient, phone: e.target.value })}
                    placeholder="(00) 00000-0000"
                    className="w-full bg-white dark:bg-black/40 border border-slate-900/10 dark:border-white/10 rounded-xl px-3 py-2 text-sm outline-none focus:border-amber-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-extrabold text-slate-600 dark:text-slate-300 uppercase">
                    Endereço
                  </label>
                  <input
                    type="text"
                    value={newClient.address}
                    onChange={e => setNewClient({ ...newClient, address: e.target.value })}
                    placeholder="Rua, Número, Bairro..."
                    className="w-full bg-white dark:bg-black/40 border border-slate-900/10 dark:border-white/10 rounded-xl px-3 py-2 text-sm outline-none focus:border-amber-500"
                  />
                </div>
              </div>
              <button
                onClick={handleQuickAddClient}
                disabled={loading}
                className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs uppercase rounded-xl transition-colors shadow-sm"
              >
                Confirmar e Vincular
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1 md:col-span-2">
                <label className="text-[10px] font-extrabold text-slate-600 dark:text-slate-400 uppercase">
                  Título da Proposta Comercial *
                </label>
                <input
                  type="text"
                  placeholder="Ex: Instalação Elétrica Residencial - Casa 02"
                  value={data.name}
                  onChange={e => setData({ ...data, name: e.target.value })}
                  className="w-full bg-slate-100 dark:bg-black/40 border border-slate-900/10 dark:border-white/10 rounded-xl px-3 py-2.5 text-sm font-semibold outline-none focus:border-[#009ee3]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-slate-600 dark:text-slate-400 uppercase flex items-center gap-1">
                  <UserCheck size={12} /> Cliente (Opcional)
                </label>
                <select
                  value={data.clientId || ''}
                  onChange={e => {
                    const sel = clients.find(c => c.id === e.target.value);
                    setData({
                      ...data,
                      clientId: e.target.value,
                      clientName: sel ? sel.name : '',
                      workAddress: sel?.address ? sel.address : data.workAddress
                    });
                  }}
                  className="w-full bg-slate-100 dark:bg-black/40 border border-slate-900/10 dark:border-white/10 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-[#009ee3]"
                >
                  <option value="">-- Cliente Avulso --</option>
                  {clients.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-slate-600 dark:text-slate-400 uppercase flex items-center gap-1">
                  <MapPin size={12} /> Endereço da Obra
                </label>
                <input
                  type="text"
                  placeholder="Endereço ou local dos serviços..."
                  value={data.workAddress || ''}
                  onChange={e => setData({ ...data, workAddress: e.target.value })}
                  className="w-full bg-slate-100 dark:bg-black/40 border border-slate-900/10 dark:border-white/10 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-[#009ee3]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-slate-600 dark:text-slate-400 uppercase flex items-center gap-1">
                  <Clock size={12} /> Prazo de Execução
                </label>
                <input
                  type="text"
                  placeholder="Ex: 5 a 7 dias úteis"
                  value={data.executionDays || ''}
                  onChange={e => setData({ ...data, executionDays: e.target.value })}
                  className="w-full bg-slate-100 dark:bg-black/40 border border-slate-900/10 dark:border-white/10 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-[#009ee3]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-slate-600 dark:text-slate-400 uppercase flex items-center gap-1">
                  <Calendar size={12} /> Validade da Proposta (Dias)
                </label>
                <input
                  type="text"
                  placeholder="Ex: 15"
                  value={data.validityDays || ''}
                  onChange={e => setData({ ...data, validityDays: e.target.value })}
                  className="w-full bg-slate-100 dark:bg-black/40 border border-slate-900/10 dark:border-white/10 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-[#009ee3]"
                />
              </div>
            </div>
          )}
        </section>

        {/* Card: 1. Resumo dos Serviços */}
        <section className="bg-white/80 dark:bg-[#1a2b4b]/80 backdrop-blur-xl border border-slate-900/10 dark:border-white/5 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-900/5 dark:border-white/5">
            <div>
              <h2 className="text-xs font-black text-[#009ee3] uppercase tracking-wider flex items-center gap-2">
                <FileText size={16} /> 1. Resumo dos Serviços
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Descreva detalhadamente os serviços inclusos nesta proposta
              </p>
            </div>
            <span className="text-[10px] font-bold text-slate-400 bg-slate-100 dark:bg-white/5 px-2.5 py-1 rounded-lg">
              {data.services.length} {data.services.length === 1 ? 'item' : 'itens'}
            </span>
          </div>

          <div className="space-y-3">
            {data.services.map((service, index) => (
              <div
                key={service.id}
                className="flex items-start gap-3 bg-slate-50 dark:bg-black/20 border border-slate-900/5 dark:border-white/5 rounded-xl p-3"
              >
                <span className="w-6 h-6 rounded-full bg-[#009ee3]/10 text-[#009ee3] font-bold text-xs flex items-center justify-center shrink-0 mt-1">
                  {index + 1}
                </span>
                <textarea
                  rows={2}
                  value={service.description}
                  onChange={e => updateService(service.id, e.target.value)}
                  placeholder="Ex: Instalação do Quadro de Distribuição de Circuitos (QDC) trifásico com disjuntores DIN e DPS..."
                  className="flex-1 bg-white dark:bg-black/40 border border-slate-900/10 dark:border-white/10 rounded-xl p-2.5 text-sm outline-none focus:border-[#009ee3] resize-y"
                />
                <button
                  onClick={() => removeService(service.id)}
                  className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-colors shrink-0"
                  title="Remover serviço"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}

            <button
              onClick={addService}
              className="w-full py-3 border border-dashed border-[#009ee3]/40 rounded-xl flex items-center justify-center gap-2 text-[#009ee3] font-extrabold text-xs uppercase hover:bg-[#009ee3]/5 transition-colors"
            >
              <Plus size={16} /> Adicionar Item de Serviço
            </button>
          </div>
        </section>

        {/* Card: 2. Resumo de Investimento */}
        <section className="bg-white/80 dark:bg-[#1a2b4b]/80 backdrop-blur-xl border border-slate-900/10 dark:border-white/5 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-900/5 dark:border-white/5">
            <div>
              <h2 className="text-xs font-black text-amber-500 uppercase tracking-wider flex items-center gap-2">
                <DollarSign size={16} /> 2. Resumo de Investimento
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Detalhamento dos custos de mão de obra e serviços
              </p>
            </div>
            <span className="text-xs font-black text-emerald-500 bg-emerald-500/10 px-3 py-1 rounded-lg border border-emerald-500/20">
              Total: {totalInvestment.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </span>
          </div>

          <div className="space-y-3">
            {(data.investments || []).map((inv, index) => (
              <div
                key={inv.id}
                className="bg-slate-50 dark:bg-black/20 border border-slate-900/5 dark:border-white/5 rounded-xl p-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase">
                    Investimento #{index + 1}
                  </span>
                  <button
                    onClick={() => removeInvestment(inv.id)}
                    className="text-slate-400 hover:text-red-500 p-1"
                    title="Remover investimento"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                  <select
                    value={inv.category}
                    onChange={e => updateInvestment(inv.id, 'category', e.target.value)}
                    className="bg-white dark:bg-black/40 border border-slate-900/10 dark:border-white/10 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-amber-500"
                  >
                    {INVESTMENT_CATEGORIES.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={inv.description}
                    onChange={e => updateInvestment(inv.id, 'description', e.target.value)}
                    placeholder="Descrição do valor..."
                    className="md:col-span-2 bg-white dark:bg-black/40 border border-slate-900/10 dark:border-white/10 rounded-xl px-3 py-2 text-xs outline-none focus:border-amber-500"
                  />

                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      R$
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      value={inv.amount || ''}
                      onChange={e => updateInvestment(inv.id, 'amount', parseFloat(e.target.value) || 0)}
                      placeholder="0,00"
                      className="w-full bg-white dark:bg-black/40 border border-slate-900/10 dark:border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>
            ))}

            <button
              onClick={addInvestment}
              className="w-full py-3 border border-dashed border-amber-500/40 rounded-xl flex items-center justify-center gap-2 text-amber-500 font-extrabold text-xs uppercase hover:bg-amber-500/5 transition-colors"
            >
              <Plus size={16} /> Adicionar Linha de Investimento
            </button>
          </div>
        </section>

        {/* Card: 3. Materiais & 4. Condições de Pagamento */}
        <section className="bg-white/80 dark:bg-[#1a2b4b]/80 backdrop-blur-xl border border-slate-900/10 dark:border-white/5 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-black text-[#009ee3] uppercase tracking-wider block">
              3. Observação sobre Materiais
            </label>
            <textarea
              rows={3}
              value={data.materialObservations || ''}
              onChange={e => setData({ ...data, materialObservations: e.target.value })}
              placeholder="Deixe em branco para usar o texto padrão da LVC Elétrica sobre levantamento de materiais..."
              className="w-full bg-slate-50 dark:bg-black/40 border border-slate-900/10 dark:border-white/10 rounded-xl p-3 text-xs outline-none focus:border-[#009ee3]"
            />
          </div>

          <div className="space-y-2 pt-2">
            <label className="text-xs font-black text-[#009ee3] uppercase tracking-wider block">
              4. Condições de Pagamento
            </label>
            <textarea
              rows={3}
              value={data.paymentTerms || ''}
              onChange={e => setData({ ...data, paymentTerms: e.target.value })}
              placeholder="Deixe em branco para usar o texto padrão da LVC Elétrica..."
              className="w-full bg-slate-50 dark:bg-black/40 border border-slate-900/10 dark:border-white/10 rounded-xl p-3 text-xs outline-none focus:border-[#009ee3]"
            />
          </div>

          <div className="space-y-2 pt-2">
            <label className="text-xs font-black text-slate-500 uppercase tracking-wider block">
              5. Observações Gerais (Opcional)
            </label>
            <textarea
              rows={2}
              value={data.observations || ''}
              onChange={e => setData({ ...data, observations: e.target.value })}
              placeholder="Observações adicionais ou notas para o cliente..."
              className="w-full bg-slate-50 dark:bg-black/40 border border-slate-900/10 dark:border-white/10 rounded-xl p-3 text-xs outline-none focus:border-[#009ee3]"
            />
          </div>
        </section>

        {/* Action Toolbar */}
          <div className="p-1.5 bg-white/98 dark:bg-[#1a2b4b]/98 backdrop-blur-2xl border border-slate-900/15 dark:border-white/10 rounded-2xl shadow-2xl">
            <div className="flex gap-2">
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 h-10 bg-emerald-600 hover:bg-emerald-500 text-slate-900 dark:text-white font-black text-[10px] uppercase rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95"
              >
                {saving ? <RefreshCw className="animate-spin" size={12} /> : <Save size={12} />}
                {data.id ? 'Atualizar Proposta' : 'Salvar Proposta'}
              </button>
              <button
                onClick={handleDownloadPDF}
                disabled={generatingPdf}
                className="w-14 h-10 bg-[#009ee3] hover:bg-blue-400 text-slate-900 dark:text-white rounded-xl flex items-center justify-center font-black uppercase transition-all active:scale-95"
                title="Baixar PDF da Proposta Comercial"
              >
                {generatingPdf ? <RefreshCw className="animate-spin" size={14} /> : <Download size={14} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
