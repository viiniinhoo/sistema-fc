import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Briefcase, FileText, Package, Zap, Download, Trash2, Loader2, Plus, ChevronDown, MapPin } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { listProposals, deleteProposal } from '../services/proposalService';
import { listQdcPanels, deleteQdcPanel } from '../services/qdcService';
import { getBudgetById } from '../services/supabaseService';
import { generateProposalPDF } from '../utils/proposalPdfGenerator';
import { generateQdcPDF } from '../utils/qdcPdfGenerator';
import { generateCommercialPDF, generateMaterialListPDF } from '../utils/pdfGenerator';
import type { BudgetData, CommercialProposalData, QdcPanelData } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/UIContext';
import { formatBRL, formatRelativeDate } from '../lib/format';
import {
  Badge,
  Button,
  Card,
  Chip,
  ChipRow,
  EmptyState,
  IconTile,
  ListSkeleton,
  Page,
  SearchInput,
  Sheet,
  TopBar,
  useConfirm,
  type Tone,
} from '../components/ui';
import { cx } from '../components/ui/styles';

export type DocKind = 'propostas' | 'orcamentos' | 'listas' | 'qdc';

const KINDS: { key: DocKind; label: string; single: string; newLabel: string; emptyLabel: string; icon: React.ElementType; tone: Tone; newPath: string }[] = [
  { key: 'propostas', label: 'Propostas', single: 'Proposta', newLabel: 'Nova proposta', emptyLabel: 'Nenhuma proposta ainda', icon: Briefcase, tone: 'gold', newPath: '/proposta/nova' },
  { key: 'orcamentos', label: 'Orçamentos', single: 'Orçamento', newLabel: 'Novo orçamento', emptyLabel: 'Nenhum orçamento ainda', icon: FileText, tone: 'primary', newPath: '/orcamento/novo' },
  { key: 'listas', label: 'Materiais', single: 'Lista de materiais', newLabel: 'Nova lista de materiais', emptyLabel: 'Nenhuma lista ainda', icon: Package, tone: 'income', newPath: '/lista/nova' },
  { key: 'qdc', label: 'Quadros QDC', single: 'Quadro QDC', newLabel: 'Novo quadro QDC', emptyLabel: 'Nenhum quadro ainda', icon: Zap, tone: 'hero', newPath: '/qdc/novo' },
];

const BUDGET_STATUS = ['Pendente', 'Aprovado', 'Recusado'] as const;
const statusTone = (s?: string): Tone => (s === 'Aprovado' ? 'income' : s === 'Recusado' ? 'expense' : 'warn');

// Linha genérica que todas as abas usam
interface DocRow {
  id: string;
  kind: DocKind;
  title: string;
  client?: string;
  address?: string;
  createdBy?: string;
  createdAt?: string;
  value?: number;
  status?: string;
  extra?: string;
  searchText: string;
  raw: unknown;
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function Documents({ initialKind = 'propostas' }: { initialKind?: DocKind }) {
  const navigate = useNavigate();
  const showToast = useToast();
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [kind, setKind] = useState<DocKind>((params.get('tipo') as DocKind) || initialKind);
  const [search, setSearch] = useState(params.get('search') || '');
  const [rows, setRows] = useState<Record<DocKind, DocRow[]>>({ propostas: [], orcamentos: [], listas: [], qdc: [] });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusFor, setStatusFor] = useState<DocRow | null>(null);
  const [confirm, confirmElement] = useConfirm();

  useEffect(() => setKind((params.get('tipo') as DocKind) || initialKind), [initialKind, params]);

