// src/pages/cssd/UnitDashboardPage.tsx

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  Eye,
  Package,
  Search,
} from 'lucide-react';
import {
  ExpiryBadge,
  SetStatusBadge,
  TransactionStatusBadge,
  TransactionTypeBadge,
} from '../../components/cssd/CssdBadges';
import { SetDetailDrawer } from '../../components/cssd/SetDetailDrawer';
import { useCssdStore } from '../../store/useCssdStore';

type ActiveCardFocus = 'sets' | 'all_trx' | 'discrepancy';

export const UnitDashboardPage: React.FC = () => {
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

  const setsSectionRef = useRef<HTMLDivElement | null>(null);
  const historySectionRef = useRef<HTMLDivElement | null>(null);

  const currentUser = users.find((u) => u.id === currentUserId);
  const myUnitId = currentUser?.unitId ?? null;
  const myUnit = units.find((u) => u.id === myUnitId);

  // Isolasi data: hanya set yang saat ini berada di unit user aktif
  const myUnitSets = useMemo(() => {
    if (!myUnitId) return [];
    const q = search.trim().toLowerCase();
    return instrumentSets.filter((s) => {
      if (s.currentUnitId !== myUnitId) return false;
      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [instrumentSets, myUnitId, search]);

  // Isolasi data: hanya riwayat transaksi yang melibatkan unit user aktif
  const myUnitTransactions = useMemo(() => {
    if (!myUnitId) return [];
    return handoverTransactions.filter(
      (trx) => trx.fromUnitId === myUnitId || trx.toUnitId === myUnitId
    );
  }, [handoverTransactions, myUnitId]);

  // Hitung transaksi yang benar-benar memiliki selisih item aktual
  const discrepancyTransactionIds = useMemo(() => {
    const ids = new Set<string>();
    for (const trx of myUnitTransactions) {
      const hasActualShortage = handoverTransactionItems.some(
        (item) => item.transactionId === trx.id && item.discrepancyQty > 0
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
          Menampilkan khusus inventaris & riwayat transaksi unit ini.
        </div>
      </div>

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
            Penyerahan & pengambilan dengan CSSD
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
                  const comps = setComponents.filter(
                    (c) => c.instrumentSetId === s.id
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
              const fromU = units.find((u) => u.id === trx.fromUnitId);
              const toU = units.find((u) => u.id === trx.toUnitId);
              const shortages = handoverTransactionItems.filter(
                (i) => i.transactionId === trx.id && i.discrepancyQty > 0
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