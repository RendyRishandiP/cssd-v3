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
} from 'lucide-react';
import {
  CssdBadge,
  ExpiryBadge,
  SetStatusBadge,
} from '../../components/cssd/CssdBadges';
import { SetDetailDrawer } from '../../components/cssd/SetDetailDrawer';
import { useCssdStore } from '../../store/useCssdStore';

type ProcessFilter = 'QUEUE' | 'DIRTY' | 'IN_PROCESSING' | 'STERILE';

function getDefaultExpiryDate(daysAhead = 30): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

export const ProcessingPage: React.FC = () => {
  const { instrumentSets, setComponents, updateSetStatus } = useCssdStore();

  const [filter, setFilter] = useState<ProcessFilter>('QUEUE');
  const [search, setSearch] = useState('');
  const [expiryDate, setExpiryDate] = useState<string>(() =>
    getDefaultExpiryDate(30)
  );
  const [drawerSetId, setDrawerSetId] = useState<string | null>(null);

  // Hanya set yang saat ini berada di Instalasi CSSD
  const setsInCssd = useMemo(
    () => instrumentSets.filter((s) => s.currentUnitId === 'unit-cssd'),
    [instrumentSets]
  );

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

  return (
    <div className="space-y-5">
      {/* Ringkasan Antrean Kerja CSSD */}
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

      {/* Filter Tab, Pencarian & Tanggal Kedaluwarsa Default */}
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
              placeholder="Cari kode / nama set..."
              className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs focus:border-[#1D6FD8] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Daftar Antrean Proses & Sterilisasi */}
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
                  const comps = setComponents.filter(
                    (c) => c.instrumentSetId === s.id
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

      <SetDetailDrawer
        setId={drawerSetId}
        onClose={() => setDrawerSetId(null)}
      />
    </div>
  );
};