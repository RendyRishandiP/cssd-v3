// src/pages/cssd/CssdDashboardPage.tsx

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  Search,
} from 'lucide-react';
import {
  ExpiryBadge,
  getExpiryDaysLeft,
  SetStatusBadge,
  TransactionStatusBadge,
  TransactionTypeBadge,
} from '../../components/cssd/CssdBadges';
import { SetDetailDrawer } from '../../components/cssd/SetDetailDrawer';
import { useCssdStore } from '../../store/useCssdStore';
import type { InstrumentSetStatus } from '../../types/cssd';
import {
  findCssdUnitId,
  findUnitById,
  sameId,
} from '../../utils/cssdHelpers';

type DashboardFilter = 'ALL' | 'STERILE' | 'PROCESSING' | 'ISSUE' | 'EXPIRY';

export const CssdDashboardPage: React.FC = () => {
  const {
    instrumentSets,
    setComponents,
    bmhpItems,
    handoverTransactions,
    units,
    updateSetStatus,
  } = useCssdStore();

  const [filter, setFilter] = useState<DashboardFilter>('ALL');
  const [search, setSearch] = useState('');
  const [drawerSetId, setDrawerSetId] = useState<string | null>(null);

  const cssdUnitId = useMemo(() => findCssdUnitId(units), [units]);

  const sterileInCssd = useMemo(() => {
    if (!cssdUnitId) return [];
    return instrumentSets.filter(
      (s) => sameId(s.currentUnitId, cssdUnitId) && s.status === 'STERILE'
    );
  }, [instrumentSets, cssdUnitId]);

  const processingOrDirty = useMemo(
    () =>
      instrumentSets.filter(
        (s) => s.status === 'IN_PROCESSING' || s.status === 'DIRTY'
      ),
    [instrumentSets]
  );

  const incompleteSets = useMemo(
    () => instrumentSets.filter((s) => s.status === 'INCOMPLETE'),
    [instrumentSets]
  );

  const expiryAlerts = useMemo(
    () =>
      instrumentSets.filter((s) => {
        const days = getExpiryDaysLeft(s.sterileExpiredAt);
        return s.status === 'EXPIRED' || (days !== null && days <= 7);
      }),
    [instrumentSets]
  );

  const lowStockBmhp = useMemo(
    () => bmhpItems.filter((b) => b.currentStock <= b.minStock),
    [bmhpItems]
  );

  const filteredSets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return instrumentSets.filter((s) => {
      if (filter === 'STERILE') {
        if (!cssdUnitId || !sameId(s.currentUnitId, cssdUnitId) || s.status !== 'STERILE') {
          return false;
        }
      }
      if (
        filter === 'PROCESSING' &&
        s.status !== 'IN_PROCESSING' &&
        s.status !== 'DIRTY'
      ) {
        return false;
      }
      if (filter === 'ISSUE' && s.status !== 'INCOMPLETE') return false;
      if (filter === 'EXPIRY') {
        const days = getExpiryDaysLeft(s.sterileExpiredAt);
        const isAlert = s.status === 'EXPIRED' || (days !== null && days <= 7);
        if (!isAlert) return false;
      }

      if (!q) return true;
      const unit = findUnitById(units, s.currentUnitId);
      return (
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        (unit?.code.toLowerCase().includes(q) ?? false) ||
        (unit?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [instrumentSets, filter, search, units, cssdUnitId]);

  const recentTransactions = useMemo(
    () => handoverTransactions.slice(0, 5),
    [handoverTransactions]
  );

  const handleQuickStatusChange = (
    setId: string,
    nextStatus: InstrumentSetStatus
  ) => {
    const currentSet = instrumentSets.find((item) => sameId(item.id, setId));
    const nextExpiry =
      nextStatus === 'STERILE' && !currentSet?.sterileExpiredAt
        ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
            .toISOString()
            .slice(0, 10)
        : currentSet?.sterileExpiredAt;

    updateSetStatus(setId, nextStatus, nextExpiry);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setFilter(filter === 'STERILE' ? 'ALL' : 'STERILE')}
          className={`rounded-xl border p-4 text-left transition ${
            filter === 'STERILE'
              ? 'border-[#2E8B57] bg-emerald-50/70 ring-1 ring-emerald-300'
              : 'border-slate-200 bg-white hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Siap Pakai di CSSD</span>
            <CheckCircle2 className="h-4 w-4 text-[#2E8B57]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#2E8B57]">
            {sterileInCssd.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Set steril siap distribusi
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setFilter(filter === 'PROCESSING' ? 'ALL' : 'PROCESSING')
          }
          className={`rounded-xl border p-4 text-left transition ${
            filter === 'PROCESSING'
              ? 'border-[#1D6FD8] bg-blue-50/70 ring-1 ring-blue-300'
              : 'border-slate-200 bg-white hover:border-blue-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Sedang Diproses / Kotor</span>
            <Clock className="h-4 w-4 text-[#1D6FD8]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#1D6FD8]">
            {processingOrDirty.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Dekontaminasi, packing &amp; autoclave
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter(filter === 'ISSUE' ? 'ALL' : 'ISSUE')}
          className={`rounded-xl border p-4 text-left transition ${
            filter === 'ISSUE'
              ? 'border-rose-400 bg-rose-50 ring-1 ring-rose-300'
              : 'border-slate-200 bg-white hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Tidak Lengkap / Selisih</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-700">
            {incompleteSets.length}
          </div>
          <div className="mt-1 text-[11px] text-rose-600">
            Perlu tindak lanjut kekurangan item
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter(filter === 'EXPIRY' ? 'ALL' : 'EXPIRY')}
          className={`rounded-xl border p-4 text-left transition ${
            filter === 'EXPIRY'
              ? 'border-amber-400 bg-amber-50 ring-1 ring-amber-300'
              : 'border-slate-200 bg-white hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Peringatan Masa Steril</span>
            <CalendarClock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-700">
            {expiryAlerts.length}
          </div>
          <div className="mt-1 text-[11px] text-amber-700">
            Kedaluwarsa atau sisa &le; 7 hari
          </div>
        </button>
      </div>

      {lowStockBmhp.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <strong>Perhatian Stok BMHP:</strong>{' '}
          {lowStockBmhp
            .map((b) => `${b.name} (sisa ${b.currentStock} ${b.unitMeasure})`)
            .join(', ')}{' '}
          berada di bawah batas minimum.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode set, nama set, atau kode unit..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-[#1D6FD8] focus:outline-none"
          />
        </div>

        {filter !== 'ALL' && (
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            className="text-xs font-semibold text-[#1D6FD8] hover:underline"
          >
            Tampilkan Semua Set ({instrumentSets.length})
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-3 text-sm font-bold text-[#0F2C69]">
          Daftar Status Set Instrumen ({filteredSets.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Set Instrumen</th>
                <th className="px-4 py-3">Posisi Unit</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Masa Steril</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSets.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-slate-400"
                  >
                    Tidak ada set instrumen yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                filteredSets.map((s) => {
                  const unit = findUnitById(units, s.currentUnitId);
                  const comps = setComponents.filter((c) =>
                    sameId(c.instrumentSetId, s.id)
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
                          {s.category} • {comps.length} jenis komponen
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {unit?.code ?? '-'}
                      </td>
                      <td className="px-4 py-3">
                        <SetStatusBadge status={s.status} />
                      </td>
                      <td className="px-4 py-3">
                        <ExpiryBadge expiredAt={s.sterileExpiredAt} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <select
                            aria-label={`Ubah status ${s.code}`}
                            value={s.status}
                            onChange={(e) =>
                              handleQuickStatusChange(
                                s.id,
                                e.target.value as InstrumentSetStatus
                              )
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800 focus:border-[#1D6FD8] focus:outline-none"
                          >
                            <option value="STERILE">Steril / Siap Pakai</option>
                            <option value="IN_USE">Dipakai di Unit</option>
                            <option value="DIRTY">Kotor (Retur)</option>
                            <option value="IN_PROCESSING">Diproses CSSD</option>
                            <option value="INCOMPLETE">Tidak Lengkap</option>
                            <option value="EXPIRED">Kedaluwarsa</option>
                            <option value="MAINTENANCE">Perbaikan</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => setDrawerSetId(s.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5 text-[#1D6FD8]" />
                            Isi Set
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-3 text-sm font-bold text-[#0F2C69]">
          Aktivitas Serah-Terima Terbaru
        </div>
        <div className="divide-y divide-slate-100">
          {recentTransactions.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-slate-400">
              Belum ada aktivitas serah-terima tercatat.
            </div>
          ) : (
            recentTransactions.map((trx) => {
              const fromU = findUnitById(units, trx.fromUnitId);
              const toU = findUnitById(units, trx.toUnitId);
              return (
                <div
                  key={trx.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-slate-900">
                        {trx.transactionNo}
                      </span>
                      <TransactionTypeBadge type={trx.transactionType} />
                      <TransactionStatusBadge status={trx.status} />
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {fromU?.code ?? '-'} → {toU?.code ?? '-'} • Serah:{' '}
                      <strong>{trx.handedOverBy}</strong> • Terima:{' '}
                      <strong>{trx.receivedBy}</strong>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {new Date(trx.transactionAt).toLocaleString('id-ID')}
                  </div>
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