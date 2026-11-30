// src/utils/cssdExcel.ts

import * as XLSX from 'xlsx';
import type {
  BmhpItem,
  InstrumentSet,
  InstrumentSetStatus,
  SetComponent,
  SetOwnershipType,
  SingleInstrument,
  Unit,
  UnitCategory,
  User,
  UserRole,
} from '../types/cssd';

export interface InstrumentSetExcelImportRow {
  setCode: string;
  setName: string;
  setCategory: string;
  ownershipType: SetOwnershipType;
  ownerUnitCode: string;
  currentUnitCode: string;
  status: InstrumentSetStatus;
  sterileExpiredAt: string | null;
  componentItemCode: string;
  componentItemName: string;
  expectedQty: number;
  unitMeasure: string;
}

export interface BmhpExcelImportRow {
  code: string;
  name: string;
  category: string;
  unitMeasure: string;
  currentStock: number;
  minStock: number;
  currentUnitCode: string;
  sterileExpiredAt: string | null;
}

export interface SingleInstrumentExcelImportRow {
  code: string;
  name: string;
  brand: string;
  category: string;
  unitMeasure: string;
  sterileStock: number;
  minStock: number;
  sterileExpiredAt: string | null;
  notes: string;
}

export interface UnitExcelImportRow {
  code: string;
  name: string;
  category: UnitCategory;
  isActive: boolean;
}

export interface UserExcelImportRow {
  username: string;
  fullName: string;
  role: UserRole;
  unitCode: string;
  password?: string;
  isActive: boolean;
}

const VALID_SET_STATUSES = new Set<InstrumentSetStatus>([
  'STERILE',
  'IN_USE',
  'DIRTY',
  'IN_PROCESSING',
  'INCOMPLETE',
  'EXPIRED',
  'MAINTENANCE',
]);

const VALID_UNIT_CATEGORIES = new Set<UnitCategory>([
  'CSSD',
  'OK',
  'IGD',
  'POLI',
  'RANAP',
  'ICU',
  'LAINNYA',
]);

const VALID_USER_ROLES = new Set<UserRole>(['ADMIN', 'CSSD', 'UNIT']);

function parseExcelBool(raw: unknown, fallback = true): boolean {
  if (typeof raw === 'boolean') return raw;
  const v = String(raw ?? '').trim().toLowerCase();
  if (v === 'false' || v === '0' || v === 'no' || v === 'tidak' || v === 'nonaktif') {
    return false;
  }
  if (v === 'true' || v === '1' || v === 'yes' || v === 'ya' || v === 'aktif') {
    return true;
  }
  return fallback;
}

function normalizeExcelDate(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === '') return null;

  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const yyyy = String(parsed.y).padStart(4, '0');
      const mm = String(parsed.m).padStart(2, '0');
      const dd = String(parsed.d).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    }
    return null;
  }

  const text = String(raw).trim();
  if (!text || text === '-') return null;

  const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  const idMatch = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (idMatch) {
    const dd = idMatch[1].padStart(2, '0');
    const mm = idMatch[2].padStart(2, '0');
    const yyyy = idMatch[3];
    return `${yyyy}-${mm}-${dd}`;
  }

  return null;
}

