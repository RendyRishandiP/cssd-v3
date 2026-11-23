// src/App.tsx

import { useState } from 'react';
import {
  CssdLayout,
  getDefaultMenuForRole,
  type CssdMenuKey,
} from './components/cssd/CssdLayout';
import { AdminMasterPage } from './pages/cssd/AdminMasterPage';
import { CssdDashboardPage } from './pages/cssd/CssdDashboardPage';
import { HandoverPage } from './pages/cssd/HandoverPage';
import { InventoryPage } from './pages/cssd/InventoryPage';
import { ProcessingPage } from './pages/cssd/ProcessingPage';
import { ReportsPage } from './pages/cssd/ReportsPage';
import { UnitDashboardPage } from './pages/cssd/UnitDashboardPage';
import { useCssdStore } from './store/useCssdStore';

export function App() {
  const { users, currentUserId } = useCssdStore();
  const currentUser = users.find((u) => u.id === currentUserId) ?? users[0];

  const [activeMenu, setActiveMenu] = useState<CssdMenuKey>(() =>
    getDefaultMenuForRole(currentUser?.role ?? 'ADMIN')
  );

  const renderPage = () => {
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
        return <UnitDashboardPage />;
      case 'unit_handover':
        return <HandoverPage />;
      default:
        return <CssdDashboardPage />;
    }
  };

  return (
    <CssdLayout activeMenu={activeMenu} onSelectMenu={setActiveMenu}>
      {renderPage()}
    </CssdLayout>
  );
}

export default App;