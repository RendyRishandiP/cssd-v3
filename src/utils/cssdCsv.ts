// src/utils/cssdCsv.ts

import type {
  BmhpImportExportRow,
  InstrumentSetComponentImportExportRow,
  InstrumentSetStatus,
  UnitCategory,
  UnitImportExportRow,
  UserImportExportRow,
  UserRole,
} from '../types/cssd';

export interface CsvParseResult<T> {
  validRows: T[];
  errors: string[];
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function parseCsvLines(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '').trim();
  if (!clean) return [];
  const rawLines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);

  return rawLines.map((line) => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  });
}

// ==========================================
// 1. UNITS CSV
// ==========================================
const VALID_UNIT_CATEGORIES: UnitCategory[] = [
  'CSSD',
  'OK',
  'IGD',
  'POLI',
  'RANAP',
  'ICU',
  'LAINNYA',
];

export function downloadUnitsTemplate(): void {
  downloadCsvFile(
    'template_master_unit_cssd.csv',
    ['code', 'name', 'category', 'isActive'],
    [
      ['VK', 'Ruang Bersalin (VK)', 'LAINNYA', 'true'],
      ['PERINA', 'Ruang Perinatologi', 'RANAP', 'true'],
      ['RAJAL-BED', 'Poli Bedah Umum', 'POLI', 'true'],
    ]
  );
}

export function parseUnitsCsv(text: string): CsvParseResult<UnitImportExportRow> {
  const rows = parseCsvLines(text);
  const validRows: UnitImportExportRow[] = [];
  const errors: string[] = [];

  if (rows.length <= 1) {
    return { validRows, errors: ['File CSV kosong atau hanya berisi header.'] };
  }

  for (let i = 1; i < rows.length; i++) {
    const [code = '', name = '', catRaw = 'LAINNYA', activeRaw = 'true'] = rows[i];
    if (!code || !name) {
      errors.push(`Baris ${i + 1}: Kode dan Nama Unit wajib diisi.`);
      continue;
    }
    const upperCat = catRaw.toUpperCase() as UnitCategory;
    const category: UnitCategory = VALID_UNIT_CATEGORIES.includes(upperCat)
      ? upperCat
      : 'LAINNYA';

    validRows.push({
      code: code.toUpperCase(),
      name,
      category,
      isActive: activeRaw.toLowerCase() !== 'false',
    });
  }

  return { validRows, errors };
}

// ==========================================
// 2. USERS CSV
// ==========================================
const VALID_USER_ROLES: UserRole[] = ['ADMIN', 'CSSD', 'UNIT'];

export function downloadUsersTemplate(): void {
  downloadCsvFile(
    'template_master_user_cssd.csv',
    ['username', 'fullName', 'role', 'unitCode', 'isActive'],
    [
      ['cssd.sore', 'Dedi Kurniawan (CSSD Sore)', 'CSSD', 'CSSD', 'true'],
      ['ns.icu', 'Ns. Maya Lestari', 'UNIT', 'ICU', 'true'],
    ]
  );
}

export function parseUsersCsv(text: string): CsvParseResult<UserImportExportRow> {
  const rows = parseCsvLines(text);
  const validRows: UserImportExportRow[] = [];
  const errors: string[] = [];

  if (rows.length <= 1) {
    return { validRows, errors: ['File CSV kosong atau hanya berisi header.'] };
  }

  for (let i = 1; i < rows.length; i++) {
    const [
      username = '',
      fullName = '',
      roleRaw = 'UNIT',
      unitCode = '',
      activeRaw = 'true',
    ] = rows[i];
    if (!username || !fullName) {
      errors.push(`Baris ${i + 1}: Username dan Nama Lengkap wajib diisi.`);
      continue;
    }
    const upperRole = roleRaw.toUpperCase() as UserRole;
    if (!VALID_USER_ROLES.includes(upperRole)) {
      errors.push(
        `Baris ${i + 1}: Role "${roleRaw}" tidak valid (gunakan ADMIN, CSSD, atau UNIT).`
      );
      continue;
    }

    validRows.push({
      username: username.toLowerCase(),
      fullName,
      role: upperRole,
      unitCode: unitCode.toUpperCase(),
      isActive: activeRaw.toLowerCase() !== 'false',
    });
  }

  return { validRows, errors };
}

// ==========================================
// 3. INSTRUMENT SETS + COMPONENTS CSV
// ==========================================
const VALID_SET_STATUSES: InstrumentSetStatus[] = [
  'STERILE',
  'IN_USE',
  'DIRTY',
  'IN_PROCESSING',
  'INCOMPLETE',
  'EXPIRED',
  'MAINTENANCE',
];

