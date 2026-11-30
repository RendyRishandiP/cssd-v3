// src/pages/cssd/UnitDashboardPage.tsx

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  Package,
  Search,
  X,
} from 'lucide-react';
import {
  CssdBadge,
  ExpiryBadge,
  SetStatusBadge,
  TransactionStatusBadge,
  TransactionTypeBadge,
} from '../../components/cssd/CssdBadges';
import { SetDetailDrawer } from '../../components/cssd/SetDetailDrawer';
import { useCssdStore } from '../../store/useCssdStore';
import type { HandoverTransaction } from '../../types/cssd';
import {
  findCssdUnitId,
  findUnitById,
  sameId,
} from '../../utils/cssdHelpers';

type ActiveCardFocus = 'sets' | 'all_trx' | 'discrepancy';

interface UnitDashboardPageProps {
  onRequestPickupSet?: (setId: string) => void;
}

export const UnitDashboardPage: React.FC<UnitDashboardPageProps> = ({
  onRequestPickupSet,
}) => {
  const {
    users,
    units,
    instrumentSets,
    setComponents,
    handoverTransactions,
    handoverTransactionItems,
    currentUserId,
  } = useCssdStore();

  const [search, setSearch] = useState('');
  const [drawerSetId, setDrawerSetId] = useState<string | null>(null);
  const [activeCard, setActiveCard] = useState<ActiveCardFocus>('sets');
  const [onlyDiscrepancy, setOnlyDiscrepancy] = useState(false);

  // State untuk menutup / menunda ("Ambil Nanti") pemberitahuan alat di CSSD
  const [dismissedSetIds, setDismissedSetIds] = useState<string[]>([]);
  const [isCssdPanelClosed, setIsCssdPanelClosed] = useState(false);

  const setsSectionRef = useRef<HTMLDivElement | null>(null);
  const historySectionRef = useRef<HTMLDivElement | null>(null);

  const currentUser = users.find((u) => sameId(u.id, currentUserId));
  const myUnitId = currentUser?.unitId ?? null;
  const myUnit = findUnitById(units, myUnitId);
  const cssdUnitId = useMemo(() => findCssdUnitId(units), [units]);

  // Peta transaksi pengambilan steril yang masih aktif (PENDING_CSSD_APPROVAL / DISTRIBUTED_PENDING_UNIT) per setId
  const activePickupBySetId = useMemo(() => {
    const map = new Map<string, HandoverTransaction>();
    if (!myUnitId) return map;

    for (const trx of handoverTransactions) {
      if (trx.transactionType !== 'PICKUP_FROM_CSSD') continue;
      if (!sameId(trx.toUnitId, myUnitId)) continue;
      if (
        trx.status !== 'PENDING_CSSD_APPROVAL' &&
        trx.status !== 'DISTRIBUTED_PENDING_UNIT'
      ) {
        continue;
      }

      const setIds = new Set<string>();
      if (trx.targetSetId) setIds.add(String(trx.targetSetId));
      for (const item of handoverTransactionItems) {
        if (sameId(item.transactionId, trx.id) && item.instrumentSetId) {
          setIds.add(String(item.instrumentSetId));
        }
      }

      for (const sId of setIds) {
        if (!map.has(sId)) {
          map.set(sId, trx);
        }
      }
    }

    return map;
  }, [handoverTransactions, handoverTransactionItems, myUnitId]);

  const getActivePickupForSet = (setId: string): HandoverTransaction | null => {
    return activePickupBySetId.get(String(setId)) ?? null;
  };

  // Set instrumen yang saat ini berada di ruang unit aktif
  const myUnitSets = useMemo(() => {
    if (!myUnitId) return [];
    const q = search.trim().toLowerCase();
    return instrumentSets.filter((s) => {
      if (!sameId(s.currentUnitId, myUnitId)) return false;
      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [instrumentSets, myUnitId, search]);

  // Pantauan alat milik unit (atau set yang baru diserahkan / sedang diminta unit) yang posisinya masih di CSSD
  const setsInCssdForMyUnit = useMemo(() => {
    if (!myUnitId || !cssdUnitId) return [];

    const getPriority = (setId: string, status: string): number => {
      const pickup = activePickupBySetId.get(String(setId));
      if (pickup?.status === 'DISTRIBUTED_PENDING_UNIT') return 0;
      if (status === 'STERILE' && !pickup) return 1;
      if (pickup?.status === 'PENDING_CSSD_APPROVAL') return 2;
      if (status === 'IN_PROCESSING') return 3;
      return 4;
    };

    return instrumentSets
      .filter((s) => {
        if (!sameId(s.currentUnitId, cssdUnitId)) return false;

        // 1. Set milik unit sendiri (Form 2)
        if (s.ownershipType === 'UNIT' && sameId(s.ownerUnitId, myUnitId)) {
          return true;
        }

        // 2. Sedang ada permintaan pengambilan aktif dari unit ini
        if (activePickupBySetId.has(String(s.id))) {
          return true;
        }

        // 3. Set umum yang transaksi terakhirnya adalah penyerahan kotor dari unit ini
        const latestTrxForSet = handoverTransactions.find(
          (t) =>
            sameId(t.targetSetId, s.id) ||
            handoverTransactionItems.some(
              (i) =>
                sameId(i.transactionId, t.id) &&
                sameId(i.instrumentSetId, s.id)
            )
        );

        return (
          latestTrxForSet?.transactionType === 'HANDOVER_TO_CSSD' &&
          sameId(latestTrxForSet.fromUnitId, myUnitId)
        );
      })
      .sort((a, b) => {
        const diff =
          getPriority(a.id, a.status) - getPriority(b.id, b.status);
        if (diff !== 0) return diff;
        return a.code.localeCompare(b.code);
      });
  }, [
    instrumentSets,
    myUnitId,
    cssdUnitId,
    handoverTransactions,
    handoverTransactionItems,
    activePickupBySetId,
  ]);

  const visibleSetsInCssd = useMemo(
    () =>
      setsInCssdForMyUnit.filter(
        (s) => !dismissedSetIds.some((id) => sameId(id, s.id))
      ),
    [setsInCssdForMyUnit, dismissedSetIds]
  );

  const hiddenCount = setsInCssdForMyUnit.length - visibleSetsInCssd.length;

  // Hanya hitung set STERILE yang BELUM diajukan pengambilannya
  const readyToPickupCount = useMemo(
    () =>
      visibleSetsInCssd.filter(
        (s) => s.status === 'STERILE' && !activePickupBySetId.has(String(s.id))
      ).length,
    [visibleSetsInCssd, activePickupBySetId]
  );

  const distributedPendingReceiptCount = useMemo(
    () =>
      visibleSetsInCssd.filter(
        (s) =>
          activePickupBySetId.get(String(s.id))?.status ===
          'DISTRIBUTED_PENDING_UNIT'
      ).length,
    [visibleSetsInCssd, activePickupBySetId]
  );

  const handleDismissSetNotice = (setId: string) => {
    setDismissedSetIds((prev) =>
      prev.some((id) => sameId(id, setId)) ? prev : [...prev, setId]
    );
  };

  const handleRestoreAllNotices = () => {
    setDismissedSetIds([]);
    setIsCssdPanelClosed(false);
  };

  // Riwayat transaksi yang melibatkan unit user aktif
  const myUnitTransactions = useMemo(() => {
    if (!myUnitId) return [];
    return handoverTransactions.filter(
      (trx) =>
        sameId(trx.fromUnitId, myUnitId) || sameId(trx.toUnitId, myUnitId)
    );
  }, [handoverTransactions, myUnitId]);

  const discrepancyTransactionIds = useMemo(() => {
    const ids = new Set<string>();
    for (const trx of myUnitTransactions) {
      const hasActualShortage = handoverTransactionItems.some(
        (item) =>
          sameId(item.transactionId, trx.id) && item.discrepancyQty > 0
      );
      if (hasActualShortage || trx.hasDiscrepancy) {
        ids.add(trx.id);
      }
    }
    return ids;
  }, [myUnitTransactions, handoverTransactionItems]);

  const discrepancyCount = discrepancyTransactionIds.size;

  const displayedTransactions = useMemo(() => {
    if (!onlyDiscrepancy) return myUnitTransactions;
    return myUnitTransactions.filter((trx) =>
      discrepancyTransactionIds.has(trx.id)
    );
  }, [myUnitTransactions, onlyDiscrepancy, discrepancyTransactionIds]);

  const handleCardSetsClick = () => {
    setActiveCard('sets');
    setsSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const handleCardAllTrxClick = () => {
    setActiveCard('all_trx');
    setOnlyDiscrepancy(false);
    historySectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const handleCardDiscrepancyClick = () => {
    setActiveCard('discrepancy');
    setOnlyDiscrepancy(true);
    historySectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  return (
    <div className="space-y-5">
      {/* Banner Identitas Unit */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-blue-700">
              Ruang Lingkup Unit Anda
            </div>
            <div className="text-base font-bold text-slate-900">
              {myUnit ? `${myUnit.code} — ${myUnit.name}` : 'Unit belum diatur'}
            </div>
          </div>
        </div>
        <div className="text-xs text-slate-600">
          Menampilkan inventaris unit, progres sterilisasi di CSSD &amp; riwayat transaksi.
        </div>
      </div>

      {/* PANEL PANTAUAN ALAT DI CSSD (BISA DITUTUP / AMBIL NANTI) */}
      {setsInCssdForMyUnit.length > 0 &&
        (isCssdPanelClosed || visibleSetsInCssd.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600 shadow-2xs">
            <span>
              Info pantauan alat di CSSD (
              <strong>{setsInCssdForMyUnit.length} set</strong>) sedang ditutup
              untuk diambil nanti.
            </span>
            <button
              type="button"
              onClick={handleRestoreAllNotices}
              className="font-semibold text-[#1D6FD8] hover:underline"
            >
              Tampilkan Kembali
            </button>
          </div>
        ) : (
          <div
            className={`overflow-hidden rounded-xl border shadow-sm ${
              readyToPickupCount > 0 || distributedPendingReceiptCount > 0
                ? 'border-emerald-300 bg-emerald-50/40'
                : 'border-blue-200 bg-blue-50/30'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white/80 px-4 py-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#1D6FD8]" />
                <div>
                  <h2 className="text-sm font-bold text-[#0F2C69]">
                    Pantauan Alat Unit di CSSD ({visibleSetsInCssd.length})
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Status terkini alat yang sedang dititipkan / diproses di ruang sterilisasi CSSD.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {distributedPendingReceiptCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3 py-1 text-xs font-bold text-white shadow-2xs">
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    {distributedPendingReceiptCount} Set Dikirim CSSD
                  </span>
                )}
                {readyToPickupCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-2xs">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {readyToPickupCount} Set Steril — Siap Diambil
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setIsCssdPanelClosed(true)}
                  title="Tutup panel ini (ambil nanti)"
                  aria-label="Tutup panel pantauan CSSD"
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-200/70">
              {visibleSetsInCssd.map((s) => {
                const activePickup = getActivePickupForSet(s.id);
                const isPendingCssdPickup =
                  activePickup?.status === 'PENDING_CSSD_APPROVAL';
                const isDistributedPendingUnit =
                  activePickup?.status === 'DISTRIBUTED_PENDING_UNIT';
                const isSterileReady =
                  s.status === 'STERILE' && !activePickup;
                const isProcessing = s.status === 'IN_PROCESSING';

                return (
                  <div
                    key={s.id}
                    className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs ${
                      isSterileReady
                        ? 'bg-emerald-50/70'
                        : isDistributedPendingUnit
                          ? 'bg-blue-50/70'
                          : 'bg-white/70'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-slate-900">
                          {s.code}
                        </span>
                        <span className="font-semibold text-slate-800">
                          — {s.name}
                        </span>
                        {s.ownershipType === 'UNIT' && (
                          <CssdBadge label="Alat Milik Unit" tone="purple" />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Kategori: {s.category}
                        {activePickup
                          ? ` • No. Permintaan: ${activePickup.transactionNo}`
                          : s.notes
                            ? ` • ${s.notes}`
                            : ''}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isDistributedPendingUnit ? (
                        <>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-blue-100 px-2.5 py-1 text-xs font-bold text-blue-800 ring-1 ring-blue-300">
                            <ArrowLeftRight className="h-3.5 w-3.5 text-blue-600" />
                            Dikirim CSSD — Siap Diterima
                          </span>
                          {onRequestPickupSet && (
                            <button
                              type="button"
                              onClick={() => onRequestPickupSet(s.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-blue-700"
                            >
                              Konfirmasi Terima
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </>
                      ) : isPendingCssdPickup ? (
                        <>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-cyan-100 px-2.5 py-1 text-xs font-semibold text-cyan-800 ring-1 ring-cyan-200">
                            <Clock className="h-3.5 w-3.5 text-cyan-700" />
                            Permintaan Terkirim — Menunggu CSSD
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDismissSetNotice(s.id)}
                            title="Sembunyikan sementara"
                            aria-label="Sembunyikan item ini"
                            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : isSterileReady ? (
                        <>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            Steril — Siap Diambil
                          </span>
                          {onRequestPickupSet && (
                            <button
                              type="button"
                              onClick={() => onRequestPickupSet(s.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#2E8B57] px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#246E45]"
                            >
                              Ajukan Pengambilan
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDismissSetNotice(s.id)}
                            title="Tutup pemberitahuan (ambil nanti)"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                          >
                            <X className="h-3.5 w-3.5" />
                            Nanti
                          </button>
                        </>
                      ) : isProcessing ? (
                        <>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-800">
                            <Flame className="h-3.5 w-3.5 text-blue-600" />
                            Sedang Disterilkan (CSSD)
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDismissSetNotice(s.id)}
                            title="Sembunyikan sementara"
                            aria-label="Sembunyikan item ini"
                            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                            <Clock className="h-3.5 w-3.5 text-amber-600" />
                            Menunggu Proses Sterilisasi
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDismissSetNotice(s.id)}
                            title="Sembunyikan sementara"
                            aria-label="Sembunyikan item ini"
                            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => setDrawerSetId(s.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Eye className="h-3.5 w-3.5 text-blue-600" />
                        Isi Set
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {hiddenCount > 0 && (
              <div className="flex items-center justify-between border-t border-slate-200/70 bg-white/60 px-4 py-2 text-[11px] text-slate-500">
                <span>
                  {hiddenCount} alat lainnya disembunyikan (ambil nanti).
                </span>
                <button
                  type="button"
                  onClick={handleRestoreAllNotices}
                  className="font-semibold text-[#1D6FD8] hover:underline"
                >
                  Tampilkan Semua
                </button>
              </div>
            )}
          </div>
        ))}

      {/* 3 Kartu Ringkas Unit (Interaktif) */}
      <div className="grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={handleCardSetsClick}
          className={`rounded-xl border bg-white p-4 text-left transition hover:border-blue-300 hover:shadow-sm ${
            activeCard === 'sets'
              ? 'border-blue-500 ring-2 ring-blue-100'
              : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Set Berada di Unit Ini</span>
            <Package className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {myUnitSets.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Siap / sedang dipakai di {myUnit?.code ?? 'unit'}
          </div>
        </button>

        <button
          type="button"
          onClick={handleCardAllTrxClick}
          className={`rounded-xl border bg-white p-4 text-left transition hover:border-cyan-300 hover:shadow-sm ${
            activeCard === 'all_trx'
              ? 'border-cyan-500 ring-2 ring-cyan-100'
              : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Transaksi Unit</span>
            <ArrowLeftRight className="h-4 w-4 text-cyan-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {myUnitTransactions.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Penyerahan &amp; pengambilan dengan CSSD
          </div>
        </button>

        <button
          type="button"
          onClick={handleCardDiscrepancyClick}
          className={`rounded-xl border bg-white p-4 text-left transition hover:border-rose-300 hover:shadow-sm ${
            activeCard === 'discrepancy'
              ? 'border-rose-500 ring-2 ring-rose-100'
              : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Riwayat Ada Selisih</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-700">
            {discrepancyCount}
          </div>
          <div className="mt-0.5 text-[11px] text-rose-600">
            Transaksi dengan kekurangan item
          </div>
        </button>
      </div>

      {/* Pencarian Set di Unit */}
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari set instrumen di unit Anda..."
          className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* Daftar Set Instrumen yang Sedang Berada di Unit */}
      <div
        ref={setsSectionRef}
        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="border-b border-slate-200 px-4 py-3 text-sm font-bold text-slate-800">
          Set Instrumen di {myUnit?.code ?? 'Unit Anda'} ({myUnitSets.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Kode / Nama Set</th>
                <th className="px-4 py-3">Jumlah Komponen</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Masa Steril</th>
                <th className="px-4 py-3 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myUnitSets.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-slate-400"
                  >
                    Saat ini belum ada set instrumen yang tercatat berada di
                    unit Anda.
                  </td>
                </tr>
              ) : (
                myUnitSets.map((s) => {
                  const comps = setComponents.filter((c) =>
                    sameId(c.instrumentSetId, s.id)
                  );
                  const totalQty = comps.reduce(
                    (sum, c) => sum + c.expectedQty,
                    0
                  );
                  return (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-slate-800">
                          {s.code}
                        </div>
                        <div className="font-medium text-slate-900">
                          {s.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {s.category}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <strong>{comps.length}</strong> jenis ({totalQty} item)
                      </td>
                      <td className="px-4 py-3">
                        <SetStatusBadge status={s.status} />
                      </td>
                      <td className="px-4 py-3">
                        <ExpiryBadge expiredAt={s.sterileExpiredAt} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setDrawerSetId(s.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5 text-blue-600" />
                          Isi Set
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Riwayat Transaksi Unit */}
      <div
        ref={historySectionRef}
        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <div className="text-sm font-bold text-slate-800">
            Riwayat Serah-Terima Unit {myUnit?.code ?? ''} (
            {displayedTransactions.length})
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setOnlyDiscrepancy(false);
                setActiveCard('all_trx');
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                !onlyDiscrepancy
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              Semua ({myUnitTransactions.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setOnlyDiscrepancy(true);
                setActiveCard('discrepancy');
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                onlyDiscrepancy
                  ? 'bg-rose-600 text-white'
                  : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
              }`}
            >
              Ada Selisih ({discrepancyCount})
            </button>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {displayedTransactions.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-400">
              {onlyDiscrepancy
                ? 'Tidak ada transaksi dengan selisih/kekurangan untuk unit ini.'
                : 'Belum ada riwayat transaksi untuk unit ini.'}
            </div>
          ) : (
            displayedTransactions.map((trx) => {
              const fromU = findUnitById(units, trx.fromUnitId);
              const toU = findUnitById(units, trx.toUnitId);
              const shortages = handoverTransactionItems.filter(
                (i) =>
                  sameId(i.transactionId, trx.id) && i.discrepancyQty > 0
              );

              return (
                <div key={trx.id} className="space-y-1.5 px-4 py-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-slate-900">
                        {trx.transactionNo}
                      </span>
                      <TransactionTypeBadge type={trx.transactionType} />
                      <TransactionStatusBadge status={trx.status} />
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {new Date(trx.transactionAt).toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="text-slate-600">
                    {fromU?.code ?? '-'} → {toU?.code ?? '-'} • Serah:{' '}
                    <strong>{trx.handedOverBy}</strong> • Terima:{' '}
                    <strong>{trx.receivedBy}</strong>
                    {trx.referenceDocNo ? ` • Ref: ${trx.referenceDocNo}` : ''}
                  </div>
                  {shortages.length > 0 && (
                    <div className="rounded-lg bg-rose-50 px-3 py-1.5 text-[11px] text-rose-800">
                      <strong>Kekurangan tercatat:</strong>{' '}
                      {shortages
                        .map(
                          (s) =>
                            `${s.itemNameSnapshot} (kurang ${s.discrepancyQty})`
                        )
                        .join(', ')}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <SetDetailDrawer
        setId={drawerSetId}
        onClose={() => setDrawerSetId(null)}
      />
    </div>
  );
};