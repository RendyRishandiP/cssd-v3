// src/components/cssd/SetDetailDrawer.tsx

import React from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  ClipboardList,
  Package,
  X,
} from 'lucide-react';
import { useCssdStore } from '../../store/useCssdStore';
import {
  ExpiryBadge,
  SetStatusBadge,
  TransactionStatusBadge,
  TransactionTypeBadge,
} from './CssdBadges';

interface SetDetailDrawerProps {
  setId: string | null;
  onClose: () => void;
}

export const SetDetailDrawer: React.FC<SetDetailDrawerProps> = ({
  setId,
  onClose,
}) => {
  const {
    instrumentSets,
    setComponents,
    units,
    handoverTransactions,
    handoverTransactionItems,
  } = useCssdStore();

  if (!setId) return null;

  const instrumentSet = instrumentSets.find((s) => s.id === setId);
  if (!instrumentSet) return null;

  const currentUnit = units.find((u) => u.id === instrumentSet.currentUnitId);
  const components = setComponents.filter(
    (c) => c.instrumentSetId === instrumentSet.id
  );
  const totalExpectedQty = components.reduce(
    (sum, c) => sum + c.expectedQty,
    0
  );

  // Cari transaksi yang melibatkan set ini
  const relatedTrxIds = new Set(
    handoverTransactionItems
      .filter((item) => item.instrumentSetId === instrumentSet.id)
      .map((item) => item.transactionId)
  );
  const relatedTransactions = handoverTransactions
    .filter((trx) => relatedTrxIds.has(trx.id))
    .slice(0, 5);

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-[1px]">
      {/* Backdrop klik untuk tutup */}
      <div className="flex-1" onClick={onClose} />

      {/* Panel Drawer */}
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-cyan-700">
                {instrumentSet.code}
              </span>
              <SetStatusBadge status={instrumentSet.status} />
            </div>
            <h3 className="mt-1 text-base font-bold text-slate-900">
              {instrumentSet.name}
            </h3>
            <p className="text-xs text-slate-500">{instrumentSet.category}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup detail set"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Konten Scrollable */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Info Ringkas */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-1 text-slate-500">
                <Building2 className="h-3.5 w-3.5" />
                Posisi Unit Saat Ini
              </div>
              <div className="font-semibold text-slate-900">
                {currentUnit ? `${currentUnit.code} — ${currentUnit.name}` : '-'}
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1 text-slate-500">
                <CalendarClock className="h-3.5 w-3.5" />
                Masa Kedaluwarsa Steril
              </div>
              <div>
                <ExpiryBadge expiredAt={instrumentSet.sterileExpiredAt} />
              </div>
            </div>
          </div>

          {instrumentSet.notes && (
            <div
              className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                instrumentSet.status === 'INCOMPLETE' ||
                instrumentSet.status === 'EXPIRED'
                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              {(instrumentSet.status === 'INCOMPLETE' ||
                instrumentSet.status === 'EXPIRED') && (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              )}
              <div>
                <span className="font-semibold">Catatan: </span>
                {instrumentSet.notes}
              </div>
            </div>
          )}

          {/* Daftar Komponen Standar */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Package className="h-4 w-4 text-cyan-600" />
                Komponen Isi Standar ({components.length} jenis)
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                Total: {totalExpectedQty} item
              </span>
            </div>

            {components.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                Belum ada komponen terdaftar untuk set ini.
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Kode</th>
                      <th className="px-3 py-2">Nama Instrumen</th>
                      <th className="px-3 py-2 text-right">Qty Standar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {components.map((comp) => (
                      <tr key={comp.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono text-slate-600">
                          {comp.itemCode}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {comp.itemName}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-slate-900">
                          {comp.expectedQty} {comp.unitMeasure}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Riwayat Transaksi Terakhir */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <ClipboardList className="h-4 w-4 text-slate-600" />
              Riwayat Serah-Terima Terakhir ({relatedTransactions.length})
            </div>

            {relatedTransactions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                Belum ada riwayat transaksi untuk set ini.
              </div>
            ) : (
              <div className="space-y-2.5">
                {relatedTransactions.map((trx) => {
                  const fromU = units.find((u) => u.id === trx.fromUnitId);
                  const toU = units.find((u) => u.id === trx.toUnitId);
                  const shortageItems = handoverTransactionItems.filter(
                    (i) => i.transactionId === trx.id && i.discrepancyQty > 0
                  );

                  return (
                    <div
                      key={trx.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-mono font-bold text-slate-800">
                          {trx.transactionNo}
                        </span>
                        <TransactionStatusBadge status={trx.status} />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <TransactionTypeBadge type={trx.transactionType} />
                        <span className="text-slate-600">
                          {fromU?.code ?? '-'} → {toU?.code ?? '-'}
                        </span>
                      </div>
                      <div className="text-slate-500">
                        Serah: <strong>{trx.handedOverBy}</strong> • Terima:{' '}
                        <strong>{trx.receivedBy}</strong>
                      </div>
                      {trx.referenceDocNo && (
                        <div className="text-[11px] text-slate-500">
                          Ref Hard File: <span className="font-mono">{trx.referenceDocNo}</span>
                        </div>
                      )}
                      {shortageItems.length > 0 && (
                        <div className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">
                          <strong>Selisih tercatat:</strong>{' '}
                          {shortageItems
                            .map(
                              (s) =>
                                `${s.itemNameSnapshot} (kurang ${s.discrepancyQty})`
                            )
                            .join(', ')}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 px-5 py-3 text-right">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};