// src/pages/cssd/HandoverPage.tsx

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Filter,
  History,
  PackageCheck,
  Plus,
  Printer,
  Search,
  Send,
  Sparkles,
  Trash2,
  Undo2,
  X,
  XCircle,
} from 'lucide-react';
import {
  CssdBadge,
  ItemConditionBadge,
  TransactionStatusBadge,
  TransactionTypeBadge,
} from '../../components/cssd/CssdBadges';
import { PrintBlankoModal } from '../../components/cssd/PrintBlankoModal';
import {
  useCssdStore,
  type CreateHandoverItemInput,
  type VerifiedItemUpdate,
} from '../../store/useCssdStore';
import type {
  CssdShift,
  HandoverFormCategory,
  HandoverTransaction,
  ItemCondition,
  PackagingType,
  SterilizationMethod,
} from '../../types/cssd';

type UnitTab =
  | 'submit_dirty'
  | 'request_sterile'
  | 'approve_receipt'
  | 'follow_up'
  | 'unit_queue';
type UnitHistoryCategoryFilter =
  | 'ALL'
  | 'HANDOVER_TO_CSSD'
  | 'PICKUP_FROM_CSSD'
  | 'FOLLOW_UP';
type CssdTab = 'pending_cssd' | 'pending_unit' | 'history';

const FORM_CATEGORY_LABELS: Record<HandoverFormCategory, string> = {
  DIRTY_GENERAL: 'Form 1 — Penyerahan Alat Kotor (Umum)',
  UNIT_OWNED: 'Form 2 — Alat Milik Unit (Rajal / VK / PERINA / ICU)',
  STERILE_GENERAL: 'Form 3 — Pengambilan Alat Steril (Umum)',
  STERILE_IBS: 'Form 4 — Pengambilan Alat Steril Khusus IBS',
};

const METHOD_LABELS: Record<SterilizationMethod, string> = {
  STEAM: 'Steam',
  GAS_PLASMA: 'Gas Plasma',
  DTT: 'DTT (Disinfektan Tingkat Tinggi)',
};

const QUICK_ANESTHESIA_ITEMS = ['Duk Anestesi', 'Laringoskop', 'Magil Tang'];

function getDefaultSterileExpiryDate(daysAhead = 30): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

