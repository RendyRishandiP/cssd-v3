// src/components/cssd/CssdLayout.tsx

import React from 'react';
import {
  ArrowLeftRight,
  Boxes,
  Building2,
  Database,
  FileBarChart2,
  Flame,
  LayoutDashboard,
  RotateCcw,
  UserCircle2,
} from 'lucide-react';
import { useCssdStore } from '../../store/useCssdStore';
import type { UserRole } from '../../types/cssd';
import { RoleBadge } from './CssdBadges';
import { HospitalLogo } from './HospitalLogo';
import { ToastBanner } from './ToastBanner';

export type CssdMenuKey =
  | 'admin_master'
  | 'cssd_dashboard'
  | 'cssd_handover'
  | 'cssd_processing'
  | 'cssd_inventory'
  | 'cssd_reports'
  | 'unit_dashboard'
  | 'unit_handover';

interface MenuItem {
  key: CssdMenuKey;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
  roles: UserRole[];
}

const MENU_ITEMS: MenuItem[] = [
  {
    key: 'cssd_dashboard',
    label: 'Dashboard Operasional',
    subtitle: 'Stok Steril, Proses & Selisih',
    icon: <LayoutDashboard className="h-4 w-4" />,
    roles: ['ADMIN', 'CSSD'],
  },
  {
    key: 'cssd_handover',
    label: 'Serah-Terima CSSD',
    subtitle: 'Verifikasi, Approve & Cetak Blanko',
    icon: <ArrowLeftRight className="h-4 w-4" />,
    roles: ['ADMIN', 'CSSD'],
  },
  {
    key: 'cssd_processing',
    label: 'Proses & Sterilisasi',
    subtitle: 'Dekontaminasi, Packing & Steril',
    icon: <Flame className="h-4 w-4" />,
    roles: ['ADMIN', 'CSSD'],
  },
  {
    key: 'cssd_inventory',
    label: 'Stok & Inventaris',
    subtitle: 'Master Set, Kepemilikan & BMHP',
    icon: <Boxes className="h-4 w-4" />,
    roles: ['ADMIN', 'CSSD'],
  },
  {
    key: 'cssd_reports',
    label: 'Laporan CSSD',
    subtitle: 'Distribusi Harian & Indikator Mutu',
    icon: <FileBarChart2 className="h-4 w-4" />,
    roles: ['ADMIN', 'CSSD'],
  },
  {
    key: 'admin_master',
    label: 'Master Unit & User',
    subtitle: 'Daftar Unit RS & Akun Staf',
    icon: <Database className="h-4 w-4" />,
    roles: ['ADMIN'],
  },
  {
    key: 'unit_dashboard',
    label: 'Dashboard Unit Saya',
    subtitle: 'Alat di Unit & Riwayat',
    icon: <LayoutDashboard className="h-4 w-4" />,
    roles: ['UNIT'],
  },
  {
    key: 'unit_handover',
    label: 'Penyerahan & Pengambilan',
    subtitle: 'Form Serah-Terima Unit',
    icon: <ArrowLeftRight className="h-4 w-4" />,
    roles: ['UNIT'],
  },
];

export function getDefaultMenuForRole(role: UserRole): CssdMenuKey {
  if (role === 'ADMIN') return 'cssd_dashboard';
  if (role === 'CSSD') return 'cssd_dashboard';
  return 'unit_dashboard';
}

interface CssdLayoutProps {
  activeMenu: CssdMenuKey;
  onSelectMenu: (menu: CssdMenuKey) => void;
  children: React.ReactNode;
}

