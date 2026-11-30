// src/utils/cssdHelpers.ts

import type { EntityId, InstrumentSet, Unit } from '../types/cssd';

/**
 * Normalisasi ID (string | number) menjadi string rapi agar perbandingan
 * tetap konsisten meski API mengirim angka (1) atau string ("1").
 */
export function normalizeId(value: EntityId | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

/**
 * Perbandingan dua ID secara aman (number vs string, null/undefined-safe).
 */
export function sameId(
  a: EntityId | null | undefined,
  b: EntityId | null | undefined
): boolean {
  const na = normalizeId(a);
  const nb = normalizeId(b);
  return na !== '' && nb !== '' && na === nb;
}

/**
 * Cek apakah sebuah Unit adalah Instalasi CSSD (berdasarkan code atau category).
 */
export function isCssdUnit(unit: Unit | null | undefined): boolean {
  if (!unit) return false;
  return (
    unit.code?.trim().toUpperCase() === 'CSSD' ||
    unit.category?.trim().toUpperCase() === 'CSSD'
  );
}

/**
 * Cari objek Unit CSSD secara dinamis dari daftar units.
 * Aman (mengembalikan undefined) jika units masih loading / kosong.
 */
export function findCssdUnit(units: Unit[] | null | undefined): Unit | undefined {
  if (!Array.isArray(units) || units.length === 0) return undefined;
  return units.find((u) => isCssdUnit(u));
}

/**
 * Ambil ID Unit CSSD yang sudah dinormalisasi menjadi string,
 * atau null jika daftar units belum tersedia.
 */
export function findCssdUnitId(
  units: Unit[] | null | undefined
): string | null {
  const cssd = findCssdUnit(units);
  if (!cssd) return null;
  const id = normalizeId(cssd.id);
  return id !== '' ? id : null;
}

/**
 * Cari Unit berdasarkan ID (tahan number vs string & undefined-safe).
 */
export function findUnitById(
  units: Unit[] | null | undefined,
  id: EntityId | null | undefined
): Unit | undefined {
  if (!Array.isArray(units) || units.length === 0) return undefined;
  if (normalizeId(id) === '') return undefined;
  return units.find((u) => sameId(u.id, id));
}

/**
 * Cek apakah sebuah InstrumentSet saat ini berada di Instalasi CSSD.
 */
export function isSetInCssd(
  set: InstrumentSet | null | undefined,
  units: Unit[] | null | undefined
): boolean {
  if (!set) return false;
  const cssdId = findCssdUnitId(units);
  if (!cssdId) return false;
  return sameId(set.currentUnitId, cssdId);
}

/**
 * Konversi ID ke angka positif untuk payload API Laravel, atau null jika tidak valid.
 */
export function toOptionalNumericId(
  value: EntityId | null | undefined
): number | null {
  const str = normalizeId(value);
  if (!str) return null;
  const num = Number(str);
  return Number.isInteger(num) && num > 0 ? num : null;
}

/**
 * Selesaikan unitId untuk payload API Laravel:
 * - Jika rawId sudah berupa ID numerik valid yang ada di daftar units, pakai itu.
 * - Jika rawId masih berupa nilai kosong / legacy non-numerik (mis. 'unit-cssd'),
 *   otomatis diarahkan ke ID Unit CSSD dari daftar units.
 * - Mengembalikan null jika data units masih kosong (tidak pernah hardcode angka 1).
 */
export function resolveUnitNumericId(
  rawId: EntityId | null | undefined,
  units: Unit[] | null | undefined
): number | null {
  const parsed = toOptionalNumericId(rawId);
  if (parsed !== null) {
    if (!Array.isArray(units) || units.length === 0) return parsed;
    const exists = units.some((u) => sameId(u.id, parsed));
    if (exists) return parsed;
  }

  const cssdId = findCssdUnitId(units);
  if (cssdId) {
    return toOptionalNumericId(cssdId);
  }

  const firstUnitId = units?.[0]?.id;
  return toOptionalNumericId(firstUnitId);
}