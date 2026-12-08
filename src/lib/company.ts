import { supabase } from './supabase';

// Dados da empresa (tabela company_settings, uma linha só). Editados em Configurações (Fase 3).
export interface CompanySettings {
  name: string;
  document: string | null;
  responsible_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  pix_key: string | null;
  pdf_validity_days: string | null;
  pdf_payment_terms: string | null;
  company_pct: number;
}

let cache: CompanySettings | null = null;
let loading: Promise<CompanySettings | null> | null = null;

export async function getCompanySettings(force = false): Promise<CompanySettings | null> {
  if (cache && !force) return cache;
  if (loading && !force) return loading;
  loading = (async () => {
    try {
      const { data, error } = await supabase.from('company_settings').select('*').eq('id', 1).maybeSingle();
      if (error || !data) return cache;
      cache = { ...data, company_pct: Number(data.company_pct) } as CompanySettings;
      return cache;
    } catch {
      return cache; // sem internet: usa o que já tinha
    } finally {
      loading = null;
    }
  })();
  return loading;
}

export const clearCompanyCache = () => {
  cache = null;
};

// Só o dono consegue (regra do banco). Devolve os dados já atualizados.
export async function saveCompanySettings(changes: Partial<CompanySettings>): Promise<CompanySettings> {
  const { data, error } = await supabase.from('company_settings').update(changes).eq('id', 1).select('*').single();
  if (error) {
    throw new Error(/row-level security|permission/i.test(error.message) ? 'Só o dono pode mudar os dados da empresa.' : error.message);
  }
  cache = { ...data, company_pct: Number(data.company_pct) } as CompanySettings;
  return cache;
}

// Nome e telefone que vão no cabeçalho dos PDFs.
// Ordem: o perfil de quem gera o PDF (lista de membros, depois o cadastro do login)
// → os dados da empresa → o padrão de sempre.
export async function getPdfResponsible(): Promise<{ name: string; phone: string }> {
  const [{ data }, company] = await Promise.all([supabase.auth.getUser(), getCompanySettings()]);
  const meta = data?.user?.user_metadata || {};
  let profile: { name?: string | null; phone?: string | null } | null = null;
  try {
    const cached = localStorage.getItem('@LVCEletrica:profile');
    if (cached) {
      const p = JSON.parse(cached);
      if (p?.id === data?.user?.id) profile = p;
    }
  } catch { /* ignora */ }
  return {
    name: profile?.name || meta.name || company?.responsible_name || 'Vinicius Cardoso',
    phone: profile?.phone || meta.phone || company?.phone || '21986757505',
  };
}
