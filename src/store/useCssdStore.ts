// src/store/useCssdStore.ts

import { create } from 'zustand';
import { createInitialCssdData } from '../data/cssdDummyData';
import type {
  BmhpImportExportRow,
  BmhpItem,
  CssdShift,
  CssdStateData,
  HandoverFormCategory,
  HandoverItemType,
  HandoverTransaction,
  HandoverTransactionItem,
  InstrumentSet,
  InstrumentSetComponentImportExportRow,
  InstrumentSetStatus,
  ItemCondition,
  PackagingType,
  SetComponent,
  SetOwnershipType,
  SterilizationMethod,
  ToastMessage,
  ToastType,
  TransactionType,
  Unit,
  UnitCategory,
  UnitImportExportRow,
  User,
  UserImportExportRow,
  UserRole,
} from '../types/cssd';

const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export interface CreateHandoverItemInput {
  itemType: HandoverItemType;
  instrumentSetId: string | null;
  setComponentId: string | null;
  bmhpItemId: string | null;
  itemNameSnapshot: string;
  expectedQty: number;
  submittedQty: number;
  isChecked: boolean;
  itemCondition: ItemCondition;
  notes?: string;
}

export interface RequestDirtyHandoverPayload {
  fromUnitId: string;
  handedOverBy: string;
  targetSetId: string;
  formCategory: HandoverFormCategory;
  sterilizationMethod: SterilizationMethod;
  packagingType?: PackagingType | null;
  referenceDocNo?: string;
  notes?: string;
  items: CreateHandoverItemInput[];
}

export interface VerifiedItemUpdate {
  itemId: string;
  submittedQty: number;
  isChecked: boolean;
  itemCondition: ItemCondition;
  notes?: string;
}

export interface ApproveDirtyHandoverPayload {
  transactionId: string;
  verifiedBy: string;
  cssdShift?: CssdShift;
  referenceDocNo?: string;
  notes?: string;
  verifiedItems: VerifiedItemUpdate[];
}

export interface RequestSterilePickupPayload {
  toUnitId: string;
  requestedBy: string;
  targetSetId: string | null;
  formCategory: HandoverFormCategory;
  sterilizationMethod: SterilizationMethod;
  packagingType?: PackagingType | null;
  referenceDocNo?: string;
  notes?: string;
  items: CreateHandoverItemInput[];
}

export interface ApproveDistributePayload {
  transactionId: string;
  distributedBy: string;
  cssdShift?: CssdShift;
  referenceDocNo?: string;
  notes?: string;
  verifiedItems?: VerifiedItemUpdate[];
}

export interface ApproveUnitReceiptPayload {
  transactionId: string;
  receivedBy: string;
  notes?: string;
  verifiedItems: VerifiedItemUpdate[];
}

export interface SubmitFollowUpPayload {
  transactionId: string;
  submittedBy: string;
  followUpNotes?: string;
  // Key = transactionItemId, Value = tambahan qty sisa yang diserahkan unit
  addedQtyByItemId: Record<string, number>;
}

export interface ApproveFollowUpPayload {
  transactionId: string;
  verifiedBy: string;
  cssdShift?: CssdShift;
  notes?: string;
  // Key = transactionItemId, Value = qty susulan yang disetujui CSSD
  approvedQtyByItemId: Record<string, number>;
}

interface CssdStore extends CssdStateData {
  currentUserId: string;
  toast: ToastMessage | null;

  switchUser: (userId: string) => void;
  showToast: (message: string, type?: ToastType) => void;
  clearToast: () => void;
  resetDummyData: () => void;

  // Master Data CRUD (Create, Update, Delete)
  addUnit: (input: { code: string; name: string; category: UnitCategory }) => void;
  updateUnit: (
    unitId: string,
    input: { code: string; name: string; category: UnitCategory }
  ) => void;
  deleteUnit: (unitId: string) => void;
  toggleUnitActive: (unitId: string) => void;

  addInstrumentSet: (input: {
    code: string;
    name: string;
    category: string;
    currentUnitId: string;
    ownershipType?: SetOwnershipType;
    ownerUnitId?: string | null;
    status: InstrumentSetStatus;
    sterileExpiredAt: string | null;
    notes?: string;
    components: {
      itemCode: string;
      itemName: string;
      expectedQty: number;
      unitMeasure: string;
    }[];
  }) => void;
  updateInstrumentSet: (
    setId: string,
    input: {
      code: string;
      name: string;
      category: string;
      currentUnitId: string;
      ownershipType: SetOwnershipType;
      ownerUnitId: string | null;
      status: InstrumentSetStatus;
      sterileExpiredAt: string | null;
    }
  ) => void;
  deleteInstrumentSet: (setId: string) => void;

  addSetComponent: (input: {
    instrumentSetId: string;
    itemCode: string;
    itemName: string;
    expectedQty: number;
    unitMeasure: string;
  }) => void;
  deleteSetComponent: (componentId: string) => void;

  addBmhpItem: (input: {
    code: string;
    name: string;
    category: string;
    unitMeasure: string;
    currentStock: number;
    minStock: number;
    currentUnitId: string;
    sterileExpiredAt: string | null;
  }) => void;
  updateBmhpItem: (
    bmhpId: string,
    input: {
      code: string;
      name: string;
      category: string;
      unitMeasure: string;
      currentStock: number;
      minStock: number;
      sterileExpiredAt: string | null;
    }
  ) => void;
  deleteBmhpItem: (bmhpId: string) => void;
  updateBmhpStock: (bmhpId: string, newStock: number) => void;

