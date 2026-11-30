// src/pages/cssd/ProcessingPage.tsx

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  Search,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  CssdBadge,
  ExpiryBadge,
  SetStatusBadge,
} from '../../components/cssd/CssdBadges';
import { SetDetailDrawer } from '../../components/cssd/SetDetailDrawer';
import { useCssdStore } from '../../store/useCssdStore';
import { findCssdUnitId, sameId } from '../../utils/cssdHelpers';

type ProcessFilter = 'QUEUE' | 'DIRTY' | 'IN_PROCESSING' | 'STERILE';

function getDefaultExpiryDate(daysAhead = 30): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

export const ProcessingPage: React.FC = () => {
  const {
    units,
    instrumentSets,
    setComponents,
    singleInstruments,
    updateSetStatus,
    processSingleInstrumentStage,
  } = useCssdStore();

  const [filter, setFilter] = useState<ProcessFilter>('QUEUE');
  const [search, setSearch] = useState('');
  const [expiryDate, setExpiryDate] = useState<string>(() =>
    getDefaultExpiryDate(30)
  );
  const [drawerSetId, setDrawerSetId] = useState<string | null>(null);

  // Qty input per alat satuan saat proses (Mulai Proses / Tandai Steril)
  const [singleQtyDraft, setSingleQtyDraft] = useState<Record<string, number>>(
    {}
  );

  const cssdUnitId = useMemo(() => findCssdUnitId(units), [units]);

  // Hanya set yang saat ini berada di Instalasi CSSD (dinamis berdasarkan code === 'CSSD')
  const setsInCssd = useMemo(() => {
    if (!cssdUnitId) return [];
    return instrumentSets.filter((s) => sameId(s.currentUnitId, cssdUnitId));
  }, [instrumentSets, cssdUnitId]);

  const countDirtyOrIssue = useMemo(
    () =>
      setsInCssd.filter(
        (s) =>
          s.status === 'DIRTY' ||
          s.status === 'INCOMPLETE' ||
          s.status === 'EXPIRED'
      ).length,
    [setsInCssd]
  );

  const countInProcessing = useMemo(
    () => setsInCssd.filter((s) => s.status === 'IN_PROCESSING').length,
    [setsInCssd]
  );

  const countSterile = useMemo(
    () => setsInCssd.filter((s) => s.status === 'STERILE').length,
    [setsInCssd]
  );

  const filteredSets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return setsInCssd.filter((s) => {
      if (filter === 'QUEUE') {
        if (s.status === 'STERILE') return false;
      } else if (filter === 'DIRTY') {
        if (
          s.status !== 'DIRTY' &&
          s.status !== 'INCOMPLETE' &&
          s.status !== 'EXPIRED'
        ) {
          return false;
        }
      } else if (filter === 'IN_PROCESSING' && s.status !== 'IN_PROCESSING') {
        return false;
      } else if (filter === 'STERILE' && s.status !== 'STERILE') {
        return false;
      }

      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [setsInCssd, filter, search]);

  // Antrean Alat Satuan di CSSD
  const singleDirtyTotal = useMemo(
    () => singleInstruments.reduce((sum, s) => sum + s.dirtyStock, 0),
    [singleInstruments]
  );

  const singleProcessingTotal = useMemo(
    () => singleInstruments.reduce((sum, s) => sum + s.processingStock, 0),
    [singleInstruments]
  );

  const filteredSingleInstruments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return singleInstruments.filter((s) => {
      if (filter === 'QUEUE') {
        if (s.dirtyStock <= 0 && s.processingStock <= 0) return false;
      } else if (filter === 'DIRTY') {
        if (s.dirtyStock <= 0) return false;
      } else if (filter === 'IN_PROCESSING') {
        if (s.processingStock <= 0) return false;
      } else if (filter === 'STERILE') {
        if (s.sterileStock <= 0) return false;
      }

      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.brand.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [singleInstruments, filter, search]);

  const handleStartSingleProcessing = (id: string, maxDirty: number) => {
    const qty = Math.min(maxDirty, Math.max(1, singleQtyDraft[id] ?? maxDirty));
    processSingleInstrumentStage(id, 'START_PROCESSING', qty);
    setSingleQtyDraft((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleMarkSingleSterile = (id: string, maxProcessing: number) => {
    const qty = Math.min(
      maxProcessing,
      Math.max(1, singleQtyDraft[id] ?? maxProcessing)
    );
    processSingleInstrumentStage(
      id,
      'MARK_STERILE',
      qty,
      expiryDate || getDefaultExpiryDate(30)
    );
    setSingleQtyDraft((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setFilter('DIRTY')}
          className={`rounded-xl border p-4 text-left transition ${
            filter === 'DIRTY'
              ? 'border-amber-400 bg-amber-50 ring-1 ring-amber-300'
              : 'border-slate-200 bg-white hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Menunggu Diproses</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-amber-700">
            {countDirtyOrIssue}
            {singleDirtyTotal > 0 && (
              <span className="ml-2 text-xs font-semibold text-amber-600">
                (+{singleDirtyTotal} satuan)
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-500">
            Kotor, Tidak Lengkap, atau Kedaluwarsa
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter('IN_PROCESSING')}
          className={`rounded-xl border p-4 text-left transition ${
            filter === 'IN_PROCESSING'
              ? 'border-[#1D6FD8] bg-blue-50 ring-1 ring-blue-300'
              : 'border-slate-200 bg-white hover:border-blue-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Sedang Diproses (Autoclave / Packing)</span>
            <Flame className="h-4 w-4 text-[#1D6FD8]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#1D6FD8]">
            {countInProcessing}
            {singleProcessingTotal > 0 && (
              <span className="ml-2 text-xs font-semibold text-blue-600">
                (+{singleProcessingTotal} satuan)
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-500">
            Siap ditandai steril setelah selesai siklus
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter('STERILE')}
          className={`rounded-xl border p-4 text-left transition ${
            filter === 'STERILE'
              ? 'border-[#2E8B57] bg-emerald-50 ring-1 ring-emerald-300'
              : 'border-slate-200 bg-white hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Sudah Steril di CSSD</span>
            <CheckCircle2 className="h-4 w-4 text-[#2E8B57]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#2E8B57]">
            {countSterile}
          </div>
          <div className="text-[11px] text-slate-500">
            Siap diambil / didistribusikan ke unit
          </div>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('QUEUE')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filter === 'QUEUE'
                ? 'bg-[#0F2C69] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Semua Antrean ({countDirtyOrIssue + countInProcessing})
          </button>
          <button
            type="button"
            onClick={() => setFilter('STERILE')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filter === 'STERILE'
                ? 'bg-[#2E8B57] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Sudah Steril ({countSterile})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <label
              htmlFor="default-expiry"
              className="font-semibold text-slate-600"
            >
              Masa Steril:
            </label>
            <input
              id="default-expiry"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-800"
            />
          </div>

          <div className="relative w-56">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode, nama, atau merk..."
              className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs focus:border-[#1D6FD8] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* TABEL 1: DAFTAR SET DI RUANG CSSD */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-3 text-sm font-bold text-[#0F2C69]">
          Daftar Set di Ruang CSSD ({filteredSets.length})
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Set Instrumen</th>
                <th className="px-4 py-3">Kepemilikan</th>
                <th className="px-4 py-3">Status Saat Ini</th>
                <th className="px-4 py-3">Masa Steril</th>
                <th className="px-4 py-3 text-right">Aksi Proses CSSD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSets.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-slate-400"
                  >
                    Tidak ada set instrumen pada filter ini.
                  </td>
                </tr>
              ) : (
                filteredSets.map((s) => {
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
                      <td className="px-4 py-3">
                        {s.ownershipType === 'UNIT' ? (
                          <CssdBadge label="Milik Unit" tone="purple" />
                        ) : (
                          <CssdBadge label="Milik CSSD" tone="slate" />
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <SetStatusBadge status={s.status} />
                      </td>
                      <td className="px-4 py-3">
                        <ExpiryBadge expiredAt={s.sterileExpiredAt} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {s.status !== 'IN_PROCESSING' &&
                            s.status !== 'STERILE' && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateSetStatus(
                                    s.id,
                                    'IN_PROCESSING',
                                    s.sterileExpiredAt,
                                    'Masuk tahap dekontaminasi / packing / autoclave'
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                              >
                                <Flame className="h-3.5 w-3.5" />
                                Mulai Proses
                              </button>
                            )}

                          {s.status !== 'STERILE' && (
                            <button
                              type="button"
                              onClick={() =>
                                updateSetStatus(
                                  s.id,
                                  'STERILE',
                                  expiryDate || getDefaultExpiryDate(30),
                                  'Selesai sterilisasi, siap distribusi'
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#2E8B57] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#246E45]"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Tandai Steril
                            </button>
                          )}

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

      {/* TABEL 2: ANTREAN STERILISASI ALAT SATUAN (PER MERK) */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2C69]">
            <Wrench className="h-4 w-4 text-cyan-600" />
            Proses Sterilisasi Alat Satuan / Lepas ({filteredSingleInstruments.length})
          </div>
          <span className="text-[11px] text-slate-500">
            Kotor: <strong>{singleDirtyTotal}</strong> • Sedang Proses:{' '}
            <strong>{singleProcessingTotal}</strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Kode / Nama Alat &amp; Merk</th>
                <th className="px-4 py-3 text-center">Kotor</th>
                <th className="px-4 py-3 text-center">Diproses</th>
                <th className="px-4 py-3 text-center">Steril Siap</th>
                <th className="px-4 py-3">Masa Steril</th>
                <th className="px-4 py-3 text-right">Aksi Proses CSSD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSingleInstruments.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-slate-400"
                  >
                    Tidak ada alat satuan pada filter ini.
                  </td>
                </tr>
              ) : (
                filteredSingleInstruments.map((item) => {
                  const defaultQty =
                    item.dirtyStock > 0
                      ? item.dirtyStock
                      : item.processingStock > 0
                        ? item.processingStock
                        : 1;
                  const inputQty = singleQtyDraft[item.id] ?? defaultQty;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-bold text-slate-800">
                            {item.code}
                          </span>
                          <CssdBadge label={item.brand} tone="blue" />
                        </div>
                        <div className="font-medium text-slate-900">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.category} • Satuan: {item.unitMeasure}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`font-bold ${
                            item.dirtyStock > 0
                              ? 'text-amber-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {item.dirtyStock}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`font-bold ${
                            item.processingStock > 0
                              ? 'text-[#1D6FD8]'
                              : 'text-slate-400'
                          }`}
                        >
                          {item.processingStock}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-bold text-[#2E8B57]">
                        {item.sterileStock}
                      </td>
                      <td className="px-4 py-3">
                        <ExpiryBadge expiredAt={item.sterileExpiredAt} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {(item.dirtyStock > 0 ||
                            item.processingStock > 0) && (
                            <input
                              type="number"
                              min={1}
                              max={Math.max(
                                item.dirtyStock,
                                item.processingStock,
                                1
                              )}
                              value={inputQty}
                              onChange={(e) =>
                                setSingleQtyDraft((prev) => ({
                                  ...prev,
                                  [item.id]: Math.max(
                                    1,
                                    Number(e.target.value) || 1
                                  ),
                                }))
                              }
                              title="Jumlah alat yang diproses"
                              className="w-14 rounded-lg border border-slate-300 px-2 py-1 text-center text-xs font-semibold"
                            />
                          )}

                          {item.dirtyStock > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                handleStartSingleProcessing(
                                  item.id,
                                  item.dirtyStock
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                            >
                              <Flame className="h-3.5 w-3.5" />
                              Mulai Proses
                            </button>
                          )}

                          {item.processingStock > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                handleMarkSingleSterile(
                                  item.id,
                                  item.processingStock
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#2E8B57] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#246E45]"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Tandai Steril
                            </button>
                          )}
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

      <SetDetailDrawer
        setId={drawerSetId}
        onClose={() => setDrawerSetId(null)}
      />
    </div>
  );
};