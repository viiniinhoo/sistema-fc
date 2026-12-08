import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, Plus, Save, ShieldCheck, UserCheck, UserX, X } from 'lucide-react';
import { useAuth, type Profile } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/UIContext';
import { adminUsers, getProfile, updateProfile } from '../../services/membersService';
import { JOB_TITLES, PERMISSIONS, PERMISSION_PRESETS, presetFor, type PermissionMap } from '../../lib/permissions';
import { formatPhone } from '../../lib/format';
import {
  ActionBar,
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  EditorLoading,
  EmptyState,
  Field,
  Page,
  Section,
  Sheet,
  Switch,
  TopBar,
  useConfirm,
} from '../../components/ui';
import { cx, inputClass } from '../../components/ui/styles';

interface Form {
  name: string;
  phone: string;
  job_title: string;
  tags: string[];
  permissions: PermissionMap;
}

const toForm = (p: Profile): Form => ({
  name: p.name || '',
  phone: p.phone ? formatPhone(p.phone) : '',
  job_title: p.job_title || '',
  tags: p.tags || [],
  permissions: { ...p.permissions },
});

export default function SettingsMember() {
  const { id } = useParams<{ id: string }>();
  const { user, refreshProfile } = useAuth();
  const showToast = useToast();
  const [confirm, confirmElement] = useConfirm();
  const [member, setMember] = useState<Profile | null | undefined>(undefined);
  const [form, setForm] = useState<Form | null>(null);
  const [newTag, setNewTag] = useState('');
  const [saving, setSaving] = useState(false);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const p = await getProfile(id);
      setMember(p);
      if (p) setForm(toForm(p));
    } catch {
      setMember(null);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const dirty = useMemo(() => !!member && !!form && JSON.stringify(toForm(member)) !== JSON.stringify(form), [member, form]);

  if (member === undefined) return <EditorLoading title="Membro" />;
  if (!member || !form) {
    return (
      <>
        <TopBar title="Membro" back="/configuracoes/membros" />
        <Page>
          <EmptyState title="Membro não encontrado" text="Volte para a lista e tente de novo." />
        </Page>
      </>
    );
  }

  const isOwnerRow = member.role === 'owner';
  const isMe = member.id === user?.id;
  const preset = presetFor(form.permissions);

  const addTag = () => {
    const t = newTag.trim();
    if (!t) return;
    if (!form.tags.some(x => x.toLowerCase() === t.toLowerCase())) setForm({ ...form, tags: [...form.tags, t] });
    setNewTag('');
  };

  const handleSave = async () => {
    if (!form.name.trim()) return showToast('Escreva o nome do membro.', 'info');
    setSaving(true);
    try {
      await updateProfile(member.id, {
        name: form.name.trim(),
        phone: form.phone || null,
        job_title: form.job_title.trim() || null,
        tags: form.tags,
        ...(isOwnerRow ? {} : { permissions: form.permissions }),
      });
      await load();
      if (isMe) await refreshProfile();
      showToast('Membro salvo.', 'success');
    } catch (err) {
      showToast((err as Error).message || 'Não foi possível salvar.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async () => {
    const next = !member.active;
    const name = member.name || member.email || 'esta pessoa';
    const ok = await confirm(
      next
        ? { title: `Devolver o acesso de ${name}?`, text: 'A pessoa volta a entrar com o mesmo e-mail e senha.', confirmLabel: 'Devolver acesso', danger: false }
        : {
            title: `Tirar o acesso de ${name}?`,
            text: 'A pessoa não consegue mais entrar. Os dias, gastos e documentos dela continuam guardados. Dá para devolver depois.',
            confirmLabel: 'Tirar acesso',
          }
    );
    if (!ok) return;
    setBusy(true);
    try {
      await adminUsers({ action: 'set_active', userId: member.id, active: next });
      await load();
      showToast(next ? 'Acesso devolvido.' : 'Acesso retirado.', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <TopBar title={member.name || 'Membro'} subtitle={member.email || undefined} back="/configuracoes/membros" />
      <Page actionBar>
        <Card className="p-4 flex items-center gap-3.5 mb-4">
          <Avatar name={form.name || member.email || '?'} size={56} />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-semibold text-ink truncate">{form.name || 'Sem nome'}</p>
            <p className="text-sm text-muted truncate">{member.email}</p>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {isOwnerRow ? (
                <Badge tone="gold">
                  <ShieldCheck size={13} className="mr-1" /> Dono
                </Badge>
              ) : (
                <Badge tone="primary">{form.job_title || 'Membro'}</Badge>
              )}
              {!member.active && <Badge tone="expense">Sem acesso</Badge>}
            </div>
          </div>
        </Card>

        <Section title="Dados">
          <div className="space-y-3">
            <Field label="Nome" hint="Aparece nas listas e no cabeçalho dos PDFs que a pessoa gerar.">
              <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={inputClass} placeholder="Ex.: João Silva" />
            </Field>
            <Field label="Telefone / WhatsApp">
              <input
                type="tel"
                inputMode="tel"
                value={form.phone}
                onChange={e => setForm({ ...form, phone: formatPhone(e.target.value) })}
                maxLength={13}
                className={inputClass}
                placeholder="21 90000-0000"
              />
            </Field>
          </div>
        </Section>

        <Section title="Cargo e etiquetas" subtitle="Ajudam a achar a pessoa e a montar as equipes.">
          <p className="text-sm font-medium text-muted mb-1.5 ml-1">Cargo</p>
          <div className="flex flex-wrap gap-2">
            {JOB_TITLES.map(t => (
              <Chip key={t} active={form.job_title === t} onClick={() => setForm({ ...form, job_title: form.job_title === t ? '' : t })}>
                {t}
              </Chip>
            ))}
          </div>
          <input
            value={JOB_TITLES.includes(form.job_title) ? '' : form.job_title}
            onChange={e => setForm({ ...form, job_title: e.target.value })}
            className={cx(inputClass, 'mt-2.5')}
            placeholder="Outro cargo (escreva aqui)"
          />

          <p className="text-sm font-medium text-muted mb-1.5 ml-1 mt-4">Etiquetas</p>
          {form.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2.5">
              {form.tags.map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setForm({ ...form, tags: form.tags.filter(x => x !== t) })}
                  className="h-10 pl-4 pr-2 rounded-full bg-primary-soft text-accent text-sm font-semibold flex items-center gap-1 active:scale-95"
                  aria-label={`Tirar etiqueta ${t}`}
                >
                  {t} <X size={16} />
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <input
              value={newTag}
              onChange={e => setNewTag(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTag();
                }
              }}
              className={cx(inputClass, 'flex-1')}
              placeholder="Ex.: NR10, Tem carro, Folguista"
            />
            <Button full={false} variant="secondary" onClick={addTag} className="shrink-0">
              <Plus size={20} /> Pôr
            </Button>
          </div>
        </Section>

        {isOwnerRow ? (
          <Section title="Permissões">
            <p className="text-base text-ink flex items-center gap-2">
              <ShieldCheck size={20} className="text-gold-ink" /> Dono: pode tudo no sistema.
            </p>
          </Section>
        ) : (
          <Section title="Permissões" subtitle="O que esta pessoa pode ver e fazer. Documentos e clientes todos veem.">
            <p className="text-sm font-medium text-muted mb-1.5 ml-1">Modelo pronto</p>
            <div className="flex flex-wrap gap-2 mb-3">
              {PERMISSION_PRESETS.map(p => (
                <Chip key={p.id} active={preset === p.id} onClick={() => setForm({ ...form, permissions: { ...p.perms } })}>
                  {p.label}
                </Chip>
              ))}
            </div>
            <div className="divide-y divide-line">
              {PERMISSIONS.map(({ key, label, hint }) => (
                <div key={key} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-medium text-ink">{label}</p>
                    <p className="text-sm text-muted">{hint}</p>
                  </div>
                  <Switch
                    label={label}
                    checked={!!form.permissions[key]}
                    onChange={v => setForm({ ...form, permissions: { ...form.permissions, [key]: v } })}
                  />
                </div>
              ))}
            </div>
          </Section>
        )}

        <Section title="Acesso ao sistema">
          <div className="space-y-2.5">
            <Button variant="outline" onClick={() => setPwdOpen(true)} disabled={busy}>
              <KeyRound size={20} /> Trocar a senha
            </Button>
            {!isOwnerRow && !isMe && (
              <Button variant={member.active ? 'dangerSoft' : 'secondary'} onClick={toggleActive} disabled={busy}>
                {member.active ? (
                  <>
                    <UserX size={20} /> Tirar o acesso
                  </>
                ) : (
                  <>
                    <UserCheck size={20} /> Devolver o acesso
                  </>
                )}
              </Button>
            )}
          </div>
        </Section>
      </Page>

      <ActionBar>
        <Button onClick={handleSave} disabled={saving || !dirty}>
          <Save size={20} /> {saving ? 'Salvando…' : dirty ? 'Salvar mudanças' : 'Tudo salvo'}
        </Button>
      </ActionBar>

      <PasswordSheet open={pwdOpen} onClose={() => setPwdOpen(false)} member={member} />
      {confirmElement}
    </>
  );
}

function PasswordSheet({ open, onClose, member }: { open: boolean; onClose: () => void; member: Profile }) {
  const showToast = useToast();
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setPassword('');
  }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) return showToast('A senha precisa ter pelo menos 6 caracteres.', 'info');
    setSaving(true);
    try {
      await adminUsers({ action: 'set_password', userId: member.id, password });
      showToast('Senha trocada. Avise a pessoa da senha nova.', 'success');
      onClose();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={`Nova senha de ${member.name || member.email}`}>
      <form onSubmit={submit} className="space-y-3 pb-2">
        <Field label="Senha nova" hint="Pelo menos 6 caracteres. A senha antiga para de funcionar na hora.">
          <div className="relative">
            <input
              type={show ? 'text' : 'password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              className={inputClass + ' pr-12'}
              autoComplete="new-password"
              autoCapitalize="none"
            />
            <button
              type="button"
              onClick={() => setShow(s => !s)}
              aria-label={show ? 'Esconder senha' : 'Mostrar senha'}
              className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full text-muted flex items-center justify-center"
            >
              {show ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
        </Field>
        <Button type="submit" disabled={saving}>
          <KeyRound size={20} /> {saving ? 'Trocando…' : 'Trocar senha'}
        </Button>
      </form>
    </Sheet>
  );
}