  const load = useCallback(async () => {
    setLoading(true);
    const [proposals, budgets, lists, panels] = await Promise.all([
      listProposals().catch(() => [] as CommercialProposalData[]),
      supabase.from('budgets').select('*').order('created_at', { ascending: false }).then(r => r.data || []),
      supabase
        .from('material_lists')
        .select('*, clients ( name ), material_list_items ( id )')
        .order('created_at', { ascending: false })
        .then(r => r.data || []),
      listQdcPanels().catch(() => [] as QdcPanelData[]),
    ]);

    setRows({
      propostas: proposals.map(p => ({
        id: p.id!,
        kind: 'propostas',
        title: p.name || 'Proposta comercial',
        client: p.clientName,
        address: p.workAddress,
        createdBy: p.created_by,
        createdAt: p.created_at,
        value: p.totalValue,
        extra: [p.validityDays && `Validade ${p.validityDays} dias`, p.executionDays && `Prazo ${p.executionDays}`]
          .filter(Boolean)
          .join(' · '),
        searchText: norm([p.name, p.clientName, p.workAddress].join(' ')),
        raw: p,
      })),
      orcamentos: budgets.map((b: any) => ({
        id: b.id,
        kind: 'orcamentos',
        title: b.client_name || 'Sem cliente',
        address: b.work_address,
        createdBy: b.created_by,
        createdAt: b.created_at,
        value: Number(b.total_value || 0),
        status: b.status || 'Pendente',
        searchText: norm([b.client_name, b.work_address].join(' ')),
        raw: b,
      })),
      listas: lists.map((l: any) => ({
        id: l.id,
        kind: 'listas',
        title: l.name || 'Lista de materiais',
        client: l.clients?.name || 'Cliente avulso',
        createdBy: l.created_by,
        createdAt: l.created_at,
        extra: `${l.material_list_items?.length || 0} itens`,
        searchText: norm([l.name, l.clients?.name].join(' ')),
        raw: l,
      })),
      qdc: panels.map(p => ({
        id: p.id!,
        kind: 'qdc',
        title: p.name || 'Quadro QDC',
        client: p.clientName,
        address: p.workAddress,
        createdBy: p.created_by,
        createdAt: p.created_at,
        extra: `${p.circuits?.length || 0} circuitos`,
        searchText: norm([p.name, p.clientName, p.workAddress].join(' ')),
        raw: p,
      })),
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const changeKind = (k: DocKind) => {
    setKind(k);
    const next = new URLSearchParams(params);
    next.set('tipo', k);
    setParams(next, { replace: true });
  };

  const current = KINDS.find(k => k.key === kind)!;
  const filtered = useMemo(() => {
    const q = norm(search.trim());
    return q ? rows[kind].filter(r => r.searchText.includes(q)) : rows[kind];
  }, [rows, kind, search]);

  const openPath = (r: DocRow) =>
    r.kind === 'propostas' ? `/proposta/${r.id}` : r.kind === 'orcamentos' ? `/orcamento/${r.id}` : r.kind === 'listas' ? `/lista/${r.id}` : `/qdc/${r.id}`;

  /* ---------- PDF (mesma lógica de antes) ---------- */
  const handlePdf = async (r: DocRow) => {
    setBusyId(r.id);
    try {
      if (r.kind === 'propostas') {
        await generateProposalPDF(r.raw as CommercialProposalData);
      } else if (r.kind === 'qdc') {
        const panel = r.raw as QdcPanelData;
        if (!panel.circuits?.length) return showToast('Este quadro não tem circuitos para gerar o PDF.', 'info');
        await generateQdcPDF(panel);
      } else if (r.kind === 'orcamentos') {
        const b = await getBudgetById(r.id);
        if (!b?.items?.length) return showToast('Este orçamento não tem itens para gerar o PDF.', 'info');
        await generateCommercialPDF(b);
      } else {
        const { data: list, error } = await supabase
          .from('material_lists')
          .select('*, clients ( name ), material_list_items ( * )')
          .eq('id', r.id)
          .single();
        if (error || !list) throw new Error('Lista não encontrada');
        if (!list.material_list_items?.length) return showToast('Esta lista não tem itens para gerar o PDF.', 'info');
        const pdfData: BudgetData = {
          clientName: list.clients?.name || 'Cliente Avulso',
          whatsapp: '',
          workAddress: '',
          validityDays: '5',
          paymentTerms: '',
          items: list.material_list_items.map((item: any) => ({
            id: item.id,
            description: item.description,
            quantity: Number(item.quantity) || 1,
            unit: item.unit || 'un',
            category: item.category || 'Geral',
            unitPrice: 0,
            total: 0,
          })),
          observations: '',
        };
        await generateMaterialListPDF(pdfData);
      }
    } catch (err) {
      console.error('Erro ao gerar PDF:', err);
      showToast('Não foi possível gerar o PDF. Tente de novo.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  /* ---------- Excluir ---------- */
  const handleDelete = async (r: DocRow) => {
    const ok = await confirm({
      title: `Excluir ${current.single.toLowerCase()}?`,
      text: `"${r.title}" será apagado para todos. Isso não pode ser desfeito.`,
      confirmLabel: 'Excluir',
    });
    if (!ok) return;
    setRows(prev => ({ ...prev, [r.kind]: prev[r.kind].filter(x => x.id !== r.id) }));
    try {
      if (r.kind === 'propostas') await deleteProposal(r.id);
      else if (r.kind === 'qdc') await deleteQdcPanel(r.id);
      else {
        const { error } = await supabase.from(r.kind === 'orcamentos' ? 'budgets' : 'material_lists').delete().eq('id', r.id);
        if (error) throw error;
      }
      showToast('Excluído.');
    } catch {
      showToast('Não foi possível excluir.', 'error');
      load();
    }
  };

  /* ---------- Status do orçamento ---------- */
  const changeStatus = async (r: DocRow, status: string) => {
    setStatusFor(null);
    setRows(prev => ({ ...prev, orcamentos: prev.orcamentos.map(x => (x.id === r.id ? { ...x, status } : x)) }));
    const { error } = await supabase.from('budgets').update({ status }).eq('id', r.id);
    if (error) {
      showToast('Não foi possível mudar o status.', 'error');
      load();
    }
  };

  return (
    <>
      <TopBar title="Documentos" />
      <Page>
        <ChipRow>
          {KINDS.map(k => (
            <Chip key={k.key} active={kind === k.key} onClick={() => changeKind(k.key)} count={loading ? undefined : rows[k.key].length}>
              <k.icon size={16} /> {k.label}
            </Chip>
          ))}
        </ChipRow>

        <div className="mt-3">
          <SearchInput value={search} onChange={setSearch} placeholder="Buscar nome ou cliente" />
        </div>

        <Button className="mt-3" onClick={() => navigate(current.newPath)}>
          <Plus size={20} strokeWidth={2.5} /> {current.newLabel}
        </Button>

        <div className="mt-4 space-y-2.5 md:grid md:grid-cols-2 md:gap-3 md:space-y-0">
          {loading ? (
            <div className="md:col-span-2"><ListSkeleton /></div>
          ) : filtered.length === 0 ? (
            <div className="md:col-span-2">
              <EmptyState
                icon={<current.icon size={24} />}
                title={search ? 'Nada encontrado' : current.emptyLabel}
                text={search ? 'Tente outra palavra na busca.' : 'Toque no botão acima para criar.'}
              />
            </div>
          ) : (
            filtered.map(r => (
              <Card key={r.id} className="overflow-hidden">
                <button type="button" onClick={() => navigate(openPath(r))} className="w-full text-left p-3.5 flex gap-3 active:bg-surface-2 transition">
                  <IconTile tone={current.tone}>
                    <current.icon size={20} />
                  </IconTile>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2">
                      <p className="text-base font-semibold text-ink leading-snug flex-1 min-w-0 break-words">{r.title}</p>
                      {r.value ? <span className="num text-base font-semibold text-income shrink-0">{formatBRL(r.value)}</span> : null}
                    </div>
                    {r.client && <p className="text-sm text-gold-ink font-medium truncate">{r.client}</p>}
                    {r.address && (
                      <p className="text-sm text-muted truncate flex items-center gap-1">
                        <MapPin size={13} className="shrink-0" /> {r.address}
                      </p>
                    )}
                    <p className="text-xs text-muted mt-1">
                      {[formatRelativeDate(r.createdAt), r.createdBy && `por ${r.createdBy}`, r.extra].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2 px-3.5 pb-3.5">
                  {r.kind === 'orcamentos' && (
                    <button
                      type="button"
                      onClick={() => setStatusFor(r)}
                      className={cx(
                        'h-10 px-3 rounded-xl text-sm font-semibold flex items-center gap-1',
                        statusTone(r.status) === 'income' ? 'bg-income-soft text-income' : statusTone(r.status) === 'expense' ? 'bg-expense-soft text-expense' : 'bg-warn-soft text-warn'
                      )}
                    >
                      {r.status} <ChevronDown size={16} />
                    </button>
                  )}
                  <div className="flex-1" />
                  <button
                    type="button"
                    onClick={() => handlePdf(r)}
                    disabled={busyId === r.id}
                    className="h-10 px-3.5 rounded-xl bg-primary-soft text-accent text-sm font-semibold flex items-center gap-1.5 active:scale-95 disabled:opacity-60"
                  >
                    {busyId === r.id ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />} PDF
                  </button>
                  {can('documentos_excluir') && (
                    <button
                      type="button"
                      onClick={() => handleDelete(r)}
                      className="h-10 px-3.5 rounded-xl bg-expense-soft text-expense text-sm font-semibold flex items-center gap-1.5 active:scale-95"
                    >
                      <Trash2 size={18} /> Excluir
                    </button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      </Page>

      <Sheet open={!!statusFor} onClose={() => setStatusFor(null)} title="Status do orçamento">
        <div className="space-y-2 pb-2">
          {BUDGET_STATUS.map(s => (
            <button
              key={s}
              type="button"
              onClick={() => statusFor && changeStatus(statusFor, s)}
              className={cx(
                'w-full h-14 rounded-2xl px-4 flex items-center justify-between text-base font-semibold active:scale-[0.98]',
                statusFor?.status === s ? 'bg-primary-soft text-accent border border-primary' : 'bg-surface-2 text-ink'
              )}
            >
              <span className="flex items-center gap-3">
                <Badge tone={statusTone(s)}>{s}</Badge>
              </span>
              {statusFor?.status === s && <span className="text-sm">Atual</span>}
            </button>
          ))}
        </div>
      </Sheet>

      {confirmElement}
    </>
  );
}
