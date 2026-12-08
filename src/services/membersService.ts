import { supabase } from '../lib/supabase';
import type { Profile } from '../contexts/AuthContext';

// Membros (tabela profiles) e ações de conta feitas pelo servidor (/api/admin-users).

export async function listProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('role', { ascending: false }) // "owner" antes de "member"
    .order('name');
  if (error) throw error;
  return (data || []).map(p => ({ ...p, tags: p.tags || [], permissions: p.permissions || {} })) as Profile[];
}

export async function getProfile(id: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? ({ ...data, tags: data.tags || [], permissions: data.permissions || {} } as Profile) : null;
}

export async function updateProfile(
  id: string,
  changes: Partial<Pick<Profile, 'name' | 'phone' | 'job_title' | 'tags' | 'permissions'>>
) {
  const { error } = await supabase.from('profiles').update(changes).eq('id', id);
  if (error) throw new Error(traduzirErro(error.message));
}

type AdminBody =
  | { action: 'create'; email: string; password: string; name: string }
  | { action: 'set_password'; userId: string; password: string }
  | { action: 'set_active'; userId: string; active: boolean };

export async function adminUsers(body: AdminBody): Promise<{ ok: true; userId?: string }> {
  if (!navigator.onLine) throw new Error('Sem internet. Tente de novo quando a conexão voltar.');
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Sessão expirada. Entre de novo.');

  let res: Response;
  try {
    res = await fetch('/api/admin-users', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Não foi possível falar com o servidor. Tente de novo.');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Erro do servidor (${res.status}).`);
  return json;
}

function traduzirErro(msg: string) {
  if (/Só o dono/i.test(msg)) return msg;
  if (/row-level security|permission denied/i.test(msg)) return 'Você não tem permissão para isso.';
  return msg;
}

/* ---------------- Categorias de gasto ---------------- */

export interface ExpenseCategory {
  id: string;
  name: string;
  icon: string | null;
  position: number;
  active: boolean;
}

export async function listCategories(): Promise<ExpenseCategory[]> {
  const { data, error } = await supabase.from('expense_categories').select('*').order('position').order('name');
  if (error) throw error;
  return (data || []) as ExpenseCategory[];
}

export async function addCategory(name: string, position: number) {
  const { error } = await supabase.from('expense_categories').insert({ name: name.trim(), position });
  if (error) throw new Error(/duplicate|unique/i.test(error.message) ? 'Já existe uma categoria com esse nome.' : traduzirErro(error.message));
}

export async function updateCategory(id: string, changes: Partial<Pick<ExpenseCategory, 'name' | 'active' | 'position'>>) {
  const { error } = await supabase.from('expense_categories').update(changes).eq('id', id);
  if (error) throw new Error(/duplicate|unique/i.test(error.message) ? 'Já existe uma categoria com esse nome.' : traduzirErro(error.message));
}
