import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Eye, EyeOff, ShieldCheck, UserPlus } from 'lucide-react';
import type { Profile } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/UIContext';
import { adminUsers, listProfiles } from '../../services/membersService';
import { Avatar, Badge, Button, Card, EmptyState, Field, ListSkeleton, Page, SectionTitle, Sheet, TopBar } from '../../components/ui';
import { inputClass } from '../../components/ui/styles';

export default function SettingsMembers() {
  const navigate = useNavigate();
  const showToast = useToast();
  const [members, setMembers] = useState<Profile[] | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      setMembers(await listProfiles());
    } catch {
      setMembers([]);
      showToast('Não foi possível carregar os membros.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const active = members?.filter(m => m.active) || [];
  const inactive = members?.filter(m => !m.active) || [];

  return (
    <>
      <TopBar title="Membros e acessos" back="/configuracoes" />
      <Page>
        <Button variant="gold" onClick={() => setAddOpen(true)}>
          <UserPlus size={20} /> Adicionar membro
        </Button>

        <div className="mt-5">
          <SectionTitle>Ativos{members ? ` (${active.length})` : ''}</SectionTitle>
          {!members ? (
            <ListSkeleton rows={3} />
          ) : active.length === 0 ? (
            <EmptyState icon={<UserPlus size={24} />} title="Nenhum membro" text="Toque em “Adicionar membro”." />
          ) : (
            <div className="space-y-2.5">
              {active.map(m => (
                <MemberRow key={m.id} m={m} onClick={() => navigate(`/configuracoes/membros/${m.id}`)} />
              ))}
            </div>
          )}
        </div>

        {inactive.length > 0 && (
          <div className="mt-6">
            <SectionTitle>Sem acesso ({inactive.length})</SectionTitle>
            <div className="space-y-2.5 opacity-70">
              {inactive.map(m => (
                <MemberRow key={m.id} m={m} onClick={() => navigate(`/configuracoes/membros/${m.id}`)} />
              ))}
            </div>
          </div>
        )}
      </Page>

      <AddMemberSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={id => {
          setAddOpen(false);
          load();
          navigate(`/configuracoes/membros/${id}`);
        }}
      />
    </>
  );
}

function MemberRow({ m, onClick }: { m: Profile; onClick: () => void }) {
  return (
    <Card onClick={onClick} className="p-3.5 flex items-center gap-3">
      <Avatar name={m.name || m.email || '?'} size={44} />
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold text-ink truncate">{m.name || 'Sem nome'}</span>
        <span className="block text-sm text-muted truncate">{m.email}</span>
        <span className="flex flex-wrap gap-1.5 mt-1">
          {m.role === 'owner' ? (
            <Badge tone="gold">
              <ShieldCheck size={13} className="mr-1" /> Dono
            </Badge>
          ) : (
            <Badge tone="primary">{m.job_title || 'Membro'}</Badge>
          )}
          {!m.active && <Badge tone="expense">Sem acesso</Badge>}
          {m.tags.map(t => (
            <Badge key={t}>{t}</Badge>
          ))}
        </span>
      </span>
      <ChevronRight size={22} className="text-muted shrink-0" />
    </Card>
  );
}

function AddMemberSheet({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const showToast = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setEmail('');
      setPassword('');
      setShow(false);
    }
  }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return showToast('Preencha o nome e o e-mail.', 'info');
    if (password.length < 6) return showToast('A senha precisa ter pelo menos 6 caracteres.', 'info');
    setSaving(true);
    try {
      const res = await adminUsers({ action: 'create', name: name.trim(), email: email.trim(), password });
      showToast(`${name.trim()} foi adicionado. Passe o e-mail e a senha para a pessoa.`, 'success');
      if (res.userId) onCreated(res.userId);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Adicionar membro">
      <form onSubmit={submit} className="space-y-3 pb-2">
        <Field label="Nome">
          <input value={name} onChange={e => setName(e.target.value)} className={inputClass} placeholder="Ex.: João Silva" autoComplete="off" />
        </Field>
        <Field label="E-mail" hint="É o que a pessoa vai usar para entrar.">
          <input
            type="email"
            inputMode="email"
            autoCapitalize="none"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className={inputClass}
            placeholder="nome@email.com"
            autoComplete="off"
          />
        </Field>
        <Field label="Senha inicial" hint="Pelo menos 6 caracteres. A pessoa pode pedir para você trocar depois.">
          <div className="relative">
            <input
              type={show ? 'text' : 'password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              className={inputClass + ' pr-12'}
              autoComplete="new-password"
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
        <p className="text-sm text-muted px-1">
          A pessoa entra com o acesso básico: vê obras e documentos, sem financeiro. Em seguida abre a ficha dela para você ajustar o cargo e as permissões.
        </p>
        <Button type="submit" disabled={saving}>
          <UserPlus size={20} /> {saving ? 'Criando…' : 'Criar acesso'}
        </Button>
      </form>
    </Sheet>
  );
}
