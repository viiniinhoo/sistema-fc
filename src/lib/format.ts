// Formatação comum do app
export const formatBRL = (v: number | string | null | undefined) =>
  Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const formatDate = (d: string | Date | null | undefined) =>
  d ? new Date(d).toLocaleDateString('pt-BR') : '';

// "Hoje", "Ontem" ou "12/03/2026"
export const formatRelativeDate = (d: string | Date | null | undefined) => {
  if (!d) return '';
  const date = new Date(d);
  const today = new Date();
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(today) - startOf(date)) / 86400000);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Ontem';
  return date.toLocaleDateString('pt-BR');
};

// Telefone no formato "21 98675-7505"
export const formatPhone = (value: string) => {
  const n = value.replace(/\D/g, '').slice(0, 11);
  if (n.length <= 2) return n;
  if (n.length <= 7) return `${n.slice(0, 2)} ${n.slice(2)}`;
  return `${n.slice(0, 2)} ${n.slice(2, 7)}-${n.slice(7, 11)}`;
};

export const firstName = (name?: string | null) => (name || '').trim().split(' ')[0] || '';

export const initials = (name?: string | null) => {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return ((parts[0][0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};
