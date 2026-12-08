import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { UIProvider } from './contexts/UIContext';
import AppShell from './components/layout/AppShell';
import LoginScreen from './pages/LoginScreen';
import Dashboard from './pages/Dashboard';
import Documents from './pages/Documents';
import ClientsList from './pages/ClientsList';
import SettingsProfile from './pages/SettingsProfile';
import LegacyBudgetEditor from './pages/LegacyBudgetEditor';
import MaterialListEditor from './pages/MaterialListEditor';
import QdcEditor from './pages/QdcEditor';
import ProposalEditor from './pages/ProposalEditor';
import SettingsHome from './pages/settings/SettingsHome';
import SettingsCompany from './pages/settings/SettingsCompany';
import SettingsMembers from './pages/settings/SettingsMembers';
import SettingsMember from './pages/settings/SettingsMember';
import SettingsProfit from './pages/settings/SettingsProfit';
import JobsList from './pages/jobs/JobsList';
import JobForm from './pages/jobs/JobForm';
import JobDetail from './pages/jobs/JobDetail';
import Finance from './pages/finance/Finance';
import MyEarnings from './pages/finance/MyEarnings';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-hero flex flex-col justify-center items-center gap-4">
        <img src="/logo-app.png" alt="" className="w-20 h-20 rounded-3xl animate-pulse" />
        <p className="text-hero-muted text-base">Carregando…</p>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

// Telas só do dono: quem não é dono volta para o Início
const OwnerRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isOwner, profile } = useAuth();
  if (!profile) return null; // perfil ainda carregando
  if (!isOwner) return <Navigate to="/" replace />;
  return <>{children}</>;
};

// Financeiro: só quem tem a permissão "Ver o financeiro"; os outros vão para "Meus ganhos"
const FinanceRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { can, profile } = useAuth();
  if (!profile) return null;
  if (!can('financeiro')) return <Navigate to="/meus-ganhos" replace />;
  return <>{children}</>;
};

const AppRoutes = () => {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginScreen />} />
      <Route path="/" element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="documentos" element={<Documents />} />
        {/* Endereços antigos continuam funcionando e abrem a aba certa */}
        <Route path="propostas" element={<Documents initialKind="propostas" />} />
        <Route path="orcamentos" element={<Documents initialKind="orcamentos" />} />
        <Route path="listas" element={<Documents initialKind="listas" />} />
        <Route path="qdc" element={<Documents initialKind="qdc" />} />
        <Route path="orcamento/novo" element={<LegacyBudgetEditor />} />
        <Route path="orcamento/:id" element={<LegacyBudgetEditor />} />
        <Route path="lista/nova" element={<MaterialListEditor />} />
        <Route path="lista/:id" element={<MaterialListEditor />} />
        <Route path="qdc/novo" element={<QdcEditor />} />
        <Route path="qdc/:id" element={<QdcEditor />} />
        <Route path="proposta/nova" element={<ProposalEditor />} />
        <Route path="proposta/:id" element={<ProposalEditor />} />
        <Route path="clientes" element={<ClientsList />} />
        <Route path="obras" element={<JobsList />} />
        <Route path="obra/nova" element={<JobForm />} />
        <Route path="obra/:id" element={<JobDetail />} />
        <Route path="obra/:id/editar" element={<JobForm />} />
        <Route path="financeiro" element={<FinanceRoute><Finance /></FinanceRoute>} />
        <Route path="meus-ganhos" element={<MyEarnings />} />
        <Route path="perfil" element={<SettingsProfile />} />
        <Route path="configuracoes" element={<OwnerRoute><SettingsHome /></OwnerRoute>} />
        <Route path="configuracoes/empresa" element={<OwnerRoute><SettingsCompany /></OwnerRoute>} />
        <Route path="configuracoes/membros" element={<OwnerRoute><SettingsMembers /></OwnerRoute>} />
        <Route path="configuracoes/membros/:id" element={<OwnerRoute><SettingsMember /></OwnerRoute>} />
        <Route path="configuracoes/lucro" element={<OwnerRoute><SettingsProfit /></OwnerRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <UIProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </UIProvider>
    </ThemeProvider>
  );
}
