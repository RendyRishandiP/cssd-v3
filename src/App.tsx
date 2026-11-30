// src/App.tsx

import React, { useEffect, useState } from 'react';
import {
  CssdLayout,
  getDefaultMenuForRole,
  type CssdMenuKey,
} from './components/cssd/CssdLayout';
import { AdminMasterPage } from './pages/cssd/AdminMasterPage';
import { CssdDashboardPage } from './pages/cssd/CssdDashboardPage';
import { HandoverPage } from './pages/cssd/HandoverPage';
import { InventoryPage } from './pages/cssd/InventoryPage';
import { LoginPage } from './pages/cssd/LoginPage';
import { ProcessingPage } from './pages/cssd/ProcessingPage';
import { ReportsPage } from './pages/cssd/ReportsPage';
import { UnitDashboardPage } from './pages/cssd/UnitDashboardPage';
import { useAuthStore } from './store/useAuthStore';

export const App: React.FC = () => {
  const {
    authUser,
    isCheckingSession,
    restoreSession,
    syncFromServer,
  } = useAuthStore();

  const [activeMenu, setActiveMenu] = useState<CssdMenuKey>('cssd_dashboard');
  const [preselectedSterileSetId, setPreselectedSterileSetId] = useState<
    string | null
  >(null);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  useEffect(() => {
    if (!authUser) return;
    setActiveMenu(getDefaultMenuForRole(authUser.role));

    // Sinkronisasi otomatis setiap 10 detik agar notifikasi & status real-time antar-unit
    const timer = window.setInterval(() => {
      void syncFromServer(true);
    }, 10000);

    return () => window.clearInterval(timer);
  }, [authUser?.id, authUser?.role, syncFromServer]);

  if (isCheckingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F7FB] text-sm font-medium text-slate-600">
        Memuat sesi &amp; data CSSD dari server...
      </div>
    );
  }

  if (!authUser) {
    return <LoginPage />;
  }

  const handleSelectMenu = (menu: CssdMenuKey) => {
    if (menu !== 'unit_handover') {
      setPreselectedSterileSetId(null);
    }
    setActiveMenu(menu);
  };

  const handleRequestPickupSetFromDashboard = (setId: string) => {
    setPreselectedSterileSetId(setId);
    setActiveMenu('unit_handover');
  };

  const renderContent = () => {
    switch (activeMenu) {
      case 'admin_master':
        return <AdminMasterPage />;
      case 'cssd_dashboard':
        return <CssdDashboardPage />;
      case 'cssd_handover':
        return <HandoverPage />;
      case 'cssd_processing':
        return <ProcessingPage />;
      case 'cssd_inventory':
        return <InventoryPage />;
      case 'cssd_reports':
        return <ReportsPage />;
      case 'unit_dashboard':
        return (
          <UnitDashboardPage
            onRequestPickupSet={handleRequestPickupSetFromDashboard}
          />
        );
      case 'unit_handover':
        return (
          <HandoverPage
            preselectedSterileSetId={preselectedSterileSetId}
            onClearPreselectedSterileSet={() =>
              setPreselectedSterileSetId(null)
            }
          />
        );
      default:
        return getDefaultMenuForRole(authUser.role) === 'unit_dashboard' ? (
          <UnitDashboardPage
            onRequestPickupSet={handleRequestPickupSetFromDashboard}
          />
        ) : (
          <CssdDashboardPage />
        );
    }
  };

  return (
    <CssdLayout activeMenu={activeMenu} onSelectMenu={handleSelectMenu}>
      {renderContent()}
    </CssdLayout>
  );
};

export default App;