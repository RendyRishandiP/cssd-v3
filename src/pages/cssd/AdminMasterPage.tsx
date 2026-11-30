// src/pages/cssd/AdminMasterPage.tsx

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Check,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { CssdBadge, RoleBadge } from '../../components/cssd/CssdBadges';
import { cssdApi } from '../../lib/cssdApi';
import { useCssdStore } from '../../store/useCssdStore';
import type { Unit, UnitCategory, User, UserRole } from '../../types/cssd';
import {
  downloadUnitsExcelTemplate,
  downloadUsersExcelTemplate,
  exportUnitsToExcel,
  exportUsersToExcel,
  parseUnitsExcelFile,
  parseUsersExcelFile,
  type UnitExcelImportRow,
  type UserExcelImportRow,
} from '../../utils/cssdExcel';
import {
  findCssdUnitId,
  findUnitById,
  isCssdUnit,
  sameId,
} from '../../utils/cssdHelpers';

type AdminTab = 'units' | 'users';

export const AdminMasterPage: React.FC = () => {
  const {
    units,
    users,
    currentUserId,
    addUnit,
    updateUnit,
    deleteUnit,
    toggleUnitActive,
    addUser,
    updateUser,
    deleteUser,
    toggleUserActive,
    showToast,
  } = useCssdStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('units');
  const [search, setSearch] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const defaultNonCssdUnitId = useMemo(() => {
    const nonCssd = units.find((u) => !isCssdUnit(u) && u.isActive);
    return nonCssd?.id ?? units[0]?.id ?? '';
  }, [units]);

  const cssdUnitId = useMemo(() => findCssdUnitId(units) ?? '', [units]);

  // Form Tambah & Edit Unit
  const [unitCode, setUnitCode] = useState('');
  const [unitName, setUnitName] = useState('');
  const [unitCategory, setUnitCategory] = useState<UnitCategory>('RANAP');

  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editUnitCode, setEditUnitCode] = useState('');
  const [editUnitName, setEditUnitName] = useState('');
  const [editUnitCategory, setEditUnitCategory] =
    useState<UnitCategory>('RANAP');

  // Form Tambah & Edit User
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [userRole, setUserRole] = useState<UserRole>('UNIT');
  const [userUnitId, setUserUnitId] = useState<string>('');

  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editUserRole, setEditUserRole] = useState<UserRole>('UNIT');
  const [editUserUnitId, setEditUserUnitId] = useState<string>('');

  // Sinkronkan default unit saat daftar units selesai dimuat dari API
  useEffect(() => {
    if (!userUnitId && defaultNonCssdUnitId) {
      setUserUnitId(defaultNonCssdUnitId);
    }
  }, [userUnitId, defaultNonCssdUnitId]);

  // Excel Import Preview
  const [importPreviewUnits, setImportPreviewUnits] = useState<
    UnitExcelImportRow[] | null
  >(null);
  const [importPreviewUsers, setImportPreviewUsers] = useState<
    UserExcelImportRow[] | null
  >(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [isImporting, setIsImporting] = useState(false);

  const filteredUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return units;
    return units.filter(
      (u) =>
        u.code.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        u.category.toLowerCase().includes(q)
    );
  }, [units, search]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.fullName.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, search]);

  // Handlers Unit
  const handleAddUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitCode.trim() || !unitName.trim()) return;
    addUnit({ code: unitCode, name: unitName, category: unitCategory });
    setUnitCode('');
    setUnitName('');
  };

  const startEditUnit = (u: Unit) => {
    setEditingUnitId(u.id);
    setEditUnitCode(u.code);
    setEditUnitName(u.name);
    setEditUnitCategory(u.category);
  };

  const saveEditUnit = (unitId: string) => {
    if (!editUnitCode.trim() || !editUnitName.trim()) return;
    updateUnit(unitId, {
      code: editUnitCode,
      name: editUnitName,
      category: editUnitCategory,
    });
    setEditingUnitId(null);
  };

  const handleDeleteUnit = (u: Unit) => {
    if (window.confirm(`Hapus unit ${u.code} — ${u.name}?`)) {
      deleteUnit(u.id);
    }
  };

  // Handlers User
  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !fullName.trim()) return;
    const chosenUnitId =
      userRole === 'ADMIN'
        ? null
        : userRole === 'CSSD'
          ? cssdUnitId || userUnitId || null
          : userUnitId || defaultNonCssdUnitId || null;

    addUser({
      username,
      fullName,
      role: userRole,
      unitId: chosenUnitId,
    });
    setUsername('');
    setFullName('');
  };

  const startEditUser = (u: User) => {
    setEditingUserId(u.id);
    setEditUsername(u.username);
    setEditFullName(u.fullName);
    setEditUserRole(u.role);
    setEditUserUnitId(u.unitId ?? cssdUnitId ?? defaultNonCssdUnitId);
  };

  const saveEditUser = (userId: string) => {
    if (!editUsername.trim() || !editFullName.trim()) return;
    updateUser(userId, {
      username: editUsername,
      fullName: editFullName,
      role: editUserRole,
      unitId: editUserRole === 'ADMIN' ? null : editUserUnitId || null,
    });
    setEditingUserId(null);
  };

  const handleDeleteUser = (u: User) => {
    if (window.confirm(`Hapus akun user "${u.fullName}" (${u.username})?`)) {
      deleteUser(u.id);
    }
  };

  // Excel Handlers (Template, Export, Import)
  const handleDownloadTemplate = () => {
    if (activeTab === 'units') {
      downloadUnitsExcelTemplate();
      showToast('Template Excel Master Unit (.xlsx) berhasil diunduh.', 'info');
    } else {
      downloadUsersExcelTemplate(units);
      showToast('Template Excel Master User (.xlsx) berhasil diunduh.', 'info');
    }
  };

  const handleExportExcel = () => {
    if (activeTab === 'units') {
      exportUnitsToExcel(units);
      showToast('Export Excel Unit RS (.xlsx) berhasil diunduh.', 'info');
    } else {
      exportUsersToExcel(users, units);
      showToast('Export Excel User & Staf (.xlsx) berhasil diunduh.', 'info');
    }
  };

  const handleExcelFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      setImportErrors([]);
      if (activeTab === 'units') {
        const rows = await parseUnitsExcelFile(file);
        setImportPreviewUnits(rows);
        setImportPreviewUsers(null);
        if (rows.length === 0) {
          setImportErrors([
            'Tidak ada baris valid yang terbaca. Pastikan header kolom sesuai Template Excel Master Unit.',
          ]);
        }
      } else {
        const rows = await parseUsersExcelFile(file);
        setImportPreviewUsers(rows);
        setImportPreviewUnits(null);
        if (rows.length === 0) {
          setImportErrors([
            'Tidak ada baris valid yang terbaca. Pastikan header kolom sesuai Template Excel Master User.',
          ]);
        }
      }
    } catch (err) {
      setImportPreviewUnits(null);
      setImportPreviewUsers(null);
      setImportErrors([
        err instanceof Error
          ? err.message
          : 'Gagal membaca file Excel. Pastikan format file adalah .xlsx atau .xls.',
      ]);
    }
  };

  const confirmImport = async () => {
    if (isImporting) return;
    setIsImporting(true);
    setImportErrors([]);

    try {
      if (importPreviewUnits && importPreviewUnits.length > 0) {
        const res = await cssdApi.importUnits(importPreviewUnits);
        const fresh = await cssdApi.bootstrap();
        useCssdStore.setState({
          units: fresh.units,
          users: fresh.users,
          instrumentSets: fresh.instrumentSets,
          setComponents: fresh.setComponents,
          bmhpItems: fresh.bmhpItems,
          handoverTransactions: fresh.handoverTransactions,
          handoverTransactionItems: fresh.handoverTransactionItems,
        });
        showToast(res.message, 'success');
        setImportPreviewUnits(null);
      } else if (importPreviewUsers && importPreviewUsers.length > 0) {
        const res = await cssdApi.importUsers(importPreviewUsers);
        const fresh = await cssdApi.bootstrap();
        useCssdStore.setState({
          units: fresh.units,
          users: fresh.users,
          instrumentSets: fresh.instrumentSets,
          setComponents: fresh.setComponents,
          bmhpItems: fresh.bmhpItems,
          handoverTransactions: fresh.handoverTransactions,
          handoverTransactionItems: fresh.handoverTransactionItems,
        });
        showToast(
          res.message,
          res.skippedRows.length > 0 ? 'warning' : 'success'
        );
        setImportPreviewUsers(null);
        if (res.skippedRows.length > 0) {
          setImportErrors(res.skippedRows);
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal mengimpor data ke server Laravel.';
      setImportErrors([msg]);
      showToast(msg, 'error');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar Tab & Excel */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('units');
              setSearch('');
              setImportPreviewUnits(null);
              setImportPreviewUsers(null);
              setImportErrors([]);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'units'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Building2 className="h-4 w-4" />
            Unit RS ({units.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('users');
              setSearch('');
              setImportPreviewUnits(null);
              setImportPreviewUsers(null);
              setImportErrors([]);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'users'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Users className="h-4 w-4" />
            User &amp; Staf ({users.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            Template Excel
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Download className="h-3.5 w-3.5 text-blue-600" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-700"
          >
            <Upload className="h-3.5 w-3.5" />
            Import Excel
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            onChange={handleExcelFileChange}
            className="hidden"
          />
        </div>
      </div>

      {/* Preview Import Excel */}
      {(importPreviewUnits || importPreviewUsers || importErrors.length > 0) && (
        <div className="space-y-2 rounded-xl border border-cyan-200 bg-cyan-50/50 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-slate-900">
              Preview Import Excel:{' '}
              {importPreviewUnits
                ? `${importPreviewUnits.length} baris Unit siap disimpan ke database`
                : importPreviewUsers
                  ? `${importPreviewUsers.length} baris User siap disimpan ke database`
                  : 'Catatan Import'}
            </strong>
            <div className="flex gap-2">
              {(importPreviewUnits || importPreviewUsers) && (
                <button
                  type="button"
                  onClick={confirmImport}
                  disabled={
                    isImporting ||
                    ((importPreviewUnits?.length ?? 0) === 0 &&
                      (importPreviewUsers?.length ?? 0) === 0)
                  }
                  className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800 disabled:bg-slate-300"
                >
                  {isImporting ? 'Menyimpan...' : 'Simpan Import ke Server'}
                </button>
              )}
              <button
                type="button"
                disabled={isImporting}
                onClick={() => {
                  setImportPreviewUnits(null);
                  setImportPreviewUsers(null);
                  setImportErrors([]);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700"
              >
                Tutup
              </button>
            </div>
          </div>
          {importErrors.length > 0 && (
            <ul className="list-disc pl-5 text-rose-700">
              {importErrors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari kode, nama, atau kategori..."
          className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-cyan-500 focus:outline-none"
        />
      </div>

      {/* TAB 1: MASTER UNIT RS */}
      {activeTab === 'units' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddUnit}
            className="grid gap-2.5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-12"
          >
            <input
              value={unitCode}
              onChange={(e) => setUnitCode(e.target.value)}
              placeholder="Kode Unit (misal: VK) *"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-3"
              required
            />
            <input
              value={unitName}
              onChange={(e) => setUnitName(e.target.value)}
              placeholder="Nama Unit Rumah Sakit *"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-5"
              required
            />
            <select
              value={unitCategory}
              onChange={(e) => setUnitCategory(e.target.value as UnitCategory)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
            >
              <option value="OK">OK</option>
              <option value="IGD">IGD</option>
              <option value="POLI">POLI</option>
              <option value="RANAP">RANAP</option>
              <option value="ICU">ICU</option>
              <option value="CSSD">CSSD</option>
              <option value="LAINNYA">LAINNYA</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" /> Tambah Unit
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Nama Unit</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUnits.map((u) => {
                    const isEditing = sameId(editingUnitId, u.id);
                    return (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-bold text-slate-800">
                          {isEditing ? (
                            <input
                              value={editUnitCode}
                              onChange={(e) => setEditUnitCode(e.target.value)}
                              className="w-24 rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                          ) : (
                            u.code
                          )}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {isEditing ? (
                            <input
                              value={editUnitName}
                              onChange={(e) => setEditUnitName(e.target.value)}
                              className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                          ) : (
                            u.name
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {isEditing ? (
                            <select
                              value={editUnitCategory}
                              onChange={(e) =>
                                setEditUnitCategory(
                                  e.target.value as UnitCategory
                                )
                              }
                              className="rounded border border-slate-300 px-2 py-1 text-xs"
                            >
                              <option value="OK">OK</option>
                              <option value="IGD">IGD</option>
                              <option value="POLI">POLI</option>
                              <option value="RANAP">RANAP</option>
                              <option value="ICU">ICU</option>
                              <option value="CSSD">CSSD</option>
                              <option value="LAINNYA">LAINNYA</option>
                            </select>
                          ) : (
                            <CssdBadge label={u.category} tone="slate" />
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <CssdBadge
                            label={u.isActive ? 'Aktif' : 'Nonaktif'}
                            tone={u.isActive ? 'emerald' : 'slate'}
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => saveEditUnit(u.id)}
                                className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800"
                              >
                                <Check className="h-3.5 w-3.5" /> Simpan
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingUnitId(null)}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-100"
                              >
                                <X className="h-3.5 w-3.5" /> Batal
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => startEditUnit(u)}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                <Pencil className="h-3 w-3 text-blue-600" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleUnitActive(u.id)}
                                className="text-xs font-semibold text-cyan-700 hover:underline"
                              >
                                {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
                              {!isCssdUnit(u) && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUnit(u)}
                                  className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  Hapus
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MASTER USER & STAF */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddUser}
            className="grid gap-2.5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-12"
          >
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username *"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
              required
            />
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nama Lengkap Staf *"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-4"
              required
            />
            <select
              value={userRole}
              onChange={(e) => {
                const nextRole = e.target.value as UserRole;
                setUserRole(nextRole);
                if (nextRole === 'CSSD' && cssdUnitId) {
                  setUserUnitId(cssdUnitId);
                } else if (nextRole === 'UNIT' && defaultNonCssdUnitId) {
                  setUserUnitId(defaultNonCssdUnitId);
                }
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
            >
              <option value="ADMIN">ADMIN</option>
              <option value="CSSD">CSSD</option>
              <option value="UNIT">UNIT</option>
            </select>
            <select
              value={userUnitId}
              onChange={(e) => setUserUnitId(e.target.value)}
              disabled={userRole === 'ADMIN' || units.length === 0}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-100 sm:col-span-2"
            >
              {units.length === 0 ? (
                <option value="">Memuat unit...</option>
              ) : (
                units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.code} — {u.name}
                  </option>
                ))
              )}
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" /> Tambah User
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Username</th>
                    <th className="px-4 py-3">Nama Lengkap</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Unit Tugas</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => {
                    const isEditing = sameId(editingUserId, u.id);
                    const unit = findUnitById(units, u.unitId);
                    return (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-bold text-slate-800">
                          {isEditing ? (
                            <input
                              value={editUsername}
                              onChange={(e) => setEditUsername(e.target.value)}
                              className="w-28 rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                          ) : (
                            u.username
                          )}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {isEditing ? (
                            <input
                              value={editFullName}
                              onChange={(e) => setEditFullName(e.target.value)}
                              className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                          ) : (
                            u.fullName
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {isEditing ? (
                            <select
                              value={editUserRole}
                              onChange={(e) =>
                                setEditUserRole(e.target.value as UserRole)
                              }
                              className="rounded border border-slate-300 px-2 py-1 text-xs"
                            >
                              <option value="ADMIN">ADMIN</option>
                              <option value="CSSD">CSSD</option>
                              <option value="UNIT">UNIT</option>
                            </select>
                          ) : (
                            <RoleBadge role={u.role} />
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {isEditing ? (
                            <select
                              value={editUserUnitId}
                              onChange={(e) =>
                                setEditUserUnitId(e.target.value)
                              }
                              disabled={editUserRole === 'ADMIN'}
                              className="rounded border border-slate-300 px-2 py-1 text-xs disabled:bg-slate-100"
                            >
                              {units.map((un) => (
                                <option key={un.id} value={un.id}>
                                  {un.code}
                                </option>
                              ))}
                            </select>
                          ) : unit ? (
                            `${unit.code} — ${unit.name}`
                          ) : (
                            'Semua Unit (Global)'
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <CssdBadge
                            label={u.isActive ? 'Aktif' : 'Nonaktif'}
                            tone={u.isActive ? 'emerald' : 'slate'}
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => saveEditUser(u.id)}
                                className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800"
                              >
                                <Check className="h-3.5 w-3.5" /> Simpan
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingUserId(null)}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-100"
                              >
                                <X className="h-3.5 w-3.5" /> Batal
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => startEditUser(u)}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                <Pencil className="h-3 w-3 text-blue-600" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleUserActive(u.id)}
                                className="text-xs font-semibold text-cyan-700 hover:underline"
                              >
                                {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
                              {!sameId(u.id, currentUserId) && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUser(u)}
                                  className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  Hapus
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};