import React, { useEffect, useState } from 'react';
import { Save, Sun, Moon, SunMoon, LogOut, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useTheme, type ThemeChoice } from '../contexts/ThemeContext';
import { useToast } from '../contexts/UIContext';
import { formatPhone } from '../lib/format';
import { Avatar, Badge, Button, Card, Field, Page, Segmented, SectionTitle, TopBar, useConfirm } from '../components/ui';
import { inputClass } from '../components/ui/styles';

export default function SettingsProfile() {
  const { user, profile, displayName, refreshProfile, signOut } = useAuth();
  const { choice, setChoice } = useTheme();
  const showToast = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirm, confirmElement] = useConfirm();

  useEffect(() => {
    setName(profile?.name || user?.user_metadata?.name || '');
    setPhone(profile?.phone || user?.user_metadata?.phone || '');
  }, [user, profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // O nome e o telefone vão no cabeçalho dos PDFs (user_metadata) e na lista de membros (profiles)
    const { error } = await supabase.auth.updateUser({ data: { name: name.trim(), phone } });
    if (!error && user) {
      await supabase.from('profiles').update({ name: name.trim(), phone }).eq('id', user.id);
      await refreshProfile();
    }
    setLoading(false);
    showToast(error ? 'Não foi possível salvar o perfil.' : 'Perfil salvo.', error ? 'error' : 'success');
  };

  const handleSignOut = async () => {
    if (await confirm({ title: 'Sair do sistema?', confirmLabel: 'Sair' })) {
      await signOut();
      navigate('/login');
    }
  };

  return (
    <>
      <TopBar title="Meu perfil" back="/" />
      <Page>
        <Card className="p-4 flex items-center gap-3.5">
          <Avatar name={displayName} size={56} />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-semibold text-ink truncate">{displayName || 'Sem nome'}</p>
            <p className="text-sm text-muted truncate">{user?.email}</p>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {profile?.role === 'owner' ? (
                <Badge tone="gold">
                  <ShieldCheck size={14} className="mr-1" /> Dono
                </Badge>
              ) : (
                <Badge tone="primary">{profile?.job_title || 'Membro'}</Badge>
              )}
              {profile?.tags?.map(t => (
                <Badge key={t}>{t}</Badge>
              ))}
            </div>
          </div>
        </Card>

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <SectionTitle>Meus dados</SectionTitle>
          <Field label="Seu nome" hint="Aparece no cabeçalho dos PDFs que você gerar.">
            <input type="text" value={name} onChange={e => setName(e.target.value)} className={inputClass} placeholder="Ex.: João Silva" required />
          </Field>
          <Field label="Seu telefone / WhatsApp" hint="Também aparece no cabeçalho dos PDFs.">
            <input
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={e => setPhone(formatPhone(e.target.value))}
              maxLength={13}
              className={inputClass}
              placeholder="21 90000-0000"
            />
          </Field>
          <Button type="submit" disabled={loading}>
            <Save size={20} /> {loading ? 'Salvando…' : 'Salvar meus dados'}
          </Button>
        </form>

        <div className="mt-6">
          <SectionTitle>Aparência</SectionTitle>
          <Segmented<ThemeChoice>
            value={choice}
            onChange={setChoice}
            options={[
              { value: 'light', label: <><Sun size={16} /> Claro</> },
              { value: 'dark', label: <><Moon size={16} /> Escuro</> },
              { value: 'auto', label: <><SunMoon size={16} /> Auto</> },
            ]}
          />
          <p className="text-xs text-muted mt-1.5 ml-1">"Auto" segue o modo do celular.</p>
        </div>

        <Button variant="dangerSoft" className="mt-8" onClick={handleSignOut}>
          <LogOut size={20} /> Sair do sistema
        </Button>
      </Page>
      {confirmElement}
    </>
  );
}