export function downloadSetsTemplate(): void {
  downloadCsvFile(
    'template_master_set_instrumen.csv',
    [
      'setCode',
      'setName',
      'setCategory',
      'currentUnitCode',
      'status',
      'sterileExpiredAt',
      'componentItemCode',
      'componentItemName',
      'expectedQty',
      'unitMeasure',
    ],
    [
      [
        'SET-VK-01',
        'Set Partus Normal #01',
        'Kebidanan / VK',
        'CSSD',
        'STERILE',
        '2026-12-30',
        'INS-KLM-TALI',
        'Klem Tali Pusat',
        '2',
        'Pcs',
      ],
      [
        'SET-VK-01',
        'Set Partus Normal #01',
        'Kebidanan / VK',
        'CSSD',
        'STERILE',
        '2026-12-30',
        'INS-GNT-EPI',
        'Gunting Episiotomi',
        '1',
        'Pcs',
      ],
    ]
  );
}

export function parseSetsCsv(
  text: string
): CsvParseResult<InstrumentSetComponentImportExportRow> {
  const rows = parseCsvLines(text);
  const validRows: InstrumentSetComponentImportExportRow[] = [];
  const errors: string[] = [];

  if (rows.length <= 1) {
    return { validRows, errors: ['File CSV kosong atau hanya berisi header.'] };
  }

  for (let i = 1; i < rows.length; i++) {
    const [
      setCode = '',
      setName = '',
      setCategory = 'Umum',
      currentUnitCode = 'CSSD',
      statusRaw = 'STERILE',
      sterileExpiredAt = '',
      componentItemCode = '',
      componentItemName = '',
      qtyRaw = '1',
      unitMeasure = 'Pcs',
    ] = rows[i];

    if (!setCode || !setName || !componentItemCode || !componentItemName) {
      errors.push(
        `Baris ${i + 1}: setCode, setName, componentItemCode, dan componentItemName wajib diisi.`
      );
      continue;
    }

    const upperStatus = statusRaw.toUpperCase() as InstrumentSetStatus;
    const status: InstrumentSetStatus = VALID_SET_STATUSES.includes(upperStatus)
      ? upperStatus
      : 'STERILE';
    const expectedQty = Math.max(1, Number(qtyRaw) || 1);

    validRows.push({
      setCode: setCode.toUpperCase(),
      setName,
      setCategory,
      currentUnitCode: currentUnitCode.toUpperCase(),
      status,
      sterileExpiredAt: sterileExpiredAt || undefined,
      componentItemCode: componentItemCode.toUpperCase(),
      componentItemName,
      expectedQty,
      unitMeasure: unitMeasure || 'Pcs',
    });
  }

  return { validRows, errors };
}

// ==========================================
// 4. BMHP CSV
// ==========================================
export function downloadBmhpTemplate(): void {
  downloadCsvFile(
    'template_master_bmhp_cssd.csv',
    [
      'code',
      'name',
      'category',
      'unitMeasure',
      'currentStock',
      'minStock',
      'currentUnitCode',
      'sterileExpiredAt',
      'isActive',
    ],
    [
      [
        'BMHP-KPS-01',
        'Kapas Steril (Isi 10)',
        'Kasa & Verban',
        'Pack',
        '40',
        '15',
        'CSSD',
        '2026-12-30',
        'true',
      ],
    ]
  );
}

export function parseBmhpCsv(text: string): CsvParseResult<BmhpImportExportRow> {
  const rows = parseCsvLines(text);
  const validRows: BmhpImportExportRow[] = [];
  const errors: string[] = [];

  if (rows.length <= 1) {
    return { validRows, errors: ['File CSV kosong atau hanya berisi header.'] };
  }

  for (let i = 1; i < rows.length; i++) {
    const [
      code = '',
      name = '',
      category = 'Umum',
      unitMeasure = 'Pack',
      stockRaw = '0',
      minStockRaw = '10',
      currentUnitCode = 'CSSD',
      sterileExpiredAt = '',
      activeRaw = 'true',
    ] = rows[i];

    if (!code || !name) {
      errors.push(`Baris ${i + 1}: Kode dan Nama BMHP wajib diisi.`);
      continue;
    }

    validRows.push({
      code: code.toUpperCase(),
      name,
      category,
      unitMeasure: unitMeasure || 'Pack',
      currentStock: Math.max(0, Number(stockRaw) || 0),
      minStock: Math.max(0, Number(minStockRaw) || 0),
      currentUnitCode: currentUnitCode.toUpperCase(),
      sterileExpiredAt: sterileExpiredAt || undefined,
      isActive: activeRaw.toLowerCase() !== 'false',
    });
  }

  return { validRows, errors };
}