import { useEffect, useState } from 'react';
import { Building2, ChevronRight, PieChart, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getCompanySettings, type CompanySettings } from '../../lib/company';
import { listProfiles } from '../../services/membersService';
import { Card, IconTile, Page, TopBar, type Tone } from '../../components/ui';

// Configurações da empresa (só o dono entra aqui)
export default function SettingsHome() {
  const navigate = useNavigate();
  const [company, setCompany] = useState<CompanySettings | null>(null);
  const [members, setMembers] = useState<{ total: number; active: number } | null>(null);

  useEffect(() => {
    getCompanySettings(true).then(setCompany);
    listProfiles()
      .then(list => setMembers({ total: list.length, active: list.filter(p => p.active).length }))
      .catch(() => setMembers(null));
  }, []);

  const items: { to: string; title: string; hint: string; icon: React.ElementType; tone: Tone }[] = [
    {
      to: '/configuracoes/empresa',
      title: 'Dados da empresa',
      hint: company ? `${company.name}${company.document ? ' · ' + company.document : ''}` : 'Nome, contato e textos dos PDFs',
      icon: Building2,
      tone: 'primary',
    },
    {
      to: '/configuracoes/membros',
      title: 'Membros e acessos',
      hint: members ? `${members.active} ativo${members.active === 1 ? '' : 's'} · senhas e permissões` : 'Quem entra e o que cada um pode ver',
      icon: Users,
      tone: 'gold',
    },
    {
      to: '/configuracoes/lucro',
      title: 'Regras do lucro',
      hint: company ? `Empresa fica com ${String(company.company_pct).replace('.', ',')}% · categorias de gasto` : '% da empresa e categorias de gasto',
      icon: PieChart,
      tone: 'income',
    },
  ];

  return (
    <>
      <TopBar title="Configurações" subtitle="Só você (dono) vê esta área" back="/" />
      <Page>
        <div className="space-y-3">
          {items.map(({ to, title, hint, icon: Icon, tone }) => (
            <Card key={to} onClick={() => navigate(to)} className="p-4 flex items-center gap-3.5">
              <IconTile tone={tone} size={48}>
                <Icon size={24} />
              </IconTile>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold text-ink">{title}</span>
                <span className="block text-sm text-muted truncate">{hint}</span>
              </span>
              <ChevronRight size={22} className="text-muted shrink-0" />
            </Card>
          ))}
        </div>
      </Page>
    </>
  );
}
