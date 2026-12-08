import { useEffect, useState } from 'react';
import { UserPlus, Save } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/UIContext';
import { formatPhone } from '../lib/format';
import { Button, Field, Sheet } from './ui';
import { inputClass } from './ui/styles';

export interface PickedClient {
  id: string;
  name: string;
  phone?: string | null;
  address?: string | null;
}

// Escolher o cliente de um documento, ou cadastrar um novo sem sair da tela.
export function ClientPicker({
  value,
  onChange,
  label = 'Cliente',
  emptyLabel = 'Cliente avulso (sem cadastro)',
}: {
  value?: string | null;
  onChange: (client: PickedClient | null) => void;
  label?: string;
  emptyLabel?: string;
}) {
  const { user } = useAuth();
  const showToast = useToast();
  const [clients, setClients] = useState<PickedClient[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', address: '' });

  const load = async () => {
    const { data } = await supabase.from('clients').select('id, name, phone, address').order('name');
    if (data) setClients(data);
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    if (!form.name.trim()) return showToast('Informe o nome do cliente.', 'info');
    setSaving(true);
    const { data, error } = await supabase
      .from('clients')
      .insert({ name: form.name.trim(), phone: form.phone, address: form.address, user_id: user?.id })
      .select('id, name, phone, address')
      .single();
    setSaving(false);
    if (error || !data) return showToast('Não foi possível cadastrar o cliente.', 'error');
    setClients(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
    onChange(data);
    setOpen(false);
    setForm({ name: '', phone: '', address: '' });
    showToast('Cliente cadastrado e escolhido.');
  };

  return (
    <>
      <Field label={label}>
        <div className="flex gap-2">
          <select
            value={value || ''}
            onChange={e => onChange(clients.find(c => c.id === e.target.value) || null)}
            className={`${inputClass} flex-1 min-w-0 appearance-none`}
          >
            <option value="">{emptyLabel}</option>
            {clients.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="h-12 px-3.5 rounded-2xl bg-gold-soft text-gold-ink font-semibold text-sm flex items-center gap-1.5 shrink-0 active:scale-95"
          >
            <UserPlus size={18} /> Novo
          </button>
        </div>
      </Field>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Novo cliente"
        footer={
          <Button onClick={save} disabled={saving || !form.name.trim()}>
            <Save size={20} /> {saving ? 'Salvando…' : 'Cadastrar e escolher'}
          </Button>
        }
      >
        <div className="space-y-4 pt-1">
          <Field label="Nome do cliente">
            <input className={inputClass} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Ex.: João da Silva" />
          </Field>
          <Field label="Telefone / WhatsApp">
            <input
              className={inputClass}
              type="tel"
              inputMode="tel"
              maxLength={13}
              value={form.phone}
              onChange={e => setForm({ ...form, phone: formatPhone(e.target.value) })}
              placeholder="21 90000-0000"
            />
          </Field>
          <Field label="Endereço">
            <input className={inputClass} value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="Rua, número, bairro" />
          </Field>
        </div>
      </Sheet>
    </>
  );
}
