// src/pages/cssd/ReportsPage.tsx

import React, { useMemo, useRef, useState } from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
import { HospitalLogo } from '../../components/cssd/HospitalLogo';
import { useCssdStore } from '../../store/useCssdStore';
import { exportTableToExcel } from '../../utils/cssdExcel';

interface DistributionReportRow {
  no: number;
  trxNo: string;
  dateLabel: string;
  monthKey: string;
  unitId: string;
  unitLabel: string;
  itemName: string;
  itemQty: number;
  pickupTimeLabel: string;
  handoverTimeLabel: string;
  contaminationNo: boolean;
  availabilityYes: boolean;
  returnDateLabel: string;
  returnTimeLabel: string;
  durationLabel: '<24' | '>24' | '-';
  conditionComplete: boolean;
  conditionIncomplete: boolean;
  noteLabel: string;
}

function formatDateDdMm(isoOrDateStr: string | null | undefined): string {
  if (!isoOrDateStr) return '-';
  const d = new Date(isoOrDateStr);
  if (Number.isNaN(d.getTime())) return isoOrDateStr;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}-${mm}-${d.getFullYear()}`;
}

function formatTimeWib(isoStr: string | null | undefined): string {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '-';
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${hh}.${min} WIB`;
}

function formatMonthInd(monthKey: string): string {
  const [year, month] = monthKey.split('-');
  const months: Record<string, string> = {
    '01': 'JANUARI',
    '02': 'FEBRUARI',
    '03': 'MARET',
    '04': 'APRIL',
    '05': 'MEI',
    '06': 'JUNI',
    '07': 'JULI',
    '08': 'AGUSTUS',
    '09': 'SEPTEMBER',
    '10': 'OKTOBER',
    '11': 'NOVEMBER',
    '12': 'DESEMBER',
  };
  return `${months[month] ?? month} ${year}`;
}

