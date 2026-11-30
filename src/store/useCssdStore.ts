// src/store/useCssdStore.ts

import { create } from 'zustand';
import { ApiError, cssdApi } from '../lib/cssdApi';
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
  SingleInstrument,
  SterilizationMethod,
  ToastMessage,
  ToastType,
  Unit,
  UnitCategory,
  UnitImportExportRow,
  User,
  UserImportExportRow,
  UserRole,
} from '../types/cssd';
import {
  findCssdUnitId,
  findUnitById,
  isCssdUnit,
  normalizeId,
  resolveUnitNumericId,
  sameId,
  toOptionalNumericId,
} from '../utils/cssdHelpers';

const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

function normalizeUnit(u: Unit): Unit {
  return { ...u, id: normalizeId(u.id) };
}

function normalizeUser(u: User): User {
  return {
    ...u,
    id: normalizeId(u.id),
    unitId: u.unitId !== null && u.unitId !== undefined ? normalizeId(u.unitId) : null,
  };
}

function normalizeSet(s: InstrumentSet): InstrumentSet {
  return {
    ...s,
    id: normalizeId(s.id),
    currentUnitId: normalizeId(s.currentUnitId),
    ownerUnitId:
      s.ownerUnitId !== null && s.ownerUnitId !== undefined
        ? normalizeId(s.ownerUnitId)
        : null,
  };
}

function normalizeComponent(c: SetComponent): SetComponent {
  return {
    ...c,
    id: normalizeId(c.id),
    instrumentSetId: normalizeId(c.instrumentSetId),
  };
}

function normalizeBmhp(b: BmhpItem): BmhpItem {
  return {
    ...b,
    id: normalizeId(b.id),
    currentUnitId: normalizeId(b.currentUnitId),
  };
}

function normalizeSingleInstrument(s: SingleInstrument): SingleInstrument {
  const sterile = Number(s.sterileStock) || 0;
  const inUse = Number(s.inUseStock) || 0;
  const dirty = Number(s.dirtyStock) || 0;
  const processing = Number(s.processingStock) || 0;
  return {
    ...s,
    id: normalizeId(s.id),
    sterileStock: sterile,
    inUseStock: inUse,
    dirtyStock: dirty,
    processingStock: processing,
    totalStock: sterile + inUse + dirty + processing,
    minStock: Number(s.minStock) || 0,
  };
}

function normalizeTransaction(t: HandoverTransaction): HandoverTransaction {
  return {
    ...t,
    id: normalizeId(t.id),
    targetSetId:
      t.targetSetId !== null && t.targetSetId !== undefined
        ? normalizeId(t.targetSetId)
        : null,
    fromUnitId: normalizeId(t.fromUnitId),
    toUnitId: normalizeId(t.toUnitId),
    createdByUserId: normalizeId(t.createdByUserId),
  };
}

function normalizeTransactionItem(
  i: HandoverTransactionItem
): HandoverTransactionItem {
  return {
    ...i,
    id: normalizeId(i.id),
    transactionId: normalizeId(i.transactionId),
    instrumentSetId:
      i.instrumentSetId !== null && i.instrumentSetId !== undefined
        ? normalizeId(i.instrumentSetId)
        : null,
    setComponentId:
      i.setComponentId !== null && i.setComponentId !== undefined
        ? normalizeId(i.setComponentId)
        : null,
    bmhpItemId:
      i.bmhpItemId !== null && i.bmhpItemId !== undefined
        ? normalizeId(i.bmhpItemId)
        : null,
    singleInstrumentId:
      i.singleInstrumentId !== null && i.singleInstrumentId !== undefined
        ? normalizeId(i.singleInstrumentId)
        : null,
  };
}

export interface CreateHandoverItemInput {
  itemType: HandoverItemType;
  instrumentSetId: string | null;
  setComponentId: string | null;
  bmhpItemId: string | null;
  singleInstrumentId?: string | null;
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
  targetSetId: string | null;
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
  addedQtyByItemId: Record<string, number>;
}

export interface ApproveFollowUpPayload {
  transactionId: string;
  verifiedBy: string;
  cssdShift?: CssdShift;
  notes?: string;
  approvedQtyByItemId: Record<string, number>;
}

interface CssdStore extends Omit<CssdStateData, 'singleInstruments'> {
  singleInstruments: SingleInstrument[];
  currentUserId: string;
  toast: ToastMessage | null;

  switchUser: (userId: string) => void;
  showToast: (message: string, type?: ToastType) => void;
  clearToast: () => void;
  resetDummyData: () => void;
  refreshFromServer: () => Promise<void>;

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

