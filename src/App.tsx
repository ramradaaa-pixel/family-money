import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout, Toasts } from './components/Layout';
import { TxFormProvider } from './components/TransactionForm';
import { AppProvider, useApp } from './context/AppContext';
import { BudgetPage } from './pages/Budget';
import { DashboardPage } from './pages/Dashboard';
import { LoginPage, OnboardingPage } from './pages/Login';
import { ReportsPage } from './pages/Reports';
import { SettingsPage } from './pages/Settings';
import { SettlementPage } from './pages/Settlement';
import { TransactionsPage } from './pages/Transactions';

function Gate() {
  const { status } = useApp();
  if (status === 'loading') return <div className="flex min-h-screen items-center justify-center text-ink-soft">กำลังโหลด…</div>;
  if (status === 'login') return <LoginPage />;
  if (status === 'onboarding') return <OnboardingPage />;
  return (
    <TxFormProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<DashboardPage />} />
            <Route path="transactions" element={<TransactionsPage />} />
            <Route path="settlement" element={<SettlementPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="budget" element={<BudgetPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </TxFormProvider>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Gate />
      <Toasts />
    </AppProvider>
  );
}