function buildUnitRefSheet(units: Unit[]): XLSX.WorkSheet {
  const rows = units.map((u) => ({
    Kode_Unit: u.code,
    Nama_Unit: u.name,
    Kategori: u.category,
    Status: u.isActive ? 'AKTIF' : 'NONAKTIF',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 15 }, { wch: 32 }, { wch: 14 }, { wch: 12 }];
  return ws;
}

// ============================================================================
// 1. MASTER SET, KEPEMILIKAN & KOMPONEN (EXCEL)
// ============================================================================

export function downloadInstrumentSetExcelTemplate(units: Unit[]): void {
  const sampleUnitCode =
    units.find((u) => u.category !== 'CSSD')?.code || 'IGD';

  const templateRows = [
    {
      setCode: 'SET-BDH-01',
      setName: 'Set Bedah Minor #01',
      setCategory: 'Bedah Umum',
      ownershipType: 'CSSD',
      ownerUnitCode: '',
      currentUnitCode: 'CSSD',
      status: 'STERILE',
      sterileExpiredAt: '2026-12-31',
      componentItemCode: 'INS-001',
      componentItemName: 'Gunting Jaringan Lurus',
      expectedQty: 2,
      unitMeasure: 'Pcs',
    },
    {
      setCode: 'SET-BDH-01',
      setName: 'Set Bedah Minor #01',
      setCategory: 'Bedah Umum',
      ownershipType: 'CSSD',
      ownerUnitCode: '',
      currentUnitCode: 'CSSD',
      status: 'STERILE',
      sterileExpiredAt: '2026-12-31',
      componentItemCode: 'INS-002',
      componentItemName: 'Pinset Anatomis',
      expectedQty: 2,
      unitMeasure: 'Pcs',
    },
    {
      setCode: `SET-${sampleUnitCode}-01`,
      setName: `Set Hecting Milik ${sampleUnitCode}`,
      setCategory: 'Gawat Darurat',
      ownershipType: 'UNIT',
      ownerUnitCode: sampleUnitCode,
      currentUnitCode: sampleUnitCode,
      status: 'STERILE',
      sterileExpiredAt: '2026-12-31',
      componentItemCode: 'INS-010',
      componentItemName: 'Nald Voeder',
      expectedQty: 1,
      unitMeasure: 'Pcs',
    },
  ];

  const wb = XLSX.utils.book_new();
  const wsMain = XLSX.utils.json_to_sheet(templateRows);
  wsMain['!cols'] = [
    { wch: 16 },
    { wch: 28 },
    { wch: 18 },
    { wch: 15 },
    { wch: 15 },
    { wch: 16 },
    { wch: 14 },
    { wch: 16 },
    { wch: 18 },
    { wch: 26 },
    { wch: 12 },
    { wch: 12 },
  ];

  XLSX.utils.book_append_sheet(wb, wsMain, 'Template_Master_Set');
  XLSX.utils.book_append_sheet(wb, buildUnitRefSheet(units), 'Referensi_Unit');
  XLSX.writeFile(wb, 'Template_Master_Set_Kepemilikan_CSSD.xlsx');
}

export function exportInstrumentSetsToExcel(
  sets: InstrumentSet[],
  components: SetComponent[],
  units: Unit[]
): void {
  const unitCodeById = new Map(units.map((u) => [String(u.id), u.code]));
  const rows: Record<string, string | number>[] = [];

  for (const s of sets) {
    const comps = components.filter(
      (c) => String(c.instrumentSetId) === String(s.id)
    );
    const currentUnitCode = unitCodeById.get(String(s.currentUnitId)) || 'CSSD';
    const ownerUnitCode =
      s.ownershipType === 'UNIT' && s.ownerUnitId
        ? unitCodeById.get(String(s.ownerUnitId)) || ''
        : '';
    const expiredDate = s.sterileExpiredAt
      ? normalizeExcelDate(s.sterileExpiredAt) || ''
      : '';

    if (comps.length === 0) {
      rows.push({
        setCode: s.code,
        setName: s.name,
        setCategory: s.category,
        ownershipType: s.ownershipType || 'CSSD',
        ownerUnitCode,
        currentUnitCode,
        status: s.status,
        sterileExpiredAt: expiredDate,
        componentItemCode: '',
        componentItemName: '',
        expectedQty: 1,
        unitMeasure: 'Pcs',
      });
    } else {
      for (const c of comps) {
        rows.push({
          setCode: s.code,
          setName: s.name,
          setCategory: s.category,
          ownershipType: s.ownershipType || 'CSSD',
          ownerUnitCode,
          currentUnitCode,
          status: s.status,
          sterileExpiredAt: expiredDate,
          componentItemCode: c.itemCode,
          componentItemName: c.itemName,
          expectedQty: c.expectedQty,
          unitMeasure: c.unitMeasure,
        });
      }
    }
  }

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Master_Set_CSSD');
  XLSX.utils.book_append_sheet(wb, buildUnitRefSheet(units), 'Referensi_Unit');
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Export_Master_Set_CSSD_${stamp}.xlsx`);
}

export async function parseInstrumentSetExcelFile(
  file: File
): Promise<InstrumentSetExcelImportRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) return [];

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    wb.Sheets[firstSheetName],
    { defval: '' }
  );

  const parsed: InstrumentSetExcelImportRow[] = [];

  for (const r of rawRows) {
    const setCode = String(r.setCode ?? r['Kode Set'] ?? '').trim().toUpperCase();
    const setName = String(r.setName ?? r['Nama Set'] ?? '').trim();
    if (!setCode || !setName) continue;

    const rawOwnership = String(r.ownershipType ?? r['Kepemilikan'] ?? 'CSSD')
      .trim()
      .toUpperCase();
    const ownershipType: SetOwnershipType =
      rawOwnership === 'UNIT' ? 'UNIT' : 'CSSD';

    const rawStatus = String(r.status ?? 'STERILE').trim().toUpperCase();
    const status: InstrumentSetStatus = VALID_SET_STATUSES.has(
      rawStatus as InstrumentSetStatus
    )
      ? (rawStatus as InstrumentSetStatus)
      : 'STERILE';

    parsed.push({
      setCode,
      setName,
      setCategory: String(r.setCategory ?? r['Kategori'] ?? 'Umum').trim() || 'Umum',
      ownershipType,
      ownerUnitCode: String(r.ownerUnitCode ?? r['Kode Unit Pemilik'] ?? '')
        .trim()
        .toUpperCase(),
      currentUnitCode:
        String(r.currentUnitCode ?? r['Kode Unit Posisi'] ?? 'CSSD')
          .trim()
          .toUpperCase() || 'CSSD',
      status,
      sterileExpiredAt: normalizeExcelDate(r.sterileExpiredAt),
      componentItemCode: String(r.componentItemCode ?? r['Kode Komponen'] ?? '')
        .trim()
        .toUpperCase(),
      componentItemName: String(r.componentItemName ?? r['Nama Komponen'] ?? '').trim(),
      expectedQty: Math.max(1, Number(r.expectedQty) || 1),
      unitMeasure: String(r.unitMeasure ?? 'Pcs').trim() || 'Pcs',
    });
  }

  return parsed;
}

// ============================================================================
// 2. MASTER BMHP (EXCEL)
// ============================================================================

export function downloadBmhpExcelTemplate(units: Unit[]): void {
  const templateRows = [
    {
      code: 'BMHP-KASA-10',
      name: 'Kasa Steril 10x10cm (Isi 10)',
      category: 'Kasa & Verban',
      unitMeasure: 'Pack',
      currentStock: 50,
      minStock: 15,
      currentUnitCode: 'CSSD',
      sterileExpiredAt: '2027-01-31',
    },
    {
      code: 'BMHP-POUCH-15',
      name: 'Pouches Sterilisasi 15cm',
      category: 'Kemasan Steril',
      unitMeasure: 'Roll',
      currentStock: 20,
      minStock: 5,
      currentUnitCode: 'CSSD',
      sterileExpiredAt: '',
    },
  ];

  const wb = XLSX.utils.book_new();
  const wsMain = XLSX.utils.json_to_sheet(templateRows);
  wsMain['!cols'] = [
    { wch: 18 },
    { wch: 30 },
    { wch: 18 },
    { wch: 12 },
    { wch: 14 },
    { wch: 12 },
    { wch: 16 },
    { wch: 16 },
  ];

  XLSX.utils.book_append_sheet(wb, wsMain, 'Template_BMHP');
  XLSX.utils.book_append_sheet(wb, buildUnitRefSheet(units), 'Referensi_Unit');
  XLSX.writeFile(wb, 'Template_Master_BMHP_CSSD.xlsx');
}

export function exportBmhpToExcel(items: BmhpItem[], units: Unit[]): void {
  const unitCodeById = new Map(units.map((u) => [String(u.id), u.code]));
  const rows = items.map((b) => ({
    code: b.code,
    name: b.name,
    category: b.category,
    unitMeasure: b.unitMeasure,
    currentStock: b.currentStock,
    minStock: b.minStock,
    currentUnitCode: unitCodeById.get(String(b.currentUnitId)) || 'CSSD',
    sterileExpiredAt: b.sterileExpiredAt
      ? normalizeExcelDate(b.sterileExpiredAt) || ''
      : '',
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Master_BMHP_CSSD');
  XLSX.utils.book_append_sheet(wb, buildUnitRefSheet(units), 'Referensi_Unit');
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Export_Master_BMHP_CSSD_${stamp}.xlsx`);
}