export const CssdLayout: React.FC<CssdLayoutProps> = ({
  activeMenu,
  onSelectMenu,
  children,
}) => {
  const { users, units, currentUserId, switchUser, resetDummyData } =
    useCssdStore();

  const currentUser =
    users.find((u) => u.id === currentUserId) ?? users[0];
  const currentUnit = currentUser?.unitId
    ? units.find((u) => u.id === currentUser.unitId)
    : null;

  const allowedMenus = MENU_ITEMS.filter((m) =>
    currentUser ? m.roles.includes(currentUser.role) : false
  );
  const currentMenuObj =
    allowedMenus.find((m) => m.key === activeMenu) ?? allowedMenus[0];

  const handleSwitchUser = (nextUserId: string) => {
    const nextUser = users.find((u) => u.id === nextUserId);
    if (!nextUser) return;
    switchUser(nextUserId);
    onSelectMenu(getDefaultMenuForRole(nextUser.role));
  };

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[#F4F7FB] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-[#163A7A] bg-[#0F2C69] px-4 py-2.5 text-slate-100 shadow-2xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <HospitalLogo size="sm" showText darkBackground />
            <span className="hidden h-6 w-px bg-blue-800/80 sm:inline-block" />
            <div className="hidden min-w-0 sm:block">
              <div className="text-xs font-semibold text-emerald-300">
                CSSD Tracker
              </div>
              <div className="truncate text-[11px] text-blue-200/80">
                Sistem Serah-Terima & Sterilisasi Instrumen
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-lg border border-blue-800 bg-[#153B8A] px-2.5 py-1.5">
              <UserCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
              <span className="hidden text-xs text-blue-200 sm:inline">
                Uji Akun:
              </span>
              <select
                value={currentUser?.id ?? ''}
                onChange={(e) => handleSwitchUser(e.target.value)}
                aria-label="Pilih akun untuk simulasi role"
                className="max-w-[220px] bg-transparent text-xs font-semibold text-white focus:outline-none sm:max-w-none"
              >
                {users
                  .filter((u) => u.isActive)
                  .map((u) => {
                    const unit = u.unitId
                      ? units.find((un) => un.id === u.unitId)
                      : null;
                    return (
                      <option
                        key={u.id}
                        value={u.id}
                        className="bg-[#0F2C69] text-white"
                      >
                        [{u.role}] {u.fullName}
                        {unit ? ` (${unit.code})` : ''}
                      </option>
                    );
                  })}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                resetDummyData();
                onSelectMenu('cssd_dashboard');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-800 bg-[#153B8A] px-3 py-1.5 text-xs font-medium text-blue-100 transition hover:bg-[#1C49A8]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Data
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-1 flex-col md:flex-row">
        <aside className="w-full shrink-0 border-b border-slate-200 bg-white md:w-64 md:border-b-0 md:border-r">
          <div className="border-b border-slate-200 bg-gradient-to-b from-blue-50/60 to-white p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">
                Akun Aktif
              </span>
              {currentUser && <RoleBadge role={currentUser.role} />}
            </div>
            <div className="mt-1.5 text-sm font-bold text-[#0F2C69]">
              {currentUser?.fullName ?? '-'}
            </div>
            <div className="mt-1 flex items-center gap-1 text-xs text-slate-500">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-[#2E8B57]" />
              <span className="truncate">
                {currentUnit
                  ? `${currentUnit.code} — ${currentUnit.name}`
                  : 'Akses Global (Semua Unit)'}
              </span>
            </div>
          </div>

          <nav className="flex gap-1.5 overflow-x-auto p-3 md:flex-col">
            {allowedMenus.map((item) => {
              const isActive = item.key === currentMenuObj?.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelectMenu(item.key)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition md:w-full ${
                    isActive
                      ? 'bg-blue-50 text-[#0F2C69] ring-1 ring-blue-200'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span
                    className={
                      isActive ? 'text-[#1D6FD8]' : 'text-slate-400'
                    }
                  >
                    {item.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold leading-tight">
                      {item.label}
                    </div>
                    <div className="truncate text-[11px] text-slate-500">
                      {item.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 p-5 md:p-6">
          <div className="mb-5 border-b border-slate-200 pb-4">
            <h1 className="text-xl font-bold text-[#0F2C69]">
              {currentMenuObj?.label}
            </h1>
            <p className="text-sm text-slate-500">{currentMenuObj?.subtitle}</p>
          </div>
          {children}
        </main>
      </div>

      <ToastBanner />
    </div>
  );
};