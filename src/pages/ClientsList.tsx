import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { UserPlus, Phone, MapPin, ChevronRight, Trash2, Briefcase, FileText, Package, Zap, Users, MessageCircle, Save } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { executeOrQueue } from '../services/offlineSync';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/UIContext';
import { formatPhone } from '../lib/format';
import { Avatar, Button, Card, EmptyState, Field, ListSkeleton, Page, SearchInput, Sheet, TopBar, useConfirm } from '../components/ui';
import { inputClass } from '../components/ui/styles';

interface Client {
  id?: string;
  name: string;
  phone?: string;
  address?: string;
  email?: string;
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function ClientsList() {
  const navigate = useNavigate();
  const { user, can } = useAuth();
  const showToast = useToast();
  const [params, setParams] = useSearchParams();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [current, setCurrent] = useState<Client>({ name: '', phone: '', address: '', email: '' });
  const [history, setHistory] = useState({ budgets: 0, lists: 0, qdcs: 0, proposals: 0 });
  const [saving, setSaving] = useState(false);
  const [confirm, confirmElement] = useConfirm();

  const fetchClients = async () => {
    try {
      const { data, error } = await supabase.from('clients').select('*').order('name', { ascending: true });
      if (!error && data) setClients(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClients();
  }, []);

  // Atalho "+ Cliente" do menu Criar
  useEffect(() => {
    if (params.get('novo') === '1') {
      openNew();
      params.delete('novo');
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const openNew = () => {
    setCurrent({ name: '', phone: '', address: '', email: '' });
    setIsOpen(true);
  };

  const openClient = async (client: Client) => {
    setCurrent(client);
    setIsOpen(true);
    setHistory({ budgets: 0, lists: 0, qdcs: 0, proposals: 0 });
    try {
      const [b, l, q, p] = await Promise.all([
        supabase.from('budgets').select('id', { count: 'exact', head: true }).eq('client_id', client.id),
        supabase.from('material_lists').select('id', { count: 'exact', head: true }).eq('client_id', client.id),
        supabase.from('qdc_panels').select('id', { count: 'exact', head: true }).eq('client_id', client.id),
        supabase.from('commercial_proposals').select('id', { count: 'exact', head: true }).eq('client_id', client.id),
      ]);
      setHistory({ budgets: b.count || 0, lists: l.count || 0, qdcs: q.count || 0, proposals: p.count || 0 });
    } catch { /* sem internet: fica zero */ }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!current.name.trim()) return;
    setSaving(true);
    const isUpdate = !!current.id;
    const result = await executeOrQueue({
      id: crypto.randomUUID(),
      type: isUpdate ? 'UPDATE_CLIENT' : 'CREATE_CLIENT',
      payload: { ...current, name: current.name.trim(), user_id: user?.id },
      created_at: Date.now(),
    });
    setSaving(false);
    setIsOpen(false);
    showToast(result.offline ? 'Sem internet: cliente guardado no aparelho.' : isUpdate ? 'Cliente atualizado.' : 'Cliente cadastrado.', result.offline ? 'info' : 'success');
    fetchClients();
  };

  const handleDelete = async () => {
    if (!current.id) return;
    const ok = await confirm({
      title: `Excluir ${current.name}?`,
      text: 'Os documentos já criados para este cliente continuam guardados.',
      confirmLabel: 'Excluir cliente',
    });
    if (!ok) return;
    const { error } = await supabase.from('clients').delete().eq('id', current.id);
    if (error) {
      showToast('Não foi possível excluir. Verifique se o cliente tem documentos ligados a ele.', 'error');
      return;
    }
    setIsOpen(false);
    showToast('Cliente excluído.');
    fetchClients();
  };

  const goDocs = (tipo: string) => {
    setIsOpen(false);
    navigate(`/documentos?tipo=${tipo}&search=${encodeURIComponent(current.name)}`);
  };

  const q = norm(searchTerm.trim());
  const filtered = q ? clients.filter(c => norm(`${c.name} ${c.phone || ''} ${c.address || ''}`).includes(q)) : clients;
  const whatsappLink = current.phone ? `https://wa.me/55${current.phone.replace(/\D/g, '')}` : '';

  const docs = [
    { key: 'propostas', label: 'Propostas', value: history.proposals, icon: Briefcase },
    { key: 'orcamentos', label: 'Orçamentos', value: history.budgets, icon: FileText },
    { key: 'listas', label: 'Listas', value: history.lists, icon: Package },
    { key: 'qdc', label: 'Quadros', value: history.qdcs, icon: Zap },
  ];

  return (
    <>
      <TopBar title="Clientes" subtitle={loading ? undefined : `${clients.length} cadastrados`} />
      <Page>
        <SearchInput value={searchTerm} onChange={setSearchTerm} placeholder="Buscar cliente" />
        <Button className="mt-3" onClick={openNew}>
          <UserPlus size={20} /> Novo cliente
        </Button>

        <div className="mt-4">
          {loading ? (
            <ListSkeleton />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<Users size={24} />}
              title={searchTerm ? 'Nenhum cliente encontrado' : 'Nenhum cliente ainda'}
              text={searchTerm ? 'Tente outra palavra na busca.' : 'Toque em "Novo cliente" para cadastrar.'}
            />
          ) : (
            <Card className="divide-y divide-line overflow-hidden">
              {filtered.map(client => (
                <button
                  key={client.id}
                  type="button"
                  onClick={() => openClient(client)}
                  className="w-full flex items-center gap-3 p-3.5 text-left active:bg-surface-2 transition"
                >
                  <Avatar name={client.name} size={44} className="bg-primary-soft! text-accent!" />
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-semibold text-ink truncate">{client.name}</p>
                    {client.phone && (
                      <p className="text-sm text-muted flex items-center gap-1.5">
                        <Phone size={13} /> {client.phone}
                      </p>
                    )}
                    {client.address && (
                      <p className="text-sm text-muted flex items-center gap-1.5 truncate">
                        <MapPin size={13} className="shrink-0" /> <span className="truncate">{client.address}</span>
                      </p>
                    )}
                  </div>
                  <ChevronRight size={20} className="text-muted shrink-0" />
                </button>
              ))}
            </Card>
          )}
        </div>
      </Page>

      <Sheet
        open={isOpen}
        onClose={() => setIsOpen(false)}
        title={current.id ? 'Ficha do cliente' : 'Novo cliente'}
        footer={
          <Button type="submit" onClick={() => (document.getElementById('client-form') as HTMLFormElement | null)?.requestSubmit()} disabled={saving || !current.name.trim()}>
            <Save size={20} /> {saving ? 'Salvando…' : current.id ? 'Salvar alterações' : 'Cadastrar cliente'}
          </Button>
        }
      >
        <form id="client-form" onSubmit={handleSave} className="space-y-4 pt-1">
          <Field label="Nome do cliente ou empresa">
            <input
              type="text"
              required
              value={current.name}
              onChange={e => setCurrent({ ...current, name: e.target.value })}
              className={inputClass}
              placeholder="Ex.: Maria Souza"
            />
          </Field>
          <Field label="Telefone / WhatsApp">
            <input
              type="tel"
              inputMode="tel"
              value={current.phone || ''}
              onChange={e => setCurrent({ ...current, phone: formatPhone(e.target.value) })}
              maxLength={13}
              className={inputClass}
              placeholder="21 90000-0000"
            />
          </Field>
          <Field label="Endereço (obra ou sede)">
            <input
              type="text"
              value={current.address || ''}
              onChange={e => setCurrent({ ...current, address: e.target.value })}
              className={inputClass}
              placeholder="Rua, número, bairro"
            />
          </Field>

          {current.id && (
            <>
              {whatsappLink && (
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noreferrer"
                  className="h-12 rounded-2xl bg-income-soft text-income font-semibold flex items-center justify-center gap-2 active:scale-[0.98]"
                >
                  <MessageCircle size={20} /> Chamar no WhatsApp
                </a>
              )}

              <div>
                <p className="text-sm font-medium text-muted mb-1.5 ml-1">Documentos deste cliente</p>
                <div className="grid grid-cols-2 gap-2">
                  {docs.map(d => (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() => goDocs(d.key)}
                      className="h-16 rounded-2xl bg-surface-2 px-3 flex items-center gap-2.5 active:scale-95 text-left"
                    >
                      <d.icon size={20} className="text-muted shrink-0" />
                      <span className="min-w-0">
                        <span className="block num text-lg font-semibold text-ink leading-tight">{d.value}</span>
                        <span className="block text-xs text-muted">{d.label}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {can('documentos_excluir') && (
                <Button variant="dangerSoft" onClick={handleDelete}>
                  <Trash2 size={20} /> Excluir cliente
                </Button>
              )}
            </>
          )}
        </form>
      </Sheet>

      {confirmElement}
    </>
  );
}