export const HandoverPage: React.FC = () => {
  const {
    users,
    units,
    instrumentSets,
    setComponents,
    bmhpItems,
    handoverTransactions,
    handoverTransactionItems,
    currentUserId,
    requestHandoverToCssd,
    approveDirtyHandoverByCssd,
    requestSterilePickupFromCssd,
    approveAndDistributeByCssd,
    approveSterileReceiptByUnit,
    submitFollowUpHandover,
    approveFollowUpHandover,
    updateSetStatus,
    cancelHandoverTransaction,
  } = useCssdStore();

  const currentUser = users.find((u) => u.id === currentUserId) ?? users[0];
  const isCssd = currentUser?.role === 'CSSD' || currentUser?.role === 'ADMIN';
  const myUnitId = currentUser?.unitId ?? 'unit-ok-01';
  const myUnit = units.find((u) => u.id === myUnitId);

  const [unitTab, setUnitTab] = useState<UnitTab>('submit_dirty');
  const [unitHistoryFilter, setUnitHistoryFilter] =
    useState<UnitHistoryCategoryFilter>('ALL');
  const [cssdTab, setCssdTab] = useState<CssdTab>('pending_cssd');

  // ==========================================
  // FORM UNIT 1: PENYERAHAN ALAT KOTOR (SEARCHABLE)
  // ==========================================
  const setsInMyUnit = useMemo(
    () => instrumentSets.filter((s) => s.currentUnitId === myUnitId),
    [instrumentSets, myUnitId]
  );

  const [dirtySetId, setDirtySetId] = useState<string>('');
  const [dirtySetQuery, setDirtySetQuery] = useState<string>('');
  const [dirtyPickerOpen, setDirtyPickerOpen] = useState<boolean>(false);

  const [dirtyFormCategoryOverride, setDirtyFormCategoryOverride] =
    useState<HandoverFormCategory | null>(null);
  const [dirtyMethod, setDirtyMethod] = useState<SterilizationMethod>('STEAM');
  const [dirtyPackaging, setDirtyPackaging] = useState<PackagingType>('POUCHES');
  const [dirtyRefDoc, setDirtyRefDoc] = useState('');
  const [dirtyNotes, setDirtyNotes] = useState('');
  const [dirtySubmittedQty, setDirtySubmittedQty] = useState<
    Record<string, number>
  >({});

  const activeDirtySetId =
    dirtySetId && setsInMyUnit.some((s) => s.id === dirtySetId)
      ? dirtySetId
      : setsInMyUnit[0]?.id ?? '';

  const activeDirtySet = useMemo(
    () => setsInMyUnit.find((s) => s.id === activeDirtySetId) ?? null,
    [setsInMyUnit, activeDirtySetId]
  );

  const filteredDirtySets = useMemo(() => {
    const q = dirtySetQuery.trim().toLowerCase();
    if (!q) return setsInMyUnit;
    return setsInMyUnit.filter(
      (s) =>
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
    );
  }, [setsInMyUnit, dirtySetQuery]);

  const effectiveDirtyFormCategory: HandoverFormCategory =
    dirtyFormCategoryOverride ??
    (activeDirtySet?.ownershipType === 'UNIT' ? 'UNIT_OWNED' : 'DIRTY_GENERAL');

  const dirtySetComponents = useMemo(
    () => setComponents.filter((c) => c.instrumentSetId === activeDirtySetId),
    [setComponents, activeDirtySetId]
  );

  const handleSubmitDirty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDirtySetId || !currentUser) return;

    const items: CreateHandoverItemInput[] = dirtySetComponents.map((comp) => {
      const submitted =
        dirtySubmittedQty[comp.id] !== undefined
          ? dirtySubmittedQty[comp.id]
          : comp.expectedQty;
      return {
        itemType: 'SET_COMPONENT',
        instrumentSetId: activeDirtySetId,
        setComponentId: comp.id,
        bmhpItemId: null,
        itemNameSnapshot: comp.itemName,
        expectedQty: comp.expectedQty,
        submittedQty: Math.max(0, submitted),
        isChecked: true,
        itemCondition: submitted < comp.expectedQty ? 'MISSING' : 'GOOD',
      };
    });

    requestHandoverToCssd({
      fromUnitId: myUnitId,
      handedOverBy: currentUser.fullName,
      targetSetId: activeDirtySetId,
      formCategory: effectiveDirtyFormCategory,
      sterilizationMethod: dirtyMethod,
      packagingType: dirtyPackaging,
      referenceDocNo: dirtyRefDoc,
      notes: dirtyNotes,
      items,
    });

    setDirtyRefDoc('');
    setDirtyNotes('');
    setDirtySetQuery('');
    setDirtySubmittedQty({});
    setDirtyFormCategoryOverride(null);
    setUnitTab('unit_queue');
  };

  // ==========================================
  // FORM UNIT 2: KERANJANG MULTI-SET STERIL (SEARCHABLE) + ANESTESI + BMHP
  // ==========================================
  const availableSetsToRequest = useMemo(
    () =>
      instrumentSets.filter(
        (s) =>
          s.currentUnitId === 'unit-cssd' &&
          (s.status === 'STERILE' || s.status === 'INCOMPLETE')
      ),
    [instrumentSets]
  );

  const [sterileSetQuery, setSterileSetQuery] = useState<string>('');
  const [sterilePickerOpen, setSterilePickerOpen] = useState<boolean>(false);
  const [sterileSetCart, setSterileSetCart] = useState<string[]>([]);
  const [quickAnesthesiaCart, setQuickAnesthesiaCart] = useState<
    { name: string; qty: number }[]
  >([]);

  const [sterileFormCategoryOverride, setSterileFormCategoryOverride] =
    useState<HandoverFormCategory | null>(null);
  const [sterileMethod, setSterileMethod] =
    useState<SterilizationMethod>('STEAM');
  const [sterilePackaging, setSterilePackaging] =
    useState<PackagingType>('POUCHES');
  const [sterileRefDoc, setSterileRefDoc] = useState('');
  const [sterileNotes, setSterileNotes] = useState('');

  const [selectedBmhpId, setSelectedBmhpId] = useState<string>(
    bmhpItems[0]?.id ?? ''
  );
  const [bmhpQuery, setBmhpQuery] = useState<string>('');
  const [bmhpPickerOpen, setBmhpPickerOpen] = useState<boolean>(false);
  const [selectedBmhpQty, setSelectedBmhpQty] = useState<number>(2);
  const [bmhpCart, setBmhpCart] = useState<
    { bmhpId: string; name: string; qty: number; unitMeasure: string }[]
  >([]);

  const availableSetsToPick = useMemo(
    () => availableSetsToRequest.filter((s) => !sterileSetCart.includes(s.id)),
    [availableSetsToRequest, sterileSetCart]
  );

  const filteredSterileSetsToPick = useMemo(() => {
    const q = sterileSetQuery.trim().toLowerCase();
    if (!q) return availableSetsToPick;
    return availableSetsToPick.filter(
      (s) =>
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
    );
  }, [availableSetsToPick, sterileSetQuery]);

  const activeBmhpItem = useMemo(
    () => bmhpItems.find((b) => b.id === selectedBmhpId) ?? bmhpItems[0] ?? null,
    [bmhpItems, selectedBmhpId]
  );

  const filteredBmhpItems = useMemo(() => {
    const q = bmhpQuery.trim().toLowerCase();
    if (!q) return bmhpItems;
    return bmhpItems.filter(
      (b) =>
        b.code.toLowerCase().includes(q) ||
        b.name.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
    );
  }, [bmhpItems, bmhpQuery]);

  const effectiveSterileFormCategory: HandoverFormCategory =
    sterileFormCategoryOverride ??
    (myUnit?.category === 'OK' ? 'STERILE_IBS' : 'STERILE_GENERAL');

  const handleSelectSetToCart = (setId: string) => {
    if (!setId || sterileSetCart.includes(setId)) return;
    setSterileSetCart((prev) => [...prev, setId]);
    setSterileSetQuery('');
    setSterilePickerOpen(false);
  };

  const handleQuickAddAnesthesia = (anestName: string) => {
    const matchedMasterSet = availableSetsToRequest.find(
      (s) =>
        s.name.toLowerCase().includes(anestName.toLowerCase()) &&
        !sterileSetCart.includes(s.id)
    );
    if (matchedMasterSet) {
      setSterileSetCart((prev) => [...prev, matchedMasterSet.id]);
      return;
    }

    setQuickAnesthesiaCart((prev) => {
      const exists = prev.find((i) => i.name === anestName);
      if (exists) {
        return prev.map((i) =>
          i.name === anestName ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, { name: anestName, qty: 1 }];
    });
  };

  const handleAddBmhpToCart = () => {
    const found = activeBmhpItem;
    if (!found || selectedBmhpQty < 1) return;
    setBmhpCart((prev) => {
      const exists = prev.find((i) => i.bmhpId === found.id);
      if (exists) {
        return prev.map((i) =>
          i.bmhpId === found.id ? { ...i, qty: i.qty + selectedBmhpQty } : i
        );
      }
      return [
        ...prev,
        {
          bmhpId: found.id,
          name: found.name,
          qty: selectedBmhpQty,
          unitMeasure: found.unitMeasure,
        },
      ];
    });
    setBmhpQuery('');
    setBmhpPickerOpen(false);
  };

  const handleSubmitSterileRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    const finalSetIds = sterileSetCart;

    if (
      finalSetIds.length === 0 &&
      quickAnesthesiaCart.length === 0 &&
      bmhpCart.length === 0
    ) {
      return;
    }

    const setItems: CreateHandoverItemInput[] = [];
    for (const setId of finalSetIds) {
      const lastDirtyForSet = handoverTransactions.find(
        (t) =>
          t.transactionType === 'HANDOVER_TO_CSSD' &&
          t.fromUnitId === myUnitId &&
          t.targetSetId === setId
      );
      const heldAtUnitMap = new Map<string, number>();
      if (lastDirtyForSet) {
        for (const prevItem of handoverTransactionItems) {
          if (
            prevItem.transactionId === lastDirtyForSet.id &&
            prevItem.setComponentId &&
            prevItem.discrepancyQty > 0
          ) {
            heldAtUnitMap.set(
              prevItem.setComponentId,
              prevItem.discrepancyQty
            );
          }
        }
      }

      const comps = setComponents.filter((c) => c.instrumentSetId === setId);
      if (comps.length > 0) {
        for (const comp of comps) {
          const heldAtUnit = heldAtUnitMap.get(comp.id) ?? 0;
          const qtyFromCssd = Math.max(0, comp.expectedQty - heldAtUnit);
          setItems.push({
            itemType: 'SET_COMPONENT',
            instrumentSetId: setId,
            setComponentId: comp.id,
            bmhpItemId: null,
            itemNameSnapshot: comp.itemName,
            expectedQty: comp.expectedQty,
            submittedQty: qtyFromCssd,
            isChecked: false,
            itemCondition: 'GOOD',
            notes:
              heldAtUnit > 0
                ? `Diserahkan CSSD ${qtyFromCssd} (${heldAtUnit} sudah ada di unit)`
                : undefined,
          });
        }
      } else {
        const setObj = instrumentSets.find((s) => s.id === setId);
        if (setObj) {
          setItems.push({
            itemType: 'SET_COMPONENT',
            instrumentSetId: setId,
            setComponentId: null,
            bmhpItemId: null,
            itemNameSnapshot: setObj.name,
            expectedQty: 1,
            submittedQty: 1,
            isChecked: false,
            itemCondition: 'GOOD',
          });
        }
      }
    }

    const quickAnesthesiaItems: CreateHandoverItemInput[] =
      quickAnesthesiaCart.map((a) => ({
        itemType: 'SET_COMPONENT',
        instrumentSetId: null,
        setComponentId: null,
        bmhpItemId: null,
        itemNameSnapshot: a.name,
        expectedQty: a.qty,
        submittedQty: a.qty,
        isChecked: false,
        itemCondition: 'GOOD',
        notes: 'ANESTESI',
      }));

    const bmhpReqItems: CreateHandoverItemInput[] = bmhpCart.map((b) => ({
      itemType: 'BMHP',
      instrumentSetId: null,
      setComponentId: null,
      bmhpItemId: b.bmhpId,
      itemNameSnapshot: b.name,
      expectedQty: b.qty,
      submittedQty: b.qty,
      isChecked: false,
      itemCondition: 'GOOD',
    }));

    requestSterilePickupFromCssd({
      toUnitId: myUnitId,
      requestedBy: currentUser.fullName,
      targetSetId: finalSetIds[0] ?? null,
      formCategory: effectiveSterileFormCategory,
      sterilizationMethod: sterileMethod,
      packagingType: sterilePackaging,
      referenceDocNo: sterileRefDoc,
      notes: sterileNotes,
      items: [...setItems, ...quickAnesthesiaItems, ...bmhpReqItems],
    });

    setSterileSetCart([]);
    setQuickAnesthesiaCart([]);
    setBmhpCart([]);
    setSterileSetQuery('');
    setBmhpQuery('');
    setSterileRefDoc('');
    setSterileNotes('');
    setSterileFormCategoryOverride(null);
    setUnitTab('unit_queue');
  };

  // ==========================================
  // MODAL VERIFIKASI APPROVAL, SUSULAN & CETAK BLANKO
  // ==========================================
  const [verifyingTrxId, setVerifyingTrxId] = useState<string | null>(null);
  const [followUpTrxId, setFollowUpTrxId] = useState<string | null>(null);
  const [printingTrxId, setPrintingTrxId] = useState<string | null>(null);

  const [verifyShift, setVerifyShift] = useState<CssdShift>('PAGI');
  const [verifyRefDoc, setVerifyRefDoc] = useState('');
  const [verifyNotes, setVerifyNotes] = useState('');
  const [verifyDraft, setVerifyDraft] = useState<
    Record<
      string,
      {
        submittedQty: number;
        isChecked: boolean;
        itemCondition: ItemCondition;
        notes: string;
      }
    >
  >({});

  const [followUpQtyDraft, setFollowUpQtyDraft] = useState<
    Record<string, number>
  >({});
  const [followUpNoteInput, setFollowUpNoteInput] = useState('');

  const verifyingTrx = useMemo(
    () => handoverTransactions.find((t) => t.id === verifyingTrxId) ?? null,
    [handoverTransactions, verifyingTrxId]
  );

  const verifyingItems = useMemo(
    () =>
      verifyingTrx
        ? handoverTransactionItems.filter(
            (i) => i.transactionId === verifyingTrx.id
          )
        : [],
    [handoverTransactionItems, verifyingTrx]
  );

  const followUpTrx = useMemo(
    () => handoverTransactions.find((t) => t.id === followUpTrxId) ?? null,
    [handoverTransactions, followUpTrxId]
  );

  const followUpItems = useMemo(
    () =>
      followUpTrx
        ? handoverTransactionItems.filter(
            (i) => i.transactionId === followUpTrx.id && i.discrepancyQty > 0
          )
        : [],
    [handoverTransactionItems, followUpTrx]
  );

  const openVerificationPanel = (trx: HandoverTransaction) => {
    const items = handoverTransactionItems.filter(
      (i) => i.transactionId === trx.id
    );
    const initialDraft: Record<
      string,
      {
        submittedQty: number;
        isChecked: boolean;
        itemCondition: ItemCondition;
        notes: string;
      }
    > = {};
    for (const item of items) {
      initialDraft[item.id] = {
        submittedQty: item.submittedQty,
        isChecked: true,
        itemCondition: item.itemCondition,
        notes: item.notes ?? '',
      };
    }
    setVerifyDraft(initialDraft);
    setVerifyRefDoc(trx.referenceDocNo ?? '');
    setVerifyNotes(trx.notes ?? '');
    setVerifyingTrxId(trx.id);
  };

  const openFollowUpPanel = (trx: HandoverTransaction) => {
    const shortages = handoverTransactionItems.filter(
      (i) => i.transactionId === trx.id && i.discrepancyQty > 0
    );
    const initialQty: Record<string, number> = {};
    for (const item of shortages) {
      initialQty[item.id] = item.discrepancyQty;
    }
    setFollowUpQtyDraft(initialQty);
    setFollowUpNoteInput('');
    setFollowUpTrxId(trx.id);
  };

  const handleConfirmFollowUp = () => {
    if (!followUpTrx || !currentUser) return;

    const isDirty = followUpTrx.transactionType === 'HANDOVER_TO_CSSD';
    const isFollowUpSubmitter = isDirty
      ? !isCssd && followUpTrx.fromUnitId === myUnitId
      : isCssd;

    if (isFollowUpSubmitter) {
      submitFollowUpHandover({
        transactionId: followUpTrx.id,
        submittedBy: currentUser.fullName,
        followUpNotes: followUpNoteInput,
        addedQtyByItemId: followUpQtyDraft,
      });
    } else {
      approveFollowUpHandover({
        transactionId: followUpTrx.id,
        verifiedBy: currentUser.fullName,
        cssdShift: verifyShift,
        notes: followUpNoteInput || undefined,
        approvedQtyByItemId: followUpQtyDraft,
      });
    }

    setFollowUpTrxId(null);
  };

  const handleConfirmVerification = () => {
    if (!verifyingTrx || !currentUser) return;

    const verifiedItems: VerifiedItemUpdate[] = verifyingItems.map((item) => {
      const d = verifyDraft[item.id];
      return {
        itemId: item.id,
        submittedQty: d ? d.submittedQty : item.submittedQty,
        isChecked: d ? d.isChecked : true,
        itemCondition: d ? d.itemCondition : item.itemCondition,
        notes: d ? d.notes : item.notes ?? '',
      };
    });

    if (
      isCssd &&
      verifyingTrx.status === 'PENDING_CSSD_APPROVAL' &&
      verifyingTrx.transactionType === 'HANDOVER_TO_CSSD'
    ) {
      approveDirtyHandoverByCssd({
        transactionId: verifyingTrx.id,
        verifiedBy: currentUser.fullName,
        cssdShift: verifyShift,
        referenceDocNo: verifyRefDoc,
        notes: verifyNotes,
        verifiedItems,
      });
    } else if (
      isCssd &&
      verifyingTrx.status === 'PENDING_CSSD_APPROVAL' &&
      verifyingTrx.transactionType === 'PICKUP_FROM_CSSD'
    ) {
      approveAndDistributeByCssd({
        transactionId: verifyingTrx.id,
        distributedBy: currentUser.fullName,
        cssdShift: verifyShift,
        referenceDocNo: verifyRefDoc,
        notes: verifyNotes,
        verifiedItems,
      });
    } else if (
      !isCssd &&
      verifyingTrx.status === 'DISTRIBUTED_PENDING_UNIT'
    ) {
      approveSterileReceiptByUnit({
        transactionId: verifyingTrx.id,
        receivedBy: currentUser.fullName,
        notes: verifyNotes,
        verifiedItems,
      });
    }

    setVerifyingTrxId(null);
  };

  const liveVerifySummary = useMemo(() => {
    let totalExpected = 0;
    let totalSubmitted = 0;
    let shortageCount = 0;
    for (const item of verifyingItems) {
      const sub = verifyDraft[item.id]?.submittedQty ?? item.submittedQty;
      totalExpected += item.expectedQty;
      totalSubmitted += sub;
      if (item.expectedQty - sub > 0) {
        shortageCount += item.expectedQty - sub;
      }
    }
    return { totalExpected, totalSubmitted, shortageCount };
  }, [verifyingItems, verifyDraft]);

  // ==========================================
  // DATA ANTREAN & RIWAYAT
  // ==========================================
  const pendingCssdList = useMemo(
    () =>
      handoverTransactions.filter((t) => {
        if (t.status === 'PENDING_CSSD_APPROVAL') return true;
        const hasShortage = handoverTransactionItems.some(
          (i) => i.transactionId === t.id && i.discrepancyQty > 0
        );
        if (!hasShortage) return false;
        // Alat kotor kurang -> Unit ajukan susulan -> menunggu approve CSSD
        if (
          t.transactionType === 'HANDOVER_TO_CSSD' &&
          Boolean(t.pendingFollowUpBy)
        ) {
          return true;
        }
        // Pengambilan steril kurang -> CSSD perlu serahkan susulan
        if (
          t.transactionType === 'PICKUP_FROM_CSSD' &&
          !t.pendingFollowUpBy
        ) {
          return true;
        }
        return false;
      }),
    [handoverTransactions, handoverTransactionItems]
  );

  const pendingUnitListAll = useMemo(
    () =>
      handoverTransactions.filter(
        (t) => t.status === 'DISTRIBUTED_PENDING_UNIT'
      ),
    [handoverTransactions]
  );

  const myUnitTransactions = useMemo(
    () =>
      handoverTransactions.filter(
        (t) => t.fromUnitId === myUnitId || t.toUnitId === myUnitId
      ),
    [handoverTransactions, myUnitId]
  );

  const myUnitPendingApprovalList = useMemo(
    () =>
      myUnitTransactions.filter(
        (t) => t.status === 'DISTRIBUTED_PENDING_UNIT'
      ),
    [myUnitTransactions]
  );

  const myUnitFollowUpTransactions = useMemo(
    () =>
      myUnitTransactions.filter((t) =>
        handoverTransactionItems.some(
          (item) => item.transactionId === t.id && item.discrepancyQty > 0
        )
      ),
    [myUnitTransactions, handoverTransactionItems]
  );

  // Riwayat khusus transaksi yang bukan lagi antrean "Perlu Approve Terima"
  const myUnitHistoryTransactions = useMemo(
    () =>
      myUnitTransactions.filter(
        (t) => t.status !== 'DISTRIBUTED_PENDING_UNIT'
      ),
    [myUnitTransactions]
  );

  const filteredMyUnitTransactions = useMemo(() => {
    if (unitHistoryFilter === 'ALL') return myUnitHistoryTransactions;
    if (unitHistoryFilter === 'FOLLOW_UP') {
      return myUnitHistoryTransactions.filter((t) =>
        handoverTransactionItems.some(
          (item) => item.transactionId === t.id && item.discrepancyQty > 0
        )
      );
    }
    return myUnitHistoryTransactions.filter(
      (t) => t.transactionType === unitHistoryFilter
    );
  }, [myUnitHistoryTransactions, unitHistoryFilter, handoverTransactionItems]);

  // ==========================================
  // RENDER KARTU TRANSAKSI
  // ==========================================
  const renderTransactionCard = (trx: HandoverTransaction) => {
    const fromU = units.find((u) => u.id === trx.fromUnitId);
    const toU = units.find((u) => u.id === trx.toUnitId);
    const items = handoverTransactionItems.filter(
      (i) => i.transactionId === trx.id
    );
    const shortages = items.filter((i) => i.discrepancyQty > 0);

    const uniqueSetIds = new Set<string>();
    if (trx.targetSetId) uniqueSetIds.add(trx.targetSetId);
    for (const i of items) {
      if (i.instrumentSetId) uniqueSetIds.add(i.instrumentSetId);
    }
    const trxSets = Array.from(uniqueSetIds)
      .map((id) => instrumentSets.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));

    const hasUnitOwnedSet = trxSets.some((s) => s.ownershipType === 'UNIT');

    const canCssdVerify = isCssd && trx.status === 'PENDING_CSSD_APPROVAL';
    const canUnitApproveReceipt =
      !isCssd &&
      trx.status === 'DISTRIBUTED_PENDING_UNIT' &&
      trx.toUnitId === myUnitId;
    const canUnitCancel =
      !isCssd &&
      trx.status === 'PENDING_CSSD_APPROVAL' &&
      !trx.pendingFollowUpBy &&
      (trx.fromUnitId === myUnitId || trx.toUnitId === myUnitId);

    // Aturan susulan dua sisi:
    // - Alat kotor (Unit -> CSSD): Unit serahkan susulan, CSSD approve.
    // - Pengambilan steril (CSSD -> Unit): CSSD serahkan susulan, Unit approve.
    const isDirtyHandover = trx.transactionType === 'HANDOVER_TO_CSSD';

    const canSubmitFollowUp =
      shortages.length > 0 &&
      !trx.pendingFollowUpBy &&
      (isDirtyHandover
        ? !isCssd && trx.fromUnitId === myUnitId
        : isCssd);

    const canApproveFollowUp =
      shortages.length > 0 &&
      Boolean(trx.pendingFollowUpBy) &&
      (isDirtyHandover
        ? isCssd
        : !isCssd && trx.toUnitId === myUnitId);

    const setsInCssdFromTrx = isCssd
      ? trxSets.filter((s) => s.currentUnitId === 'unit-cssd')
      : [];

    return (
      <div
        key={trx.id}
        className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-slate-900">
                {trx.transactionNo}
              </span>
              <TransactionTypeBadge type={trx.transactionType} />
              <TransactionStatusBadge status={trx.status} />
              {shortages.length > 0 && (
                <CssdBadge label="Perlu Susulan" tone="rose" />
              )}
              {trx.pendingFollowUpBy && (
                <CssdBadge
                  label={`Susulan Diajukan (${trx.pendingFollowUpBy})`}
                  tone="amber"
                />
              )}
              {hasUnitOwnedSet && (
                <CssdBadge label="Alat Milik Unit" tone="purple" />
              )}
              {trxSets.length > 1 && (
                <CssdBadge label={`${trxSets.length} Set`} tone="blue" />
              )}
            </div>
            <div className="text-xs text-slate-600">
              <strong>{fromU?.code ?? '-'}</strong> →{' '}
              <strong>{toU?.code ?? '-'}</strong>
              {trxSets.length > 0
                ? ` • Set: ${trxSets.map((s) => s.code).join(', ')}`
                : ''}
              {trx.sterilizationMethod
                ? ` • Metode: ${METHOD_LABELS[trx.sterilizationMethod]}`
                : ''}
              {trx.packagingType ? ` • Kemasan: ${trx.packagingType}` : ''}
            </div>
            <div className="text-[11px] text-slate-500">
              Penyerah: <strong>{trx.handedOverBy}</strong> • Penerima:{' '}
              <strong>{trx.receivedBy}</strong>
              {trx.cssdShift ? ` • Shift CSSD: ${trx.cssdShift}` : ''}
              {trx.referenceDocNo ? ` • Ref: ${trx.referenceDocNo}` : ''}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPrintingTrxId(trx.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Printer className="h-3.5 w-3.5 text-slate-600" />
              Cetak Blanko
            </button>

            {setsInCssdFromTrx.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/60 px-2 py-1"
              >
                <span className="font-mono text-[11px] font-bold text-[#0F2C69]">
                  {s.code}:
                </span>
                {s.status !== 'IN_PROCESSING' && s.status !== 'STERILE' && (
                  <button
                    type="button"
                    onClick={() =>
                      updateSetStatus(
                        s.id,
                        'IN_PROCESSING',
                        s.sterileExpiredAt,
                        `Sedang diproses di CSSD (${trx.transactionNo})`
                      )
                    }
                    className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-300 hover:bg-amber-50"
                  >
                    Proses
                  </button>
                )}
                {s.status !== 'STERILE' && (
                  <button
                    type="button"
                    onClick={() =>
                      updateSetStatus(
                        s.id,
                        'STERILE',
                        s.sterileExpiredAt ?? getDefaultSterileExpiryDate(30),
                        `Steril siap distribusi (${trx.transactionNo})`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded bg-[#2E8B57] px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-[#246E45]"
                  >
                    <Sparkles className="h-3 w-3" />
                    Tandai Steril
                  </button>
                )}
                {s.status === 'STERILE' && (
                  <span className="text-[11px] font-bold text-[#2E8B57]">
                    ✓ Steril
                  </span>
                )}
              </div>
            ))}

            {canSubmitFollowUp && (
              <button
                type="button"
                onClick={() => openFollowUpPanel(trx)}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Serahkan Susulan Kekurangan
              </button>
            )}

            {canApproveFollowUp && (
              <button
                type="button"
                onClick={() => openFollowUpPanel(trx)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Approve Susulan (Dokumen Sama)
              </button>
            )}

            {canCssdVerify && (
              <button
                type="button"
                onClick={() => openVerificationPanel(trx)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D6FD8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1658B0]"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                {trx.transactionType === 'HANDOVER_TO_CSSD'
                  ? 'Verifikasi & Approve Terima'
                  : 'Verifikasi & Distribusikan'}
              </button>
            )}

            {canUnitApproveReceipt && (
              <button
                type="button"
                onClick={() => openVerificationPanel(trx)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E8B57] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#246E45]"
              >
                <PackageCheck className="h-3.5 w-3.5" />
                Approve Penerimaan Unit
              </button>
            )}

            {canUnitCancel && (
              <button
                type="button"
                onClick={() =>
                  cancelHandoverTransaction(trx.id, 'Dibatalkan oleh Unit')
                }
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <XCircle className="h-3.5 w-3.5" />
                Batalkan
              </button>
            )}
          </div>
        </div>

        <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
          <strong>Rincian ({items.length} baris):</strong>{' '}
          {items
            .map(
              (i) =>
                `${i.itemNameSnapshot} (${i.submittedQty}/${i.expectedQty})`
            )
            .join(', ')}
        </div>

        {shortages.length > 0 && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <strong>Selisih / Kekurangan Terdeteksi:</strong>{' '}
              {shortages
                .map(
                  (s) =>
                    `${s.itemNameSnapshot} (kurang ${s.discrepancyQty} dari ${s.expectedQty})`
                )
                .join('; ')}
              {trx.pendingFollowUpBy
                ? ` — Susulan telah diajukan oleh ${trx.pendingFollowUpBy}, menunggu approve ${isDirtyHandover ? 'CSSD' : 'Unit'} di dokumen yang sama.`
                : ` — Dapat diserahkan susulan oleh ${isDirtyHandover ? 'Unit' : 'CSSD'} pada dokumen/blanko yang sama.`}
            </div>
          </div>
        )}

        {trx.notes && (
          <div className="text-[11px] text-slate-500">
            Catatan: {trx.notes}
          </div>
        )}
      </div>
    );
  };

  const isFollowUpDirty =
    followUpTrx?.transactionType === 'HANDOVER_TO_CSSD';
  const isFollowUpSubmitter = followUpTrx
    ? isFollowUpDirty
      ? !isCssd && followUpTrx.fromUnitId === myUnitId
      : isCssd
    : false;

  return (
    <div className="space-y-5">
      {/* ========================================== */}
      {/* TAMPILAN PERAN: PETUGAS UNIT               */}
      {/* ========================================== */}
      {!isCssd && (
        <>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setUnitTab('submit_dirty')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                unitTab === 'submit_dirty'
                  ? 'bg-[#0F2C69] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ArrowUpFromLine className="h-4 w-4" />
              Ajukan Penyerahan Alat Kotor
            </button>

            <button
              type="button"
              onClick={() => setUnitTab('request_sterile')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                unitTab === 'request_sterile'
                  ? 'bg-[#0F2C69] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ArrowDownToLine className="h-4 w-4" />
              Ajukan Pengambilan Alat Steril
            </button>

            <button
              type="button"
              onClick={() => setUnitTab('approve_receipt')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                unitTab === 'approve_receipt'
                  ? 'bg-[#0F2C69] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <PackageCheck className="h-4 w-4 text-[#2E8B57]" />
              Perlu Approve Terima ({myUnitPendingApprovalList.length})
            </button>

            <button
              type="button"
              onClick={() => setUnitTab('follow_up')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                unitTab === 'follow_up'
                  ? 'bg-[#0F2C69] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Undo2 className="h-4 w-4 text-amber-500" />
              Susulan ({myUnitFollowUpTransactions.length})
            </button>

            <button
              type="button"
              onClick={() => setUnitTab('unit_queue')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                unitTab === 'unit_queue'
                  ? 'bg-[#0F2C69] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <History className="h-4 w-4" />
              Riwayat ({myUnitHistoryTransactions.length})
            </button>
          </div>

          {unitTab === 'submit_dirty' && (
            <form
              onSubmit={handleSubmitDirty}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-[#0F2C69]">
                  Pengajuan Penyerahan Alat Kotor ke CSSD ({myUnit?.code})
                </h2>
                <p className="text-xs text-slate-500">
                  Ketik kode atau nama set di unit untuk memilih lebih cepat.
                </p>
              </div>

              {setsInMyUnit.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  Saat ini tidak ada set instrumen yang tercatat di unit{' '}
                  <strong>{myUnit?.code}</strong>.
                </div>
              ) : (
                <>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="relative">
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Cari / Pilih Set di Unit
                      </label>
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="text"
                          value={
                            dirtyPickerOpen
                              ? dirtySetQuery
                              : activeDirtySet
                                ? `${activeDirtySet.code} — ${activeDirtySet.name}`
                                : ''
                          }
                          onFocus={() => {
                            setDirtyPickerOpen(true);
                            setDirtySetQuery('');
                          }}
                          onChange={(e) => {
                            setDirtySetQuery(e.target.value);
                            setDirtyPickerOpen(true);
                          }}
                          placeholder="Ketik kode / nama set..."
                          className="w-full rounded-lg border border-slate-300 py-2 pl-8 pr-7 text-xs font-medium focus:border-[#1D6FD8] focus:outline-none"
                        />
                        {dirtyPickerOpen && (
                          <button
                            type="button"
                            onClick={() => setDirtyPickerOpen(false)}
                            className="absolute right-2 top-2 text-slate-400 hover:text-slate-700"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {dirtyPickerOpen && (
                        <div className="absolute z-30 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                          {filteredDirtySets.length === 0 ? (
                            <div className="px-3 py-2.5 text-xs text-slate-400">
                              Tidak ada set yang cocok.
                            </div>
                          ) : (
                            filteredDirtySets.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => {
                                  setDirtySetId(s.id);
                                  setDirtyFormCategoryOverride(null);
                                  setDirtySubmittedQty({});
                                  setDirtyPickerOpen(false);
                                  setDirtySetQuery('');
                                }}
                                className={`flex w-full flex-col border-b border-slate-100 px-3 py-2 text-left text-xs last:border-none hover:bg-blue-50 ${
                                  s.id === activeDirtySetId ? 'bg-blue-50/70' : ''
                                }`}
                              >
                                <span className="font-mono font-bold text-[#0F2C69]">
                                  {s.code}{' '}
                                  {s.ownershipType === 'UNIT'
                                    ? '[Milik Unit]'
                                    : ''}
                                </span>
                                <span className="text-slate-700">{s.name}</span>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Jenis Formulir
                      </label>
                      <select
                        value={effectiveDirtyFormCategory}
                        onChange={(e) =>
                          setDirtyFormCategoryOverride(
                            e.target.value as HandoverFormCategory
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      >
                        <option value="DIRTY_GENERAL">
                          {FORM_CATEGORY_LABELS.DIRTY_GENERAL}
                        </option>
                        <option value="UNIT_OWNED">
                          {FORM_CATEGORY_LABELS.UNIT_OWNED}
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Metode Sterilisasi / DTT
                      </label>
                      <select
                        value={dirtyMethod}
                        onChange={(e) =>
                          setDirtyMethod(e.target.value as SterilizationMethod)
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      >
                        <option value="STEAM">Steam</option>
                        <option value="GAS_PLASMA">Gas Plasma</option>
                        <option value="DTT">DTT</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Permintaan Kemasan
                      </label>
                      <select
                        value={dirtyPackaging}
                        onChange={(e) =>
                          setDirtyPackaging(e.target.value as PackagingType)
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      >
                        <option value="POUCHES">Pouches</option>
                        <option value="WRAPPING">Wrapping</option>
                      </select>
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <div className="bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700">
                      Ceklist Jumlah Komponen yang Diserahkan Unit
                    </div>
                    <table className="w-full text-left text-xs">
                      <thead className="border-t border-slate-200 bg-slate-50 text-slate-500">
                        <tr>
                          <th className="px-4 py-2">Nama Instrumen</th>
                          <th className="px-4 py-2 text-center">Qty Standar</th>
                          <th className="px-4 py-2 text-center">
                            Qty Diserahkan
                          </th>
                          <th className="px-4 py-2 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {dirtySetComponents.map((comp) => {
                          const sub =
                            dirtySubmittedQty[comp.id] !== undefined
                              ? dirtySubmittedQty[comp.id]
                              : comp.expectedQty;
                          const diff = comp.expectedQty - sub;
                          return (
                            <tr key={comp.id}>
                              <td className="px-4 py-2.5 font-medium text-slate-900">
                                {comp.itemName}
                                <span className="ml-1.5 font-mono text-[11px] text-slate-400">
                                  ({comp.itemCode})
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-center font-semibold">
                                {comp.expectedQty} {comp.unitMeasure}
                              </td>
                              <td className="px-4 py-2.5 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={comp.expectedQty}
                                  value={sub}
                                  onChange={(e) =>
                                    setDirtySubmittedQty((prev) => ({
                                      ...prev,
                                      [comp.id]: Number(e.target.value),
                                    }))
                                  }
                                  className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-center text-xs font-semibold"
                                />
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                {diff > 0 ? (
                                  <CssdBadge
                                    label={`Kurang ${diff}`}
                                    tone="rose"
                                  />
                                ) : (
                                  <CssdBadge label="Lengkap" tone="emerald" />
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      value={dirtyRefDoc}
                      onChange={(e) => setDirtyRefDoc(e.target.value)}
                      placeholder="No. Lampiran Hard File / Form Fisik (Opsional)"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <input
                      value={dirtyNotes}
                      onChange={(e) => setDirtyNotes(e.target.value)}
                      placeholder="Catatan tambahan (misal: kondisi instrumen, keterangan kurang)..."
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-700"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Ajukan Penyerahan Alat Kotor ke CSSD
                    </button>
                  </div>
                </>
              )}
            </form>
          )}

          {unitTab === 'request_sterile' && (
            <form
              onSubmit={handleSubmitSterileRequest}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-[#0F2C69]">
                  Pengajuan Pengambilan Alat Steril & BMHP ({myUnit?.code})
                </h2>
                <p className="text-xs text-slate-500">
                  Ketik kode atau nama set/BMHP untuk mencari secara instan lalu
                  klik untuk memasukkan ke keranjang.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Jenis Formulir
                  </label>
                  <select
                    value={effectiveSterileFormCategory}
                    onChange={(e) =>
                      setSterileFormCategoryOverride(
                        e.target.value as HandoverFormCategory
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="STERILE_GENERAL">
                      {FORM_CATEGORY_LABELS.STERILE_GENERAL}
                    </option>
                    <option value="STERILE_IBS">
                      {FORM_CATEGORY_LABELS.STERILE_IBS}
                    </option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Metode Sterilisasi / DTT
                  </label>
                  <select
                    value={sterileMethod}
                    onChange={(e) =>
                      setSterileMethod(e.target.value as SterilizationMethod)
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="STEAM">Steam</option>
                    <option value="GAS_PLASMA">Gas Plasma</option>
                    <option value="DTT">DTT</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Kemasan
                  </label>
                  <select
                    value={sterilePackaging}
                    onChange={(e) =>
                      setSterilePackaging(e.target.value as PackagingType)
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="POUCHES">Pouches</option>
                    <option value="WRAPPING">Wrapping</option>
                  </select>
                </div>
              </div>

              {effectiveSterileFormCategory === 'STERILE_IBS' && (
                <div className="space-y-2 rounded-xl border border-purple-200 bg-purple-50/40 p-3.5">
                  <div className="text-xs font-bold text-purple-900">
                    A. Pilih Cepat Alat Anestesi (Otomatis masuk blok A.
                    Anestesi di Blanko IBS)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_ANESTHESIA_ITEMS.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => handleQuickAddAnesthesia(name)}
                        className="inline-flex items-center gap-1 rounded-lg border border-purple-300 bg-white px-3 py-1.5 text-xs font-semibold text-purple-800 hover:bg-purple-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {name}
                      </button>
                    ))}
                  </div>
                  {quickAnesthesiaCart.length > 0 && (
                    <div className="space-y-1 pt-1">
                      {quickAnesthesiaCart.map((a) => (
                        <div
                          key={a.name}
                          className="flex items-center justify-between rounded-lg border border-purple-200 bg-white px-3 py-1.5 text-xs"
                        >
                          <span>
                            <CssdBadge label="A. Anestesi" tone="purple" />{' '}
                            <strong className="ml-1">{a.name}</strong> —{' '}
                            {a.qty} set
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setQuickAnesthesiaCart((prev) =>
                                prev.filter((x) => x.name !== a.name)
                              )
                            }
                            className="text-rose-600 hover:text-rose-800"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2.5 rounded-xl border border-blue-200 bg-blue-50/30 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F2C69]">
                    Keranjang Set Instrumen dari CSSD ({sterileSetCart.length}{' '}
                    dipilih)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Tersedia: {availableSetsToPick.length} set
                  </span>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#1D6FD8]" />
                  <input
                    type="text"
                    value={sterileSetQuery}
                    onFocus={() => setSterilePickerOpen(true)}
                    onChange={(e) => {
                      setSterileSetQuery(e.target.value);
                      setSterilePickerOpen(true);
                    }}
                    placeholder="Ketik kode, nama set, atau kategori untuk mencari & menambahkan..."
                    className="w-full rounded-lg border border-blue-300 bg-white py-2 pl-9 pr-8 text-xs font-medium focus:border-[#1D6FD8] focus:outline-none"
                  />
                  {sterilePickerOpen && (
                    <button
                      type="button"
                      onClick={() => setSterilePickerOpen(false)}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}

                  {sterilePickerOpen && (
                    <div className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
                      {filteredSterileSetsToPick.length === 0 ? (
                        <div className="px-3.5 py-3 text-xs text-slate-400">
                          {availableSetsToPick.length === 0
                            ? 'Semua set yang tersedia di CSSD sudah masuk ke keranjang.'
                            : `Tidak ditemukan set dengan kata kunci "${sterileSetQuery}".`}
                        </div>
                      ) : (
                        filteredSterileSetsToPick.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => handleSelectSetToCart(s.id)}
                            className="flex w-full items-center justify-between gap-2 border-b border-slate-100 px-3.5 py-2.5 text-left text-xs last:border-none hover:bg-blue-50"
                          >
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono font-bold text-slate-900">
                                  {s.code}
                                </span>
                                <span className="font-semibold text-slate-800">
                                  — {s.name}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Kategori: {s.category}
                                {s.ownershipType === 'UNIT'
                                  ? ' • Milik Unit'
                                  : ''}
                                {s.status === 'INCOMPLETE'
                                  ? ' • Ada selisih tertahan di unit'
                                  : ''}
                              </div>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#1D6FD8] px-2.5 py-1 text-[11px] font-semibold text-white">
                              <Plus className="h-3 w-3" /> Pilih
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {sterileSetCart.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {sterileSetCart.map((setId) => {
                      const s = instrumentSets.find((x) => x.id === setId);
                      if (!s) return null;
                      const isAnes = s.category
                        .toLowerCase()
                        .includes('anestesi');
                      return (
                        <div
                          key={setId}
                          className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <CssdBadge
                              label={isAnes ? 'A. Anestesi' : s.category}
                              tone={isAnes ? 'purple' : 'blue'}
                            />
                            <span className="font-mono font-bold text-slate-800">
                              {s.code}
                            </span>
                            <span className="font-medium text-slate-900">
                              {s.name}
                            </span>
                            {s.status === 'INCOMPLETE' && (
                              <CssdBadge
                                label="Ada Selisih Tertahan"
                                tone="rose"
                              />
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setSterileSetCart((prev) =>
                                prev.filter((id) => id !== setId)
                              )
                            }
                            className="text-rose-600 hover:text-rose-800"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-xs font-bold text-slate-700">
                  Tambahan Kemasan / BMHP (Kasa, Deppers, Kapas, Linen) —
                  Opsional
                </div>
                <div className="flex flex-wrap gap-2">
                  <div className="relative min-w-[240px] flex-1">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={
                        bmhpPickerOpen
                          ? bmhpQuery
                          : activeBmhpItem
                            ? `${activeBmhpItem.code} — ${activeBmhpItem.name} (Stok: ${activeBmhpItem.currentStock} ${activeBmhpItem.unitMeasure})`
                            : ''
                      }
                      onFocus={() => {
                        setBmhpPickerOpen(true);
                        setBmhpQuery('');
                      }}
                      onChange={(e) => {
                        setBmhpQuery(e.target.value);
                        setBmhpPickerOpen(true);
                      }}
                      placeholder="Ketik nama BMHP..."
                      className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-7 text-xs focus:border-[#1D6FD8] focus:outline-none"
                    />
                    {bmhpPickerOpen && (
                      <button
                        type="button"
                        onClick={() => setBmhpPickerOpen(false)}
                        className="absolute right-2 top-2 text-slate-400 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {bmhpPickerOpen && (
                      <div className="absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                        {filteredBmhpItems.length === 0 ? (
                          <div className="px-3 py-2 text-xs text-slate-400">
                            BMHP tidak ditemukan.
                          </div>
                        ) : (
                          filteredBmhpItems.map((b) => (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => {
                                setSelectedBmhpId(b.id);
                                setBmhpPickerOpen(false);
                                setBmhpQuery('');
                              }}
                              className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left text-xs last:border-none hover:bg-slate-100"
                            >
                              <span>
                                <strong className="font-mono">{b.code}</strong>{' '}
                                — {b.name}
                              </span>
                              <span className="text-[11px] font-semibold text-slate-500">
                                Stok: {b.currentStock} {b.unitMeasure}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  <input
                    type="number"
                    min={1}
                    value={selectedBmhpQty}
                    onChange={(e) => setSelectedBmhpQty(Number(e.target.value))}
                    className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-center text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddBmhpToCart}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0F2C69] px-3 py-2 text-xs font-semibold text-white hover:bg-[#173E8F]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Tambah BMHP
                  </button>
                </div>

                {bmhpCart.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {bmhpCart.map((item) => (
                      <div
                        key={item.bmhpId}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                      >
                        <span>
                          <strong>{item.name}</strong> — {item.qty}{' '}
                          {item.unitMeasure}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setBmhpCart((prev) =>
                              prev.filter((i) => i.bmhpId !== item.bmhpId)
                            )
                          }
                          className="text-rose-600 hover:text-rose-800"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={sterileRefDoc}
                  onChange={(e) => setSterileRefDoc(e.target.value)}
                  placeholder="No. Lampiran Hard File / Form Fisik (Opsional)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  value={sterileNotes}
                  onChange={(e) => setSterileNotes(e.target.value)}
                  placeholder="Catatan permintaan..."
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={
                    sterileSetCart.length === 0 &&
                    quickAnesthesiaCart.length === 0 &&
                    bmhpCart.length === 0
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2E8B57] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#246E45] disabled:bg-slate-300"
                >
                  <Send className="h-3.5 w-3.5" />
                  Kirim Permintaan Alat Steril ke CSSD
                </button>
              </div>
            </form>
          )}

          {unitTab === 'approve_receipt' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-950">
                Daftar pengiriman alat steril/BMHP dari CSSD yang menunggu{' '}
                <strong>Approve Penerimaan Unit</strong> sebelum masuk ke
                riwayat selesai.
              </div>
              {myUnitPendingApprovalList.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
                  Tidak ada pengiriman dari CSSD yang menunggu approve unit saat
                  ini.
                </div>
              ) : (
                myUnitPendingApprovalList.map(renderTransactionCard)
              )}
            </div>
          )}

          {unitTab === 'follow_up' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-950">
                Daftar transaksi unit yang memiliki selisih/kekurangan komponen.
                Untuk alat kotor kurang, klik{' '}
                <strong>Serahkan Susulan Kekurangan</strong>; untuk pengambilan
                steril kurang, tunggu CSSD menyerahkan susulan lalu klik{' '}
                <strong>Approve Susulan</strong> pada{' '}
                <strong>dokumen/blanko yang sama</strong>.
              </div>
              {myUnitFollowUpTransactions.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
                  Tidak ada transaksi selisih/susulan untuk unit ini.
                </div>
              ) : (
                myUnitFollowUpTransactions.map(renderTransactionCard)
              )}
            </div>
          )}

          {unitTab === 'unit_queue' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0F2C69]">
                  <History className="h-4 w-4 text-[#1D6FD8]" />
                  Riwayat Transaksi Unit ({filteredMyUnitTransactions.length})
                </div>

                <div className="flex items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-slate-400" />
                  <label
                    htmlFor="unit-history-filter"
                    className="text-xs font-semibold text-slate-600"
                  >
                    Jenis:
                  </label>
                  <select
                    id="unit-history-filter"
                    value={unitHistoryFilter}
                    onChange={(e) =>
                      setUnitHistoryFilter(
                        e.target.value as UnitHistoryCategoryFilter
                      )
                    }
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-[#1D6FD8] focus:outline-none"
                  >
                    <option value="ALL">
                      Semua ({myUnitHistoryTransactions.length})
                    </option>
                    <option value="HANDOVER_TO_CSSD">Penyerahan</option>
                    <option value="PICKUP_FROM_CSSD">Pengambilan</option>
                    <option value="FOLLOW_UP">
                      Susulan ({myUnitFollowUpTransactions.length})
                    </option>
                  </select>
                </div>
              </div>

              {filteredMyUnitTransactions.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
                  Belum ada riwayat transaksi untuk filter yang dipilih.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredMyUnitTransactions.map(renderTransactionCard)}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ========================================== */}
      {/* TAMPILAN PERAN: PETUGAS CSSD & ADMIN       */}
      {/* ========================================== */}
      {isCssd && (
        <>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCssdTab('pending_cssd')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                cssdTab === 'pending_cssd'
                  ? 'bg-[#0F2C69] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ClipboardCheck className="h-4 w-4" />
              Antrean Verifikasi & Susulan CSSD ({pendingCssdList.length})
            </button>

            <button
              type="button"
              onClick={() => setCssdTab('pending_unit')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                cssdTab === 'pending_unit'
                  ? 'bg-[#0F2C69] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Clock className="h-4 w-4" />
              Menunggu Approve Unit ({pendingUnitListAll.length})
            </button>

            <button
              type="button"
              onClick={() => setCssdTab('history')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                cssdTab === 'history'
                  ? 'bg-[#0F2C69] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              Semua Riwayat ({handoverTransactions.length})
            </button>
          </div>

          {cssdTab === 'pending_cssd' && (
            <div className="space-y-3">
              {pendingCssdList.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                  Tidak ada pengajuan atau susulan yang menunggu verifikasi
                  CSSD saat ini.
                </div>
              ) : (
                pendingCssdList.map(renderTransactionCard)
              )}
            </div>
          )}

          {cssdTab === 'pending_unit' && (
            <div className="space-y-3">
              {pendingUnitListAll.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
                  Tidak ada distribusi yang sedang menunggu konfirmasi penerimaan
                  dari Unit.
                </div>
              ) : (
                pendingUnitListAll.map(renderTransactionCard)
              )}
            </div>
          )}

          {cssdTab === 'history' && (
            <div className="space-y-3">
              {handoverTransactions.map(renderTransactionCard)}
            </div>
          )}
        </>
      )}

      {/* ========================================== */}
      {/* MODAL SUSULAN SELISIH (DOKUMEN YANG SAMA)  */}
      {/* ========================================== */}
      {followUpTrx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-2xl">
            <div className="border-b border-slate-200 px-5 py-4">
              <span className="font-mono text-xs font-bold text-amber-700">
                {followUpTrx.transactionNo} (Dokumen / Blanko Sama)
              </span>
              <h3 className="text-base font-bold text-slate-900">
                {isFollowUpSubmitter
                  ? `Serahkan Susulan Kekurangan Item (${isFollowUpDirty ? 'Unit' : 'CSSD'})`
                  : `Approve Susulan Kekurangan Item (${isFollowUpDirty ? 'CSSD' : 'Unit'})`}
              </h3>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Item Kurang</th>
                      <th className="px-3 py-2 text-center">Saat Ini</th>
                      <th className="px-3 py-2 text-center">Sisa Kurang</th>
                      <th className="px-3 py-2 text-center">
                        {isFollowUpSubmitter
                          ? 'Qty Disusulkan'
                          : 'Qty Di-Approve'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {followUpItems.map((item) => {
                      const val =
                        followUpQtyDraft[item.id] ?? item.discrepancyQty;
                      return (
                        <tr key={item.id}>
                          <td className="px-3 py-2.5 font-medium text-slate-900">
                            {item.itemNameSnapshot}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            {item.submittedQty}/{item.expectedQty}
                          </td>
                          <td className="px-3 py-2.5 text-center font-bold text-rose-700">
                            -{item.discrepancyQty}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <input
                              type="number"
                              min={0}
                              max={item.discrepancyQty}
                              value={val}
                              onChange={(e) =>
                                setFollowUpQtyDraft((prev) => ({
                                  ...prev,
                                  [item.id]: Math.max(
                                    0,
                                    Math.min(
                                      item.discrepancyQty,
                                      Number(e.target.value)
                                    )
                                  ),
                                }))
                              }
                              className="w-16 rounded border border-slate-300 px-2 py-1 text-center font-semibold"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {isCssd && (
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Shift Petugas CSSD
                  </label>
                  <select
                    value={verifyShift}
                    onChange={(e) =>
                      setVerifyShift(e.target.value as CssdShift)
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    <option value="PAGI">Pagi</option>
                    <option value="SORE">Sore</option>
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Catatan Susulan / Verifikasi
                </label>
                <input
                  value={followUpNoteInput}
                  onChange={(e) => setFollowUpNoteInput(e.target.value)}
                  placeholder="Misal: sisa 1 pinset sudah ditemukan dan diserahkan..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setFollowUpTrxId(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmFollowUp}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2C69] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173E8F]"
              >
                <CheckCircle2 className="h-4 w-4" />
                {isFollowUpSubmitter
                  ? 'Kirim Pengajuan Susulan'
                  : 'Approve Susulan di Transaksi Ini'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL VERIFIKASI CEKLIST & APPROVAL        */}
      {/* ========================================== */}
      {verifyingTrx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl">
            <div className="border-b border-slate-200 px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold text-[#1D6FD8]">
                    {verifyingTrx.transactionNo}
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    {isCssd
                      ? verifyingTrx.transactionType === 'HANDOVER_TO_CSSD'
                        ? 'Verifikasi Ceklist & Approve Terima Alat Kotor'
                        : 'Verifikasi & Distribusi Alat Steril ke Unit'
                      : 'Konfirmasi & Approve Penerimaan Alat Steril (Unit)'}
                  </h3>
                </div>
                <TransactionTypeBadge type={verifyingTrx.transactionType} />
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs ${
                  liveVerifySummary.shortageCount > 0
                    ? 'border-rose-200 bg-rose-50 text-rose-900'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                }`}
              >
                <div>
                  Total Standar: <strong>{liveVerifySummary.totalExpected}</strong>{' '}
                  • Total Aktual:{' '}
                  <strong>{liveVerifySummary.totalSubmitted}</strong>
                </div>
                <div className="font-bold">
                  {liveVerifySummary.shortageCount > 0
                    ? `SELISIH: Kurang ${liveVerifySummary.shortageCount} item`
                    : 'LENGKAP (Tidak ada selisih)'}
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Cek</th>
                      <th className="px-3 py-2">Nama Item</th>
                      <th className="px-3 py-2 text-center">Standar</th>
                      <th className="px-3 py-2 text-center">Aktual</th>
                      <th className="px-3 py-2">Kondisi</th>
                      <th className="px-3 py-2">Catatan Item</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {verifyingItems.map((item) => {
                      const d = verifyDraft[item.id] ?? {
                        submittedQty: item.submittedQty,
                        isChecked: true,
                        itemCondition: item.itemCondition,
                        notes: item.notes ?? '',
                      };
                      const diff = item.expectedQty - d.submittedQty;
                      return (
                        <tr
                          key={item.id}
                          className={diff > 0 ? 'bg-rose-50/50' : ''}
                        >
                          <td className="px-3 py-2">
                            <input
                              type="checkbox"
                              checked={d.isChecked}
                              onChange={(e) =>
                                setVerifyDraft((prev) => ({
                                  ...prev,
                                  [item.id]: {
                                    ...d,
                                    isChecked: e.target.checked,
                                  },
                                }))
                              }
                            />
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {item.itemNameSnapshot}
                            {diff > 0 && (
                              <div className="text-[11px] font-bold text-rose-600">
                                Kurang {diff}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2 text-center font-semibold">
                            {item.expectedQty}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <input
                              type="number"
                              min={0}
                              max={item.expectedQty}
                              value={d.submittedQty}
                              onChange={(e) => {
                                const nextQty = Math.max(
                                  0,
                                  Number(e.target.value)
                                );
                                setVerifyDraft((prev) => ({
                                  ...prev,
                                  [item.id]: {
                                    ...d,
                                    submittedQty: nextQty,
                                    itemCondition:
                                      nextQty < item.expectedQty
                                        ? 'MISSING'
                                        : 'GOOD',
                                  },
                                }));
                              }}
                              className="w-16 rounded border border-slate-300 px-2 py-1 text-center text-xs font-semibold"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <select
                              value={d.itemCondition}
                              onChange={(e) =>
                                setVerifyDraft((prev) => ({
                                  ...prev,
                                  [item.id]: {
                                    ...d,
                                    itemCondition: e.target
                                      .value as ItemCondition,
                                  },
                                }))
                              }
                              className="rounded border border-slate-300 px-2 py-1 text-xs"
                            >
                              <option value="GOOD">Baik</option>
                              <option value="DAMAGED">Rusak / Berkarat</option>
                              <option value="MISSING">Kurang / Hilang</option>
                            </select>
                            <div className="mt-1">
                              <ItemConditionBadge condition={d.itemCondition} />
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <input
                              value={d.notes}
                              onChange={(e) =>
                                setVerifyDraft((prev) => ({
                                  ...prev,
                                  [item.id]: { ...d, notes: e.target.value },
                                }))
                              }
                              placeholder="Catatan..."
                              className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {isCssd && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Shift Petugas CSSD
                    </label>
                    <select
                      value={verifyShift}
                      onChange={(e) =>
                        setVerifyShift(e.target.value as CssdShift)
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    >
                      <option value="PAGI">Pagi</option>
                      <option value="SORE">Sore</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    No. Lampiran Hard File
                  </label>
                  <input
                    value={verifyRefDoc}
                    onChange={(e) => setVerifyRefDoc(e.target.value)}
                    placeholder="Nomor form fisik..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>

                <div className={isCssd ? '' : 'sm:col-span-2'}>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Catatan Verifikasi
                  </label>
                  <input
                    value={verifyNotes}
                    onChange={(e) => setVerifyNotes(e.target.value)}
                    placeholder="Catatan serah-terima..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setVerifyingTrxId(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmVerification}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2C69] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173E8F]"
              >
                <CheckCircle2 className="h-4 w-4" />
                {isCssd
                  ? verifyingTrx.transactionType === 'HANDOVER_TO_CSSD'
                    ? 'Approve Terima Alat Kotor'
                    : 'Approve & Distribusikan ke Unit'
                  : 'Approve Penerimaan Unit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL PREVIEW & CETAK BLANKO RSU DJUANSIH  */}
      {/* ========================================== */}
      <PrintBlankoModal
        transactionId={printingTrxId}
        onClose={() => setPrintingTrxId(null)}
      />
    </div>
  );
};