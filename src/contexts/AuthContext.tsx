import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

// Permissões que o dono liga/desliga para cada membro (tabela profiles.permissions)
export type Permission =
  | 'obras_ver'
  | 'obras_editar'
  | 'dias_marcar'
  | 'gastos_lancar'
  | 'financeiro'
  | 'ganhos_outros'
  | 'documentos_excluir';

export interface Profile {
  id: string;
  email: string | null;
  name: string;
  phone: string | null;
  job_title: string | null;
  tags: string[];
  role: 'owner' | 'member';
  permissions: Partial<Record<Permission, boolean>>;
  active: boolean;
  prefs: Record<string, unknown>;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  isOwner: boolean;
  can: (perm: Permission) => boolean;
  displayName: string;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

// Enquanto o perfil não carrega (ou sem internet), vale o que todos já podiam fazer antes.
const DEFAULT_PERMS: Partial<Record<Permission, boolean>> = { obras_ver: true, documentos_excluir: true };

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  profile: null,
  loading: true,
  isOwner: false,
  can: () => false,
  displayName: '',
  refreshProfile: async () => {},
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

const PROFILE_CACHE = '@LVCEletrica:profile';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (u: User | null) => {
    if (!u) {
      setProfile(null);
      return;
    }
    // Mostra na hora o perfil guardado no aparelho (funciona sem internet)
    try {
      const cached = localStorage.getItem(PROFILE_CACHE);
      if (cached) {
        const p = JSON.parse(cached) as Profile;
        if (p.id === u.id) setProfile(p);
      }
    } catch { /* ignora */ }

    const { data, error } = await supabase.from('profiles').select('*').eq('id', u.id).maybeSingle();
    if (!error && data) {
      const p = { ...data, tags: data.tags || [], permissions: data.permissions || {} } as Profile;
      setProfile(p);
      localStorage.setItem(PROFILE_CACHE, JSON.stringify(p));
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      await loadProfile(session?.user ?? null);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        loadProfile(session?.user ?? null);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [loadProfile]);

  const signOut = async () => {
    localStorage.removeItem(PROFILE_CACHE);
    await supabase.auth.signOut();
  };

  const isOwner = profile?.role === 'owner' && profile.active;
  const can = (perm: Permission) => {
    if (isOwner) return true;
    const perms = profile ? profile.permissions : DEFAULT_PERMS;
    return !!perms[perm];
  };

  const displayName =
    profile?.name || (user?.user_metadata?.name as string) || user?.email?.split('@')[0] || '';

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        isOwner,
        can,
        displayName,
        refreshProfile: () => loadProfile(user),
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
