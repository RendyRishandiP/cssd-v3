// src/types/cssd.ts

// ==========================================
// 1. ENUM & UNION TYPES
// ==========================================

export type EntityId = string | number;

export type UserRole = 'ADMIN' | 'CSSD' | 'UNIT';

export type UnitCategory =
  | 'CSSD'
  | 'OK'
  | 'IGD'
  | 'POLI'
  | 'RANAP'
  | 'ICU'
  | 'LAINNYA';

export type InstrumentSetStatus =
  | 'STERILE'        // Siap pakai / steril di rak CSSD atau unit
  | 'IN_USE'         // Sedang digunakan di unit
  | 'DIRTY'          // Kotor, menunggu/sudah diserahkan ke CSSD
  | 'IN_PROCESSING'  // Sedang proses dekontaminasi/packing/sterilisasi
  | 'INCOMPLETE'     // Ada kekurangan/selisih komponen instrumen
  | 'EXPIRED'        // Melewati tanggal kedaluwarsa steril
  | 'MAINTENANCE';   // Dalam perbaikan/kalibrasi

export type SetOwnershipType = 'CSSD' | 'UNIT';

export type TransactionType =
  | 'HANDOVER_TO_CSSD' // Penyerahan set kotor / retur dari Unit ke CSSD
  | 'PICKUP_FROM_CSSD' // Pengambilan / distribusi set steril & BMHP dari CSSD ke Unit
  | 'UNIT_TRANSFER';   // Pemindahan antar-unit

export type TransactionStatus =
  | 'PENDING_CSSD_APPROVAL'      // Diajukan Unit, menunggu verifikasi & approve CSSD
  | 'DISTRIBUTED_PENDING_UNIT'   // Sudah didistribusikan CSSD, menunggu approve terima Unit
  | 'COMPLETED'                  // Selesai & seluruh item sesuai expectedQty
  | 'COMPLETED_WITH_DISCREPANCY' // Selesai, namun ditemukan selisih/kekurangan item
  | 'CANCELLED';

export type HandoverItemType =
  | 'SET_COMPONENT'
  | 'BMHP'
  | 'SINGLE_INSTRUMENT';

export type ItemCondition = 'GOOD' | 'DAMAGED' | 'MISSING';

export type SterilizationMethod = 'STEAM' | 'GAS_PLASMA' | 'DTT';

export type HandoverFormCategory =
  | 'DIRTY_GENERAL'   // Form 1: Penyerahan Alat Kotor Umum
  | 'UNIT_OWNED'      // Form 2: Alat Milik Unit (Rajal / VK / PERINA / ICU)
  | 'STERILE_GENERAL' // Form 3: Pengambilan Alat Steril Umum
  | 'STERILE_IBS';    // Form 4: Pengambilan Alat Steril Khusus IBS

export type CssdShift = 'PAGI' | 'SORE';

export type PackagingType = 'POUCHES' | 'WRAPPING';

export type ToastType = 'success' | 'warning' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
}

// ==========================================
// 2. PERAN & AKUN (USERS / STAFFS)
// ==========================================

export interface User {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  unitId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// 3. MASTER DATA (UNITS, SETS, COMPONENTS, BMHP, SINGLE INSTRUMENTS)
// ==========================================

export interface Unit {
  id: string;
  code: string;
  name: string;
  category: UnitCategory;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InstrumentSet {
  id: string;
  code: string;
  name: string;
  category: string;
  status: InstrumentSetStatus;
  currentUnitId: string;
  ownershipType?: SetOwnershipType;
  ownerUnitId?: string | null;
  sterileExpiredAt: string | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SetComponent {
  id: string;
  instrumentSetId: string;
  itemCode: string;
  itemName: string;
  expectedQty: number;
  unitMeasure: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BmhpItem {
  id: string;
  code: string;
  name: string;
  category: string;
  unitMeasure: string;
  currentStock: number;
  minStock: number;
  currentUnitId: string;
  sterileExpiredAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SingleInstrument {
  id: string;
  code: string;
  name: string;
  brand: string;
  category: string;
  unitMeasure: string;
  sterileStock: number;
  inUseStock: number;
  dirtyStock: number;
  processingStock: number;
  totalStock: number;
  minStock: number;
  sterileExpiredAt: string | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// 4. TRANSAKSI SERAH-TERIMA & APPROVAL 2 ARAH
// ==========================================

export interface HandoverTransaction {
  id: string;
  transactionNo: string;
  transactionType: TransactionType;
  formCategory?: HandoverFormCategory;
  sterilizationMethod?: SterilizationMethod;
  packagingType?: PackagingType | null;
  cssdShift?: CssdShift;
  targetSetId?: string | null;
  fromUnitId: string;
  toUnitId: string;
  handedOverBy: string;
  receivedBy: string;
  transactionAt: string;
  referenceDocNo: string | null;
  notes: string | null;
  hasDiscrepancy: boolean;
  status: TransactionStatus;
  cssdApprovedBy?: string | null;
  cssdApprovedAt?: string | null;
  unitApprovedBy?: string | null;
  unitApprovedAt?: string | null;
  pendingFollowUpBy?: string | null;
  pendingFollowUpAt?: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export interface HandoverTransactionItem {
  id: string;
  transactionId: string;
  itemType: HandoverItemType;
  instrumentSetId: string | null;
  setComponentId: string | null;
  bmhpItemId: string | null;
  singleInstrumentId?: string | null;
  itemNameSnapshot: string;
  expectedQty: number;
  submittedQty: number;
  discrepancyQty: number;
  pendingFollowUpQty?: number;
  isChecked: boolean;
  itemCondition: ItemCondition;
  notes: string | null;
  createdAt: string;
}

// ==========================================
// 5. STRUKTUR IMPORT / EXPORT MASSAL MASTER DATA
// ==========================================

export interface UnitImportExportRow {
  code: string;
  name: string;
  category: UnitCategory;
  isActive: boolean;
}

export interface InstrumentSetComponentImportExportRow {
  setCode: string;
  setName: string;
  setCategory: string;
  currentUnitCode: string;
  status: InstrumentSetStatus;
  sterileExpiredAt?: string;
  componentItemCode: string;
  componentItemName: string;
  expectedQty: number;
  unitMeasure: string;
}

export interface BmhpImportExportRow {
  code: string;
  name: string;
  category: string;
  unitMeasure: string;
  currentStock: number;
  minStock: number;
  currentUnitCode: string;
  sterileExpiredAt?: string;
  isActive: boolean;
}

export interface UserImportExportRow {
  username: string;
  fullName: string;
  role: UserRole;
  unitCode: string;
  isActive: boolean;
}

// ==========================================
// 6. ROOT DATA STATE
// ==========================================

export interface CssdStateData {
  units: Unit[];
  users: User[];
  instrumentSets: InstrumentSet[];
  setComponents: SetComponent[];
  bmhpItems: BmhpItem[];
  singleInstruments?: SingleInstrument[];
  handoverTransactions: HandoverTransaction[];
  handoverTransactionItems: HandoverTransactionItem[];
}