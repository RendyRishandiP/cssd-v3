// src/components/cssd/CssdLayout.tsx

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bell,
  Boxes,
  Building2,
  CheckCheck,
  Database,
  FileBarChart2,
  Flame,
  LayoutDashboard,
  RotateCcw,
  UserCircle2,
  Volume2,
  VolumeX,
  X,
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

interface RoleNotification {
  id: string;
  title: string;
  description: string;
  time: string;
  tone: 'blue' | 'emerald' | 'amber' | 'rose';
  targetMenu: CssdMenuKey;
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

function playNotificationDing() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
      gain.gain.setValueAtTime(0.1, ctx.currentTime + startOffset);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + startOffset + duration
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + duration);
    };

    // Nada 1 (Ding) lalu Nada 2 (Dong)
    playTone(784, 0, 0.25);     // G5
    playTone(1046.5, 0.18, 0.4); // C6
  } catch {
    // Abaikan jika browser membatasi autoplay
  }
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
  const {
    users,
    units,
    currentUserId,
    handoverTransactions,
    handoverTransactionItems,
    switchUser,
    resetDummyData,
  } = useCssdStore();

  const [notifOpen, setNotifOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [readIdsByUser, setReadIdsByUser] = useState<Record<string, string[]>>(
    {}
  );
  const [popupToast, setPopupToast] = useState<RoleNotification | null>(null);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const seenIdsRef = useRef<Record<string, Set<string>>>({});

  const currentUser = users.find((u) => u.id === currentUserId) ?? users[0];
  const isCssd = currentUser?.role === 'CSSD' || currentUser?.role === 'ADMIN';
  const currentUnit = currentUser?.unitId
    ? units.find((u) => u.id === currentUser.unitId)
    : null;

  const allowedMenus = MENU_ITEMS.filter((m) =>
    currentUser ? m.roles.includes(currentUser.role) : false
  );
  const currentMenuObj =
    allowedMenus.find((m) => m.key === activeMenu) ?? allowedMenus[0];

  // Susun daftar notifikasi sesuai role aktif (CSSD/Admin vs Unit)
  const notifications = useMemo<RoleNotification[]>(() => {
    if (!currentUser) return [];
    const list: RoleNotification[] = [];

    for (const trx of handoverTransactions) {
      const fromUnit = units.find((u) => u.id === trx.fromUnitId);
      const toUnit = units.find((u) => u.id === trx.toUnitId);
      const hasShortage = handoverTransactionItems.some(
        (item) => item.transactionId === trx.id && item.discrepancyQty > 0
      );
      const timeStr = new Date(trx.transactionAt).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });

      if (isCssd) {
        if (
          trx.status === 'PENDING_CSSD_APPROVAL' &&
          trx.transactionType === 'HANDOVER_TO_CSSD'
        ) {
          list.push({
            id: `${trx.id}-cssd-dirty`,
            title: `Penyerahan Alat Kotor (${fromUnit?.code ?? 'Unit'})`,
            description: `${trx.transactionNo} oleh ${trx.handedOverBy} menunggu verifikasi & approve CSSD.`,
            time: timeStr,
            tone: 'amber',
            targetMenu: 'cssd_handover',
          });
        } else if (
          trx.status === 'PENDING_CSSD_APPROVAL' &&
          trx.transactionType === 'PICKUP_FROM_CSSD'
        ) {
          list.push({
            id: `${trx.id}-cssd-pickup`,
            title: `Permintaan Alat Steril (${toUnit?.code ?? 'Unit'})`,
            description: `${trx.transactionNo} oleh ${trx.receivedBy} menunggu distribusi CSSD.`,
            time: timeStr,
            tone: 'blue',
            targetMenu: 'cssd_handover',
          });
        }

        if (
          hasShortage &&
          trx.transactionType === 'HANDOVER_TO_CSSD' &&
          Boolean(trx.pendingFollowUpBy)
        ) {
          list.push({
            id: `${trx.id}-cssd-approve-followup-${trx.pendingFollowUpBy}`,
            title: `Susulan Alat Kotor (${fromUnit?.code ?? 'Unit'})`,
            description: `${trx.transactionNo} — Susulan diajukan ${trx.pendingFollowUpBy}, menunggu approve CSSD.`,
            time: timeStr,
            tone: 'amber',
            targetMenu: 'cssd_handover',
          });
        }

        if (
          hasShortage &&
          trx.transactionType === 'PICKUP_FROM_CSSD' &&
          !trx.pendingFollowUpBy
        ) {
          list.push({
            id: `${trx.id}-cssd-need-followup`,
            title: `Kekurangan Distribusi Steril (${toUnit?.code ?? 'Unit'})`,
            description: `${trx.transactionNo} memiliki selisih item. CSSD perlu menyerahkan susulan.`,
            time: timeStr,
            tone: 'rose',
            targetMenu: 'cssd_handover',
          });
        }
      } else if (currentUser.unitId) {
        const myUnitId = currentUser.unitId;

        if (
          trx.status === 'DISTRIBUTED_PENDING_UNIT' &&
          trx.toUnitId === myUnitId
        ) {
          list.push({
            id: `${trx.id}-unit-receipt`,
            title: 'Alat Steril Dikirim CSSD',
            description: `${trx.transactionNo} telah didistribusikan CSSD. Klik untuk Approve Penerimaan Unit.`,
            time: timeStr,
            tone: 'emerald',
            targetMenu: 'unit_handover',
          });
        }

        if (
          hasShortage &&
          trx.transactionType === 'PICKUP_FROM_CSSD' &&
          Boolean(trx.pendingFollowUpBy) &&
          trx.toUnitId === myUnitId
        ) {
          list.push({
            id: `${trx.id}-unit-approve-followup-${trx.pendingFollowUpBy}`,
            title: 'Susulan Steril dari CSSD',
            description: `${trx.transactionNo} — Susulan diserahkan ${trx.pendingFollowUpBy}, menunggu approve Unit.`,
            time: timeStr,
            tone: 'amber',
            targetMenu: 'unit_handover',
          });
        }

        if (
          hasShortage &&
          trx.transactionType === 'HANDOVER_TO_CSSD' &&
          !trx.pendingFollowUpBy &&
          trx.fromUnitId === myUnitId
        ) {
          list.push({
            id: `${trx.id}-unit-need-followup`,
            title: 'Selisih Penyerahan Alat Kotor',
            description: `${trx.transactionNo} tercatat kurang item. Unit perlu menyerahkan susulan.`,
            time: timeStr,
            tone: 'rose',
            targetMenu: 'unit_handover',
          });
        }
      }
    }

    return list;
  }, [
    currentUser,
    isCssd,
    handoverTransactions,
    handoverTransactionItems,
    units,
  ]);

  const userKey = currentUser?.id ?? 'default';
  const readIds = readIdsByUser[userKey] ?? [];

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !readIds.includes(n.id)),
    [notifications, readIds]
  );

  // Deteksi notifikasi baru masuk -> tampilkan Popup Toast + bunyi "ding" halus
  useEffect(() => {
    const existingSet = seenIdsRef.current[userKey];
    if (!existingSet) {
      seenIdsRef.current[userKey] = new Set(notifications.map((n) => n.id));
      return;
    }

    const newlyArrived = notifications.filter((n) => !existingSet.has(n.id));
    if (newlyArrived.length > 0) {
      for (const item of newlyArrived) {
        existingSet.add(item.id);
      }
      setPopupToast(newlyArrived[0]);
      if (!isMuted) {
        playNotificationDing();
      }
    }
  }, [notifications, userKey, isMuted]);

  // Auto-tutup popup toast setelah 5 detik
  useEffect(() => {
    if (!popupToast) return;
    const timer = setTimeout(() => setPopupToast(null), 5000);
    return () => clearTimeout(timer);
  }, [popupToast]);

  // Tutup dropdown saat klik di luar area lonceng
  useEffect(() => {
    if (!notifOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [notifOpen]);

  const markAsRead = (notifId: string) => {
    setReadIdsByUser((prev) => {
      const current = prev[userKey] ?? [];
      if (current.includes(notifId)) return prev;
      return { ...prev, [userKey]: [...current, notifId] };
    });
  };

  const markAllAsRead = () => {
    setReadIdsByUser((prev) => ({
      ...prev,
      [userKey]: Array.from(
        new Set([...(prev[userKey] ?? []), ...notifications.map((n) => n.id)])
      ),
    }));
  };

  const handleClickNotification = (notif: RoleNotification) => {
    markAsRead(notif.id);
    setNotifOpen(false);
    setPopupToast(null);
    onSelectMenu(notif.targetMenu);
  };

  const handleSwitchUser = (nextUserId: string) => {
    const nextUser = users.find((u) => u.id === nextUserId);
    if (!nextUser) return;
    setNotifOpen(false);
    setPopupToast(null);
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
            {/* Lonceng Notifikasi + Dropdown */}
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Buka notifikasi aktivitas"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-blue-800 bg-[#153B8A] text-blue-100 transition hover:bg-[#1C49A8]"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-[#0F2C69]">
                    {unreadNotifications.length > 9
                      ? '9+'
                      : unreadNotifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-xl sm:w-96">
                  <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3.5 py-2.5">
                    <div>
                      <div className="text-xs font-bold text-[#0F2C69]">
                        Notifikasi Aktivitas ({unreadNotifications.length} baru)
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {isCssd
                          ? 'Antrean verifikasi & susulan CSSD'
                          : `Aktivitas untuk ${currentUnit?.code ?? 'Unit Anda'}`}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setIsMuted((m) => !m)}
                        title={
                          isMuted ? 'Aktifkan bunyi notif' : 'Bisukan bunyi notif'
                        }
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
                      >
                        {isMuted ? (
                          <VolumeX className="h-3.5 w-3.5 text-rose-600" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5 text-emerald-600" />
                        )}
                      </button>
                      {unreadNotifications.length > 0 && (
                        <button
                          type="button"
                          onClick={markAllAsRead}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#1D6FD8] hover:bg-blue-50"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Tandai Dibaca
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-slate-400">
                        Belum ada notifikasi aktivitas yang perlu ditindaklanjuti.
                      </div>
                    ) : (
                      notifications.map((notif) => {
                        const isUnread = !readIds.includes(notif.id);
                        const dotColor =
                          notif.tone === 'rose'
                            ? 'bg-rose-500'
                            : notif.tone === 'amber'
                              ? 'bg-amber-500'
                              : notif.tone === 'emerald'
                                ? 'bg-emerald-500'
                                : 'bg-blue-500';
                        return (
                          <button
                            key={notif.id}
                            type="button"
                            onClick={() => handleClickNotification(notif)}
                            className={`flex w-full items-start gap-2.5 px-3.5 py-3 text-left transition hover:bg-slate-50 ${
                              isUnread ? 'bg-blue-50/40' : 'bg-white'
                            }`}
                          >
                            <span
                              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                isUnread ? dotColor : 'bg-slate-300'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-xs font-bold text-slate-900">
                                  {notif.title}
                                </span>
                                <span className="shrink-0 text-[10px] text-slate-400">
                                  {notif.time}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                                {notif.description}
                              </p>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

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
                setReadIdsByUser({});
                seenIdsRef.current = {};
                setPopupToast(null);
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
              const isHandoverMenu =
                item.key === 'cssd_handover' || item.key === 'unit_handover';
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
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-sm font-semibold leading-tight">
                        {item.label}
                      </span>
                      {isHandoverMenu && unreadNotifications.length > 0 && (
                        <span className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                          {unreadNotifications.length}
                        </span>
                      )}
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

      {/* Popup Toast Aktivitas Baru */}
      {popupToast && (
        <div className="fixed bottom-5 right-5 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-blue-200 bg-white p-3.5 shadow-2xl ring-1 ring-slate-900/5">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#1D6FD8]">
              <Bell className="h-4 w-4" />
            </div>
            <button
              type="button"
              onClick={() => handleClickNotification(popupToast)}
              className="min-w-0 flex-1 text-left"
            >
              <div className="text-xs font-bold text-[#0F2C69]">
                {popupToast.title}
              </div>
              <div className="mt-0.5 text-[11px] leading-snug text-slate-600">
                {popupToast.description}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setPopupToast(null)}
              aria-label="Tutup notifikasi"
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <ToastBanner />
    </div>
  );
};