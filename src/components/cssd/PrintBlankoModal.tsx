// src/components/cssd/PrintBlankoModal.tsx

import React, { useRef } from 'react';
import { Printer, X } from 'lucide-react';
import { useCssdStore } from '../../store/useCssdStore';
import type { HandoverFormCategory } from '../../types/cssd';

interface PrintBlankoModalProps {
  transactionId: string | null;
  onClose: () => void;
}

export const PrintBlankoModal: React.FC<PrintBlankoModalProps> = ({
  transactionId,
  onClose,
}) => {
  const {
    handoverTransactions,
    handoverTransactionItems,
    units,
    instrumentSets,
  } = useCssdStore();

  const printAreaRef = useRef<HTMLDivElement | null>(null);

  if (!transactionId) return null;

  const trx = handoverTransactions.find((t) => t.id === transactionId);
  if (!trx) return null;

  const items = handoverTransactionItems.filter(
    (i) => i.transactionId === trx.id
  );
  const fromUnit = units.find((u) => u.id === trx.fromUnitId);
  const toUnit = units.find((u) => u.id === trx.toUnitId);

  // Fallback ke instrumentSetId dari item jika targetSetId belum terisi (misal data dummy lama)
  const resolvedSetId =
    trx.targetSetId ??
    items.find((i) => i.instrumentSetId)?.instrumentSetId ??
    null;

  const targetSet = resolvedSetId
    ? instrumentSets.find((s) => s.id === resolvedSetId)
    : null;

  const setComponentItems = items.filter((i) => i.itemType === 'SET_COMPONENT');
  const shortageItems = items.filter((i) => i.discrepancyQty > 0);
  const isIncomplete = shortageItems.length > 0;

  // Deteksi otomatis jenis blanko berdasarkan unit & kepemilikan set
  const resolveFormCategory = (): HandoverFormCategory => {
    if (
      trx.formCategory === 'UNIT_OWNED' ||
      targetSet?.ownershipType === 'UNIT'
    ) {
      return 'UNIT_OWNED';
    }
    if (
      trx.transactionType === 'PICKUP_FROM_CSSD' &&
      (trx.formCategory === 'STERILE_IBS' || toUnit?.category === 'OK')
    ) {
      return 'STERILE_IBS';
    }
    if (trx.formCategory) return trx.formCategory;
    return trx.transactionType === 'HANDOVER_TO_CSSD'
      ? 'DIRTY_GENERAL'
      : 'STERILE_GENERAL';
  };

  const formCategory = resolveFormCategory();
  const isDirtyForm =
    formCategory === 'DIRTY_GENERAL' || formCategory === 'UNIT_OWNED';
  const isUnitOwnedForm = formCategory === 'UNIT_OWNED';
  const isIbsForm = formCategory === 'STERILE_IBS';

  const trxDate = new Date(trx.transactionAt);
  const dateStr = trxDate.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeStr = trxDate.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });

  // Ekstrak ringkasan tambahan BMHP (Kasa, Deper, Kapas, Linen)
  const bmhpItems = items.filter((i) => i.itemType === 'BMHP');
  const sumBmhpByKeyword = (keyword: string) =>
    bmhpItems
      .filter((i) => i.itemNameSnapshot.toLowerCase().includes(keyword))
      .reduce((sum, i) => sum + i.submittedQty, 0);

  const kasaRuanganQty = sumBmhpByKeyword('kasa');
  const deperQty = sumBmhpByKeyword('deper');
  const kapasQty = sumBmhpByKeyword('kapas');
  const linenQty = sumBmhpByKeyword('linen') + sumBmhpByKeyword('duk');

  const method = trx.sterilizationMethod ?? 'STEAM';
  const isPouches = trx.packagingType === 'POUCHES';
  const isWrapping = trx.packagingType === 'WRAPPING';

  const sectionTitle = isIbsForm
    ? 'PENGAMBILAN ALAT STERIL IBS'
    : isDirtyForm
      ? 'PENYERAHAN ALAT KOTOR'
      : 'PENGAMBILAN ALAT STERIL';

  const handlePrint = () => {
    if (!printAreaRef.current) return;
    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printWindow) return;

    printWindow.document.write(`
      <!doctype html>
      <html lang="id">
        <head>
          <meta charset="UTF-8" />
          <title>Cetak Blanko CSSD - ${trx.transactionNo}</title>
          <style>
            * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; }
            body { margin: 20px; color: #000; font-size: 11px; }
            .kop { text-align: center; font-weight: bold; line-height: 1.35; margin-bottom: 10px; }
            .kop-title { font-size: 13px; }
            .meta-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; font-size: 11px; }
            .checkbox-row { display: flex; gap: 14px; align-items: center; }
            .box { display: inline-block; width: 13px; height: 13px; border: 1px solid #000; text-align: center; line-height: 11px; font-size: 10px; font-weight: bold; margin-right: 4px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
            th, td { border: 1px solid #000; padding: 4px 6px; vertical-align: top; }
            th { text-align: center; font-weight: bold; background: #f8fafc; }
            .bar-header { background: #a3a3a3 !important; color: #000; text-align: center; font-weight: bold; letter-spacing: 0.5px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .center { text-align: center; }
            .bold { font-weight: bold; }
            .shortage { color: #b91c1c; font-weight: bold; }
            .sig-grid { display: flex; justify-content: space-between; margin-top: 12px; margin-bottom: 14px; }
            .sig-box { width: 45%; text-align: center; }
            .sig-space { height: 48px; }
            .notes { font-size: 10px; line-height: 1.4; margin-top: 6px; }
            @media print {
              body { margin: 10mm; }
            }
          </style>
        </head>
        <body>
          ${printAreaRef.current.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl">
        {/* Header Modal */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <div className="text-sm font-bold text-slate-900">
              Preview Cetak Blanko CSSD ({trx.transactionNo})
            </div>
            <div className="text-xs text-slate-500">
              Format RSU Djuansih Majalengka —{' '}
              <strong>
                {isIbsForm
                  ? 'Khusus IBS'
                  : isUnitOwnedForm
                    ? 'Alat Milik Unit'
                    : isDirtyForm
                      ? 'Penyerahan Alat Kotor Umum'
                      : 'Pengambilan Alat Steril Umum'}
              </strong>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Printer className="h-4 w-4" />
              Cetak / Simpan PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Tutup preview cetak"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Area Preview Blanko */}
        <div className="flex-1 overflow-y-auto bg-slate-100 p-5">
          <div
            ref={printAreaRef}
            className="mx-auto max-w-3xl rounded border border-slate-300 bg-white p-6 text-[11px] text-black shadow-sm"
          >
            {/* KOP FORMULIR */}
            <div className="kop mb-3 text-center font-bold leading-snug">
              <div className="kop-title text-xs">
                FORMULIR STERILISASI DAN DTT PERALATAN KESEHATAN
              </div>
              <div>INSTALASI CSSD</div>
              <div>RUMAH SAKIT UMUM DJUANSIH MAJALENGKA</div>
            </div>

            {/* BARIS INSTALASI & METODE */}
            <div className="meta-top mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div>
                <strong>
                  {isDirtyForm
                    ? 'Instalasi Penyerahan :'
                    : 'Instalasi Pengambilan :'}
                </strong>{' '}
                {isUnitOwnedForm
                  ? `${fromUnit?.code ?? 'Rajal / VK / PERINA / ICU'} (${fromUnit?.name ?? ''})`
                  : isDirtyForm
                    ? `${fromUnit?.code ?? '-'} — ${fromUnit?.name ?? '-'}`
                    : `${toUnit?.code ?? '-'} — ${toUnit?.name ?? '-'}`}
              </div>
              <div className="checkbox-row flex items-center gap-3">
                <span>
                  <span className="box inline-block h-3.5 w-3.5 border border-black text-center text-[10px] font-bold leading-3">
                    {method === 'STEAM' ? '✓' : '\u00A0'}
                  </span>{' '}
                  Steam
                </span>
                <span>
                  <span className="box inline-block h-3.5 w-3.5 border border-black text-center text-[10px] font-bold leading-3">
                    {method === 'GAS_PLASMA' ? '✓' : '\u00A0'}
                  </span>{' '}
                  Gas Plasma
                </span>
                <span>
                  <span className="box inline-block h-3.5 w-3.5 border border-black text-center text-[10px] font-bold leading-3">
                    {method === 'DTT' ? '✓' : '\u00A0'}
                  </span>{' '}
                  Disinfektan Tingkat Tinggi (DTT)
                </span>
              </div>
            </div>

            {/* TABEL HEADER IDENTITAS */}
            <table className="mb-2 w-full border-collapse border border-black">
              <tbody>
                <tr>
                  <td
                    colSpan={2}
                    className="bar-header border border-black bg-neutral-400 py-1 text-center font-bold"
                  >
                    {sectionTitle}
                  </td>
                </tr>
                <tr>
                  <td className="w-1/2 border border-black px-2 py-1">
                    <strong>Tanggal :</strong> {dateStr}
                  </td>
                  <td className="w-1/2 border border-black px-2 py-1">
                    <strong>
                      {isDirtyForm ? 'Jam Penyerahan :' : 'Jam Pengambilan :'}
                    </strong>{' '}
                    {timeStr} WIB
                  </td>
                </tr>
                <tr>
                  <td className="border border-black px-2 py-1">
                    <strong>
                      {isDirtyForm ? 'Nama Penyerah :' : 'Nama Pengambil :'}
                    </strong>{' '}
                    {isDirtyForm ? trx.handedOverBy : trx.receivedBy}
                  </td>
                  <td className="border border-black px-2 py-1">
                    <strong>Petugas CSSD :</strong>{' '}
                    {isDirtyForm ? trx.receivedBy : trx.handedOverBy}{' '}
                    {trx.cssdShift ? `(Shift ${trx.cssdShift})` : ''}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* TABEL ITEM & PERMINTAAN KEMASAN */}
            <table className="mb-2 w-full border-collapse border border-black">
              <thead>
                <tr>
                  {isIbsForm && (
                    <th
                      rowSpan={4}
                      className="w-8 border border-black px-1 py-1 text-center"
                    >
                      No
                    </th>
                  )}
                  <th
                    rowSpan={4}
                    className="border border-black px-2 py-1 text-center"
                  >
                    Nama Set
                  </th>
                  <th
                    rowSpan={4}
                    className="w-14 border border-black px-1 py-1 text-center"
                  >
                    Jml Set
                  </th>
                  <th
                    colSpan={6}
                    className="border border-black px-1 py-1 text-center"
                  >
                    Permintaan Kemasan
                  </th>
                </tr>
                <tr>
                  <th
                    colSpan={2}
                    className="border border-black px-1 py-1 text-center"
                  >
                    Jenis
                  </th>
                  <th
                    colSpan={4}
                    className="border border-black px-1 py-1 text-center"
                  >
                    Tambahan Kemasan
                  </th>
                </tr>
                <tr>
                  <th
                    rowSpan={2}
                    className="w-14 border border-black px-1 py-1 text-center"
                  >
                    Pouches
                  </th>
                  <th
                    rowSpan={2}
                    className="w-14 border border-black px-1 py-1 text-center"
                  >
                    Wrapping
                  </th>
                  <th
                    colSpan={2}
                    className="border border-black px-1 py-1 text-center"
                  >
                    Kasa @ 10 Lbr
                  </th>
                  <th
                    rowSpan={2}
                    className="w-12 border border-black px-1 py-1 text-center"
                  >
                    Kapas
                  </th>
                  <th
                    rowSpan={2}
                    className="w-12 border border-black px-1 py-1 text-center"
                  >
                    Linen
                  </th>
                </tr>
                <tr>
                  <th className="w-14 border border-black px-1 py-1 text-center">
                    Ruangan
                  </th>
                  <th className="w-14 border border-black px-1 py-1 text-center">
                    Deper
                  </th>
                </tr>
              </thead>
              <tbody>
                {/* KHUSUS FORMAT IBS: KELOMPOK A (ANESTESI) & B (INSTRUMENT IBS) */}
                {isIbsForm && (
                  <>
                    <tr>
                      <td className="border border-black px-1 py-1 text-center font-bold">
                        A.
                      </td>
                      <td className="border border-black px-2 py-1 font-bold">
                        Anestesi
                      </td>
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                    </tr>
                    {[
                      'Duk Anestesi',
                      'Laringoskop',
                      'Magil Tang',
                      '',
                      '',
                    ].map((anestName, idx) => (
                      <tr key={`anest-${idx}`}>
                        <td className="border border-black px-1 py-1 text-center">
                          {idx + 1}.
                        </td>
                        <td className="border border-black px-2 py-1">
                          {anestName || '\u00A0'}
                        </td>
                        <td className="border border-black" />
                        <td className="border border-black" />
                        <td className="border border-black" />
                        <td className="border border-black" />
                        <td className="border border-black" />
                        <td className="border border-black" />
                        <td className="border border-black" />
                      </tr>
                    ))}
                    <tr>
                      <td className="border border-black px-1 py-1 text-center font-bold">
                        B.
                      </td>
                      <td className="border border-black px-2 py-1 font-bold">
                        Instrument IBS
                      </td>
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                    </tr>
                  </>
                )}

                {targetSet && (
                  <tr>
                    {isIbsForm && (
                      <td className="border border-black px-1 py-1 text-center">
                        1.
                      </td>
                    )}
                    <td className="border border-black px-2 py-1">
                      <div className="font-bold">
                        {targetSet.code} — {targetSet.name}
                      </div>
                      <div className="mt-0.5 text-[10px]">
                        Komponen:{' '}
                        {setComponentItems
                          .map((i) =>
                            i.discrepancyQty > 0
                              ? `${i.itemNameSnapshot} (${i.submittedQty}/${i.expectedQty} — KURANG ${i.discrepancyQty})`
                              : `${i.itemNameSnapshot} (${i.submittedQty}/${i.expectedQty})`
                          )
                          .join(', ')}
                      </div>
                      {shortageItems.length > 0 && (
                        <div className="shortage mt-1 text-[10px] font-bold text-red-700">
                          * SELISIH:{' '}
                          {shortageItems
                            .map(
                              (s) =>
                                `${s.itemNameSnapshot} kurang ${s.discrepancyQty}`
                            )
                            .join('; ')}
                        </div>
                      )}
                    </td>
                    <td className="border border-black px-1 py-1 text-center font-bold">
                      1
                    </td>
                    <td className="border border-black px-1 py-1 text-center">
                      {isPouches ? '✓' : ''}
                    </td>
                    <td className="border border-black px-1 py-1 text-center">
                      {isWrapping ? '✓' : ''}
                    </td>
                    <td className="border border-black px-1 py-1 text-center">
                      {kasaRuanganQty > 0 ? kasaRuanganQty : ''}
                    </td>
                    <td className="border border-black px-1 py-1 text-center">
                      {deperQty > 0 ? deperQty : ''}
                    </td>
                    <td className="border border-black px-1 py-1 text-center">
                      {kapasQty > 0 ? kapasQty : ''}
                    </td>
                    <td className="border border-black px-1 py-1 text-center">
                      {linenQty > 0 ? linenQty : ''}
                    </td>
                  </tr>
                )}

                {!targetSet &&
                  bmhpItems.map((b, idx) => (
                    <tr key={b.id}>
                      {isIbsForm && (
                        <td className="border border-black px-1 py-1 text-center">
                          {idx + 1}.
                        </td>
                      )}
                      <td className="border border-black px-2 py-1">
                        {b.itemNameSnapshot}
                      </td>
                      <td className="border border-black px-1 py-1 text-center">
                        {b.submittedQty}
                      </td>
                      <td className="border border-black px-1 py-1 text-center">
                        {isPouches ? '✓' : ''}
                      </td>
                      <td className="border border-black px-1 py-1 text-center">
                        {isWrapping ? '✓' : ''}
                      </td>
                      <td className="border border-black px-1 py-1 text-center" />
                      <td className="border border-black px-1 py-1 text-center" />
                      <td className="border border-black px-1 py-1 text-center" />
                      <td className="border border-black px-1 py-1 text-center" />
                    </tr>
                  ))}

                {/* Baris Jumlah */}
                <tr className="font-bold">
                  <td
                    colSpan={isIbsForm ? 2 : 1}
                    className="border border-black px-2 py-1"
                  >
                    JUMLAH
                  </td>
                  <td className="border border-black px-1 py-1 text-center">
                    {targetSet ? 1 : bmhpItems.length}
                  </td>
                  <td className="border border-black px-1 py-1 text-center">
                    {isPouches ? '1' : '-'}
                  </td>
                  <td className="border border-black px-1 py-1 text-center">
                    {isWrapping ? '1' : '-'}
                  </td>
                  <td className="border border-black px-1 py-1 text-center">
                    {kasaRuanganQty || '-'}
                  </td>
                  <td className="border border-black px-1 py-1 text-center">
                    {deperQty || '-'}
                  </td>
                  <td className="border border-black px-1 py-1 text-center">
                    {kapasQty || '-'}
                  </td>
                  <td className="border border-black px-1 py-1 text-center">
                    {linenQty || '-'}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* AREA TANDA TANGAN */}
            <div className="sig-grid my-3 flex justify-between text-center">
              <div className="sig-box w-2/5">
                <div className="font-bold">
                  {isDirtyForm
                    ? 'Tanda Tangan Penyerah :'
                    : 'Tanda Tangan Pengambil :'}
                </div>
                <div className="sig-space h-12" />
                <div>
                  ({isDirtyForm ? trx.handedOverBy : trx.receivedBy})
                </div>
              </div>
              <div className="sig-box w-2/5">
                <div className="font-bold">
                  Petugas CSSD / Pagi / Sore :
                </div>
                <div className="sig-space h-12" />
                <div>
                  ({isDirtyForm ? trx.receivedBy : trx.handedOverBy})
                </div>
              </div>
            </div>

            {/* BLOK KHUSUS FORM 2: PENGAMBILAN SET STERIL (ALAT MILIK UNIT) */}
            {isUnitOwnedForm && (
              <table className="mt-4 w-full border-collapse border border-black">
                <tbody>
                  <tr>
                    <td
                      colSpan={3}
                      className="bar-header border border-black bg-neutral-400 py-1 text-center font-bold"
                    >
                      PENGAMBILAN SET STERIL
                    </td>
                  </tr>
                  <tr>
                    <td className="w-32 border border-black px-2 py-1 font-bold">
                      TANGGAL, JAM :
                    </td>
                    <td colSpan={2} className="border border-black px-2 py-1">
                      {trx.unitApprovedAt
                        ? new Date(trx.unitApprovedAt).toLocaleString('id-ID')
                        : ''}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-black px-2 py-1 font-bold">
                      NAMA PENYERAH :
                    </td>
                    <td colSpan={2} className="border border-black px-2 py-1">
                      {trx.cssdApprovedBy ?? ''}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-black px-2 py-1 font-bold">
                      KELENGKAPAN :
                    </td>
                    <td className="border border-black px-2 py-1 text-center font-bold">
                      {!isIncomplete ? '[ ✓ ] LENGKAP' : '[   ] LENGKAP'}
                    </td>
                    <td className="border border-black px-2 py-1 text-center font-bold">
                      {isIncomplete
                        ? '[ ✓ ] TIDAK LENGKAP'
                        : '[   ] TIDAK LENGKAP'}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-black px-2 py-3 font-bold">
                      TTD :
                    </td>
                    <td colSpan={2} className="border border-black px-2 py-3" />
                  </tr>
                </tbody>
              </table>
            )}

            {/* CATATAN STANDAR BLANKO (FORM 1 & FORM 3) */}
            {!isUnitOwnedForm && !isIbsForm && (
              <div className="notes mt-3 text-[10px] leading-relaxed">
                <strong>CATATAN :</strong>
                <div>
                  1. PERALATAN STERIL / DTT HARUS DISERTAI FORMULIR.
                </div>
                <div>
                  2. INSTRUMEN TIDAK LAYAK (BERKARAT / SULIT UNTUK DIBERSIHKAN)
                  TIDAK DAPAT DISTERILKAN.
                </div>
                <div>3. FORMULIR HARUS DIISI LENGKAP.</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};