  addSingleInstrument: (input: {
    code: string;
    name: string;
    brand: string;
    category: string;
    unitMeasure: string;
    sterileStock: number;
    minStock: number;
    sterileExpiredAt: string | null;
    notes?: string;
  }) => void;
  updateSingleInstrument: (
    id: string,
    input: {
      code: string;
      name: string;
      brand: string;
      category: string;
      unitMeasure: string;
      sterileStock: number;
      inUseStock?: number;
      dirtyStock?: number;
      processingStock?: number;
      minStock: number;
      sterileExpiredAt: string | null;
      notes?: string;
    }
  ) => void;
  deleteSingleInstrument: (id: string) => void;
  updateSingleInstrumentStock: (id: string, sterileStock: number) => void;
  processSingleInstrumentStage: (
    id: string,
    action: 'START_PROCESSING' | 'MARK_STERILE',
    qty: number,
    sterileExpiredAt?: string | null
  ) => void;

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

  importUnits: (rows: UnitImportExportRow[]) => number;
  importInstrumentSetsWithComponents: (
    rows: InstrumentSetComponentImportExportRow[]
  ) => { setsAdded: number; componentsAdded: number };
  importBmhpItems: (rows: BmhpImportExportRow[]) => number;
  importUsers: (rows: UserImportExportRow[]) => number;

  updateSetStatus: (
    setId: string,
    status: InstrumentSetStatus,
    sterileExpiredAt?: string | null,
    notes?: string
  ) => void;

  requestHandoverToCssd: (payload: RequestDirtyHandoverPayload) => void;
  approveDirtyHandoverByCssd: (payload: ApproveDirtyHandoverPayload) => void;
  requestSterilePickupFromCssd: (payload: RequestSterilePickupPayload) => void;
  approveAndDistributeByCssd: (payload: ApproveDistributePayload) => void;
  approveSterileReceiptByUnit: (payload: ApproveUnitReceiptPayload) => void;
  submitFollowUpHandover: (payload: SubmitFollowUpPayload) => void;
  approveFollowUpHandover: (payload: ApproveFollowUpPayload) => void;
  cancelHandoverTransaction: (transactionId: string, reason?: string) => void;
}

