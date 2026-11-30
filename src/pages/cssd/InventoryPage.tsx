// src/pages/cssd/InventoryPage.tsx

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  Download,
  Eye,
  FileSpreadsheet,
  FolderPlus,
  History,
  Package,
  Pencil,
  Plus,
  Search,
  Syringe,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import {
  CssdBadge,
  ExpiryBadge,
  getExpiryDaysLeft,
  SetStatusBadge,
  TransactionStatusBadge,
} from '../../components/cssd/CssdBadges';
import { SetDetailDrawer } from '../../components/cssd/SetDetailDrawer';
import { cssdApi } from '../../lib/cssdApi';
import { useCssdStore } from '../../store/useCssdStore';
import type {
  BmhpItem,
  InstrumentSet,
  InstrumentSetStatus,
  SetOwnershipType,
  SingleInstrument,
} from '../../types/cssd';
import {
  downloadBmhpExcelTemplate,
  downloadInstrumentSetExcelTemplate,
  downloadSingleInstrumentsExcelTemplate,
  exportBmhpToExcel,
  exportInstrumentSetsToExcel,
  exportSingleInstrumentsToExcel,
  parseBmhpExcelFile,
  parseInstrumentSetExcelFile,
  parseSingleInstrumentsExcelFile,
  type BmhpExcelImportRow,
  type InstrumentSetExcelImportRow,
  type SingleInstrumentExcelImportRow,
} from '../../utils/cssdExcel';
import {
  findCssdUnitId,
  findUnitById,
  isCssdUnit,
  sameId,
} from '../../utils/cssdHelpers';

type InventoryTab = 'bmhp' | 'sets_distribution' | 'single_instruments';
type BmhpFilter = 'ALL' | 'LOW_STOCK' | 'EXPIRY_ALERT';
type SingleFilter = 'ALL' | 'LOW_STOCK' | 'IN_CIRCULATION';

interface DraftComponentRow {
  itemCode: string;
  itemName: string;
  expectedQty: number;
  unitMeasure: string;
}

const DEFAULT_SET_CATEGORIES = [
  'Anestesi',
  'Bedah Umum / IBS',
  'Kebidanan / VK',
  'Orthopedi',
  'THT',
  'Mata',
  'Rawat Luka / Tindakan',
  'Poli Gigi',
  'Perina',
  'ICU',
  'Lainnya',
];

const DEFAULT_BMHP_CATEGORIES = [
  'Kasa & Verban',
  'Linen / Duk',
  'Kemasan / Pouches',
  'Kapas & Deppers',
  'Lainnya',
];

function toDateInputValue(isoOrDate: string | null | undefined): string {
  if (!isoOrDate) return '';
  return isoOrDate.slice(0, 10);
}

