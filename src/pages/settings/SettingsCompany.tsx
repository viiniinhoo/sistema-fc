import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { getCompanySettings, saveCompanySettings, type CompanySettings } from '../../lib/company';
import { useToast } from '../../contexts/UIContext';
import { formatPhone } from '../../lib/format';
import { ActionBar, Button, EditorLoading, Field, Page, Section, TopBar } from '../../components/ui';
import { inputClass, textareaClass } from '../../components/ui/styles';

type Form = Omit<CompanySettings, 'company_pct'>;

const EMPTY: Form = {
  name: 'LVC Elétrica',
  document: '',
  responsible_name: '',
  phone: '',
  email: '',
  address: '',
  pix_key: '',
  pdf_validity_days: '',
  pdf_payment_terms: '',
};

export default function SettingsCompany() {
  const showToast = useToast();
  const [form, setForm] = useState<Form>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getCompanySettings(true).then(c => {
      if (c) {
        const next = { ...EMPTY };
        (Object.keys(EMPTY) as (keyof Form)[]).forEach(k => {
          next[k] = (c[k] ?? '') as never;
        });
        setForm(next);
      }
      setLoading(false);
    });
  }, []);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSave = async () => {
    if (!form.name.trim()) return showToast('Escreva o nome da empresa.', 'info');
    setSaving(true);
    try {
      // Campo vazio vira "nulo": o sistema volta a usar o padrão de sempre
      const clean = Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, typeof v === 'string' && v.trim() === '' ? null : typeof v === 'string' ? v.trim() : v])
      ) as Partial<CompanySettings>;
      clean.name = form.name.trim();
      await saveCompanySettings(clean);
      showToast('Dados da empresa salvos.', 'success');
    } catch (err) {
      showToast((err as Error).message || 'Não foi possível salvar.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <EditorLoading title="Dados da empresa" />;

  return (
    <>
      <TopBar title="Dados da empresa" back="/configuracoes" />
      <Page actionBar>
        <Section title="Cabeçalho dos PDFs" subtitle="Usado quando o perfil de quem gera o PDF está sem nome ou telefone.">
          <div className="space-y-3">
            <Field label="Responsável">
              <input value={form.responsible_name || ''} onChange={set('responsible_name')} className={inputClass} placeholder="Vinicius Cardoso" />
            </Field>
            <Field label="Telefone / WhatsApp">
              <input
                type="tel"
                inputMode="tel"
                value={form.phone || ''}
                onChange={e => setForm(f => ({ ...f, phone: formatPhone(e.target.value) }))}
                maxLength={13}
                className={inputClass}
                placeholder="21 98675-7505"
              />
            </Field>
          </div>
        </Section>

        <Section title="Proposta comercial" subtitle="Textos que já vêm preenchidos. Em cada proposta dá para trocar.">
          <div className="space-y-3">
            <Field label="Validade padrão (dias)" hint="Vazio = 15 dias.">
              <input inputMode="numeric" value={form.pdf_validity_days || ''} onChange={set('pdf_validity_days')} className={inputClass} placeholder="15" />
            </Field>
            <Field label="Condições de pagamento padrão" hint="Vai no PDF quando a proposta não tiver um texto próprio. Vazio = texto de sempre.">
              <textarea
                rows={4}
                value={form.pdf_payment_terms || ''}
                onChange={set('pdf_payment_terms')}
                className={textareaClass}
                placeholder="As condições de pagamento, parcelamento, prazos e forma de acerto financeiro serão acordados…"
              />
            </Field>
          </div>
        </Section>

        <Section title="Cadastro da empresa" subtitle="Fica guardado para os próximos recursos (recibos, cobrança por Pix).">
          <div className="space-y-3">
            <Field label="Nome da empresa">
              <input value={form.name} onChange={set('name')} className={inputClass} required />
            </Field>
            <Field label="CNPJ ou MEI">
              <input inputMode="numeric" value={form.document || ''} onChange={set('document')} className={inputClass} placeholder="00.000.000/0001-00" />
            </Field>
            <Field label="E-mail">
              <input type="email" value={form.email || ''} onChange={set('email')} className={inputClass} placeholder="contato@empresa.com" />
            </Field>
            <Field label="Endereço">
              <input value={form.address || ''} onChange={set('address')} className={inputClass} placeholder="Rua, número, bairro, cidade" />
            </Field>
            <Field label="Chave Pix">
              <input value={form.pix_key || ''} onChange={set('pix_key')} className={inputClass} placeholder="CNPJ, e-mail, telefone ou chave aleatória" />
            </Field>
          </div>
        </Section>
      </Page>
      <ActionBar>
        <Button onClick={handleSave} disabled={saving}>
          <Save size={20} /> {saving ? 'Salvando…' : 'Salvar dados'}
        </Button>
      </ActionBar>
    </>
  );
}