  addUser: (input: {
    username: string;
    fullName: string;
    role: UserRole;
    unitId: string | null;
  }) => void;
  updateUser: (
    userId: string,
    input: {
      username: string;
      fullName: string;
      role: UserRole;
      unitId: string | null;
    }
  ) => void;
  deleteUser: (userId: string) => void;
  toggleUserActive: (userId: string) => void;

  // Bulk Import
  importUnits: (rows: UnitImportExportRow[]) => number;
  importInstrumentSetsWithComponents: (
    rows: InstrumentSetComponentImportExportRow[]
  ) => { setsAdded: number; componentsAdded: number };
  importBmhpItems: (rows: BmhpImportExportRow[]) => number;
  importUsers: (rows: UserImportExportRow[]) => number;

  // Operasional CSSD
  updateSetStatus: (
    setId: string,
    status: InstrumentSetStatus,
    sterileExpiredAt?: string | null,
    notes?: string
  ) => void;

  // Workflow Approval 2 Arah & Pelunasan Susulan di Dokumen yang Sama
  requestHandoverToCssd: (
    payload: RequestDirtyHandoverPayload
  ) => HandoverTransaction;
  approveDirtyHandoverByCssd: (payload: ApproveDirtyHandoverPayload) => void;
  requestSterilePickupFromCssd: (
    payload: RequestSterilePickupPayload
  ) => HandoverTransaction;
  approveAndDistributeByCssd: (payload: ApproveDistributePayload) => void;
  approveSterileReceiptByUnit: (payload: ApproveUnitReceiptPayload) => void;
  submitFollowUpHandover: (payload: SubmitFollowUpPayload) => void;
  approveFollowUpHandover: (payload: ApproveFollowUpPayload) => void;
  cancelHandoverTransaction: (transactionId: string, reason?: string) => void;
}

function buildTransactionNo(count: number, type: TransactionType): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const seq = String(count + 1).padStart(3, '0');
  const prefix = type === 'HANDOVER_TO_CSSD' ? 'TRX-KOTOR' : 'TRX-STERIL';
  return `${prefix}-${datePart}-${seq}`;
}