export const useCssdStore = create<CssdStore>((set, get) => ({
  units: [],
  users: [],
  instrumentSets: [],
  setComponents: [],
  bmhpItems: [],
  singleInstruments: [],
  handoverTransactions: [],
  handoverTransactionItems: [],
  currentUserId: '',
  toast: null,

  switchUser: (userId) => {
    const user = get().users.find((u) => sameId(u.id, userId));
    if (!user) return;
    set({ currentUserId: normalizeId(user.id) });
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
    void get().refreshFromServer();
  },

  refreshFromServer: async () => {
    const data = await cssdApi.bootstrap();
    set({
      currentUserId: normalizeId(data.currentUser?.id),
      units: (data.units ?? []).map(normalizeUnit),
      users: (data.users ?? []).map(normalizeUser),
      instrumentSets: (data.instrumentSets ?? []).map(normalizeSet),
      setComponents: (data.setComponents ?? []).map(normalizeComponent),
      bmhpItems: (data.bmhpItems ?? []).map(normalizeBmhp),
      singleInstruments: (data.singleInstruments ?? []).map(
        normalizeSingleInstrument
      ),
      handoverTransactions: (data.handoverTransactions ?? []).map(
        normalizeTransaction
      ),
      handoverTransactionItems: (data.handoverTransactionItems ?? []).map(
        normalizeTransactionItem
      ),
    });
  },

  // ==========================================
  // MASTER DATA CRUD (UNITS)
  // ==========================================

  addUnit: (input) => {
    void (async () => {
      try {
        const res = await cssdApi.createUnit({
          code: input.code.trim().toUpperCase(),
          name: input.name.trim(),
          category: input.category,
        });
        set((s) => ({ units: [...s.units, normalizeUnit(res.data)] }));
        get().showToast(res.message, 'success');
      } catch (err) {
        get().showToast(getErrorMessage(err, 'Gagal menambahkan unit.'), 'error');
      }
    })();
  },

  updateUnit: (unitId, input) => {
    void (async () => {
      try {
        const res = await cssdApi.updateUnit(normalizeId(unitId), {
          code: input.code.trim().toUpperCase(),
          name: input.name.trim(),
          category: input.category,
        });
        const updated = normalizeUnit(res.data);
        set((s) => ({
          units: s.units.map((u) => (sameId(u.id, unitId) ? updated : u)),
        }));
        get().showToast(res.message, 'success');
      } catch (err) {
        get().showToast(getErrorMessage(err, 'Gagal memperbarui unit.'), 'error');
      }
    })();
  },

  deleteUnit: (unitId) => {
    const target = findUnitById(get().units, unitId);
    if (isCssdUnit(target)) {
      get().showToast('Unit Instalasi CSSD Pusat tidak dapat dihapus.', 'warning');
      return;
    }
    void (async () => {
      try {
        const res = await cssdApi.deleteUnit(normalizeId(unitId));
        set((s) => ({
          units: s.units.filter((u) => !sameId(u.id, unitId)),
        }));
        get().showToast(res.message, 'info');
      } catch (err) {
        get().showToast(getErrorMessage(err, 'Gagal menghapus unit.'), 'warning');
      }
    })();
  },

  toggleUnitActive: (unitId) => {
    void (async () => {
      try {
        const res = await cssdApi.toggleUnitActive(normalizeId(unitId));
        const updated = normalizeUnit(res.data);
        set((s) => ({
          units: s.units.map((u) => (sameId(u.id, unitId) ? updated : u)),
        }));
        get().showToast(res.message, 'info');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal memperbarui status aktif unit.'),
          'error'
        );
      }
    })();
  },

  // ==========================================
  // MASTER DATA CRUD (INSTRUMENT SETS)
  // ==========================================

  addInstrumentSet: (input) => {
    void (async () => {
      try {
        const units = get().units;
        const resolvedCurrentUnitId = resolveUnitNumericId(
          input.currentUnitId,
          units
        );
        if (resolvedCurrentUnitId === null) {
          get().showToast(
            'Data master unit belum dimuat. Klik Sinkronkan lalu coba lagi.',
            'warning'
          );
          return;
        }

        const ownershipType: SetOwnershipType = input.ownershipType ?? 'CSSD';
        const resolvedOwnerUnitId =
          ownershipType === 'UNIT'
            ? resolveUnitNumericId(input.ownerUnitId ?? input.currentUnitId, units)
            : null;

        const res = await cssdApi.createInstrumentSet({
          code: input.code.trim().toUpperCase(),
          name: input.name.trim(),
          category: input.category.trim(),
          status: input.status,
          currentUnitId: resolvedCurrentUnitId,
          ownershipType,
          ownerUnitId: resolvedOwnerUnitId,
          sterileExpiredAt: input.sterileExpiredAt || null,
          notes: input.notes?.trim() || null,
          components: input.components.map((c) => ({
            itemCode: c.itemCode.trim().toUpperCase(),
            itemName: c.itemName.trim(),
            expectedQty: Math.max(1, c.expectedQty),
            unitMeasure: c.unitMeasure.trim() || 'Pcs',
          })),
        });

        set((s) => ({
          instrumentSets: [normalizeSet(res.data), ...s.instrumentSets],
          setComponents: [
            ...s.setComponents,
            ...(res.components ?? []).map(normalizeComponent),
          ],
        }));
        get().showToast(res.message, 'success');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal menambahkan set instrumen.'),
          'error'
        );
      }
    })();
  },

  updateInstrumentSet: (setId, input) => {
    void (async () => {
      try {
        const units = get().units;
        const resolvedCurrentUnitId = resolveUnitNumericId(
          input.currentUnitId,
          units
        );
        if (resolvedCurrentUnitId === null) {
          get().showToast(
            'Data master unit belum dimuat. Klik Sinkronkan lalu coba lagi.',
            'warning'
          );
          return;
        }

        const resolvedOwnerUnitId =
          input.ownershipType === 'UNIT'
            ? resolveUnitNumericId(input.ownerUnitId ?? input.currentUnitId, units)
            : null;

        const res = await cssdApi.updateInstrumentSet(normalizeId(setId), {
          code: input.code.trim().toUpperCase(),
          name: input.name.trim(),
          category: input.category.trim(),
          currentUnitId: resolvedCurrentUnitId,
          ownershipType: input.ownershipType,
          ownerUnitId: resolvedOwnerUnitId,
          status: input.status,
          sterileExpiredAt: input.sterileExpiredAt || null,
        });

        const updated = normalizeSet(res.data);
        set((s) => ({
          instrumentSets: s.instrumentSets.map((item) =>
            sameId(item.id, setId) ? updated : item
          ),
        }));
        get().showToast(res.message, 'success');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal memperbarui set instrumen.'),
          'error'
        );
      }
    })();
  },

  deleteInstrumentSet: (setId) => {
    void (async () => {
      try {
        const res = await cssdApi.deleteInstrumentSet(normalizeId(setId));
        set((s) => ({
          instrumentSets: s.instrumentSets.filter(
            (item) => !sameId(item.id, setId)
          ),
          setComponents: s.setComponents.filter(
            (c) => !sameId(c.instrumentSetId, setId)
          ),
        }));
        get().showToast(res.message, 'info');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal menghapus set instrumen.'),
          'warning'
        );
      }
    })();
  },

  addSetComponent: (input) => {
    void (async () => {
      try {
        const res = await cssdApi.createSetComponent(
          normalizeId(input.instrumentSetId),
          {
            itemCode: input.itemCode.trim().toUpperCase(),
            itemName: input.itemName.trim(),
            expectedQty: Math.max(1, input.expectedQty),
            unitMeasure: input.unitMeasure.trim() || 'Pcs',
          }
        );
        set((s) => ({
          setComponents: [...s.setComponents, normalizeComponent(res.data)],
        }));
        get().showToast(res.message, 'success');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal menambahkan komponen set.'),
          'error'
        );
      }
    })();
  },

  deleteSetComponent: (componentId) => {
    void (async () => {
      try {
        const res = await cssdApi.deleteSetComponent(normalizeId(componentId));
        set((s) => ({
          setComponents: s.setComponents.filter(
            (c) => !sameId(c.id, componentId)
          ),
        }));
        get().showToast(res.message, 'info');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal menghapus komponen set.'),
          'warning'
        );
      }
    })();
  },

  // ==========================================
  // MASTER DATA CRUD (BMHP)
  // ==========================================

  addBmhpItem: (input) => {
    void (async () => {
      try {
        const resolvedUnitId = resolveUnitNumericId(
          input.currentUnitId,
          get().units
        );
        if (resolvedUnitId === null) {
          get().showToast(
            'Data master unit belum dimuat. Klik Sinkronkan lalu coba lagi.',
            'warning'
          );
          return;
        }

        const res = await cssdApi.createBmhp({
          code: input.code.trim().toUpperCase(),
          name: input.name.trim(),
          category: input.category.trim(),
          unitMeasure: input.unitMeasure.trim() || 'Pcs',
          currentStock: Math.max(0, input.currentStock),
          minStock: Math.max(0, input.minStock),
          currentUnitId: resolvedUnitId,
          sterileExpiredAt: input.sterileExpiredAt || null,
        });
        set((s) => ({ bmhpItems: [normalizeBmhp(res.data), ...s.bmhpItems] }));
        get().showToast(res.message, 'success');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal menambahkan item BMHP.'),
          'error'
        );
      }
    })();
  },

  updateBmhpItem: (bmhpId, input) => {
    void (async () => {
      try {
        const res = await cssdApi.updateBmhp(normalizeId(bmhpId), {
          code: input.code.trim().toUpperCase(),
          name: input.name.trim(),
          category: input.category.trim(),
          unitMeasure: input.unitMeasure.trim() || 'Pcs',
          currentStock: Math.max(0, input.currentStock),
          minStock: Math.max(0, input.minStock),
          sterileExpiredAt: input.sterileExpiredAt || null,
        });
        const updated = normalizeBmhp(res.data);
        set((s) => ({
          bmhpItems: s.bmhpItems.map((b) => (sameId(b.id, bmhpId) ? updated : b)),
        }));
        get().showToast(res.message, 'success');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal memperbarui item BMHP.'),
          'error'
        );
      }
    })();
  },

  deleteBmhpItem: (bmhpId) => {
    void (async () => {
      try {
        const res = await cssdApi.deleteBmhp(normalizeId(bmhpId));
        set((s) => ({
          bmhpItems: s.bmhpItems.filter((b) => !sameId(b.id, bmhpId)),
        }));
        get().showToast(res.message, 'info');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal menghapus item BMHP.'),
          'warning'
        );
      }
    })();
  },

  updateBmhpStock: (bmhpId, newStock) => {
    void (async () => {
      try {
        const res = await cssdApi.adjustBmhpStock(
          normalizeId(bmhpId),
          Math.max(0, newStock)
        );
        const updated = normalizeBmhp(res.data);
        set((s) => ({
          bmhpItems: s.bmhpItems.map((b) => (sameId(b.id, bmhpId) ? updated : b)),
        }));
        get().showToast(res.message, 'success');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal memperbarui stok BMHP.'),
          'error'
        );
      }
    })();
  },

  // ==========================================
  // MASTER DATA CRUD (ALAT SATUAN PER MERK)
  // ==========================================

  addSingleInstrument: (input) => {
    void (async () => {
      try {
        const res = await cssdApi.createSingleInstrument({
          code: input.code.trim().toUpperCase(),
          name: input.name.trim(),
          brand: input.brand.trim(),
          category: input.category.trim() || 'Umum',
          unitMeasure: input.unitMeasure.trim() || 'Pcs',
          sterileStock: Math.max(0, input.sterileStock),
          minStock: Math.max(0, input.minStock),
          sterileExpiredAt: input.sterileExpiredAt || null,
          notes: input.notes?.trim() || null,
        });
        set((s) => ({
          singleInstruments: [
            normalizeSingleInstrument(res.data),
            ...s.singleInstruments,
          ],
        }));
        get().showToast(res.message, 'success');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal menambahkan alat satuan.'),
          'error'
        );
      }
    })();
  },

  updateSingleInstrument: (id, input) => {
    void (async () => {
      try {
        const res = await cssdApi.updateSingleInstrument(normalizeId(id), {
          code: input.code.trim().toUpperCase(),
          name: input.name.trim(),
          brand: input.brand.trim(),
          category: input.category.trim() || 'Umum',
          unitMeasure: input.unitMeasure.trim() || 'Pcs',
          sterileStock: Math.max(0, input.sterileStock),
          ...(input.inUseStock !== undefined
            ? { inUseStock: Math.max(0, input.inUseStock) }
            : {}),
          ...(input.dirtyStock !== undefined
            ? { dirtyStock: Math.max(0, input.dirtyStock) }
            : {}),
          ...(input.processingStock !== undefined
            ? { processingStock: Math.max(0, input.processingStock) }
            : {}),
          minStock: Math.max(0, input.minStock),
          sterileExpiredAt: input.sterileExpiredAt || null,
          notes: input.notes?.trim() || null,
        });
        const updated = normalizeSingleInstrument(res.data);
        set((s) => ({
          singleInstruments: s.singleInstruments.map((item) =>
            sameId(item.id, id) ? updated : item
          ),
        }));
        get().showToast(res.message, 'success');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal memperbarui alat satuan.'),
          'error'
        );
      }
    })();
  },

  deleteSingleInstrument: (id) => {
    void (async () => {
      try {
        const res = await cssdApi.deleteSingleInstrument(normalizeId(id));
        set((s) => ({
          singleInstruments: s.singleInstruments.filter(
            (item) => !sameId(item.id, id)
          ),
        }));
        get().showToast(res.message, 'info');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal menghapus alat satuan.'),
          'warning'
        );
      }
    })();
  },

  updateSingleInstrumentStock: (id, sterileStock) => {
    void (async () => {
      try {
        const res = await cssdApi.adjustSingleInstrumentStock(
          normalizeId(id),
          Math.max(0, sterileStock)
        );
        const updated = normalizeSingleInstrument(res.data);
        set((s) => ({
          singleInstruments: s.singleInstruments.map((item) =>
            sameId(item.id, id) ? updated : item
          ),
        }));
        get().showToast(res.message, 'success');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal memperbarui stok alat satuan.'),
          'error'
        );
      }
    })();
  },

  processSingleInstrumentStage: (id, action, qty, sterileExpiredAt) => {
    void (async () => {
      try {
        const res = await cssdApi.processSingleInstrumentStage(
          normalizeId(id),
          {
            action,
            qty: Math.max(1, qty),
            sterileExpiredAt:
              sterileExpiredAt !== undefined ? sterileExpiredAt : undefined,
          }
        );
        const updated = normalizeSingleInstrument(res.data);
        set((s) => ({
          singleInstruments: s.singleInstruments.map((item) =>
            sameId(item.id, id) ? updated : item
          ),
        }));
        get().showToast(res.message, 'success');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal memproses tahap sterilisasi alat satuan.'),
          'error'
        );
      }
    })();
  },

  // ==========================================
  // MASTER DATA CRUD (USERS)
  // ==========================================

  addUser: (input) => {
    void (async () => {
      try {
        const resolvedUnitId =
          input.role === 'ADMIN'
            ? null
            : resolveUnitNumericId(input.unitId, get().units);

        if (input.role === 'UNIT' && resolvedUnitId === null) {
          get().showToast(
            'Pilih unit penempatan yang valid untuk akun UNIT.',
            'warning'
          );
          return;
        }

        const res = await cssdApi.createUser({
          username: input.username.trim().toLowerCase(),
          fullName: input.fullName.trim(),
          role: input.role,
          unitId: resolvedUnitId !== null ? String(resolvedUnitId) : null,
        });
        set((s) => ({ users: [...s.users, normalizeUser(res.data)] }));
        get().showToast(res.message, 'success');
      } catch (err) {
        get().showToast(getErrorMessage(err, 'Gagal menambahkan akun.'), 'error');
      }
    })();
  },

  updateUser: (userId, input) => {
    void (async () => {
      try {
        const resolvedUnitId =
          input.role === 'ADMIN'
            ? null
            : resolveUnitNumericId(input.unitId, get().units);

        if (input.role === 'UNIT' && resolvedUnitId === null) {
          get().showToast(
            'Pilih unit penempatan yang valid untuk akun UNIT.',
            'warning'
          );
          return;
        }

        const res = await cssdApi.updateUser(normalizeId(userId), {
          username: input.username.trim().toLowerCase(),
          fullName: input.fullName.trim(),
          role: input.role,
          unitId: resolvedUnitId,
        });
        const updated = normalizeUser(res.data);
        set((s) => ({
          users: s.users.map((u) => (sameId(u.id, userId) ? updated : u)),
        }));
        get().showToast(res.message, 'success');
      } catch (err) {
        get().showToast(getErrorMessage(err, 'Gagal memperbarui akun.'), 'error');
      }
    })();
  },

  deleteUser: (userId) => {
    if (sameId(userId, get().currentUserId)) {
      get().showToast(
        'Akun yang sedang aktif digunakan tidak dapat dihapus.',
        'warning'
      );
      return;
    }
    void (async () => {
      try {
        const res = await cssdApi.deleteUser(normalizeId(userId));
        set((s) => ({
          users: s.users.filter((u) => !sameId(u.id, userId)),
        }));
        get().showToast(res.message, 'info');
      } catch (err) {
        get().showToast(getErrorMessage(err, 'Gagal menghapus akun.'), 'warning');
      }
    })();
  },

  toggleUserActive: (userId) => {
    void (async () => {
      try {
        const res = await cssdApi.toggleUserActive(normalizeId(userId));
        const updated = normalizeUser(res.data);
        set((s) => ({
          users: s.users.map((u) => (sameId(u.id, userId) ? updated : u)),
        }));
        get().showToast(res.message, 'info');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal memperbarui status aktif akun.'),
          'error'
        );
      }
    })();
  },

  // ==========================================
  // BULK IMPORT (KOMPATIBILITAS STORE)
  // ==========================================

  importUnits: (rows) => {
    const existingCodes = new Set(get().units.map((u) => u.code.toUpperCase()));
    const validRows = rows.filter((r) => {
      const code = r.code.trim().toUpperCase();
      if (!code || existingCodes.has(code)) return false;
      existingCodes.add(code);
      return true;
    });

    void (async () => {
      let added = 0;
      for (const r of validRows) {
        try {
          await cssdApi.createUnit({
            code: r.code.trim().toUpperCase(),
            name: r.name.trim(),
            category: r.category,
          });
          added++;
        } catch {
          // Lewati baris duplikat/gagal
        }
      }
      await get().refreshFromServer();
      get().showToast(`Import selesai: ${added} unit baru tersimpan ke server.`);
    })();

    return validRows.length;
  },

  importInstrumentSetsWithComponents: (rows) => {
    const { units, instrumentSets } = get();
    const unitByCode = new Map(units.map((u) => [u.code.toUpperCase(), u.id]));
    const existingSetByCode = new Map(
      instrumentSets.map((s) => [s.code.toUpperCase(), s.id])
    );
    const defaultCssdUnitId = findCssdUnitId(units);

    const groupedNewSets = new Map<
      string,
      {
        row: InstrumentSetComponentImportExportRow;
        components: {
          itemCode: string;
          itemName: string;
          expectedQty: number;
          unitMeasure: string;
        }[];
      }
    >();
    const appendToExisting: {
      setId: string;
      component: {
        itemCode: string;
        itemName: string;
        expectedQty: number;
        unitMeasure: string;
      };
    }[] = [];

    for (const r of rows) {
      const setCode = r.setCode.trim().toUpperCase();
      const comp = {
        itemCode: r.componentItemCode.trim().toUpperCase(),
        itemName: r.componentItemName.trim(),
        expectedQty: Math.max(1, Number(r.expectedQty) || 1),
        unitMeasure: r.unitMeasure.trim() || 'Pcs',
      };

      const existingId = existingSetByCode.get(setCode);
      if (existingId) {
        appendToExisting.push({ setId: existingId, component: comp });
      } else {
        const entry = groupedNewSets.get(setCode);
        if (entry) {
          entry.components.push(comp);
        } else {
          groupedNewSets.set(setCode, { row: r, components: [comp] });
        }
      }
    }

    void (async () => {
      let setsAdded = 0;
      let componentsAdded = 0;

      for (const [setCode, entry] of groupedNewSets.entries()) {
        try {
          const matchedUnitId =
            unitByCode.get(entry.row.currentUnitCode.trim().toUpperCase()) ??
            defaultCssdUnitId;
          const numericUnitId = toOptionalNumericId(matchedUnitId);
          if (numericUnitId === null) continue;

          await cssdApi.createInstrumentSet({
            code: setCode,
            name: entry.row.setName.trim(),
            category: entry.row.setCategory.trim(),
            status: entry.row.status,
            currentUnitId: numericUnitId,
            ownershipType: 'CSSD',
            ownerUnitId: null,
            sterileExpiredAt: entry.row.sterileExpiredAt?.trim() || null,
            notes: 'Imported massal',
            components: entry.components,
          });
          setsAdded++;
          componentsAdded += entry.components.length;
        } catch {
          // Lewati baris bermasalah
        }
      }

      for (const item of appendToExisting) {
        try {
          await cssdApi.createSetComponent(item.setId, item.component);
          componentsAdded++;
        } catch {
          // Lewati baris bermasalah
        }
      }

      await get().refreshFromServer();
      get().showToast(
        `Import selesai: ${setsAdded} set baru & ${componentsAdded} komponen tersimpan.`
      );
    })();

    return { setsAdded: groupedNewSets.size, componentsAdded: rows.length };
  },

  importBmhpItems: (rows) => {
    const { units, bmhpItems } = get();
    const unitByCode = new Map(units.map((u) => [u.code.toUpperCase(), u.id]));
    const existingCodes = new Set(bmhpItems.map((b) => b.code.toUpperCase()));
    const defaultCssdUnitId = findCssdUnitId(units);

    const validRows = rows.filter((r) => {
      const code = r.code.trim().toUpperCase();
      if (!code || existingCodes.has(code)) return false;
      existingCodes.add(code);
      return true;
    });

    void (async () => {
      let added = 0;
      for (const r of validRows) {
        try {
          const matchedUnitId =
            unitByCode.get(r.currentUnitCode.trim().toUpperCase()) ??
            defaultCssdUnitId;
          const numericUnitId = toOptionalNumericId(matchedUnitId);
          if (numericUnitId === null) continue;

          await cssdApi.createBmhp({
            code: r.code.trim().toUpperCase(),
            name: r.name.trim(),
            category: r.category.trim(),
            unitMeasure: r.unitMeasure.trim() || 'Pcs',
            currentStock: Math.max(0, Number(r.currentStock) || 0),
            minStock: Math.max(0, Number(r.minStock) || 0),
            currentUnitId: numericUnitId,
            sterileExpiredAt: r.sterileExpiredAt?.trim() || null,
          });
          added++;
        } catch {
          // Lewati baris bermasalah
        }
      }
      await get().refreshFromServer();
      get().showToast(`Import selesai: ${added} item BMHP baru tersimpan.`);
    })();

    return validRows.length;
  },

  importUsers: (rows) => {
    const { units, users } = get();
    const unitByCode = new Map(units.map((u) => [u.code.toUpperCase(), u.id]));
    const existingUsernames = new Set(users.map((u) => u.username.toLowerCase()));

    const validRows = rows.filter((r) => {
      const username = r.username.trim().toLowerCase();
      if (!username || existingUsernames.has(username)) return false;
      existingUsernames.add(username);
      return true;
    });

    void (async () => {
      let added = 0;
      for (const r of validRows) {
        try {
          const unitId =
            r.role === 'ADMIN'
              ? null
              : unitByCode.get(r.unitCode.trim().toUpperCase()) ?? null;
          await cssdApi.createUser({
            username: r.username.trim().toLowerCase(),
            fullName: r.fullName.trim(),
            role: r.role,
            unitId,
          });
          added++;
        } catch {
          // Lewati baris bermasalah
        }
      }
      await get().refreshFromServer();
      get().showToast(`Import selesai: ${added} user baru tersimpan.`);
    })();

    return validRows.length;
  },

  // ==========================================
  // OPERASIONAL CSSD (PROSES & STERILISASI)
  // ==========================================

  updateSetStatus: (setId, status, sterileExpiredAt, notes) => {
    void (async () => {
      try {
        const res = await cssdApi.updateSetStatus(normalizeId(setId), {
          status,
          sterileExpiredAt:
            sterileExpiredAt !== undefined ? sterileExpiredAt : undefined,
          notes: notes !== undefined ? notes : undefined,
        });
        const updated = normalizeSet(res.data);
        set((s) => ({
          instrumentSets: s.instrumentSets.map((item) =>
            sameId(item.id, setId) ? updated : item
          ),
        }));
        get().showToast(res.message, 'success');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal memperbarui status set instrumen.'),
          'error'
        );
      }
    })();
  },

  // ==========================================
  // ALUR 1: PENYERAHAN ALAT KOTOR (UNIT -> CSSD)
  // ==========================================

  requestHandoverToCssd: (payload) => {
    void (async () => {
      try {
        const units = get().units;
        const cssdUnitId = toOptionalNumericId(findCssdUnitId(units));
        const fromUnitId = toOptionalNumericId(payload.fromUnitId);

        if (cssdUnitId === null || fromUnitId === null) {
          get().showToast(
            'Data unit CSSD/Unit asal belum tersedia. Klik Sinkronkan lalu coba lagi.',
            'warning'
          );
          return;
        }

        const res = await cssdApi.createHandover({
          transactionType: 'HANDOVER_TO_CSSD',
          formCategory: payload.formCategory,
          sterilizationMethod: payload.sterilizationMethod,
          packagingType: payload.packagingType ?? null,
          targetSetId: toOptionalNumericId(payload.targetSetId),
          fromUnitId,
          toUnitId: cssdUnitId,
          handedOverBy: payload.handedOverBy.trim(),
          receivedBy: 'Menunggu Verifikasi CSSD',
          referenceDocNo: payload.referenceDocNo?.trim() || null,
          notes: payload.notes?.trim() || null,
          items: payload.items.map((item) => ({
            itemType: item.itemType,
            instrumentSetId: toOptionalNumericId(item.instrumentSetId),
            setComponentId: toOptionalNumericId(item.setComponentId),
            bmhpItemId: toOptionalNumericId(item.bmhpItemId),
            singleInstrumentId: toOptionalNumericId(item.singleInstrumentId),
            itemNameSnapshot: item.itemNameSnapshot,
            expectedQty: item.expectedQty,
            submittedQty: item.submittedQty,
            isChecked: item.isChecked,
            itemCondition: item.itemCondition,
            notes: item.notes?.trim() || null,
          })),
        });
        await get().refreshFromServer();
        get().showToast(res.message, 'info');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal mengajukan penyerahan alat kotor.'),
          'error'
        );
      }
    })();
  },

  approveDirtyHandoverByCssd: (payload) => {
    void (async () => {
      try {
        const res = await cssdApi.cssdApprove(normalizeId(payload.transactionId), {
          cssdShift: payload.cssdShift ?? 'PAGI',
          notes: payload.notes?.trim() || null,
          items: payload.verifiedItems.map((v) => ({
            id: Number(v.itemId),
            submittedQty: Math.max(0, v.submittedQty),
            isChecked: v.isChecked,
            itemCondition: v.itemCondition,
            notes: v.notes?.trim() || null,
          })),
        });
        await get().refreshFromServer();
        get().showToast(
          res.message,
          res.transaction.hasDiscrepancy ? 'warning' : 'success'
        );
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal memverifikasi penerimaan alat kotor.'),
          'error'
        );
      }
    })();
  },

  // ==========================================
  // ALUR 2: PENGAMBILAN ALAT STERIL (CSSD -> UNIT)
  // ==========================================

  requestSterilePickupFromCssd: (payload) => {
    void (async () => {
      try {
        const units = get().units;
        const cssdUnitId = toOptionalNumericId(findCssdUnitId(units));
        const toUnitId = toOptionalNumericId(payload.toUnitId);

        if (cssdUnitId === null || toUnitId === null) {
          get().showToast(
            'Data unit CSSD/Unit tujuan belum tersedia. Klik Sinkronkan lalu coba lagi.',
            'warning'
          );
          return;
        }

        const res = await cssdApi.createHandover({
          transactionType: 'PICKUP_FROM_CSSD',
          formCategory: payload.formCategory,
          sterilizationMethod: payload.sterilizationMethod,
          packagingType: payload.packagingType ?? null,
          targetSetId: toOptionalNumericId(payload.targetSetId),
          fromUnitId: cssdUnitId,
          toUnitId,
          handedOverBy: 'Menunggu Distribusi CSSD',
          receivedBy: payload.requestedBy.trim(),
          referenceDocNo: payload.referenceDocNo?.trim() || null,
          notes: payload.notes?.trim() || null,
          items: payload.items.map((item) => ({
            itemType: item.itemType,
            instrumentSetId: toOptionalNumericId(item.instrumentSetId),
            setComponentId: toOptionalNumericId(item.setComponentId),
            bmhpItemId: toOptionalNumericId(item.bmhpItemId),
            singleInstrumentId: toOptionalNumericId(item.singleInstrumentId),
            itemNameSnapshot: item.itemNameSnapshot,
            expectedQty: item.expectedQty,
            submittedQty: item.submittedQty,
            isChecked: item.isChecked ?? false,
            itemCondition: item.itemCondition ?? 'GOOD',
            notes: item.notes?.trim() || null,
          })),
        });
        await get().refreshFromServer();
        get().showToast(res.message, 'info');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal mengirim permintaan alat steril.'),
          'error'
        );
      }
    })();
  },

  approveAndDistributeByCssd: (payload) => {
    void (async () => {
      try {
        const res = await cssdApi.cssdApprove(normalizeId(payload.transactionId), {
          cssdShift: payload.cssdShift ?? 'PAGI',
          notes: payload.notes?.trim() || null,
          items: (payload.verifiedItems ?? []).map((v) => ({
            id: Number(v.itemId),
            submittedQty: Math.max(0, v.submittedQty),
            isChecked: v.isChecked,
            itemCondition: v.itemCondition,
            notes: v.notes?.trim() || null,
          })),
        });
        await get().refreshFromServer();
        get().showToast(res.message, 'success');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal menyetujui & mendistribusikan alat steril.'),
          'error'
        );
      }
    })();
  },

  approveSterileReceiptByUnit: (payload) => {
    void (async () => {
      try {
        const res = await cssdApi.unitApprove(normalizeId(payload.transactionId), {
          notes: payload.notes?.trim() || null,
          items: payload.verifiedItems.map((v) => ({
            id: Number(v.itemId),
            submittedQty: Math.max(0, v.submittedQty),
            isChecked: v.isChecked,
            itemCondition: v.itemCondition,
            notes: v.notes?.trim() || null,
          })),
        });
        await get().refreshFromServer();
        get().showToast(
          res.message,
          res.transaction.hasDiscrepancy ? 'warning' : 'success'
        );
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal mengonfirmasi penerimaan unit.'),
          'error'
        );
      }
    })();
  },

  // ==========================================
  // ALUR 3: SUSULAN KEKURANGAN DUA SISI (DOKUMEN SAMA)
  // ==========================================

  submitFollowUpHandover: (payload) => {
    void (async () => {
      try {
        const res = await cssdApi.submitFollowUp(
          normalizeId(payload.transactionId),
          {
            followUpNotes: payload.followUpNotes?.trim() || null,
            addedQtyByItemId: payload.addedQtyByItemId,
          }
        );
        await get().refreshFromServer();
        get().showToast(res.message, 'info');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal mengirim susulan kekurangan.'),
          'error'
        );
      }
    })();
  },

  approveFollowUpHandover: (payload) => {
    void (async () => {
      try {
        const res = await cssdApi.approveFollowUp(
          normalizeId(payload.transactionId),
          {
            cssdShift: payload.cssdShift ?? null,
            notes: payload.notes?.trim() || null,
            approvedQtyByItemId: payload.approvedQtyByItemId,
          }
        );
        await get().refreshFromServer();
        get().showToast(
          res.message,
          res.transaction.hasDiscrepancy ? 'warning' : 'success'
        );
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal meng-approve susulan kekurangan.'),
          'error'
        );
      }
    })();
  },

  cancelHandoverTransaction: (transactionId) => {
    void (async () => {
      try {
        const res = await cssdApi.cancelHandover(normalizeId(transactionId));
        await get().refreshFromServer();
        get().showToast(res.message, 'info');
      } catch (err) {
        get().showToast(
          getErrorMessage(err, 'Gagal membatalkan pengajuan transaksi.'),
          'error'
        );
      }
    })();
  },
}));