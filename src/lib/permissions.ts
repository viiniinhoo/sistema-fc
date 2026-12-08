import type { Permission } from '../contexts/AuthContext';

// O que cada chave de permissão quer dizer, em palavras simples (tela do membro).
export const PERMISSIONS: { key: Permission; label: string; hint: string }[] = [
  { key: 'obras_ver', label: 'Ver obras', hint: 'Abre a lista de obras e o detalhe de cada uma.' },
  { key: 'obras_editar', label: 'Criar e editar obras', hint: 'Cria obra, muda status, endereço e valor.' },
  { key: 'dias_marcar', label: 'Marcar dias de trabalho', hint: 'Marca quem foi em cada dia (encarregado).' },
  { key: 'gastos_lancar', label: 'Lançar gastos da obra', hint: 'Registra material, combustível, alimentação…' },
  { key: 'financeiro', label: 'Ver o financeiro', hint: 'Recebimentos, caixa da empresa e gráficos.' },
  { key: 'ganhos_outros', label: 'Ver quanto os outros ganham', hint: 'Sem isso, a pessoa vê só a parte dela.' },
  { key: 'documentos_excluir', label: 'Excluir documentos', hint: 'Apagar propostas, orçamentos, listas e QDC.' },
];

export type PermissionMap = Partial<Record<Permission, boolean>>;

// Modelos prontos para não precisar ligar um por um.
export const PERMISSION_PRESETS: { id: string; label: string; perms: PermissionMap }[] = [
  {
    id: 'ajudante',
    label: 'Ajudante',
    perms: { obras_ver: true, obras_editar: false, dias_marcar: false, gastos_lancar: false, financeiro: false, ganhos_outros: false, documentos_excluir: false },
  },
  {
    id: 'eletricista',
    label: 'Eletricista',
    perms: { obras_ver: true, obras_editar: false, dias_marcar: false, gastos_lancar: true, financeiro: false, ganhos_outros: false, documentos_excluir: true },
  },
  {
    id: 'encarregado',
    label: 'Encarregado',
    perms: { obras_ver: true, obras_editar: true, dias_marcar: true, gastos_lancar: true, financeiro: false, ganhos_outros: false, documentos_excluir: true },
  },
  {
    id: 'socio',
    label: 'Sócio (tudo)',
    perms: { obras_ver: true, obras_editar: true, dias_marcar: true, gastos_lancar: true, financeiro: true, ganhos_outros: true, documentos_excluir: true },
  },
];

export const presetFor = (perms: PermissionMap) =>
  PERMISSION_PRESETS.find(p => PERMISSIONS.every(({ key }) => !!p.perms[key] === !!perms[key]))?.id;

export const JOB_TITLES = ['Eletricista', 'Ajudante', 'Encarregado', 'Sócio', 'Administrativo'];