export const ReportsPage: React.FC = () => {
  const {
    handoverTransactions,
    handoverTransactionItems,
    units,
    instrumentSets,
  } = useCssdStore();

  const printRef = useRef<HTMLDivElement | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<string>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-11');

  const allRows = useMemo<DistributionReportRow[]>(() => {
    const sortedTrx = [...handoverTransactions]
      .filter((t) => t.status !== 'CANCELLED')
      .sort(
        (a, b) =>
          new Date(a.transactionAt).getTime() -
          new Date(b.transactionAt).getTime()
      );

    const rows: DistributionReportRow[] = [];
    let counter = 1;

    for (const trx of sortedTrx) {
      const unitId =
        trx.transactionType === 'PICKUP_FROM_CSSD'
          ? trx.toUnitId
          : trx.fromUnitId;
      const unitObj = units.find((u) => u.id === unitId);
      const unitLabel = unitObj?.code ?? unitId;

      const trxDate = new Date(trx.transactionAt);
      const monthKey = `${trxDate.getFullYear()}-${String(
        trxDate.getMonth() + 1
      ).padStart(2, '0')}`;

      const items = handoverTransactionItems.filter(
        (i) => i.transactionId === trx.id
      );

      const returnTrx =
        trx.transactionType === 'PICKUP_FROM_CSSD'
          ? handoverTransactions.find(
              (r) =>
                r.transactionType === 'HANDOVER_TO_CSSD' &&
                r.fromUnitId === trx.toUnitId &&
                new Date(r.transactionAt).getTime() >=
                  new Date(trx.transactionAt).getTime() &&
                (r.targetSetId === trx.targetSetId ||
                  handoverTransactionItems.some(
                    (ri) =>
                      ri.transactionId === r.id &&
                      items.some(
                        (pi) =>
                          pi.instrumentSetId &&
                          pi.instrumentSetId === ri.instrumentSetId
                      )
                  ))
            )
          : undefined;

      const setIdsInTrx = Array.from(
        new Set(
          items
            .map((i) => i.instrumentSetId)
            .filter((id): id is string => Boolean(id))
        )
      );

      const hasReturn = Boolean(returnTrx);
      const diffHours = returnTrx
        ? (new Date(returnTrx.transactionAt).getTime() -
            new Date(trx.transactionAt).getTime()) /
          (1000 * 60 * 60)
        : null;

      const durationLabel: '<24' | '>24' | '-' =
        diffHours === null ? '-' : diffHours <= 24 ? '<24' : '>24';

      const isComplete = !trx.hasDiscrepancy;
      const isBmhpOnly =
        setIdsInTrx.length === 0 &&
        items.length > 0 &&
        items.every((i) => i.itemType === 'BMHP');

      if (setIdsInTrx.length > 0) {
        for (const sId of setIdsInTrx) {
          const setObj = instrumentSets.find((s) => s.id === sId);
          const setItems = items.filter((i) => i.instrumentSetId === sId);
          const setShortage = setItems.some((i) => i.discrepancyQty > 0);

          rows.push({
            no: counter++,
            trxNo: trx.transactionNo,
            dateLabel: formatDateDdMm(trx.transactionAt),
            monthKey,
            unitId,
            unitLabel,
            itemName: setObj ? `${setObj.code} — ${setObj.name}` : sId,
            itemQty: 1,
            pickupTimeLabel: formatTimeWib(trx.transactionAt),
            handoverTimeLabel: formatTimeWib(
              trx.cssdApprovedAt ?? trx.transactionAt
            ),
            contaminationNo: true,
            availabilityYes: trx.status !== 'PENDING_CSSD_APPROVAL',
            returnDateLabel: hasReturn
              ? formatDateDdMm(returnTrx?.transactionAt)
              : '-',
            returnTimeLabel: hasReturn
              ? formatTimeWib(returnTrx?.transactionAt)
              : '-',
            durationLabel: hasReturn ? durationLabel : '-',
            conditionComplete: !setShortage && isComplete,
            conditionIncomplete: setShortage || !isComplete,
            noteLabel:
              trx.notes ?? (unitObj?.category === 'OK' ? 'Depo IBS' : ''),
          });
        }
      }

      const nonSetItems = items.filter((i) => !i.instrumentSetId);
      for (const it of nonSetItems) {
        const itemShortage = it.discrepancyQty > 0;
        rows.push({
          no: counter++,
          trxNo: trx.transactionNo,
          dateLabel: formatDateDdMm(trx.transactionAt),
          monthKey,
          unitId,
          unitLabel,
          itemName: it.itemNameSnapshot,
          itemQty: Math.max(1, it.submittedQty),
          pickupTimeLabel: formatTimeWib(trx.transactionAt),
          handoverTimeLabel: formatTimeWib(
            trx.cssdApprovedAt ?? trx.transactionAt
          ),
          contaminationNo: true,
          availabilityYes: trx.status !== 'PENDING_CSSD_APPROVAL',
          returnDateLabel: isBmhpOnly
            ? '-'
            : hasReturn
              ? formatDateDdMm(returnTrx?.transactionAt)
              : '-',
          returnTimeLabel: isBmhpOnly
            ? '-'
            : hasReturn
              ? formatTimeWib(returnTrx?.transactionAt)
              : '-',
          durationLabel: isBmhpOnly ? '-' : hasReturn ? durationLabel : '-',
          conditionComplete: !itemShortage,
          conditionIncomplete: itemShortage,
          noteLabel: it.notes ?? trx.notes ?? '',
        });
      }
    }

    return rows;
  }, [handoverTransactions, handoverTransactionItems, units, instrumentSets]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>(['2026-11']);
    for (const r of allRows) {
      set.add(r.monthKey);
    }
    return Array.from(set).sort().reverse();
  }, [allRows]);

  const filteredRows = useMemo(() => {
    return allRows
      .filter((r) => {
        if (selectedMonth !== 'ALL' && r.monthKey !== selectedMonth) {
          return false;
        }
        if (selectedUnitId !== 'ALL' && r.unitId !== selectedUnitId) {
          return false;
        }
        return true;
      })
      .map((r, idx) => ({ ...r, no: idx + 1 }));
  }, [allRows, selectedMonth, selectedUnitId]);

  const kpiSummary = useMemo(() => {
    const total = filteredRows.length;
    if (total === 0) {
      return {
        total: 0,
        completePct: 0,
        availablePct: 0,
        noContamPct: 0,
        under24Pct: 0,
        incompleteCount: 0,
      };
    }

    const completeCount = filteredRows.filter((r) => r.conditionComplete).length;
    const availableCount = filteredRows.filter((r) => r.availabilityYes).length;
    const noContamCount = filteredRows.filter((r) => r.contaminationNo).length;

    const returnedRows = filteredRows.filter((r) => r.durationLabel !== '-');
    const under24Count = returnedRows.filter(
      (r) => r.durationLabel === '<24'
    ).length;

    return {
      total,
      completePct: Math.round((completeCount / total) * 100),
      availablePct: Math.round((availableCount / total) * 100),
      noContamPct: Math.round((noContamCount / total) * 100),
      under24Pct:
        returnedRows.length > 0
          ? Math.round((under24Count / returnedRows.length) * 100)
          : 100,
      incompleteCount: filteredRows.filter((r) => r.conditionIncomplete)
        .length,
    };
  }, [filteredRows]);

  const handleExportExcel = () => {
    exportTableToExcel(
      `Laporan_Harian_Distribusi_CSSD_${selectedMonth}.xlsx`,
      'Laporan_CSSD',
      [
        'No',
        'No Transaksi',
        'Tanggal',
        'Instalasi Pengambil',
        'Nama Alat',
        'Jumlah Item',
        'Indikator 3 - Jam Pengambilan',
        'Indikator 3 - Jam Penyerahan',
        'Indikator 7 - Bebas Kontaminasi',
        'Indikator 2 - Ketersediaan Ada',
        'Tanggal Penyerahan',
        'Jam Penyerahan',
        'Indikator 8 - Durasi Jam',
        'Indikator 1 - Lengkap',
        'Indikator 1 - Tidak Lengkap',
        'Keterangan',
      ],
      filteredRows.map((r) => [
        r.no,
        r.trxNo,
        r.dateLabel,
        r.unitLabel,
        r.itemName,
        r.itemQty,
        r.pickupTimeLabel,
        r.handoverTimeLabel,
        r.contaminationNo ? 'Ya' : 'Tidak',
        r.availabilityYes ? 'Ya' : 'Tidak',
        r.returnDateLabel,
        r.returnTimeLabel,
        r.durationLabel,
        r.conditionComplete ? 'Ya' : 'Tidak',
        r.conditionIncomplete ? 'Ya' : 'Tidak',
        r.noteLabel,
      ])
    );
  };

  const handlePrintReport = () => {
    if (!printRef.current) return;
    const printWindow = window.open('', '_blank', 'width=1100,height=750');
    if (!printWindow) return;

    printWindow.document.write(`
      <!doctype html>
      <html lang="id">
        <head>
          <meta charset="UTF-8" />
          <title>Laporan Harian Distribusi CSSD</title>
          <style>
            * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; }
            body { margin: 14px; color: #000; font-size: 9.5px; }
            .report-kop { display: flex; align-items: center; justify-content: space-between; gap: 12px; border-bottom: 2px solid #0F2C69; padding-bottom: 8px; margin-bottom: 10px; }
            .report-kop img { width: 44px !important; height: 44px !important; max-width: 44px !important; max-height: 44px !important; object-fit: contain; }
            .report-title { text-align: center; flex: 1; font-weight: bold; line-height: 1.3; color: #0F2C69; }
            .report-title h2 { margin: 0; font-size: 13px; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #1e293b; padding: 3px 4px; vertical-align: middle; }
            th { background: #e8eef8; text-align: center; font-weight: bold; color: #0F2C69; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .center { text-align: center; }
            @media print {
              @page { size: landscape; margin: 8mm; }
            }
          </style>
        </head>
        <body>
          ${printRef.current.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  const monthTitle =
    selectedMonth === 'ALL' ? 'SEMUA BULAN' : formatMonthInd(selectedMonth);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Bulan Laporan
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800"
            >
              <option value="ALL">Semua Bulan</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthInd(m)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Instalasi / Unit
            </label>
            <select
              value={selectedUnitId}
              onChange={(e) => setSelectedUnitId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800"
            >
              <option value="ALL">Semua Instalasi</option>
              {units
                .filter((u) => u.category !== 'CSSD')
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.code} — {u.name}
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-2 text-xs font-semibold text-[#1E6B43] hover:bg-emerald-100"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#2E8B57]" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={handlePrintReport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2C69] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173E8F]"
          >
            <Printer className="h-4 w-4" />
            Cetak / Simpan PDF
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 border-t-4 border-t-[#2E8B57] bg-white p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">
            Indikator 1 • Kelengkapan
          </div>
          <div className="mt-1 text-xl font-bold text-[#2E8B57]">
            {kpiSummary.completePct}%
          </div>
          <div className="text-[10px] text-slate-500">
            {kpiSummary.incompleteCount} baris tidak lengkap
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 border-t-4 border-t-[#1D6FD8] bg-white p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">
            Indikator 2 • Ketersediaan
          </div>
          <div className="mt-1 text-xl font-bold text-[#1D6FD8]">
            {kpiSummary.availablePct}%
          </div>
          <div className="text-[10px] text-slate-500">
            Alat steril tersedia saat diminta
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 border-t-4 border-t-[#0F2C69] bg-white p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">
            Indikator 3 • Waktu Layanan
          </div>
          <div className="mt-1 text-xl font-bold text-[#0F2C69]">
            {kpiSummary.total}
          </div>
          <div className="text-[10px] text-slate-500">
            Tercatat jam ambil &amp; serah
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 border-t-4 border-t-teal-600 bg-white p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">
            Indikator 7 • Bebas Kontaminasi
          </div>
          <div className="mt-1 text-xl font-bold text-teal-700">
            {kpiSummary.noContamPct}%
          </div>
          <div className="text-[10px] text-slate-500">
            Kontaminasi: Tidak ada
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 border-t-4 border-t-blue-800 bg-white p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">
            Indikator 8 • Retur &lt; 24 Jam
          </div>
          <div className="mt-1 text-xl font-bold text-blue-900">
            {kpiSummary.under24Pct}%
          </div>
          <div className="text-[10px] text-slate-500">
            Durasi pengembalian alat
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div ref={printRef} className="space-y-3">
          <div className="report-kop flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#0F2C69] pb-3">
            <HospitalLogo size="lg" />
            <div className="report-title flex-1 text-center font-bold leading-snug text-[#0F2C69]">
              <h2 className="text-sm font-extrabold uppercase">
                LAPORAN HARIAN DISTRIBUSI &amp; INDIKATOR MUTU CSSD
              </h2>
              <div className="text-xs">
                INSTALASI CSSD — RSU DJUANSIH MAJALENGKA
              </div>
            </div>
            <div className="text-right text-[11px] text-slate-700">
              <div>
                <strong>BULAN :</strong> {monthTitle}
              </div>
              <div>Total Baris: {filteredRows.length}</div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-800 text-[11px]">
              <thead>
                <tr className="bg-[#E8EEF8] text-[#0F2C69]">
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1">
                    No
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1">
                    Tgl
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1">
                    Instalasi Pengambil
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1">
                    Nama Alat
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1">
                    Jumlah Item
                  </th>
                  <th colSpan={2} className="border border-slate-800 px-2 py-1">
                    Indikator 3
                  </th>
                  <th colSpan={2} className="border border-slate-800 px-2 py-1">
                    Indikator 7
                  </th>
                  <th colSpan={2} className="border border-slate-800 px-2 py-1">
                    Indikator 2
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1">
                    Tanggal Penyerahan
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1">
                    Jam Penyerahan
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1">
                    Indikator 8 Durasi Waktu
                  </th>
                  <th colSpan={2} className="border border-slate-800 px-2 py-1">
                    Indikator 1 Kondisi
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1">
                    Keterangan
                  </th>
                </tr>
                <tr className="bg-[#E8EEF8] text-[#0F2C69]">
                  <th rowSpan={2} className="border border-slate-800 px-1.5 py-1">
                    Jam Pengambilan
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-1.5 py-1">
                    Jam Penyerahan
                  </th>
                  <th colSpan={2} className="border border-slate-800 px-1.5 py-0.5">
                    Kontaminasi
                  </th>
                  <th colSpan={2} className="border border-slate-800 px-1.5 py-0.5">
                    Ketersediaan
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-1.5 py-1">
                    Lengkap
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-1.5 py-1">
                    Tidak Lengkap
                  </th>
                </tr>
                <tr className="bg-blue-50/70 text-slate-900">
                  <th className="border border-slate-800 px-1.5 py-0.5">Ya</th>
                  <th className="border border-slate-800 px-1.5 py-0.5">Tidak</th>
                  <th className="border border-slate-800 px-1.5 py-0.5">Ada</th>
                  <th className="border border-slate-800 px-1.5 py-0.5">Tidak</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={17}
                      className="border border-slate-800 px-4 py-8 text-center text-slate-400"
                    >
                      Belum ada data transaksi pada periode/instalasi yang
                      dipilih.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => (
                    <tr
                      key={`${row.trxNo}-${row.no}-${row.itemName}`}
                      className="hover:bg-blue-50/30"
                    >
                      <td className="center border border-slate-800 px-2 py-1.5 text-center font-semibold">
                        {row.no}
                      </td>
                      <td className="center border border-slate-800 px-2 py-1.5 text-center whitespace-nowrap">
                        {row.dateLabel}
                      </td>
                      <td className="center border border-slate-800 px-2 py-1.5 text-center font-semibold">
                        {row.unitLabel}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 font-medium text-slate-900">
                        {row.itemName}
                      </td>
                      <td className="center border border-slate-800 px-2 py-1.5 text-center font-bold">
                        {row.itemQty}
                      </td>
                      <td className="center border border-slate-800 px-1.5 py-1.5 text-center whitespace-nowrap">
                        {row.pickupTimeLabel}
                      </td>
                      <td className="center border border-slate-800 px-1.5 py-1.5 text-center whitespace-nowrap">
                        {row.handoverTimeLabel}
                      </td>
                      <td className="center border border-slate-800 px-1.5 py-1.5 text-center" />
                      <td className="center border border-slate-800 px-1.5 py-1.5 text-center font-bold text-[#2E8B57]">
                        {row.contaminationNo ? '✓' : ''}
                      </td>
                      <td className="center border border-slate-800 px-1.5 py-1.5 text-center font-bold text-[#1D6FD8]">
                        {row.availabilityYes ? '✓' : ''}
                      </td>
                      <td className="center border border-slate-800 px-1.5 py-1.5 text-center">
                        {!row.availabilityYes ? '✓' : ''}
                      </td>
                      <td className="center border border-slate-800 px-2 py-1.5 text-center whitespace-nowrap">
                        {row.returnDateLabel}
                      </td>
                      <td className="center border border-slate-800 px-2 py-1.5 text-center whitespace-nowrap">
                        {row.returnTimeLabel}
                      </td>
                      <td className="center border border-slate-800 px-1.5 py-1.5 text-center font-semibold">
                        {row.durationLabel}
                      </td>
                      <td className="center border border-slate-800 px-1.5 py-1.5 text-center font-bold text-[#2E8B57]">
                        {row.conditionComplete ? '✓' : ''}
                      </td>
                      <td className="center border border-slate-800 px-1.5 py-1.5 text-center font-bold text-rose-700">
                        {row.conditionIncomplete ? '✓' : ''}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-slate-700">
                        {row.noteLabel}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};