export async function parseBmhpExcelFile(
  file: File
): Promise<BmhpExcelImportRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) return [];

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    wb.Sheets[firstSheetName],
    { defval: '' }
  );

  const parsed: BmhpExcelImportRow[] = [];

  for (const r of rawRows) {
    const code = String(r.code ?? r['Kode'] ?? '').trim().toUpperCase();
    const name = String(r.name ?? r['Nama Item'] ?? '').trim();
    if (!code || !name) continue;

    parsed.push({
      code,
      name,
      category: String(r.category ?? r['Kategori'] ?? 'BMHP').trim() || 'BMHP',
      unitMeasure: String(r.unitMeasure ?? r['Satuan'] ?? 'Pcs').trim() || 'Pcs',
      currentStock: Math.max(0, Number(r.currentStock) || 0),
      minStock: Math.max(0, Number(r.minStock) || 0),
      currentUnitCode:
        String(r.currentUnitCode ?? r['Kode Unit'] ?? 'CSSD')
          .trim()
          .toUpperCase() || 'CSSD',
      sterileExpiredAt: normalizeExcelDate(r.sterileExpiredAt),
    });
  }

  return parsed;
}

// ============================================================================
// 3. ALAT SATUAN / INSTRUMEN LEPAS PER MERK (EXCEL)
// ============================================================================