export const InventoryPage: React.FC = () => {
  const {
    units,
    instrumentSets,
    setComponents,
    bmhpItems,
    singleInstruments,
    handoverTransactions,
    handoverTransactionItems,
    addBmhpItem,
    updateBmhpItem,
    deleteBmhpItem,
    updateBmhpStock,
    addInstrumentSet,
    updateInstrumentSet,
    deleteInstrumentSet,
    addSingleInstrument,
    updateSingleInstrument,
    deleteSingleInstrument,
    updateSingleInstrumentStock,
    refreshFromServer,
    showToast,
  } = useCssdStore();

  const [activeTab, setActiveTab] = useState<InventoryTab>('bmhp');
  const [search, setSearch] = useState('');
  const [bmhpFilter, setBmhpFilter] = useState<BmhpFilter>('ALL');
  const [singleFilter, setSingleFilter] = useState<SingleFilter>('ALL');
  const [selectedUnitId, setSelectedUnitId] = useState<string>('ALL');
  const [drawerSetId, setDrawerSetId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cssdUnitId = useMemo(() => findCssdUnitId(units), [units]);

  // Daftar kategori dinamis
  const [customSetCategories, setCustomSetCategories] = useState<string[]>([]);
  const [newSetCategoryInput, setNewSetCategoryInput] = useState('');

  const [customBmhpCategories, setCustomBmhpCategories] = useState<string[]>([]);
  const [newBmhpCategoryInput, setNewBmhpCategoryInput] = useState('');

  const setCategoryOptions = useMemo(() => {
    const merged = new Set<string>([
      ...DEFAULT_SET_CATEGORIES,
      ...customSetCategories,
      ...instrumentSets.map((s) => s.category).filter(Boolean),
      ...singleInstruments.map((s) => s.category).filter(Boolean),
    ]);
    return Array.from(merged);
  }, [customSetCategories, instrumentSets, singleInstruments]);

  const bmhpCategoryOptions = useMemo(() => {
    const merged = new Set<string>([
      ...DEFAULT_BMHP_CATEGORIES,
      ...customBmhpCategories,
      ...bmhpItems.map((b) => b.category).filter(Boolean),
    ]);
    return Array.from(merged);
  }, [customBmhpCategories, bmhpItems]);

  // State Excel Import Preview
  const [importPreviewBmhp, setImportPreviewBmhp] = useState<
    BmhpExcelImportRow[] | null
  >(null);
  const [importPreviewSets, setImportPreviewSets] = useState<
    InstrumentSetExcelImportRow[] | null
  >(null);
  const [importPreviewSingles, setImportPreviewSingles] = useState<
    SingleInstrumentExcelImportRow[] | null
  >(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [isImporting, setIsImporting] = useState(false);

  // State form tambah BMHP baru
  const [showAddBmhp, setShowAddBmhp] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Kasa & Verban');
  const [newMeasure, setNewMeasure] = useState('Pack');
  const [newStock, setNewStock] = useState(20);
  const [newMinStock, setNewMinStock] = useState(10);
  const [newExp, setNewExp] = useState('');

  // State modal edit BMHP
  const [editingBmhp, setEditingBmhp] = useState<BmhpItem | null>(null);
  const [editBmhpCode, setEditBmhpCode] = useState('');
  const [editBmhpName, setEditBmhpName] = useState('');
  const [editBmhpCategory, setEditBmhpCategory] = useState('');
  const [editBmhpMeasure, setEditBmhpMeasure] = useState('');
  const [editBmhpStock, setEditBmhpStock] = useState(0);
  const [editBmhpMinStock, setEditBmhpMinStock] = useState(0);
  const [editBmhpExp, setEditBmhpExp] = useState('');

  // State form tambah Alat Satuan (per Merk)
  const [showAddSingle, setShowAddSingle] = useState(false);
  const [singleCode, setSingleCode] = useState('');
  const [singleName, setSingleName] = useState('');
  const [singleBrand, setSingleBrand] = useState('');
  const [singleCategory, setSingleCategory] = useState('Bedah Umum / IBS');
  const [singleMeasure, setSingleMeasure] = useState('Pcs');
  const [singleSterileStock, setSingleSterileStock] = useState(5);
  const [singleMinStock, setSingleMinStock] = useState(2);
  const [singleExp, setSingleExp] = useState('');
  const [singleNotes, setSingleNotes] = useState('');

  // State modal edit Alat Satuan
  const [editingSingle, setEditingSingle] = useState<SingleInstrument | null>(
    null
  );
  const [editSingleCode, setEditSingleCode] = useState('');
  const [editSingleName, setEditSingleName] = useState('');
  const [editSingleBrand, setEditSingleBrand] = useState('');
  const [editSingleCategory, setEditSingleCategory] = useState('');
  const [editSingleMeasure, setEditSingleMeasure] = useState('Pcs');
  const [editSingleSterile, setEditSingleSterile] = useState(0);
  const [editSingleInUse, setEditSingleInUse] = useState(0);
  const [editSingleDirty, setEditSingleDirty] = useState(0);
  const [editSingleProcessing, setEditSingleProcessing] = useState(0);
  const [editSingleMinStock, setEditSingleMinStock] = useState(0);
  const [editSingleExp, setEditSingleExp] = useState('');
  const [editSingleNotes, setEditSingleNotes] = useState('');

  // State form tambah Set Instrumen (Milik CSSD / Milik Unit)
  const nonCssdUnits = useMemo(
    () => units.filter((u) => u.isActive && !isCssdUnit(u)),
    [units]
  );

  const [showAddSet, setShowAddSet] = useState(false);
  const [setCode, setSetCode] = useState('');
  const [setName, setSetName] = useState('');
  const [setCategory, setSetCategory] = useState('Rawat Luka / Tindakan');
  const [setOwnership, setSetOwnership] = useState<SetOwnershipType>('UNIT');
  const [setOwnerUnitId, setSetOwnerUnitId] = useState<string>('');
  const [setCurrentUnitId, setSetCurrentUnitId] = useState<string>('');
  const [setStatus, setSetStatus] = useState<InstrumentSetStatus>('IN_USE');
  const [setExpiredAt, setSetExpiredAt] = useState('');
  const [draftComponents, setDraftComponents] = useState<DraftComponentRow[]>([
    {
      itemCode: 'INS-01',
      itemName: 'Pinset Anatomis 14cm',
      expectedQty: 2,
      unitMeasure: 'Pcs',
    },
  ]);

  // State modal edit Set Instrumen
  const [editingSet, setEditingSet] = useState<InstrumentSet | null>(null);
  const [editSetCode, setEditSetCode] = useState('');
  const [editSetName, setEditSetName] = useState('');
  const [editSetCategory, setEditSetCategory] = useState('');
  const [editSetOwnership, setEditSetOwnership] =
    useState<SetOwnershipType>('CSSD');
  const [editSetOwnerUnitId, setEditSetOwnerUnitId] = useState<string>('');
  const [editSetCurrentUnitId, setEditSetCurrentUnitId] = useState<string>('');
  const [editSetStatus, setEditSetStatus] =
    useState<InstrumentSetStatus>('STERILE');
  const [editSetExp, setEditSetExp] = useState('');

  // Sinkronkan default unit saat daftar units selesai dimuat dari API
  useEffect(() => {
    if (!setOwnerUnitId && nonCssdUnits[0]?.id) {
      setSetOwnerUnitId(nonCssdUnits[0].id);
    }
  }, [setOwnerUnitId, nonCssdUnits]);

  useEffect(() => {
    if (!setCurrentUnitId && cssdUnitId) {
      setSetCurrentUnitId(cssdUnitId);
    }
  }, [setCurrentUnitId, cssdUnitId]);

  const clearImportPreview = () => {
    setImportPreviewBmhp(null);
    setImportPreviewSets(null);
    setImportPreviewSingles(null);
    setImportErrors([]);
  };

  // ==========================================
  // HANDLER TAMBAH KATEGORI BARU (SET & BMHP)
  // ==========================================
  const handleCreateSetCategory = () => {
    const trimmed = newSetCategoryInput.trim();
    if (!trimmed) return;
    const matched = setCategoryOptions.find(
      (c) => c.toLowerCase() === trimmed.toLowerCase()
    );
    const finalCat = matched ?? trimmed;

    if (!matched) {
      setCustomSetCategories((prev) => [...prev, finalCat]);
      showToast(`Kategori "${finalCat}" ditambahkan ke daftar.`);
    }
    setSetCategory(finalCat);
    setSingleCategory(finalCat);
    if (editingSet) {
      setEditSetCategory(finalCat);
    }
    setNewSetCategoryInput('');
  };

  const handleCreateBmhpCategory = () => {
    const trimmed = newBmhpCategoryInput.trim();
    if (!trimmed) return;
    const matched = bmhpCategoryOptions.find(
      (c) => c.toLowerCase() === trimmed.toLowerCase()
    );
    const finalCat = matched ?? trimmed;

    if (!matched) {
      setCustomBmhpCategories((prev) => [...prev, finalCat]);
      showToast(`Kategori BMHP "${finalCat}" ditambahkan ke daftar.`);
    }
    setNewCategory(finalCat);
    if (editingBmhp) {
      setEditBmhpCategory(finalCat);
    }
    setNewBmhpCategoryInput('');
  };

  // ==========================================
  // KPI & FILTER BMHP
  // ==========================================
  const lowStockItems = useMemo(
    () => bmhpItems.filter((b) => b.currentStock <= b.minStock),
    [bmhpItems]
  );

  const expiryAlertBmhp = useMemo(
    () =>
      bmhpItems.filter((b) => {
        const days = getExpiryDaysLeft(b.sterileExpiredAt);
        return days !== null && days <= 7;
      }),
    [bmhpItems]
  );

  const filteredBmhp = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bmhpItems.filter((b) => {
      if (bmhpFilter === 'LOW_STOCK' && b.currentStock > b.minStock) {
        return false;
      }
      if (bmhpFilter === 'EXPIRY_ALERT') {
        const days = getExpiryDaysLeft(b.sterileExpiredAt);
        if (days === null || days > 7) return false;
      }
      if (!q) return true;
      return (
        b.code.toLowerCase().includes(q) ||
        b.name.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
      );
    });
  }, [bmhpItems, bmhpFilter, search]);

  const bmhpHistory = useMemo(() => {
    const trxMap = new Map(handoverTransactions.map((t) => [t.id, t]));
    return handoverTransactionItems
      .filter((item) => item.itemType === 'BMHP')
      .map((item) => {
        const trx = trxMap.get(item.transactionId);
        return { item, trx };
      })
      .filter((entry) => entry.trx !== undefined)
      .slice(0, 10);
  }, [handoverTransactionItems, handoverTransactions]);

  // ==========================================
  // KPI & FILTER ALAT SATUAN (PER MERK)
  // ==========================================
  const lowStockSingles = useMemo(
    () => singleInstruments.filter((s) => s.sterileStock <= s.minStock),
    [singleInstruments]
  );

  const inCirculationSingles = useMemo(
    () =>
      singleInstruments.filter(
        (s) => s.inUseStock > 0 || s.dirtyStock > 0 || s.processingStock > 0
      ),
    [singleInstruments]
  );

  const filteredSingles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return singleInstruments.filter((s) => {
      if (singleFilter === 'LOW_STOCK' && s.sterileStock > s.minStock) {
        return false;
      }
      if (
        singleFilter === 'IN_CIRCULATION' &&
        s.inUseStock === 0 &&
        s.dirtyStock === 0 &&
        s.processingStock === 0
      ) {
        return false;
      }
      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.brand.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [singleInstruments, singleFilter, search]);

  // ==========================================
  // SEBARAN SET INSTRUMEN PER UNIT
  // ==========================================
  const unitDistribution = useMemo(() => {
    return units
      .filter((u) => u.isActive)
      .map((unit) => {
        const setsInUnit = instrumentSets.filter((s) =>
          sameId(s.currentUnitId, unit.id)
        );
        const sterileCount = setsInUnit.filter(
          (s) => s.status === 'STERILE'
        ).length;
        const issueCount = setsInUnit.filter(
          (s) => s.status === 'INCOMPLETE' || s.status === 'EXPIRED'
        ).length;
        return {
          unit,
          total: setsInUnit.length,
          sterileCount,
          issueCount,
        };
      });
  }, [units, instrumentSets]);

  const filteredSets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return instrumentSets.filter((s) => {
      if (
        selectedUnitId !== 'ALL' &&
        !sameId(s.currentUnitId, selectedUnitId)
      ) {
        return false;
      }
      if (!q) return true;
      const unit = findUnitById(units, s.currentUnitId);
      const ownerUnit = findUnitById(units, s.ownerUnitId);
      return (
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        (unit?.code.toLowerCase().includes(q) ?? false) ||
        (ownerUnit?.code.toLowerCase().includes(q) ?? false)
      );
    });
  }, [instrumentSets, selectedUnitId, search, units]);

  // ==========================================
  // HANDLER CRUD BMHP
  // ==========================================
  const handleAddBmhp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim() || !newName.trim()) return;
    addBmhpItem({
      code: newCode,
      name: newName,
      category: newCategory,
      unitMeasure: newMeasure,
      currentStock: newStock,
      minStock: newMinStock,
      currentUnitId: cssdUnitId ?? '',
      sterileExpiredAt: newExp || null,
    });
    setNewCode('');
    setNewName('');
    setNewExp('');
    setShowAddBmhp(false);
  };

  const openEditBmhpModal = (b: BmhpItem) => {
    setEditingBmhp(b);
    setEditBmhpCode(b.code);
    setEditBmhpName(b.name);
    setEditBmhpCategory(b.category);
    setEditBmhpMeasure(b.unitMeasure);
    setEditBmhpStock(b.currentStock);
    setEditBmhpMinStock(b.minStock);
    setEditBmhpExp(toDateInputValue(b.sterileExpiredAt));
  };

  const handleSaveEditBmhp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBmhp || !editBmhpCode.trim() || !editBmhpName.trim()) return;
    updateBmhpItem(editingBmhp.id, {
      code: editBmhpCode,
      name: editBmhpName,
      category: editBmhpCategory,
      unitMeasure: editBmhpMeasure,
      currentStock: editBmhpStock,
      minStock: editBmhpMinStock,
      sterileExpiredAt: editBmhpExp || null,
    });
    setEditingBmhp(null);
  };

  const handleDeleteBmhp = (b: BmhpItem) => {
    if (window.confirm(`Hapus item BMHP ${b.code} — ${b.name}?`)) {
      deleteBmhpItem(b.id);
    }
  };

  // ==========================================
  // HANDLER CRUD ALAT SATUAN (PER MERK)
  // ==========================================
  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleCode.trim() || !singleName.trim() || !singleBrand.trim()) return;
    addSingleInstrument({
      code: singleCode,
      name: singleName,
      brand: singleBrand,
      category: singleCategory,
      unitMeasure: singleMeasure,
      sterileStock: singleSterileStock,
      minStock: singleMinStock,
      sterileExpiredAt: singleExp || null,
      notes: singleNotes,
    });
    setSingleCode('');
    setSingleName('');
    setSingleBrand('');
    setSingleExp('');
    setSingleNotes('');
    setShowAddSingle(false);
  };

  const openEditSingleModal = (s: SingleInstrument) => {
    setEditingSingle(s);
    setEditSingleCode(s.code);
    setEditSingleName(s.name);
    setEditSingleBrand(s.brand);
    setEditSingleCategory(s.category);
    setEditSingleMeasure(s.unitMeasure);
    setEditSingleSterile(s.sterileStock);
    setEditSingleInUse(s.inUseStock);
    setEditSingleDirty(s.dirtyStock);
    setEditSingleProcessing(s.processingStock);
    setEditSingleMinStock(s.minStock);
    setEditSingleExp(toDateInputValue(s.sterileExpiredAt));
    setEditSingleNotes(s.notes ?? '');
  };

  const handleSaveEditSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !editingSingle ||
      !editSingleCode.trim() ||
      !editSingleName.trim() ||
      !editSingleBrand.trim()
    ) {
      return;
    }
    updateSingleInstrument(editingSingle.id, {
      code: editSingleCode,
      name: editSingleName,
      brand: editSingleBrand,
      category: editSingleCategory,
      unitMeasure: editSingleMeasure,
      sterileStock: editSingleSterile,
      inUseStock: editSingleInUse,
      dirtyStock: editSingleDirty,
      processingStock: editSingleProcessing,
      minStock: editSingleMinStock,
      sterileExpiredAt: editSingleExp || null,
      notes: editSingleNotes,
    });
    setEditingSingle(null);
  };

  const handleDeleteSingle = (s: SingleInstrument) => {
    if (
      window.confirm(`Hapus alat satuan ${s.code} — ${s.name} (${s.brand})?`)
    ) {
      deleteSingleInstrument(s.id);
    }
  };

  // ==========================================
  // HANDLER CRUD SET INSTRUMEN
  // ==========================================
  const handleAddSet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!setCode.trim() || !setName.trim()) return;

    const validComponents = draftComponents.filter(
      (c) => c.itemCode.trim() && c.itemName.trim()
    );
    if (validComponents.length === 0) return;

    const targetOwnerUnitId =
      setOwnership === 'UNIT'
        ? setOwnerUnitId || nonCssdUnits[0]?.id || ''
        : null;
    const targetCurrentUnitId =
      setOwnership === 'UNIT'
        ? targetOwnerUnitId ?? ''
        : setCurrentUnitId || cssdUnitId || '';

    addInstrumentSet({
      code: setCode,
      name: setName,
      category: setCategory,
      currentUnitId: targetCurrentUnitId,
      ownershipType: setOwnership,
      ownerUnitId: targetOwnerUnitId,
      status: setStatus,
      sterileExpiredAt: setExpiredAt || null,
      notes:
        setOwnership === 'UNIT'
          ? 'Set milik unit tersendiri (Form 2)'
          : 'Set milik instalasi CSSD',
      components: validComponents,
    });

    setSetCode('');
    setSetName('');
    setSetExpiredAt('');
    setDraftComponents([
      {
        itemCode: 'INS-01',
        itemName: 'Pinset Anatomis 14cm',
        expectedQty: 2,
        unitMeasure: 'Pcs',
      },
    ]);
    setShowAddSet(false);
  };

  const openEditSetModal = (s: InstrumentSet) => {
    setEditingSet(s);
    setEditSetCode(s.code);
    setEditSetName(s.name);
    setEditSetCategory(s.category);
    setEditSetOwnership(s.ownershipType ?? 'CSSD');
    setEditSetOwnerUnitId(s.ownerUnitId ?? nonCssdUnits[0]?.id ?? '');
    setEditSetCurrentUnitId(s.currentUnitId);
    setEditSetStatus(s.status);
    setEditSetExp(toDateInputValue(s.sterileExpiredAt));
  };

  const handleSaveEditSet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSet || !editSetCode.trim() || !editSetName.trim()) return;
    updateInstrumentSet(editingSet.id, {
      code: editSetCode,
      name: editSetName,
      category: editSetCategory,
      currentUnitId: editSetCurrentUnitId || cssdUnitId || '',
      ownershipType: editSetOwnership,
      ownerUnitId:
        editSetOwnership === 'UNIT' ? editSetOwnerUnitId || null : null,
      status: editSetStatus,
      sterileExpiredAt: editSetExp || null,
    });
    setEditingSet(null);
  };

  const handleDeleteSet = (s: InstrumentSet) => {
    if (
      window.confirm(
        `Hapus set instrumen ${s.code} — ${s.name} beserta seluruh komponennya?`
      )
    ) {
      deleteInstrumentSet(s.id);
    }
  };

  // ==========================================
  // EXCEL TEMPLATE, EXPORT & IMPORT
  // ==========================================
  const handleDownloadTemplate = () => {
    if (activeTab === 'bmhp') {
      downloadBmhpExcelTemplate(units);
      showToast('Template Excel BMHP (.xlsx) berhasil diunduh.', 'info');
    } else if (activeTab === 'single_instruments') {
      downloadSingleInstrumentsExcelTemplate();
      showToast('Template Excel Alat Satuan (.xlsx) berhasil diunduh.', 'info');
    } else {
      downloadInstrumentSetExcelTemplate(units);
      showToast(
        'Template Excel Master Set & Kepemilikan (.xlsx) berhasil diunduh.',
        'info'
      );
    }
  };

  const handleExportExcel = () => {
    if (activeTab === 'bmhp') {
      exportBmhpToExcel(bmhpItems, units);
      showToast('Export Excel Stok BMHP (.xlsx) berhasil diunduh.', 'info');
    } else if (activeTab === 'single_instruments') {
      exportSingleInstrumentsToExcel(singleInstruments);
      showToast('Export Excel Alat Satuan (.xlsx) berhasil diunduh.', 'info');
    } else {
      exportInstrumentSetsToExcel(instrumentSets, setComponents, units);
      showToast(
        'Export Excel Master Set & Komponen (.xlsx) berhasil diunduh.',
        'info'
      );
    }
  };

  const handleExcelFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      clearImportPreview();
      if (activeTab === 'bmhp') {
        const rows = await parseBmhpExcelFile(file);
        setImportPreviewBmhp(rows);
        if (rows.length === 0) {
          setImportErrors([
            'Tidak ada baris valid yang terbaca. Pastikan header kolom sesuai Template Excel BMHP.',
          ]);
        }
      } else if (activeTab === 'single_instruments') {
        const rows = await parseSingleInstrumentsExcelFile(file);
        setImportPreviewSingles(rows);
        if (rows.length === 0) {
          setImportErrors([
            'Tidak ada baris valid yang terbaca. Pastikan kolom code, name, dan brand terisi sesuai Template Excel Alat Satuan.',
          ]);
        }
      } else {
        const rows = await parseInstrumentSetExcelFile(file);
        setImportPreviewSets(rows);
        if (rows.length === 0) {
          setImportErrors([
            'Tidak ada baris valid yang terbaca. Pastikan header kolom sesuai Template Excel Master Set.',
          ]);
        }
      }
    } catch (err) {
      clearImportPreview();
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
      if (importPreviewBmhp && importPreviewBmhp.length > 0) {
        const res = await cssdApi.importBmhpItems(importPreviewBmhp);
        await refreshFromServer();
        showToast(res.message, 'success');
        setImportPreviewBmhp(null);
      } else if (importPreviewSingles && importPreviewSingles.length > 0) {
        const res = await cssdApi.importSingleInstruments(importPreviewSingles);
        await refreshFromServer();
        showToast(res.message, 'success');
        setImportPreviewSingles(null);
      } else if (importPreviewSets && importPreviewSets.length > 0) {
        const res = await cssdApi.importInstrumentSets(importPreviewSets);
        await refreshFromServer();
        showToast(
          res.message,
          res.skippedRows.length > 0 ? 'warning' : 'success'
        );
        setImportPreviewSets(null);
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
      {/* Toolbar Tab, Excel & Tombol Tambah */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('bmhp');
              setSearch('');
              clearImportPreview();
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'bmhp'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Syringe className="h-4 w-4" />
            Stok &amp; Histori BMHP ({bmhpItems.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('sets_distribution');
              setSearch('');
              clearImportPreview();
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'sets_distribution'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Building2 className="h-4 w-4" />
            Sebaran &amp; Master Set ({instrumentSets.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('single_instruments');
              setSearch('');
              clearImportPreview();
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'single_instruments'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Wrench className="h-4 w-4" />
            Alat Satuan ({singleInstruments.length})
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs font-semibold text-cyan-800 hover:bg-cyan-100"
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

          {activeTab === 'bmhp' ? (
            <button
              type="button"
              onClick={() => setShowAddBmhp((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-700"
            >
              <Plus className="h-3.5 w-3.5" />
              {showAddBmhp ? 'Tutup Form' : 'Tambah BMHP'}
            </button>
          ) : activeTab === 'single_instruments' ? (
            <button
              type="button"
              onClick={() => setShowAddSingle((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-700"
            >
              <Plus className="h-3.5 w-3.5" />
              {showAddSingle ? 'Tutup Form' : 'Tambah Alat Satuan'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowAddSet((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-700"
            >
              <Plus className="h-3.5 w-3.5" />
              {showAddSet ? 'Tutup Form' : 'Tambah Set'}
            </button>
          )}
        </div>
      </div>

      {/* Preview Import Excel */}
      {(importPreviewBmhp ||
        importPreviewSets ||
        importPreviewSingles ||
        importErrors.length > 0) && (
        <div className="space-y-2 rounded-xl border border-cyan-200 bg-cyan-50/50 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-slate-900">
              Preview Import Excel:{' '}
              {importPreviewBmhp
                ? `${importPreviewBmhp.length} item BMHP siap disimpan ke database`
                : importPreviewSingles
                  ? `${importPreviewSingles.length} alat satuan siap disimpan ke database`
                  : importPreviewSets
                    ? `${importPreviewSets.length} baris master set & komponen siap disimpan ke database`
                    : 'Catatan Import'}
            </strong>
            <div className="flex gap-2">
              {(importPreviewBmhp ||
                importPreviewSets ||
                importPreviewSingles) && (
                <button
                  type="button"
                  onClick={confirmImport}
                  disabled={
                    isImporting ||
                    ((importPreviewBmhp?.length ?? 0) === 0 &&
                      (importPreviewSets?.length ?? 0) === 0 &&
                      (importPreviewSingles?.length ?? 0) === 0)
                  }
                  className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800 disabled:bg-slate-300"
                >
                  {isImporting ? 'Menyimpan...' : 'Simpan Import ke Server'}
                </button>
              )}
              <button
                type="button"
                disabled={isImporting}
                onClick={clearImportPreview}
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

      {/* ========================================== */}
      {/* TAB 1: STOK & HISTORI BMHP                 */}
      {/* ========================================== */}
      {activeTab === 'bmhp' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setBmhpFilter('ALL')}
              className={`rounded-xl border p-4 text-left transition ${
                bmhpFilter === 'ALL'
                  ? 'border-cyan-400 bg-cyan-50 ring-1 ring-cyan-300'
                  : 'border-slate-200 bg-white hover:border-cyan-300'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Total Jenis BMHP</span>
                <Package className="h-4 w-4 text-cyan-600" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {bmhpItems.length}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Kasa, deppers, linen, pouches
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                setBmhpFilter(
                  bmhpFilter === 'LOW_STOCK' ? 'ALL' : 'LOW_STOCK'
                )
              }
              className={`rounded-xl border p-4 text-left transition ${
                bmhpFilter === 'LOW_STOCK'
                  ? 'border-rose-400 bg-rose-50 ring-1 ring-rose-300'
                  : 'border-slate-200 bg-white hover:border-rose-300'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Stok Menipis (&le; Min)</span>
                <AlertTriangle className="h-4 w-4 text-rose-600" />
              </div>
              <div className="mt-2 text-2xl font-bold text-rose-700">
                {lowStockItems.length}
              </div>
              <div className="mt-0.5 text-[11px] text-rose-600">
                Perlu segera restock
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                setBmhpFilter(
                  bmhpFilter === 'EXPIRY_ALERT' ? 'ALL' : 'EXPIRY_ALERT'
                )
              }
              className={`rounded-xl border p-4 text-left transition ${
                bmhpFilter === 'EXPIRY_ALERT'
                  ? 'border-amber-400 bg-amber-50 ring-1 ring-amber-300'
                  : 'border-slate-200 bg-white hover:border-amber-300'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Peringatan Masa Steril</span>
                <CalendarClock className="h-4 w-4 text-amber-600" />
              </div>
              <div className="mt-2 text-2xl font-bold text-amber-700">
                {expiryAlertBmhp.length}
              </div>
              <div className="mt-0.5 text-[11px] text-amber-700">
                Kedaluwarsa atau sisa &le; 7 hari
              </div>
            </button>
          </div>

          {showAddBmhp && (
            <form
              onSubmit={handleAddBmhp}
              className="space-y-3 rounded-xl border border-cyan-200 bg-cyan-50/30 p-4"
            >
              <div className="grid gap-2.5 sm:grid-cols-12">
                <input
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder="Kode BMHP *"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
                  required
                />
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nama Item / BMHP *"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-3"
                  required
                />
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium sm:col-span-2"
                >
                  {bmhpCategoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <input
                  value={newMeasure}
                  onChange={(e) => setNewMeasure(e.target.value)}
                  placeholder="Satuan"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs sm:col-span-1"
                />
                <input
                  type="number"
                  min={0}
                  value={newStock}
                  onChange={(e) => setNewStock(Number(e.target.value))}
                  title="Stok Awal"
                  className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs sm:col-span-1"
                />
                <input
                  type="number"
                  min={0}
                  value={newMinStock}
                  onChange={(e) => setNewMinStock(Number(e.target.value))}
                  title="Batas Minimum"
                  className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs sm:col-span-1"
                />
                <input
                  type="date"
                  value={newExp}
                  onChange={(e) => setNewExp(e.target.value)}
                  title="Masa Steril (Opsional)"
                  className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs sm:col-span-2"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-cyan-200/70 pt-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                    <FolderPlus className="h-3.5 w-3.5 text-cyan-700" />
                    Kategori belum ada?
                  </span>
                  <input
                    value={newBmhpCategoryInput}
                    onChange={(e) => setNewBmhpCategoryInput(e.target.value)}
                    placeholder="Nama kategori BMHP baru..."
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleCreateBmhpCategory}
                    className="rounded-lg border border-cyan-300 bg-white px-2.5 py-1 text-xs font-semibold text-cyan-800 hover:bg-cyan-100"
                  >
                    + Tambah Kategori
                  </button>
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" /> Simpan Item BMHP
                </button>
              </div>
            </form>
          )}

          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode, nama, atau kategori BMHP..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-4 py-3 text-sm font-bold text-slate-800">
              Daftar Stok BMHP CSSD ({filteredBmhp.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Kode / Nama Item</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Stok Aktual</th>
                    <th className="px-4 py-3">Min. Stok</th>
                    <th className="px-4 py-3">Masa Steril</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBmhp.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-slate-400"
                      >
                        Tidak ada item BMHP yang cocok dengan filter saat ini.
                      </td>
                    </tr>
                  ) : (
                    filteredBmhp.map((b) => {
                      const isLow = b.currentStock <= b.minStock;
                      return (
                        <tr key={b.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="font-mono font-bold text-slate-800">
                              {b.code}
                            </div>
                            <div className="font-medium text-slate-900">
                              {b.name}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {b.category}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`font-bold ${
                                isLow ? 'text-rose-700' : 'text-slate-900'
                              }`}
                            >
                              {b.currentStock} {b.unitMeasure}
                            </span>
                            {isLow && (
                              <div className="mt-0.5">
                                <CssdBadge label="Stok Menipis" tone="rose" />
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {b.minStock} {b.unitMeasure}
                          </td>
                          <td className="px-4 py-3">
                            <ExpiryBadge expiredAt={b.sterileExpiredAt} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updateBmhpStock(b.id, b.currentStock + 10)
                                }
                                className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                                title="Tambah 10 stok cepat"
                              >
                                +10
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditBmhpModal(b)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                <Pencil className="h-3 w-3 text-blue-600" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteBmhp(b)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                <Trash2 className="h-3 w-3" />
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 text-sm font-bold text-slate-800">
              <History className="h-4 w-4 text-slate-500" />
              Histori Distribusi / Keluar BMHP ({bmhpHistory.length})
            </div>
            {bmhpHistory.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-400">
                Belum ada histori distribusi BMHP.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {bmhpHistory.map(({ item, trx }) => {
                  if (!trx) return null;
                  const toUnit = findUnitById(units, trx.toUnitId);
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900">
                            {item.itemNameSnapshot}
                          </span>
                          <CssdBadge
                            label={`Keluar: ${item.submittedQty}`}
                            tone="blue"
                          />
                          <TransactionStatusBadge status={trx.status} />
                        </div>
                        <div className="text-[11px] text-slate-500">
                          <span className="font-mono">{trx.transactionNo}</span>{' '}
                          • Tujuan: <strong>{toUnit?.code ?? '-'}</strong> •
                          Penerima: <strong>{trx.receivedBy}</strong>
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {new Date(trx.transactionAt).toLocaleString('id-ID')}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* TAB 2: SEBARAN & MASTER SET INSTRUMEN      */}
      {/* ========================================== */}
      {activeTab === 'sets_distribution' && (
        <div className="space-y-4">
          {showAddSet && (
            <form
              onSubmit={handleAddSet}
              className="space-y-3 rounded-xl border border-cyan-200 bg-cyan-50/30 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">
                  Tambah Master Set Instrumen Baru (Milik CSSD atau Milik Unit)
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  <FolderPlus className="h-3.5 w-3.5 text-cyan-700" />
                  <input
                    value={newSetCategoryInput}
                    onChange={(e) => setNewSetCategoryInput(e.target.value)}
                    placeholder="Kategori set baru..."
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleCreateSetCategory}
                    className="rounded-lg border border-cyan-300 bg-white px-2.5 py-1 text-xs font-semibold text-cyan-800 hover:bg-cyan-100"
                  >
                    + Kategori
                  </button>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Kode Set *
                  </label>
                  <input
                    value={setCode}
                    onChange={(e) => setSetCode(e.target.value)}
                    placeholder="Misal: SET-ICU-01"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Nama Set Instrumen *
                  </label>
                  <input
                    value={setName}
                    onChange={(e) => setSetName(e.target.value)}
                    placeholder="Misal: Duk Anestesi #01"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Kategori Set
                  </label>
                  <select
                    value={setCategory}
                    onChange={(e) => setSetCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                  >
                    {setCategoryOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Kepemilikan Set
                  </label>
                  <select
                    value={setOwnership}
                    onChange={(e) =>
                      setSetOwnership(e.target.value as SetOwnershipType)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                  >
                    <option value="CSSD">Milik CSSD Pusat</option>
                    <option value="UNIT">
                      Milik Unit (Rajal / VK / PERINA / ICU / OK)
                    </option>
                  </select>
                </div>

                {setOwnership === 'UNIT' ? (
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-purple-700">
                      Unit Pemilik Asli *
                    </label>
                    <select
                      value={setOwnerUnitId}
                      onChange={(e) => setSetOwnerUnitId(e.target.value)}
                      className="w-full rounded-lg border border-purple-300 bg-white px-3 py-2 text-xs"
                    >
                      {nonCssdUnits.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.code} — {u.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Posisi Unit Saat Ini
                    </label>
                    <select
                      value={setCurrentUnitId}
                      onChange={(e) => setSetCurrentUnitId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      {units
                        .filter((u) => u.isActive)
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.code} — {u.name}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Status Awal
                  </label>
                  <select
                    value={setStatus}
                    onChange={(e) =>
                      setSetStatus(e.target.value as InstrumentSetStatus)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="STERILE">Steril / Siap Pakai</option>
                    <option value="IN_USE">Dipakai di Unit</option>
                    <option value="DIRTY">Kotor (Retur)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Masa Kedaluwarsa Steril (Opsional)
                  </label>
                  <input
                    type="date"
                    value={setExpiredAt}
                    onChange={(e) => setSetExpiredAt(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Daftar Komponen Standar Isi Set ({draftComponents.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftComponents((prev) => [
                        ...prev,
                        {
                          itemCode: `INS-0${prev.length + 1}`,
                          itemName: '',
                          expectedQty: 1,
                          unitMeasure: 'Pcs',
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded border border-cyan-200 bg-cyan-50 px-2 py-1 text-[11px] font-semibold text-cyan-700 hover:bg-cyan-100"
                  >
                    <Plus className="h-3 w-3" /> Tambah Baris Komponen
                  </button>
                </div>

                {draftComponents.map((row, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-12">
                    <input
                      value={row.itemCode}
                      onChange={(e) =>
                        setDraftComponents((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, itemCode: e.target.value } : r
                          )
                        )
                      }
                      placeholder="Kode *"
                      className="rounded border border-slate-300 px-2.5 py-1.5 text-xs sm:col-span-2"
                      required
                    />
                    <input
                      value={row.itemName}
                      onChange={(e) =>
                        setDraftComponents((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, itemName: e.target.value } : r
                          )
                        )
                      }
                      placeholder="Nama Instrumen *"
                      className="rounded border border-slate-300 px-2.5 py-1.5 text-xs sm:col-span-5"
                      required
                    />
                    <input
                      type="number"
                      min={1}
                      value={row.expectedQty}
                      onChange={(e) =>
                        setDraftComponents((prev) =>
                          prev.map((r, i) =>
                            i === idx
                              ? { ...r, expectedQty: Number(e.target.value) }
                              : r
                          )
                        )
                      }
                      title="Qty Standar"
                      className="rounded border border-slate-300 px-2 py-1.5 text-center text-xs sm:col-span-2"
                    />
                    <input
                      value={row.unitMeasure}
                      onChange={(e) =>
                        setDraftComponents((prev) =>
                          prev.map((r, i) =>
                            i === idx
                              ? { ...r, unitMeasure: e.target.value }
                              : r
                          )
                        )
                      }
                      placeholder="Satuan"
                      className="rounded border border-slate-300 px-2 py-1.5 text-xs sm:col-span-2"
                    />
                    <div className="flex items-center justify-end sm:col-span-1">
                      {draftComponents.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraftComponents((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                          aria-label="Hapus baris komponen"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" /> Simpan Set Instrumen
                </button>
              </div>
            </form>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {unitDistribution.map(({ unit, total, sterileCount, issueCount }) => {
              const isSelected = sameId(selectedUnitId, unit.id);
              return (
                <button
                  key={unit.id}
                  type="button"
                  onClick={() =>
                    setSelectedUnitId(isSelected ? 'ALL' : unit.id)
                  }
                  className={`rounded-xl border p-3.5 text-left transition ${
                    isSelected
                      ? 'border-cyan-500 bg-cyan-50 ring-1 ring-cyan-300'
                      : 'border-slate-200 bg-white hover:border-cyan-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-slate-800">
                      {unit.code}
                    </span>
                    <CssdBadge label={unit.category} tone="slate" />
                  </div>
                  <div className="mt-1 truncate text-[11px] text-slate-500">
                    {unit.name}
                  </div>
                  <div className="mt-2 text-xl font-bold text-slate-900">
                    {total}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      set
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1 text-[10px]">
                    {sterileCount > 0 && (
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">
                        {sterileCount} steril
                      </span>
                    )}
                    {issueCount > 0 && (
                      <span className="rounded bg-rose-50 px-1.5 py-0.5 font-semibold text-rose-700">
                        {issueCount} bermasalah
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode set, nama set, atau unit pemilik..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-cyan-500 focus:outline-none"
              />
            </div>

            {selectedUnitId !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedUnitId('ALL')}
                className="text-xs font-semibold text-cyan-700 hover:underline"
              >
                Tampilkan Semua Unit ({instrumentSets.length} set)
              </button>
            )}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Kode / Nama Set</th>
                    <th className="px-4 py-3">Kepemilikan</th>
                    <th className="px-4 py-3">Posisi Unit</th>
                    <th className="px-4 py-3">Komponen</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Masa Steril</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSets.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-slate-400"
                      >
                        Tidak ada set instrumen di unit yang dipilih.
                      </td>
                    </tr>
                  ) : (
                    filteredSets.map((s) => {
                      const unit = findUnitById(units, s.currentUnitId);
                      const ownerUnit = findUnitById(units, s.ownerUnitId);
                      const isUnitOwned = s.ownershipType === 'UNIT';
                      const comps = setComponents.filter((c) =>
                        sameId(c.instrumentSetId, s.id)
                      );
                      const totalQty = comps.reduce(
                        (sum, c) => sum + c.expectedQty,
                        0
                      );
                      return (
                        <tr key={s.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="font-mono font-bold text-slate-800">
                              {s.code}
                            </div>
                            <div className="font-medium text-slate-900">
                              {s.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {s.category}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {isUnitOwned ? (
                              <CssdBadge
                                label={`Milik ${ownerUnit?.code ?? 'Unit'}`}
                                tone="purple"
                              />
                            ) : (
                              <CssdBadge label="Milik CSSD" tone="slate" />
                            )}
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-800">
                            {unit ? `${unit.code} — ${unit.name}` : '-'}
                          </td>
                          <td className="px-4 py-3 text-slate-700">
                            {comps.length} jenis ({totalQty} item)
                          </td>
                          <td className="px-4 py-3">
                            <SetStatusBadge status={s.status} />
                          </td>
                          <td className="px-4 py-3">
                            <ExpiryBadge expiredAt={s.sterileExpiredAt} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setDrawerSetId(s.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                <Eye className="h-3 w-3 text-cyan-600" />
                                Isi
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditSetModal(s)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                <Pencil className="h-3 w-3 text-blue-600" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSet(s)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                <Trash2 className="h-3 w-3" />
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* TAB 3: ALAT SATUAN / INSTRUMEN LEPAS (MERK)*/}
      {/* ========================================== */}
      {activeTab === 'single_instruments' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setSingleFilter('ALL')}
              className={`rounded-xl border p-4 text-left transition ${
                singleFilter === 'ALL'
                  ? 'border-cyan-400 bg-cyan-50 ring-1 ring-cyan-300'
                  : 'border-slate-200 bg-white hover:border-cyan-300'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Total Jenis Alat Satuan</span>
                <Wrench className="h-4 w-4 text-cyan-600" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {singleInstruments.length}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Dibedakan berdasarkan kode &amp; merk alat
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                setSingleFilter(
                  singleFilter === 'LOW_STOCK' ? 'ALL' : 'LOW_STOCK'
                )
              }
              className={`rounded-xl border p-4 text-left transition ${
                singleFilter === 'LOW_STOCK'
                  ? 'border-rose-400 bg-rose-50 ring-1 ring-rose-300'
                  : 'border-slate-200 bg-white hover:border-rose-300'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Stok Steril Menipis (&le; Min)</span>
                <AlertTriangle className="h-4 w-4 text-rose-600" />
              </div>
              <div className="mt-2 text-2xl font-bold text-rose-700">
                {lowStockSingles.length}
              </div>
              <div className="mt-0.5 text-[11px] text-rose-600">
                Segera sterilkan atau tambah stok
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                setSingleFilter(
                  singleFilter === 'IN_CIRCULATION' ? 'ALL' : 'IN_CIRCULATION'
                )
              }
              className={`rounded-xl border p-4 text-left transition ${
                singleFilter === 'IN_CIRCULATION'
                  ? 'border-blue-400 bg-blue-50 ring-1 ring-blue-300'
                  : 'border-slate-200 bg-white hover:border-blue-300'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Sedang Dipakai / Kotor / Proses</span>
                <History className="h-4 w-4 text-blue-600" />
              </div>
              <div className="mt-2 text-2xl font-bold text-blue-700">
                {inCirculationSingles.length}
              </div>
              <div className="mt-0.5 text-[11px] text-blue-700">
                Alat satuan aktif dalam sirkulasi
              </div>
            </button>
          </div>

          {showAddSingle && (
            <form
              onSubmit={handleAddSingle}
              className="space-y-3 rounded-xl border border-cyan-200 bg-cyan-50/30 p-4"
            >
              <div className="text-xs font-bold text-slate-800">
                Tambah Master Alat Satuan / Instrumen Lepas (Dibedakan per Merk)
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Kode Alat (Per Merk) *
                  </label>
                  <input
                    value={singleCode}
                    onChange={(e) => setSingleCode(e.target.value)}
                    placeholder="Misal: SAT-GNT-AES"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Nama Alat Satuan *
                  </label>
                  <input
                    value={singleName}
                    onChange={(e) => setSingleName(e.target.value)}
                    placeholder="Misal: Gunting Metzenbaum 18cm"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Merk Alat *
                  </label>
                  <input
                    value={singleBrand}
                    onChange={(e) => setSingleBrand(e.target.value)}
                    placeholder="Misal: Aesculap / Marwa / Renz"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Kategori
                  </label>
                  <select
                    value={singleCategory}
                    onChange={(e) => setSingleCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
                  >
                    {setCategoryOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Satuan
                  </label>
                  <input
                    value={singleMeasure}
                    onChange={(e) => setSingleMeasure(e.target.value)}
                    placeholder="Pcs"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Stok Steril Awal *
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={singleSterileStock}
                    onChange={(e) =>
                      setSingleSterileStock(Number(e.target.value))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Batas Minimum Stok
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={singleMinStock}
                    onChange={(e) => setSingleMinStock(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Masa Steril (Opsional)
                  </label>
                  <input
                    type="date"
                    value={singleExp}
                    onChange={(e) => setSingleExp(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-cyan-200/70 pt-2.5">
                <input
                  value={singleNotes}
                  onChange={(e) => setSingleNotes(e.target.value)}
                  placeholder="Catatan tambahan (opsional)..."
                  className="min-w-[240px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" /> Simpan Alat Satuan
                </button>
              </div>
            </form>
          )}

          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode, nama alat, merk, atau kategori..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-4 py-3 text-sm font-bold text-slate-800">
              Daftar Master Alat Satuan / Instrumen Lepas ({filteredSingles.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Kode / Nama Alat &amp; Merk</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Stok Steril Siap</th>
                    <th className="px-4 py-3">Sirkulasi (Unit / Kotor / Proses)</th>
                    <th className="px-4 py-3">Masa Steril</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSingles.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-slate-400"
                      >
                        Belum ada data alat satuan. Klik &ldquo;Tambah Alat Satuan&rdquo; atau &ldquo;Import Excel&rdquo;.
                      </td>
                    </tr>
                  ) : (
                    filteredSingles.map((s) => {
                      const isLow = s.sterileStock <= s.minStock;
                      return (
                        <tr key={s.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono font-bold text-slate-800">
                                {s.code}
                              </span>
                              <CssdBadge label={s.brand} tone="blue" />
                            </div>
                            <div className="font-medium text-slate-900">
                              {s.name}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {s.category}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`font-bold ${
                                isLow ? 'text-rose-700' : 'text-emerald-700'
                              }`}
                            >
                              {s.sterileStock} {s.unitMeasure}
                            </span>
                            <div className="text-[10px] text-slate-500">
                              Min: {s.minStock} {s.unitMeasure}
                            </div>
                            {isLow && (
                              <div className="mt-0.5">
                                <CssdBadge label="Stok Menipis" tone="rose" />
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1 text-[11px]">
                              <span className="rounded bg-blue-50 px-1.5 py-0.5 font-semibold text-blue-700">
                                Unit: {s.inUseStock}
                              </span>
                              <span className="rounded bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-700">
                                Kotor: {s.dirtyStock}
                              </span>
                              <span className="rounded bg-purple-50 px-1.5 py-0.5 font-semibold text-purple-700">
                                Proses: {s.processingStock}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-500">
                              Total Aset: <strong>{s.totalStock}</strong>{' '}
                              {s.unitMeasure}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <ExpiryBadge expiredAt={s.sterileExpiredAt} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updateSingleInstrumentStock(
                                    s.id,
                                    s.sterileStock + 1
                                  )
                                }
                                className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                                title="Tambah 1 stok steril cepat"
                              >
                                +1
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditSingleModal(s)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                <Pencil className="h-3 w-3 text-blue-600" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSingle(s)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                <Trash2 className="h-3 w-3" />
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL EDIT ITEM BMHP                       */}
      {/* ========================================== */}
      {editingBmhp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleSaveEditBmhp}
            className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Edit Item BMHP ({editingBmhp.code})
              </h3>
              <button
                type="button"
                onClick={() => setEditingBmhp(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kode BMHP *
                </label>
                <input
                  value={editBmhpCode}
                  onChange={(e) => setEditBmhpCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Item *
                </label>
                <input
                  value={editBmhpName}
                  onChange={(e) => setEditBmhpName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kategori
                </label>
                <select
                  value={editBmhpCategory}
                  onChange={(e) => setEditBmhpCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium"
                >
                  {bmhpCategoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Satuan
                </label>
                <input
                  value={editBmhpMeasure}
                  onChange={(e) => setEditBmhpMeasure(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Stok Aktual
                </label>
                <input
                  type="number"
                  min={0}
                  value={editBmhpStock}
                  onChange={(e) => setEditBmhpStock(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Batas Minimum Stok
                </label>
                <input
                  type="number"
                  min={0}
                  value={editBmhpMinStock}
                  onChange={(e) => setEditBmhpMinStock(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Masa Kedaluwarsa Steril
                </label>
                <input
                  type="date"
                  value={editBmhpExp}
                  onChange={(e) => setEditBmhpExp(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setEditingBmhp(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL EDIT ALAT SATUAN (PER MERK)          */}
      {/* ========================================== */}
      {editingSingle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleSaveEditSingle}
            className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Edit Alat Satuan ({editingSingle.code})
              </h3>
              <button
                type="button"
                onClick={() => setEditingSingle(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kode Alat *
                </label>
                <input
                  value={editSingleCode}
                  onChange={(e) => setEditSingleCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Merk Alat *
                </label>
                <input
                  value={editSingleBrand}
                  onChange={(e) => setEditSingleBrand(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Alat *
                </label>
                <input
                  value={editSingleName}
                  onChange={(e) => setEditSingleName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kategori
                </label>
                <select
                  value={editSingleCategory}
                  onChange={(e) => setEditSingleCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium"
                >
                  {setCategoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Satuan
                </label>
                <input
                  value={editSingleMeasure}
                  onChange={(e) => setEditSingleMeasure(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-emerald-700">
                  Stok Steril Siap
                </label>
                <input
                  type="number"
                  min={0}
                  value={editSingleSterile}
                  onChange={(e) => setEditSingleSterile(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-blue-700">
                  Dipakai di Unit
                </label>
                <input
                  type="number"
                  min={0}
                  value={editSingleInUse}
                  onChange={(e) => setEditSingleInUse(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-amber-700">
                  Stok Kotor (CSSD)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editSingleDirty}
                  onChange={(e) => setEditSingleDirty(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-purple-700">
                  Sedang Diproses
                </label>
                <input
                  type="number"
                  min={0}
                  value={editSingleProcessing}
                  onChange={(e) =>
                    setEditSingleProcessing(Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Batas Minimum Stok
                </label>
                <input
                  type="number"
                  min={0}
                  value={editSingleMinStock}
                  onChange={(e) =>
                    setEditSingleMinStock(Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Masa Steril
                </label>
                <input
                  type="date"
                  value={editSingleExp}
                  onChange={(e) => setEditSingleExp(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Catatan
                </label>
                <input
                  value={editSingleNotes}
                  onChange={(e) => setEditSingleNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setEditingSingle(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL EDIT SET INSTRUMEN                   */}
      {/* ========================================== */}
      {editingSet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleSaveEditSet}
            className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Edit Master Set Instrumen ({editingSet.code})
              </h3>
              <button
                type="button"
                onClick={() => setEditingSet(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kode Set *
                </label>
                <input
                  value={editSetCode}
                  onChange={(e) => setEditSetCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Set *
                </label>
                <input
                  value={editSetName}
                  onChange={(e) => setEditSetName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kategori
                </label>
                <select
                  value={editSetCategory}
                  onChange={(e) => setEditSetCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium"
                >
                  {setCategoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kepemilikan Set
                </label>
                <select
                  value={editSetOwnership}
                  onChange={(e) =>
                    setEditSetOwnership(e.target.value as SetOwnershipType)
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  <option value="CSSD">Milik CSSD Pusat</option>
                  <option value="UNIT">Milik Unit</option>
                </select>
              </div>

              {editSetOwnership === 'UNIT' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-purple-700">
                    Unit Pemilik Asli
                  </label>
                  <select
                    value={editSetOwnerUnitId}
                    onChange={(e) => setEditSetOwnerUnitId(e.target.value)}
                    className="w-full rounded-lg border border-purple-300 px-3 py-2 text-xs"
                  >
                    {nonCssdUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.code} — {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Posisi Unit Saat Ini
                </label>
                <select
                  value={editSetCurrentUnitId}
                  onChange={(e) => setEditSetCurrentUnitId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.code} — {u.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Status Set
                </label>
                <select
                  value={editSetStatus}
                  onChange={(e) =>
                    setEditSetStatus(e.target.value as InstrumentSetStatus)
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="STERILE">Steril / Siap Pakai</option>
                  <option value="IN_USE">Dipakai di Unit</option>
                  <option value="DIRTY">Kotor (Retur)</option>
                  <option value="IN_PROCESSING">Diproses CSSD</option>
                  <option value="INCOMPLETE">Tidak Lengkap</option>
                  <option value="EXPIRED">Kedaluwarsa</option>
                  <option value="MAINTENANCE">Perbaikan</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Masa Kedaluwarsa Steril
                </label>
                <input
                  type="date"
                  value={editSetExp}
                  onChange={(e) => setEditSetExp(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setEditingSet(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      <SetDetailDrawer
        setId={drawerSetId}
        onClose={() => setDrawerSetId(null)}
      />
    </div>
  );
};