export const useCssdStore = create<CssdStore>((set, get) => ({
  ...createInitialCssdData(),
  currentUserId: 'usr-admin',
  toast: null,

  switchUser: (userId) => {
    const user = get().users.find((u) => u.id === userId);
    if (!user) return;
    set({ currentUserId: userId });
    get().showToast(`Beralih ke akun ${user.fullName} (${user.role})`, 'info');
  },

  showToast: (message, type = 'success') => {
    const id = uid('toast');
    set({ toast: { id, type, message } });
    setTimeout(() => {
      if (get().toast?.id === id) {
        set({ toast: null });
      }
    }, 4500);
  },

  clearToast: () => set({ toast: null }),

  resetDummyData: () => {
    const fresh = createInitialCssdData();
    set({ ...fresh, currentUserId: 'usr-admin' });
    get().showToast('Data simulasi CSSD berhasil di-reset ke kondisi awal.', 'info');
  },

  // ==========================================
  // MASTER DATA CRUD (UNITS)
  // ==========================================

  addUnit: (input) => {
    const now = new Date().toISOString();
    const newUnit: Unit = {
      id: uid('unit'),
      code: input.code.trim().toUpperCase(),
      name: input.name.trim(),
      category: input.category,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    set((s) => ({ units: [...s.units, newUnit] }));
    get().showToast(`Unit ${newUnit.code} — ${newUnit.name} berhasil ditambahkan.`);
  },

  updateUnit: (unitId, input) => {
    const now = new Date().toISOString();
    set((s) => ({
      units: s.units.map((u) =>
        u.id === unitId
          ? {
              ...u,
              code: input.code.trim().toUpperCase(),
              name: input.name.trim(),
              category: input.category,
              updatedAt: now,
            }
          : u
      ),
    }));
    get().showToast('Data unit berhasil diperbarui.');
  },

  deleteUnit: (unitId) => {
    if (unitId === 'unit-cssd') {
      get().showToast('Unit Instalasi CSSD Pusat tidak dapat dihapus.', 'warning');
      return;
    }
    set((s) => ({
      units: s.units.filter((u) => u.id !== unitId),
    }));
    get().showToast('Unit berhasil dihapus.', 'info');
  },

  toggleUnitActive: (unitId) => {
    const now = new Date().toISOString();
    set((s) => ({
      units: s.units.map((u) =>
        u.id === unitId ? { ...u, isActive: !u.isActive, updatedAt: now } : u
      ),
    }));
    get().showToast('Status aktif unit diperbarui.', 'info');
  },

  // ==========================================
  // MASTER DATA CRUD (INSTRUMENT SETS)
  // ==========================================

  addInstrumentSet: (input) => {
    const now = new Date().toISOString();
    const setId = uid('set');
    const ownershipType: SetOwnershipType = input.ownershipType ?? 'CSSD';
    const ownerUnitId =
      ownershipType === 'UNIT'
        ? input.ownerUnitId || input.currentUnitId
        : null;

    const newSet: InstrumentSet = {
      id: setId,
      code: input.code.trim().toUpperCase(),
      name: input.name.trim(),
      category: input.category.trim(),
      status: input.status,
      currentUnitId: input.currentUnitId,
      ownershipType,
      ownerUnitId,
      sterileExpiredAt: input.sterileExpiredAt || null,
      notes: input.notes?.trim() || null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };

    const newComponents: SetComponent[] = input.components.map((c) => ({
      id: uid('cmp'),
      instrumentSetId: setId,
      itemCode: c.itemCode.trim().toUpperCase(),
      itemName: c.itemName.trim(),
      expectedQty: Math.max(1, c.expectedQty),
      unitMeasure: c.unitMeasure.trim() || 'Pcs',
      notes: null,
      createdAt: now,
      updatedAt: now,
    }));

    set((s) => ({
      instrumentSets: [newSet, ...s.instrumentSets],
      setComponents: [...s.setComponents, ...newComponents],
    }));

    const ownerLabel = ownershipType === 'UNIT' ? 'Milik Unit' : 'Milik CSSD';
    get().showToast(
      `Set ${newSet.code} (${ownerLabel}, ${newComponents.length} komponen) berhasil ditambahkan.`
    );
  },

  updateInstrumentSet: (setId, input) => {
    const now = new Date().toISOString();
    const ownerUnitId =
      input.ownershipType === 'UNIT'
        ? input.ownerUnitId || input.currentUnitId
        : null;

    set((s) => ({
      instrumentSets: s.instrumentSets.map((item) =>
        item.id === setId
          ? {
              ...item,
              code: input.code.trim().toUpperCase(),
              name: input.name.trim(),
              category: input.category.trim(),
              currentUnitId: input.currentUnitId,
              ownershipType: input.ownershipType,
              ownerUnitId,
              status: input.status,
              sterileExpiredAt: input.sterileExpiredAt || null,
              updatedAt: now,
            }
          : item
      ),
    }));
    get().showToast('Data set instrumen berhasil diperbarui.');
  },

  deleteInstrumentSet: (setId) => {
    set((s) => ({
      instrumentSets: s.instrumentSets.filter((item) => item.id !== setId),
      setComponents: s.setComponents.filter((c) => c.instrumentSetId !== setId),
    }));
    get().showToast('Set instrumen beserta komponennya berhasil dihapus.', 'info');
  },

  addSetComponent: (input) => {
    const now = new Date().toISOString();
    const newComp: SetComponent = {
      id: uid('cmp'),
      instrumentSetId: input.instrumentSetId,
      itemCode: input.itemCode.trim().toUpperCase(),
      itemName: input.itemName.trim(),
      expectedQty: Math.max(1, input.expectedQty),
      unitMeasure: input.unitMeasure.trim() || 'Pcs',
      notes: null,
      createdAt: now,
      updatedAt: now,
    };
    set((s) => ({ setComponents: [...s.setComponents, newComp] }));
    get().showToast(`Komponen "${newComp.itemName}" ditambahkan ke set.`);
  },

  deleteSetComponent: (componentId) => {
    set((s) => ({
      setComponents: s.setComponents.filter((c) => c.id !== componentId),
    }));
    get().showToast('Komponen dihapus dari set.', 'info');
  },

  // ==========================================
  // MASTER DATA CRUD (BMHP)
  // ==========================================

  addBmhpItem: (input) => {
    const now = new Date().toISOString();
    const newItem: BmhpItem = {
      id: uid('bmhp'),
      code: input.code.trim().toUpperCase(),
      name: input.name.trim(),
      category: input.category.trim(),
      unitMeasure: input.unitMeasure.trim() || 'Pcs',
      currentStock: Math.max(0, input.currentStock),
      minStock: Math.max(0, input.minStock),
      currentUnitId: input.currentUnitId,
      sterileExpiredAt: input.sterileExpiredAt || null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    set((s) => ({ bmhpItems: [newItem, ...s.bmhpItems] }));
    get().showToast(`Item BMHP ${newItem.code} berhasil ditambahkan.`);
  },

  updateBmhpItem: (bmhpId, input) => {
    const now = new Date().toISOString();
    set((s) => ({
      bmhpItems: s.bmhpItems.map((b) =>
        b.id === bmhpId
          ? {
              ...b,
              code: input.code.trim().toUpperCase(),
              name: input.name.trim(),
              category: input.category.trim(),
              unitMeasure: input.unitMeasure.trim() || 'Pcs',
              currentStock: Math.max(0, input.currentStock),
              minStock: Math.max(0, input.minStock),
              sterileExpiredAt: input.sterileExpiredAt || null,
              updatedAt: now,
            }
          : b
      ),
    }));
    get().showToast('Data item BMHP berhasil diperbarui.');
  },

  deleteBmhpItem: (bmhpId) => {
    set((s) => ({
      bmhpItems: s.bmhpItems.filter((b) => b.id !== bmhpId),
    }));
    get().showToast('Item BMHP berhasil dihapus.', 'info');
  },

  updateBmhpStock: (bmhpId, newStock) => {
    const now = new Date().toISOString();
    set((s) => ({
      bmhpItems: s.bmhpItems.map((b) =>
        b.id === bmhpId
          ? { ...b, currentStock: Math.max(0, newStock), updatedAt: now }
          : b
      ),
    }));
    get().showToast('Stok BMHP diperbarui.');
  },

  // ==========================================
  // MASTER DATA CRUD (USERS)
  // ==========================================

  addUser: (input) => {
    const now = new Date().toISOString();
    const newUser: User = {
      id: uid('usr'),
      username: input.username.trim().toLowerCase(),
      fullName: input.fullName.trim(),
      role: input.role,
      unitId: input.role === 'ADMIN' ? null : input.unitId,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    set((s) => ({ users: [...s.users, newUser] }));
    get().showToast(`Akun ${newUser.username} (${newUser.role}) berhasil ditambahkan.`);
  },

  updateUser: (userId, input) => {
    const now = new Date().toISOString();
    set((s) => ({
      users: s.users.map((u) =>
        u.id === userId
          ? {
              ...u,
              username: input.username.trim().toLowerCase(),
              fullName: input.fullName.trim(),
              role: input.role,
              unitId: input.role === 'ADMIN' ? null : input.unitId,
              updatedAt: now,
            }
          : u
      ),
    }));
    get().showToast('Data user berhasil diperbarui.');
  },

  deleteUser: (userId) => {
    if (userId === get().currentUserId) {
      get().showToast('Akun yang sedang aktif digunakan tidak dapat dihapus.', 'warning');
      return;
    }
    set((s) => ({
      users: s.users.filter((u) => u.id !== userId),
    }));
    get().showToast('Akun user berhasil dihapus.', 'info');
  },

  toggleUserActive: (userId) => {
    const now = new Date().toISOString();
    set((s) => ({
      users: s.users.map((u) =>
        u.id === userId ? { ...u, isActive: !u.isActive, updatedAt: now } : u
      ),
    }));
    get().showToast('Status aktif akun diperbarui.', 'info');
  },

  // ==========================================
  // BULK IMPORT
  // ==========================================

  importUnits: (rows) => {
    const now = new Date().toISOString();
    const existingCodes = new Set(get().units.map((u) => u.code.toUpperCase()));
    const toAdd: Unit[] = [];

    for (const r of rows) {
      const code = r.code.trim().toUpperCase();
      if (!code || existingCodes.has(code)) continue;
      existingCodes.add(code);
      toAdd.push({
        id: uid('unit'),
        code,
        name: r.name.trim(),
        category: r.category,
        isActive: r.isActive,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (toAdd.length > 0) {
      set((s) => ({ units: [...s.units, ...toAdd] }));
    }
    get().showToast(`Import selesai: ${toAdd.length} unit baru berhasil masuk.`);
    return toAdd.length;
  },

  importInstrumentSetsWithComponents: (rows) => {
    const now = new Date().toISOString();
    const { units, instrumentSets } = get();
    const unitByCode = new Map(units.map((u) => [u.code.toUpperCase(), u.id]));
    const setByCode = new Map(instrumentSets.map((s) => [s.code.toUpperCase(), s.id]));

    const newSets: InstrumentSet[] = [];
    const newComponents: SetComponent[] = [];

    for (const r of rows) {
      const setCode = r.setCode.trim().toUpperCase();
      let setId = setByCode.get(setCode);

      if (!setId) {
        setId = uid('set');
        setByCode.set(setCode, setId);
        const unitId =
          unitByCode.get(r.currentUnitCode.trim().toUpperCase()) ?? 'unit-cssd';
        newSets.push({
          id: setId,
          code: setCode,
          name: r.setName.trim(),
          category: r.setCategory.trim(),
          status: r.status,
          currentUnitId: unitId,
          ownershipType: 'CSSD',
          ownerUnitId: null,
          sterileExpiredAt: r.sterileExpiredAt?.trim() || null,
          notes: 'Imported massal',
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });
      }

      newComponents.push({
        id: uid('cmp'),
        instrumentSetId: setId,
        itemCode: r.componentItemCode.trim().toUpperCase(),
        itemName: r.componentItemName.trim(),
        expectedQty: Math.max(1, Number(r.expectedQty) || 1),
        unitMeasure: r.unitMeasure.trim() || 'Pcs',
        notes: null,
        createdAt: now,
        updatedAt: now,
      });
    }

    set((s) => ({
      instrumentSets: [...newSets, ...s.instrumentSets],
      setComponents: [...s.setComponents, ...newComponents],
    }));

    get().showToast(
      `Import selesai: ${newSets.length} set baru & ${newComponents.length} komponen ditambahkan.`
    );
    return { setsAdded: newSets.length, componentsAdded: newComponents.length };
  },

  importBmhpItems: (rows) => {
    const now = new Date().toISOString();
    const { units, bmhpItems } = get();
    const unitByCode = new Map(units.map((u) => [u.code.toUpperCase(), u.id]));
    const existingCodes = new Set(bmhpItems.map((b) => b.code.toUpperCase()));
    const toAdd: BmhpItem[] = [];

    for (const r of rows) {
      const code = r.code.trim().toUpperCase();
      if (!code || existingCodes.has(code)) continue;
      existingCodes.add(code);
      toAdd.push({
        id: uid('bmhp'),
        code,
        name: r.name.trim(),
        category: r.category.trim(),
        unitMeasure: r.unitMeasure.trim() || 'Pcs',
        currentStock: Math.max(0, Number(r.currentStock) || 0),
        minStock: Math.max(0, Number(r.minStock) || 0),
        currentUnitId:
          unitByCode.get(r.currentUnitCode.trim().toUpperCase()) ?? 'unit-cssd',
        sterileExpiredAt: r.sterileExpiredAt?.trim() || null,
        isActive: r.isActive,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (toAdd.length > 0) {
      set((s) => ({ bmhpItems: [...toAdd, ...s.bmhpItems] }));
    }
    get().showToast(`Import selesai: ${toAdd.length} item BMHP baru ditambahkan.`);
    return toAdd.length;
  },

  importUsers: (rows) => {
    const now = new Date().toISOString();
    const { units, users } = get();
    const unitByCode = new Map(units.map((u) => [u.code.toUpperCase(), u.id]));
    const existingUsernames = new Set(users.map((u) => u.username.toLowerCase()));
    const toAdd: User[] = [];

    for (const r of rows) {
      const username = r.username.trim().toLowerCase();
      if (!username || existingUsernames.has(username)) continue;
      existingUsernames.add(username);
      const unitId =
        r.role === 'ADMIN'
          ? null
          : unitByCode.get(r.unitCode.trim().toUpperCase()) ?? null;

      toAdd.push({
        id: uid('usr'),
        username,
        fullName: r.fullName.trim(),
        role: r.role,
        unitId,
        isActive: r.isActive,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (toAdd.length > 0) {
      set((s) => ({ users: [...s.users, ...toAdd] }));
    }
    get().showToast(`Import selesai: ${toAdd.length} user baru ditambahkan.`);
    return toAdd.length;
  },

  // ==========================================
  // OPERASIONAL CSSD
  // ==========================================

  updateSetStatus: (setId, status, sterileExpiredAt, notes) => {
    const now = new Date().toISOString();
    set((s) => ({
      instrumentSets: s.instrumentSets.map((item) =>
        item.id === setId
          ? {
              ...item,
              status,
              sterileExpiredAt:
                sterileExpiredAt !== undefined
                  ? sterileExpiredAt
                  : item.sterileExpiredAt,
              notes: notes !== undefined ? notes : item.notes,
              updatedAt: now,
            }
          : item
      ),
    }));
    get().showToast(`Status set diperbarui menjadi ${status}.`);
  },

  // ==========================================
  // ALUR 1: PENYERAHAN ALAT KOTOR (UNIT -> CSSD)
  // ==========================================

  requestHandoverToCssd: (payload) => {
    const now = new Date().toISOString();
    const trxId = uid('trx');
    const trxNo = buildTransactionNo(
      get().handoverTransactions.length,
      'HANDOVER_TO_CSSD'
    );

    // Cek apakah set yang diserahkan kotor sebelumnya memiliki selisih tertahan di unit
    // dari transaksi distribusi steril terakhir ke unit tersebut
    const { handoverTransactions, handoverTransactionItems } = get();
    const lastPickupForSet = handoverTransactions.find(
      (t) =>
        t.transactionType === 'PICKUP_FROM_CSSD' &&
        t.toUnitId === payload.fromUnitId &&
        t.targetSetId === payload.targetSetId
    );
    const heldAtUnitByComponentId = new Map<string, number>();
    if (lastPickupForSet) {
      for (const prevItem of handoverTransactionItems) {
        if (
          prevItem.transactionId === lastPickupForSet.id &&
          prevItem.setComponentId &&
          prevItem.discrepancyQty > 0
        ) {
          heldAtUnitByComponentId.set(
            prevItem.setComponentId,
            prevItem.discrepancyQty
          );
        }
      }
    }

    const trxItems: HandoverTransactionItem[] = payload.items.map((item) => {
      const heldAtUnit = item.setComponentId
        ? heldAtUnitByComponentId.get(item.setComponentId) ?? 0
        : 0;
      const effectiveSubmitted = Math.min(
        item.expectedQty,
        item.submittedQty + heldAtUnit
      );
      const discrepancyQty = item.expectedQty - effectiveSubmitted;

      const noteParts: string[] = [];
      if (item.notes?.trim()) noteParts.push(item.notes.trim());
      if (heldAtUnit > 0) {
        noteParts.push(
          `Rekonsiliasi: ${item.submittedQty} diserahkan langsung + ${heldAtUnit} sudah ada di unit`
        );
      }

      return {
        id: uid('trxi'),
        transactionId: trxId,
        itemType: item.itemType,
        instrumentSetId: item.instrumentSetId,
        setComponentId: item.setComponentId,
        bmhpItemId: item.bmhpItemId,
        itemNameSnapshot: item.itemNameSnapshot,
        expectedQty: item.expectedQty,
        submittedQty: effectiveSubmitted,
        discrepancyQty,
        isChecked: item.isChecked,
        itemCondition: discrepancyQty > 0 ? 'MISSING' : item.itemCondition,
        notes: noteParts.length > 0 ? noteParts.join(' | ') : null,
        createdAt: now,
      };
    });

    const mergedNotes: string[] = [];
    if (payload.notes?.trim()) mergedNotes.push(payload.notes.trim());
    if (heldAtUnitByComponentId.size > 0) {
      mergedNotes.push(
        'Termasuk rekonsiliasi sisa item yang sebelumnya berada di unit.'
      );
    }

    const newTrx: HandoverTransaction = {
      id: trxId,
      transactionNo: trxNo,
      transactionType: 'HANDOVER_TO_CSSD',
      formCategory: payload.formCategory,
      sterilizationMethod: payload.sterilizationMethod,
      packagingType: payload.packagingType ?? null,
      targetSetId: payload.targetSetId,
      fromUnitId: payload.fromUnitId,
      toUnitId: 'unit-cssd',
      handedOverBy: payload.handedOverBy.trim(),
      receivedBy: 'Menunggu Verifikasi CSSD',
      transactionAt: now,
      referenceDocNo: payload.referenceDocNo?.trim() || null,
      notes: mergedNotes.length > 0 ? mergedNotes.join(' ') : null,
      hasDiscrepancy: trxItems.some((i) => i.discrepancyQty !== 0),
      status: 'PENDING_CSSD_APPROVAL',
      cssdApprovedBy: null,
      cssdApprovedAt: null,
      unitApprovedBy: payload.handedOverBy.trim(),
      unitApprovedAt: now,
      pendingFollowUpBy: null,
      pendingFollowUpAt: null,
      createdByUserId: get().currentUserId,
      createdAt: now,
      updatedAt: now,
    };

    set((s) => ({
      handoverTransactions: [newTrx, ...s.handoverTransactions],
      handoverTransactionItems: [...trxItems, ...s.handoverTransactionItems],
    }));

    get().showToast(
      `Pengajuan penyerahan alat kotor ${trxNo} dikirim. Menunggu verifikasi & approve CSSD.`,
      'info'
    );
    return newTrx;
  },

  approveDirtyHandoverByCssd: (payload) => {
    const trx = get().handoverTransactions.find(
      (t) => t.id === payload.transactionId
    );
    if (!trx || trx.status !== 'PENDING_CSSD_APPROVAL') return;

    const now = new Date().toISOString();
    const updateMap = new Map(payload.verifiedItems.map((v) => [v.itemId, v]));

    let totalShortage = 0;
    let hasDiscrepancy = false;

    const updatedAllItems = get().handoverTransactionItems.map((item) => {
      if (item.transactionId !== trx.id) return item;
      const upd = updateMap.get(item.id);
      const submittedQty = upd ? Math.max(0, upd.submittedQty) : item.submittedQty;
      const discrepancyQty = item.expectedQty - submittedQty;
      const condition: ItemCondition =
        discrepancyQty > 0
          ? 'MISSING'
          : upd?.itemCondition ?? item.itemCondition;

      if (discrepancyQty !== 0 || condition !== 'GOOD') {
        hasDiscrepancy = true;
      }
      if (discrepancyQty > 0) {
        totalShortage += discrepancyQty;
      }

      return {
        ...item,
        submittedQty,
        discrepancyQty,
        isChecked: upd ? upd.isChecked : true,
        itemCondition: condition,
        notes: upd?.notes !== undefined ? upd.notes.trim() || null : item.notes,
      };
    });

    const nextTrxStatus = hasDiscrepancy
      ? 'COMPLETED_WITH_DISCREPANCY'
      : 'COMPLETED';

    const targetSetId =
      trx.targetSetId ??
      updatedAllItems.find(
        (i) => i.transactionId === trx.id && i.instrumentSetId
      )?.instrumentSetId ??
      null;

    set((s) => ({
      handoverTransactionItems: updatedAllItems,
      handoverTransactions: s.handoverTransactions.map((t) =>
        t.id === trx.id
          ? {
              ...t,
              receivedBy: payload.verifiedBy.trim(),
              cssdShift: payload.cssdShift ?? t.cssdShift,
              referenceDocNo:
                payload.referenceDocNo?.trim() || t.referenceDocNo,
              notes: payload.notes?.trim() || t.notes,
              hasDiscrepancy,
              status: nextTrxStatus,
              cssdApprovedBy: payload.verifiedBy.trim(),
              cssdApprovedAt: now,
              updatedAt: now,
            }
          : t
      ),
      instrumentSets: s.instrumentSets.map((instSet) => {
        if (!targetSetId || instSet.id !== targetSetId) return instSet;
        return {
          ...instSet,
          currentUnitId: 'unit-cssd',
          status: hasDiscrepancy ? 'INCOMPLETE' : 'DIRTY',
          notes: hasDiscrepancy
            ? `Selisih ${totalShortage} item saat verifikasi CSSD (${trx.transactionNo})`
            : `Diterima lengkap di CSSD (${trx.transactionNo}), siap dekontaminasi.`,
          updatedAt: now,
        };
      }),
    }));

    if (hasDiscrepancy) {
      get().showToast(
        `Verifikasi ${trx.transactionNo} selesai dengan SELISIH (${totalShortage} item kurang/bermasalah). Status set menjadi INCOMPLETE.`,
        'warning'
      );
    } else {
      get().showToast(
        `Verifikasi ${trx.transactionNo} LENGKAP. Set diterima di CSSD (status DIRTY).`,
        'success'
      );
    }
  },

  // ==========================================
  // ALUR 2: PENGAMBILAN ALAT STERIL (CSSD -> UNIT, MULTI-SET & SEBAGIAN TERTAHAN DI UNIT)
  // ==========================================

  requestSterilePickupFromCssd: (payload) => {
    const now = new Date().toISOString();
    const trxId = uid('trx');
    const trxNo = buildTransactionNo(
      get().handoverTransactions.length,
      'PICKUP_FROM_CSSD'
    );

    const trxItems: HandoverTransactionItem[] = payload.items.map((item) => {
      const discrepancyQty = item.expectedQty - item.submittedQty;
      return {
        id: uid('trxi'),
        transactionId: trxId,
        itemType: item.itemType,
        instrumentSetId: item.instrumentSetId,
        setComponentId: item.setComponentId,
        bmhpItemId: item.bmhpItemId,
        itemNameSnapshot: item.itemNameSnapshot,
        expectedQty: item.expectedQty,
        submittedQty: item.submittedQty,
        discrepancyQty,
        isChecked: item.isChecked ?? false,
        itemCondition: item.itemCondition ?? 'GOOD',
        notes: item.notes?.trim() || null,
        createdAt: now,
      };
    });

    const newTrx: HandoverTransaction = {
      id: trxId,
      transactionNo: trxNo,
      transactionType: 'PICKUP_FROM_CSSD',
      formCategory: payload.formCategory,
      sterilizationMethod: payload.sterilizationMethod,
      packagingType: payload.packagingType ?? null,
      targetSetId: payload.targetSetId,
      fromUnitId: 'unit-cssd',
      toUnitId: payload.toUnitId,
      handedOverBy: 'Menunggu Distribusi CSSD',
      receivedBy: payload.requestedBy.trim(),
      transactionAt: now,
      referenceDocNo: payload.referenceDocNo?.trim() || null,
      notes: payload.notes?.trim() || null,
      hasDiscrepancy: trxItems.some((i) => i.discrepancyQty !== 0),
      status: 'PENDING_CSSD_APPROVAL',
      cssdApprovedBy: null,
      cssdApprovedAt: null,
      unitApprovedBy: null,
      unitApprovedAt: null,
      pendingFollowUpBy: null,
      pendingFollowUpAt: null,
      createdByUserId: get().currentUserId,
      createdAt: now,
      updatedAt: now,
    };

    set((s) => ({
      handoverTransactions: [newTrx, ...s.handoverTransactions],
      handoverTransactionItems: [...trxItems, ...s.handoverTransactionItems],
    }));

    get().showToast(
      `Permintaan alat steril ${trxNo} dikirim ke CSSD. Menunggu verifikasi & distribusi.`,
      'info'
    );
    return newTrx;
  },

  approveAndDistributeByCssd: (payload) => {
    const trx = get().handoverTransactions.find(
      (t) => t.id === payload.transactionId
    );
    if (!trx || trx.status !== 'PENDING_CSSD_APPROVAL') return;

    const now = new Date().toISOString();
    const updateMap = new Map(
      (payload.verifiedItems ?? []).map((v) => [v.itemId, v])
    );

    const updatedAllItems = get().handoverTransactionItems.map((item) => {
      if (item.transactionId !== trx.id) return item;
      const upd = updateMap.get(item.id);
      const submittedQty = upd ? Math.max(0, upd.submittedQty) : item.submittedQty;
      const discrepancyQty = item.expectedQty - submittedQty;
      return {
        ...item,
        submittedQty,
        discrepancyQty,
        isChecked: true,
        notes: upd?.notes !== undefined ? upd.notes.trim() || null : item.notes,
      };
    });

    const trxBmhpItems = updatedAllItems.filter(
      (i) => i.transactionId === trx.id && i.itemType === 'BMHP' && i.bmhpItemId
    );

    set((s) => ({
      handoverTransactionItems: updatedAllItems,
      handoverTransactions: s.handoverTransactions.map((t) =>
        t.id === trx.id
          ? {
              ...t,
              handedOverBy: payload.distributedBy.trim(),
              cssdShift: payload.cssdShift ?? t.cssdShift,
              referenceDocNo:
                payload.referenceDocNo?.trim() || t.referenceDocNo,
              notes: payload.notes?.trim() || t.notes,
              status: 'DISTRIBUTED_PENDING_UNIT',
              cssdApprovedBy: payload.distributedBy.trim(),
              cssdApprovedAt: now,
              updatedAt: now,
            }
          : t
      ),
      bmhpItems: s.bmhpItems.map((bmhp) => {
        const matched = trxBmhpItems.find((i) => i.bmhpItemId === bmhp.id);
        if (!matched) return bmhp;
        return {
          ...bmhp,
          currentStock: Math.max(0, bmhp.currentStock - matched.submittedQty),
          updatedAt: now,
        };
      }),
    }));

    get().showToast(
      `Distribusi ${trx.transactionNo} disetujui CSSD & stok BMHP disesuaikan. Menunggu approve penerimaan dari Unit.`,
      'success'
    );
  },

  approveSterileReceiptByUnit: (payload) => {
    const trx = get().handoverTransactions.find(
      (t) => t.id === payload.transactionId
    );
    if (!trx || trx.status !== 'DISTRIBUTED_PENDING_UNIT') return;

    const now = new Date().toISOString();
    const updateMap = new Map(payload.verifiedItems.map((v) => [v.itemId, v]));

    let totalShortage = 0;
    let hasDiscrepancy = false;

    const updatedAllItems = get().handoverTransactionItems.map((item) => {
      if (item.transactionId !== trx.id) return item;
      const upd = updateMap.get(item.id);
      const submittedQty = upd ? Math.max(0, upd.submittedQty) : item.submittedQty;
      const discrepancyQty = item.expectedQty - submittedQty;
      const condition: ItemCondition =
        discrepancyQty > 0
          ? 'MISSING'
          : upd?.itemCondition ?? item.itemCondition;

      if (discrepancyQty !== 0 || condition !== 'GOOD') {
        hasDiscrepancy = true;
      }
      if (discrepancyQty > 0) {
        totalShortage += discrepancyQty;
      }

      return {
        ...item,
        submittedQty,
        discrepancyQty,
        isChecked: upd ? upd.isChecked : true,
        itemCondition: condition,
        notes: upd?.notes !== undefined ? upd.notes.trim() || null : item.notes,
      };
    });

    const affectedSetIds = new Set<string>();
    if (trx.targetSetId) affectedSetIds.add(trx.targetSetId);
    for (const item of updatedAllItems) {
      if (item.transactionId === trx.id && item.instrumentSetId) {
        affectedSetIds.add(item.instrumentSetId);
      }
    }

    set((s) => ({
      handoverTransactionItems: updatedAllItems,
      handoverTransactions: s.handoverTransactions.map((t) =>
        t.id === trx.id
          ? {
              ...t,
              receivedBy: payload.receivedBy.trim(),
              notes: payload.notes?.trim() || t.notes,
              hasDiscrepancy,
              status: hasDiscrepancy
                ? 'COMPLETED_WITH_DISCREPANCY'
                : 'COMPLETED',
              unitApprovedBy: payload.receivedBy.trim(),
              unitApprovedAt: now,
              updatedAt: now,
            }
          : t
      ),
      instrumentSets: s.instrumentSets.map((instSet) => {
        if (!affectedSetIds.has(instSet.id)) return instSet;
        const setHasIssue = updatedAllItems.some(
          (i) =>
            i.transactionId === trx.id &&
            i.instrumentSetId === instSet.id &&
            (i.discrepancyQty !== 0 || i.itemCondition !== 'GOOD')
        );
        return {
          ...instSet,
          currentUnitId: trx.toUnitId,
          status: setHasIssue ? 'INCOMPLETE' : 'IN_USE',
          notes: setHasIssue
            ? `Diterima Unit dengan selisih/tertahan item (${trx.transactionNo})`
            : `Diterima lengkap oleh Unit (${trx.transactionNo})`,
          updatedAt: now,
        };
      }),
    }));

    if (hasDiscrepancy) {
      get().showToast(
        `Penerimaan ${trx.transactionNo} dikonfirmasi Unit dengan catatan selisih (${totalShortage} item).`,
        'warning'
      );
    } else {
      get().showToast(
        `Penerimaan ${trx.transactionNo} dikonfirmasi LENGKAP. ${affectedSetIds.size} set kini berpindah ke Unit.`,
        'success'
      );
    }
  },

  // ==========================================
  // ALUR 3: SUSULAN KEKURANGAN DI DOKUMEN / TRANSAKSI YANG SAMA
  // ==========================================

  submitFollowUpHandover: (payload) => {
    const trx = get().handoverTransactions.find(
      (t) => t.id === payload.transactionId
    );
    if (!trx) return;

    const now = new Date().toISOString();
    const followUpNote = payload.followUpNotes?.trim();

    set((s) => ({
      handoverTransactionItems: s.handoverTransactionItems.map((item) => {
        if (item.transactionId !== trx.id) return item;
        const added = Math.max(0, payload.addedQtyByItemId[item.id] ?? 0);
        if (added <= 0) return item;
        const tag = `[Susulan +${added} oleh ${payload.submittedBy.trim()}${
          followUpNote ? `: ${followUpNote}` : ''
        }]`;
        return {
          ...item,
          notes: item.notes ? `${item.notes} | ${tag}` : tag,
        };
      }),
      handoverTransactions: s.handoverTransactions.map((t) =>
        t.id === trx.id
          ? {
              ...t,
              pendingFollowUpBy: payload.submittedBy.trim(),
              pendingFollowUpAt: now,
              notes: followUpNote
                ? t.notes
                  ? `${t.notes} | Susulan: ${followUpNote}`
                  : `Susulan: ${followUpNote}`
                : t.notes,
              updatedAt: now,
            }
          : t
      ),
    }));

    get().showToast(
      `Pengajuan susulan kekurangan pada ${trx.transactionNo} dikirim. Menunggu approve CSSD di dokumen yang sama.`,
      'info'
    );
  },

  approveFollowUpHandover: (payload) => {
    const trx = get().handoverTransactions.find(
      (t) => t.id === payload.transactionId
    );
    if (!trx) return;

    const now = new Date().toISOString();
    let stillHasDiscrepancy = false;
    let remainingShortage = 0;

    const updatedAllItems = get().handoverTransactionItems.map((item) => {
      if (item.transactionId !== trx.id) return item;
      const followUpQty = Math.max(
        0,
        payload.approvedQtyByItemId[item.id] ?? 0
      );
      const nextSubmitted = Math.min(
        item.expectedQty,
        item.submittedQty + followUpQty
      );
      const nextDiscrepancy = item.expectedQty - nextSubmitted;
      const nextCondition: ItemCondition =
        nextDiscrepancy > 0 ? 'MISSING' : 'GOOD';

      if (nextDiscrepancy !== 0 || nextCondition !== 'GOOD') {
        stillHasDiscrepancy = true;
      }
      if (nextDiscrepancy > 0) {
        remainingShortage += nextDiscrepancy;
      }

      const approvalTag =
        followUpQty > 0
          ? `[Approve Susulan +${followUpQty} oleh ${payload.verifiedBy.trim()}]`
          : null;

      return {
        ...item,
        submittedQty: nextSubmitted,
        discrepancyQty: nextDiscrepancy,
        isChecked: true,
        itemCondition: nextCondition,
        notes: approvalTag
          ? item.notes
            ? `${item.notes} ${approvalTag}`
            : approvalTag
          : item.notes,
      };
    });

    const targetSetId =
      trx.targetSetId ??
      updatedAllItems.find(
        (i) => i.transactionId === trx.id && i.instrumentSetId
      )?.instrumentSetId ??
      null;

    set((s) => ({
      handoverTransactionItems: updatedAllItems,
      handoverTransactions: s.handoverTransactions.map((t) =>
        t.id === trx.id
          ? {
              ...t,
              receivedBy: payload.verifiedBy.trim(),
              cssdShift: payload.cssdShift ?? t.cssdShift,
              notes: payload.notes?.trim() || t.notes,
              hasDiscrepancy: stillHasDiscrepancy,
              status: stillHasDiscrepancy
                ? 'COMPLETED_WITH_DISCREPANCY'
                : 'COMPLETED',
              cssdApprovedBy: payload.verifiedBy.trim(),
              cssdApprovedAt: now,
              pendingFollowUpBy: null,
              pendingFollowUpAt: null,
              updatedAt: now,
            }
          : t
      ),
      instrumentSets: s.instrumentSets.map((instSet) => {
        if (!targetSetId || instSet.id !== targetSetId) return instSet;
        if (!stillHasDiscrepancy) {
          return {
            ...instSet,
            status: 'DIRTY',
            notes: `Seluruh kekurangan pada ${trx.transactionNo} telah dilengkapi & di-approve CSSD.`,
            updatedAt: now,
          };
        }
        return {
          ...instSet,
          status: 'INCOMPLETE',
          notes: `Sisa kurang ${remainingShortage} item pada ${trx.transactionNo}.`,
          updatedAt: now,
        };
      }),
    }));

    if (stillHasDiscrepancy) {
      get().showToast(
        `Susulan pada ${trx.transactionNo} di-approve. Masih tersisa kekurangan ${remainingShortage} item.`,
        'warning'
      );
    } else {
      get().showToast(
        `Susulan pada ${trx.transactionNo} di-approve LENGKAP. Status transaksi & blanko kini tuntas.`,
        'success'
      );
    }
  },

  cancelHandoverTransaction: (transactionId, reason) => {
    const now = new Date().toISOString();
    set((s) => ({
      handoverTransactions: s.handoverTransactions.map((t) =>
        t.id === transactionId && t.status === 'PENDING_CSSD_APPROVAL'
          ? {
              ...t,
              status: 'CANCELLED',
              notes: reason?.trim() || t.notes,
              updatedAt: now,
            }
          : t
      ),
    }));
    get().showToast('Pengajuan serah-terima dibatalkan.', 'info');
  },
}));