export function downloadSingleInstrumentsExcelTemplate(): void {
  const templateRows = [
    {
      code: 'SAT-GNT-AES',
      name: 'Gunting Jaringan Metzenbaum 18cm',
      brand: 'Aesculap',
      category: 'Bedah Umum',
      unitMeasure: 'Pcs',
      sterileStock: 6,
      minStock: 2,
      sterileExpiredAt: '2027-01-31',
      notes: 'Alat tambahan steril satuan',
    },
    {
      code: 'SAT-KLM-MAR',
      name: 'Klem Arteri Pean Lurus 14cm',
      brand: 'Marwa',
      category: 'Tindakan / IGD',
      unitMeasure: 'Pcs',
      sterileStock: 10,
      minStock: 3,
      sterileExpiredAt: '2027-01-31',
      notes: '',
    },
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(templateRows);
  ws['!cols'] = [
    { wch: 16 },
    { wch: 32 },
    { wch: 16 },
    { wch: 18 },
    { wch: 12 },
    { wch: 14 },
    { wch: 12 },
    { wch: 16 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Alat_Satuan');
  XLSX.writeFile(wb, 'Template_Alat_Satuan_CSSD.xlsx');
}

export function exportSingleInstrumentsToExcel(
  items: SingleInstrument[]
): void {
  const rows = items.map((s) => ({
    code: s.code,
    name: s.name,
    brand: s.brand,
    category: s.category,
    unitMeasure: s.unitMeasure,
    sterileStock: s.sterileStock,
    inUseStock: s.inUseStock,
    dirtyStock: s.dirtyStock,
    processingStock: s.processingStock,
    totalStock: s.totalStock,
    minStock: s.minStock,
    sterileExpiredAt: s.sterileExpiredAt
      ? normalizeExcelDate(s.sterileExpiredAt) || ''
      : '',
    notes: s.notes ?? '',
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Alat_Satuan_CSSD');
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Export_Alat_Satuan_CSSD_${stamp}.xlsx`);
}

export async function parseSingleInstrumentsExcelFile(
  file: File
): Promise<SingleInstrumentExcelImportRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) return [];

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    wb.Sheets[firstSheetName],
    { defval: '' }
  );

  const parsed: SingleInstrumentExcelImportRow[] = [];

  for (const r of rawRows) {
    const code = String(r.code ?? r['Kode'] ?? '').trim().toUpperCase();
    const name = String(r.name ?? r['Nama Alat'] ?? '').trim();
    const brand = String(r.brand ?? r['Merk'] ?? '').trim();
    if (!code || !name || !brand) continue;

    parsed.push({
      code,
      name,
      brand,
      category: String(r.category ?? r['Kategori'] ?? 'Umum').trim() || 'Umum',
      unitMeasure: String(r.unitMeasure ?? r['Satuan'] ?? 'Pcs').trim() || 'Pcs',
      sterileStock: Math.max(0, Number(r.sterileStock) || 0),
      minStock: Math.max(0, Number(r.minStock) || 0),
      sterileExpiredAt: normalizeExcelDate(r.sterileExpiredAt),
      notes: String(r.notes ?? r['Catatan'] ?? '').trim(),
    });
  }

  return parsed;
}

// ============================================================================
// 4. MASTER UNIT RS (EXCEL)
// ============================================================================

export function downloadUnitsExcelTemplate(): void {
  const templateRows = [
    { code: 'IGD', name: 'Instalasi Gawat Darurat', category: 'IGD', isActive: true },
    { code: 'IBS-01', name: 'Instalasi Bedah Sentral', category: 'OK', isActive: true },
    { code: 'ICU', name: 'Intensive Care Unit', category: 'ICU', isActive: true },
  ];

  const refCategories = [
    { Kategori_Valid: 'CSSD', Keterangan: 'Instalasi CSSD Pusat' },
    { Kategori_Valid: 'OK', Keterangan: 'Kamar Operasi / IBS' },
    { Kategori_Valid: 'IGD', Keterangan: 'Instalasi Gawat Darurat' },
    { Kategori_Valid: 'POLI', Keterangan: 'Poliklinik / Rawat Jalan' },
    { Kategori_Valid: 'RANAP', Keterangan: 'Rawat Inap / VK / Perina' },
    { Kategori_Valid: 'ICU', Keterangan: 'ICU / HCU / NICU' },
    { Kategori_Valid: 'LAINNYA', Keterangan: 'Unit Penunjang Lainnya' },
  ];

  const wb = XLSX.utils.book_new();
  const wsMain = XLSX.utils.json_to_sheet(templateRows);
  wsMain['!cols'] = [{ wch: 14 }, { wch: 30 }, { wch: 14 }, { wch: 12 }];

  const wsRef = XLSX.utils.json_to_sheet(refCategories);
  wsRef['!cols'] = [{ wch: 16 }, { wch: 32 }];

  XLSX.utils.book_append_sheet(wb, wsMain, 'Template_Unit_RS');
  XLSX.utils.book_append_sheet(wb, wsRef, 'Referensi_Kategori');
  XLSX.writeFile(wb, 'Template_Master_Unit_CSSD.xlsx');
}

export function exportUnitsToExcel(units: Unit[]): void {
  const rows = units.map((u) => ({
    code: u.code,
    name: u.name,
    category: u.category,
    isActive: u.isActive,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 14 }, { wch: 32 }, { wch: 14 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Master_Unit_RS');
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Export_Master_Unit_CSSD_${stamp}.xlsx`);
}

export async function parseUnitsExcelFile(
  file: File
): Promise<UnitExcelImportRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) return [];

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    wb.Sheets[firstSheetName],
    { defval: '' }
  );

  const parsed: UnitExcelImportRow[] = [];

  for (const r of rawRows) {
    const code = String(r.code ?? r['Kode Unit'] ?? '').trim().toUpperCase();
    const name = String(r.name ?? r['Nama Unit'] ?? '').trim();
    if (!code || !name) continue;

    const rawCat = String(r.category ?? r['Kategori'] ?? 'LAINNYA')
      .trim()
      .toUpperCase();
    const category: UnitCategory = VALID_UNIT_CATEGORIES.has(
      rawCat as UnitCategory
    )
      ? (rawCat as UnitCategory)
      : 'LAINNYA';

    parsed.push({
      code,
      name,
      category,
      isActive: parseExcelBool(r.isActive ?? r['Status'], true),
    });
  }

  return parsed;
}

// ============================================================================
// 5. MASTER USER & STAF (EXCEL)
// ============================================================================

export function downloadUsersExcelTemplate(units: Unit[]): void {
  const sampleUnitCode =
    units.find((u) => u.category !== 'CSSD')?.code || 'IGD';

  const templateRows = [
    {
      username: 'cssd_sore',
      fullName: 'Petugas CSSD Sore',
      role: 'CSSD',
      unitCode: 'CSSD',
      password: 'password123',
      isActive: true,
    },
    {
      username: 'staf_igd2',
      fullName: 'Perawat IGD 2',
      role: 'UNIT',
      unitCode: sampleUnitCode,
      password: 'password123',
      isActive: true,
    },
  ];

  const wb = XLSX.utils.book_new();
  const wsMain = XLSX.utils.json_to_sheet(templateRows);
  wsMain['!cols'] = [
    { wch: 18 },
    { wch: 28 },
    { wch: 12 },
    { wch: 14 },
    { wch: 16 },
    { wch: 12 },
  ];

  XLSX.utils.book_append_sheet(wb, wsMain, 'Template_User_Staf');
  XLSX.utils.book_append_sheet(wb, buildUnitRefSheet(units), 'Referensi_Unit');
  XLSX.writeFile(wb, 'Template_Master_User_CSSD.xlsx');
}

export function exportUsersToExcel(users: User[], units: Unit[]): void {
  const unitCodeById = new Map(units.map((u) => [String(u.id), u.code]));
  const rows = users.map((u) => ({
    username: u.username,
    fullName: u.fullName,
    role: u.role,
    unitCode: u.unitId ? unitCodeById.get(String(u.unitId)) || '' : '',
    isActive: u.isActive,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 18 }, { wch: 28 }, { wch: 12 }, { wch: 14 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Master_User_Staf');
  XLSX.utils.book_append_sheet(wb, buildUnitRefSheet(units), 'Referensi_Unit');
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Export_Master_User_CSSD_${stamp}.xlsx`);
}

export async function parseUsersExcelFile(
  file: File
): Promise<UserExcelImportRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) return [];

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    wb.Sheets[firstSheetName],
    { defval: '' }
  );

  const parsed: UserExcelImportRow[] = [];

  for (const r of rawRows) {
    const username = String(r.username ?? r['Username'] ?? '')
      .trim()
      .toLowerCase();
    const fullName = String(r.fullName ?? r['Nama Lengkap'] ?? '').trim();
    const rawRole = String(r.role ?? r['Role'] ?? 'UNIT')
      .trim()
      .toUpperCase();

    if (!username || !fullName || !VALID_USER_ROLES.has(rawRole as UserRole)) {
      continue;
    }

    const password = String(r.password ?? r['Password'] ?? '').trim();

    parsed.push({
      username,
      fullName,
      role: rawRole as UserRole,
      unitCode: String(r.unitCode ?? r['Kode Unit'] ?? '')
        .trim()
        .toUpperCase(),
      ...(password.length >= 6 ? { password } : {}),
      isActive: parseExcelBool(r.isActive ?? r['Status'], true),
    });
  }

  return parsed;
}

// ============================================================================
// 6. EXPORT LAPORAN / TABEL UMUM (UNTUK ReportsPage.tsx)
// ============================================================================

export function exportTableToExcel(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): void {
  const safeName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  const aoa = [
    headers,
    ...rows.map((r) => r.map((cell) => (cell === null || cell === undefined ? '' : cell))),
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = headers.map((h) => ({ wch: Math.max(14, h.length + 4) }));
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, safeName);
}