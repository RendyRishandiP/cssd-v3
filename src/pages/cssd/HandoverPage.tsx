// src/pages/cssd/HandoverPage.tsx

import React, { useEffect, useMemo, useState } from 'react';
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
  Trash2,
  Undo2,
  Wrench,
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
import {
  findCssdUnitId,
  findUnitById,
  isCssdUnit,
  sameId,
} from '../../utils/cssdHelpers';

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

interface SingleCartItem {
  singleId: string;
  code: string;
  name: string;
  brand: string;
  qty: number;
  unitMeasure: string;
}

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

interface HandoverPageProps {
  preselectedSterileSetId?: string | null;
  onClearPreselectedSterileSet?: () => void;
}

export const HandoverPage: React.FC<HandoverPageProps> = ({
  preselectedSterileSetId,
  onClearPreselectedSterileSet,
}) => {
  const {
    users,
    units,
    instrumentSets,
    setComponents,
    bmhpItems,
    singleInstruments,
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
    cancelHandoverTransaction,
  } = useCssdStore();

  const currentUser =
    users.find((u) => sameId(u.id, currentUserId)) ?? users[0];
  const isCssd = currentUser?.role === 'CSSD' || currentUser?.role === 'ADMIN';
  const cssdUnitId = useMemo(() => findCssdUnitId(units), [units]);
  const myUnitId =
    currentUser?.unitId ?? units.find((u) => !isCssdUnit(u))?.id ?? '';
  const myUnit = findUnitById(units, myUnitId);

  const [unitTab, setUnitTab] = useState<UnitTab>('submit_dirty');
  const [unitHistoryFilter, setUnitHistoryFilter] =
    useState<UnitHistoryCategoryFilter>('ALL');
  const [cssdTab, setCssdTab] = useState<CssdTab>('pending_cssd');

  // ==========================================
  // FORM UNIT 1: PENYERAHAN ALAT KOTOR (SET + ALAT SATUAN)
  // ==========================================
  const setsInMyUnit = useMemo(() => {
    if (!myUnitId) return [];
    return instrumentSets.filter((s) => sameId(s.currentUnitId, myUnitId));
  }, [instrumentSets, myUnitId]);

  const [dirtySetId, setDirtySetId] = useState<string>('');
  const [dirtySkipSet, setDirtySkipSet] = useState<boolean>(false);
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

  // Keranjang Alat Satuan Kotor
  const [selectedDirtySingleId, setSelectedDirtySingleId] = useState<string>(
    singleInstruments[0]?.id ?? ''
  );
  const [dirtySingleQuery, setDirtySingleQuery] = useState<string>('');
  const [dirtySinglePickerOpen, setDirtySinglePickerOpen] =
    useState<boolean>(false);
  const [selectedDirtySingleQty, setSelectedDirtySingleQty] =
    useState<number>(1);
  const [dirtySingleCart, setDirtySingleCart] = useState<SingleCartItem[]>([]);

  const activeDirtySetId = dirtySkipSet
    ? ''
    : dirtySetId && setsInMyUnit.some((s) => sameId(s.id, dirtySetId))
      ? dirtySetId
      : setsInMyUnit[0]?.id ?? '';

  const activeDirtySet = useMemo(
    () => setsInMyUnit.find((s) => sameId(s.id, activeDirtySetId)) ?? null,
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

  const activeDirtySingleItem = useMemo(
    () =>
      singleInstruments.find((s) => sameId(s.id, selectedDirtySingleId)) ??
      singleInstruments[0] ??
      null,
    [singleInstruments, selectedDirtySingleId]
  );

  const filteredDirtySingles = useMemo(() => {
    const q = dirtySingleQuery.trim().toLowerCase();
    if (!q) return singleInstruments;
    return singleInstruments.filter(
      (s) =>
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.brand.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
    );
  }, [singleInstruments, dirtySingleQuery]);

  const effectiveDirtyFormCategory: HandoverFormCategory =
    dirtyFormCategoryOverride ??
    (activeDirtySet?.ownershipType === 'UNIT' ? 'UNIT_OWNED' : 'DIRTY_GENERAL');

  const dirtySetComponents = useMemo(
    () =>
      activeDirtySetId
        ? setComponents.filter((c) => sameId(c.instrumentSetId, activeDirtySetId))
        : [],
    [setComponents, activeDirtySetId]
  );

  const handleAddDirtySingleToCart = () => {
    const found = activeDirtySingleItem;
    if (!found || selectedDirtySingleQty < 1) return;
    setDirtySingleCart((prev) => {
      const exists = prev.find((i) => sameId(i.singleId, found.id));
      if (exists) {
        return prev.map((i) =>
          sameId(i.singleId, found.id)
            ? { ...i, qty: i.qty + selectedDirtySingleQty }
            : i
        );
      }
      return [
        ...prev,
        {
          singleId: found.id,
          code: found.code,
          name: found.name,
          brand: found.brand,
          qty: selectedDirtySingleQty,
          unitMeasure: found.unitMeasure,
        },
      ];
    });
    setDirtySingleQuery('');
    setDirtySinglePickerOpen(false);
  };

  const handleSubmitDirty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !myUnitId) return;

    const setItems: CreateHandoverItemInput[] = activeDirtySetId
      ? dirtySetComponents.map((comp) => {
          const submitted =
            dirtySubmittedQty[comp.id] !== undefined
              ? dirtySubmittedQty[comp.id]
              : comp.expectedQty;
          return {
            itemType: 'SET_COMPONENT',
            instrumentSetId: activeDirtySetId,
            setComponentId: comp.id,
            bmhpItemId: null,
            singleInstrumentId: null,
            itemNameSnapshot: comp.itemName,
            expectedQty: comp.expectedQty,
            submittedQty: Math.max(0, submitted),
            isChecked: true,
            itemCondition: submitted < comp.expectedQty ? 'MISSING' : 'GOOD',
          };
        })
      : [];

    const singleItems: CreateHandoverItemInput[] = dirtySingleCart.map((s) => ({
      itemType: 'SINGLE_INSTRUMENT',
      instrumentSetId: null,
      setComponentId: null,
      bmhpItemId: null,
      singleInstrumentId: s.singleId,
      itemNameSnapshot: `${s.name} [${s.brand}]`,
      expectedQty: s.qty,
      submittedQty: s.qty,
      isChecked: true,
      itemCondition: 'GOOD',
      notes: `Kode: ${s.code}`,
    }));

    const allItems = [...setItems, ...singleItems];
    if (allItems.length === 0) return;

    requestHandoverToCssd({
      fromUnitId: myUnitId,
      handedOverBy: currentUser.fullName,
      targetSetId: activeDirtySetId || null,
      formCategory: effectiveDirtyFormCategory,
      sterilizationMethod: dirtyMethod,
      packagingType: dirtyPackaging,
      referenceDocNo: dirtyRefDoc,
      notes: dirtyNotes,
      items: allItems,
    });

    setDirtyRefDoc('');
    setDirtyNotes('');
    setDirtySetQuery('');
    setDirtySubmittedQty({});
    setDirtySingleCart([]);
    setDirtySkipSet(false);
    setDirtyFormCategoryOverride(null);
    setUnitTab('unit_queue');
  };

  // ==========================================
  // FORM UNIT 2: KERANJANG MULTI-SET STERIL + ANESTESI + ALAT SATUAN + BMHP
  // ==========================================
  const availableSetsToRequest = useMemo(() => {
    if (!cssdUnitId) return [];
    return instrumentSets.filter(
      (s) =>
        sameId(s.currentUnitId, cssdUnitId) &&
        (s.status === 'STERILE' || s.status === 'INCOMPLETE')
    );
  }, [instrumentSets, cssdUnitId]);

  const [sterileSetQuery, setSterileSetQuery] = useState<string>('');
  const [sterilePickerOpen, setSterilePickerOpen] = useState<boolean>(false);
  const [sterileSetCart, setSterileSetCart] = useState<string[]>([]);
  const [quickAnesthesiaCart, setQuickAnesthesiaCart] = useState<
    { name: string; qty: number }[]
  >([]);

  // Keranjang Alat Satuan Steril
  const [selectedSterileSingleId, setSelectedSterileSingleId] =
    useState<string>(singleInstruments[0]?.id ?? '');
  const [sterileSingleQuery, setSterileSingleQuery] = useState<string>('');
  const [sterileSinglePickerOpen, setSterileSinglePickerOpen] =
    useState<boolean>(false);
  const [selectedSterileSingleQty, setSelectedSterileSingleQty] =
    useState<number>(1);
  const [sterileSingleCart, setSterileSingleCart] = useState<SingleCartItem[]>(
    []
  );

  const [sterileFormCategoryOverride, setSterileFormCategoryOverride] =
    useState<HandoverFormCategory | null>(null);
  const [sterileMethod, setSterileMethod] =
    useState<SterilizationMethod>('STEAM');
  const [sterilePackaging, setSterilePackaging] =
    useState<PackagingType>('POUCHES');
  const [sterileRefDoc, setSterileRefDoc] = useState('');
  const [sterileNotes, setSterileNotes] = useState('');

  // Auto-prefill set yang dipilih dari tombol "Ajukan Pengambilan" di Dashboard Unit
  useEffect(() => {
    if (!preselectedSterileSetId || isCssd) return;

    setUnitTab('request_sterile');

    const targetSet = availableSetsToRequest.find((s) =>
      sameId(s.id, preselectedSterileSetId)
    );
    if (targetSet) {
      setSterileSetCart((prev) =>
        prev.some((id) => sameId(id, targetSet.id))
          ? prev
          : [...prev, targetSet.id]
      );
      if (targetSet.category.toLowerCase().includes('ibs')) {
        setSterileFormCategoryOverride('STERILE_IBS');
      }
    }

    onClearPreselectedSterileSet?.();
  }, [
    preselectedSterileSetId,
    isCssd,
    availableSetsToRequest,
    onClearPreselectedSterileSet,
  ]);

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
    () =>
      availableSetsToRequest.filter(
        (s) => !sterileSetCart.some((id) => sameId(id, s.id))
      ),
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

  const activeSterileSingleItem = useMemo(
    () =>
      singleInstruments.find((s) => sameId(s.id, selectedSterileSingleId)) ??
      singleInstruments[0] ??
      null,
    [singleInstruments, selectedSterileSingleId]
  );

  const filteredSterileSingles = useMemo(() => {
    const q = sterileSingleQuery.trim().toLowerCase();
    if (!q) return singleInstruments;
    return singleInstruments.filter(
      (s) =>
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.brand.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
    );
  }, [singleInstruments, sterileSingleQuery]);

  const activeBmhpItem = useMemo(
    () =>
      bmhpItems.find((b) => sameId(b.id, selectedBmhpId)) ??
      bmhpItems[0] ??
      null,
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
    if (!setId || sterileSetCart.some((id) => sameId(id, setId))) return;
    setSterileSetCart((prev) => [...prev, setId]);
    setSterileSetQuery('');
    setSterilePickerOpen(false);
  };

  const handleQuickAddAnesthesia = (anestName: string) => {
    const matchedMasterSet = availableSetsToRequest.find(
      (s) =>
        s.name.toLowerCase().includes(anestName.toLowerCase()) &&
        !sterileSetCart.some((id) => sameId(id, s.id))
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

  const handleAddSterileSingleToCart = () => {
    const found = activeSterileSingleItem;
    if (!found || selectedSterileSingleQty < 1) return;
    setSterileSingleCart((prev) => {
      const exists = prev.find((i) => sameId(i.singleId, found.id));
      if (exists) {
        return prev.map((i) =>
          sameId(i.singleId, found.id)
            ? { ...i, qty: i.qty + selectedSterileSingleQty }
            : i
        );
      }
      return [
        ...prev,
        {
          singleId: found.id,
          code: found.code,
          name: found.name,
          brand: found.brand,
          qty: selectedSterileSingleQty,
          unitMeasure: found.unitMeasure,
        },
      ];
    });
    setSterileSingleQuery('');
    setSterileSinglePickerOpen(false);
  };

  const handleAddBmhpToCart = () => {
    const found = activeBmhpItem;
    if (!found || selectedBmhpQty < 1) return;
    setBmhpCart((prev) => {
      const exists = prev.find((i) => sameId(i.bmhpId, found.id));
      if (exists) {
        return prev.map((i) =>
          sameId(i.bmhpId, found.id)
            ? { ...i, qty: i.qty + selectedBmhpQty }
            : i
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
    if (!currentUser || !myUnitId) return;

    const finalSetIds = sterileSetCart;

    if (
      finalSetIds.length === 0 &&
      quickAnesthesiaCart.length === 0 &&
      sterileSingleCart.length === 0 &&
      bmhpCart.length === 0
    ) {
      return;
    }

    const setItems: CreateHandoverItemInput[] = [];
    for (const setId of finalSetIds) {
      const lastDirtyForSet = handoverTransactions.find(
        (t) =>
          t.transactionType === 'HANDOVER_TO_CSSD' &&
          sameId(t.fromUnitId, myUnitId) &&
          sameId(t.targetSetId, setId)
      );
      const heldAtUnitMap = new Map<string, number>();
      if (lastDirtyForSet) {
        for (const prevItem of handoverTransactionItems) {
          if (
            sameId(prevItem.transactionId, lastDirtyForSet.id) &&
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

      const comps = setComponents.filter((c) =>
        sameId(c.instrumentSetId, setId)
      );
      if (comps.length > 0) {
        for (const comp of comps) {
          const heldAtUnit = heldAtUnitMap.get(comp.id) ?? 0;
          const qtyFromCssd = Math.max(0, comp.expectedQty - heldAtUnit);
          setItems.push({
            itemType: 'SET_COMPONENT',
            instrumentSetId: setId,
            setComponentId: comp.id,
            bmhpItemId: null,
            singleInstrumentId: null,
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
        const setObj = instrumentSets.find((s) => sameId(s.id, setId));
        if (setObj) {
          setItems.push({
            itemType: 'SET_COMPONENT',
            instrumentSetId: setId,
            setComponentId: null,
            bmhpItemId: null,
            singleInstrumentId: null,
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
        singleInstrumentId: null,
        itemNameSnapshot: a.name,
        expectedQty: a.qty,
        submittedQty: a.qty,
        isChecked: false,
        itemCondition: 'GOOD',
        notes: 'ANESTESI',
      }));

    const singleReqItems: CreateHandoverItemInput[] = sterileSingleCart.map(
      (s) => ({
        itemType: 'SINGLE_INSTRUMENT',
        instrumentSetId: null,
        setComponentId: null,
        bmhpItemId: null,
        singleInstrumentId: s.singleId,
        itemNameSnapshot: `${s.name} [${s.brand}]`,
        expectedQty: s.qty,
        submittedQty: s.qty,
        isChecked: false,
        itemCondition: 'GOOD',
        notes: `Kode: ${s.code}`,
      })
    );

    const bmhpReqItems: CreateHandoverItemInput[] = bmhpCart.map((b) => ({
      itemType: 'BMHP',
      instrumentSetId: null,
      setComponentId: null,
      bmhpItemId: b.bmhpId,
      singleInstrumentId: null,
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
      items: [
        ...setItems,
        ...quickAnesthesiaItems,
        ...singleReqItems,
        ...bmhpReqItems,
      ],
    });

    setSterileSetCart([]);
    setQuickAnesthesiaCart([]);
    setSterileSingleCart([]);
    setBmhpCart([]);
    setSterileSetQuery('');
    setSterileSingleQuery('');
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
    () =>
      handoverTransactions.find((t) => sameId(t.id, verifyingTrxId)) ?? null,
    [handoverTransactions, verifyingTrxId]
  );

  const verifyingItems = useMemo(
    () =>
      verifyingTrx
        ? handoverTransactionItems.filter((i) =>
            sameId(i.transactionId, verifyingTrx.id)
          )
        : [],
    [handoverTransactionItems, verifyingTrx]
  );

  const followUpTrx = useMemo(
    () =>
      handoverTransactions.find((t) => sameId(t.id, followUpTrxId)) ?? null,
    [handoverTransactions, followUpTrxId]
  );

  const followUpItems = useMemo(
    () =>
      followUpTrx
        ? handoverTransactionItems.filter(
            (i) =>
              sameId(i.transactionId, followUpTrx.id) && i.discrepancyQty > 0
          )
        : [],
    [handoverTransactionItems, followUpTrx]
  );

  const openVerificationPanel = (trx: HandoverTransaction) => {
    const items = handoverTransactionItems.filter((i) =>
      sameId(i.transactionId, trx.id)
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
      (i) => sameId(i.transactionId, trx.id) && i.discrepancyQty > 0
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
      ? !isCssd && sameId(followUpTrx.fromUnitId, myUnitId)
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
          (i) => sameId(i.transactionId, t.id) && i.discrepancyQty > 0
        );
        if (!hasShortage) return false;
        if (
          t.transactionType === 'HANDOVER_TO_CSSD' &&
          Boolean(t.pendingFollowUpBy)
        ) {
          return true;
        }
        if (t.transactionType === 'PICKUP_FROM_CSSD' && !t.pendingFollowUpBy) {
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

  const myUnitTransactions = useMemo(() => {
    if (!myUnitId) return [];
    return handoverTransactions.filter(
      (t) => sameId(t.fromUnitId, myUnitId) || sameId(t.toUnitId, myUnitId)
    );
  }, [handoverTransactions, myUnitId]);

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
          (item) => sameId(item.transactionId, t.id) && item.discrepancyQty > 0
        )
      ),
    [myUnitTransactions, handoverTransactionItems]
  );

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
          (item) => sameId(item.transactionId, t.id) && item.discrepancyQty > 0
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
    const fromU = findUnitById(units, trx.fromUnitId);
    const toU = findUnitById(units, trx.toUnitId);
    const items = handoverTransactionItems.filter((i) =>
      sameId(i.transactionId, trx.id)
    );
    const shortages = items.filter((i) => i.discrepancyQty > 0);
    const hasSingleInstrument = items.some(
      (i) => i.itemType === 'SINGLE_INSTRUMENT'
    );

    const uniqueSetIds = new Set<string>();
    if (trx.targetSetId) uniqueSetIds.add(trx.targetSetId);
    for (const i of items) {
      if (i.instrumentSetId) uniqueSetIds.add(i.instrumentSetId);
    }
    const trxSets = Array.from(uniqueSetIds)
      .map((id) => instrumentSets.find((s) => sameId(s.id, id)))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));

    const hasUnitOwnedSet = trxSets.some((s) => s.ownershipType === 'UNIT');

    const canCssdVerify = isCssd && trx.status === 'PENDING_CSSD_APPROVAL';
    const canUnitApproveReceipt =
      !isCssd &&
      trx.status === 'DISTRIBUTED_PENDING_UNIT' &&
      sameId(trx.toUnitId, myUnitId);
    const canUnitCancel =
      !isCssd &&
      trx.status === 'PENDING_CSSD_APPROVAL' &&
      !trx.pendingFollowUpBy &&
      (sameId(trx.fromUnitId, myUnitId) || sameId(trx.toUnitId, myUnitId));

    const isDirtyHandover = trx.transactionType === 'HANDOVER_TO_CSSD';

    const canSubmitFollowUp =
      shortages.length > 0 &&
      !trx.pendingFollowUpBy &&
      (isDirtyHandover
        ? !isCssd && sameId(trx.fromUnitId, myUnitId)
        : isCssd);

    const canApproveFollowUp =
      shortages.length > 0 &&
      Boolean(trx.pendingFollowUpBy) &&
      (isDirtyHandover ? isCssd : !isCssd && sameId(trx.toUnitId, myUnitId));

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
              {hasSingleInstrument && (
                <CssdBadge label="Alat Satuan" tone="blue" />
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
      ? !isCssd && sameId(followUpTrx.fromUnitId, myUnitId)
      : isCssd
    : false;

  const canSubmitDirtyForm =
    Boolean(activeDirtySetId && dirtySetComponents.length > 0) ||
    dirtySingleCart.length > 0;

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
                  Pengajuan Penyerahan Alat Kotor ke CSSD ({myUnit?.code ?? '-'})
                </h2>
                <p className="text-xs text-slate-500">
                  Anda dapat menyerahkan Set Kotor, Alat Satuan Kotor (per merk),
                  atau gabungan keduanya dalam satu pengajuan.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="relative">
                  <div className="mb-1 flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      Cari / Pilih Set di Unit
                    </label>
                    {activeDirtySet && (
                      <button
                        type="button"
                        onClick={() => {
                          setDirtySkipSet(true);
                          setDirtySetId('');
                          setDirtyPickerOpen(false);
                        }}
                        className="text-[11px] font-semibold text-rose-600 hover:underline"
                      >
                        Tanpa Set
                      </button>
                    )}
                  </div>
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
                      placeholder={
                        setsInMyUnit.length === 0
                          ? 'Tidak ada set di unit (opsional)'
                          : 'Tanpa Set — klik untuk pilih set...'
                      }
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
                      <button
                        type="button"
                        onClick={() => {
                          setDirtySkipSet(true);
                          setDirtySetId('');
                          setDirtyPickerOpen(false);
                          setDirtySetQuery('');
                        }}
                        className="flex w-full items-center border-b border-slate-100 px-3 py-2 text-left text-xs font-semibold text-slate-500 hover:bg-slate-50"
                      >
                        — Tanpa Set (Hanya Serahkan Alat Satuan) —
                      </button>
                      {filteredDirtySets.length === 0 ? (
                        <div className="px-3 py-2.5 text-xs text-slate-400">
                          Tidak ada set di unit yang cocok.
                        </div>
                      ) : (
                        filteredDirtySets.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setDirtySkipSet(false);
                              setDirtySetId(s.id);
                              setDirtyFormCategoryOverride(null);
                              setDirtySubmittedQty({});
                              setDirtyPickerOpen(false);
                              setDirtySetQuery('');
                            }}
                            className={`flex w-full flex-col border-b border-slate-100 px-3 py-2 text-left text-xs last:border-none hover:bg-blue-50 ${
                              sameId(s.id, activeDirtySetId)
                                ? 'bg-blue-50/70'
                                : ''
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

              {activeDirtySet && dirtySetComponents.length > 0 && (
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <div className="bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700">
                    Ceklist Jumlah Komponen Set ({activeDirtySet.code})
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
              )}

              {/* Blok Pengembalian Alat Satuan Kotor */}
              <div className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/40 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
                  <Wrench className="h-3.5 w-3.5 text-amber-700" />
                  Alat Satuan / Tambahan Kotor yang Dikembalikan — Opsional
                </div>

                {singleInstruments.length === 0 ? (
                  <div className="text-xs text-slate-500">
                    Belum ada master alat satuan terdaftar di CSSD.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <div className="relative min-w-[240px] flex-1">
                      <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={
                          dirtySinglePickerOpen
                            ? dirtySingleQuery
                            : activeDirtySingleItem
                              ? `${activeDirtySingleItem.code} — ${activeDirtySingleItem.name} [${activeDirtySingleItem.brand}]`
                              : ''
                        }
                        onFocus={() => {
                          setDirtySinglePickerOpen(true);
                          setDirtySingleQuery('');
                        }}
                        onChange={(e) => {
                          setDirtySingleQuery(e.target.value);
                          setDirtySinglePickerOpen(true);
                        }}
                        placeholder="Ketik kode, nama alat, atau merk..."
                        className="w-full rounded-lg border border-amber-300 bg-white py-2 pl-8 pr-7 text-xs focus:border-amber-500 focus:outline-none"
                      />
                      {dirtySinglePickerOpen && (
                        <button
                          type="button"
                          onClick={() => setDirtySinglePickerOpen(false)}
                          className="absolute right-2 top-2 text-slate-400 hover:text-slate-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}

                      {dirtySinglePickerOpen && (
                        <div className="absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                          {filteredDirtySingles.length === 0 ? (
                            <div className="px-3 py-2 text-xs text-slate-400">
                              Alat satuan tidak ditemukan.
                            </div>
                          ) : (
                            filteredDirtySingles.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => {
                                  setSelectedDirtySingleId(s.id);
                                  setDirtySinglePickerOpen(false);
                                  setDirtySingleQuery('');
                                }}
                                className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left text-xs last:border-none hover:bg-amber-50"
                              >
                                <span>
                                  <strong className="font-mono">
                                    {s.code}
                                  </strong>{' '}
                                  — {s.name}{' '}
                                  <span className="font-semibold text-blue-700">
                                    [{s.brand}]
                                  </span>
                                </span>
                                <span className="text-[11px] font-semibold text-slate-500">
                                  Di Unit: {s.inUseStock} {s.unitMeasure}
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
                      value={selectedDirtySingleQty}
                      onChange={(e) =>
                        setSelectedDirtySingleQty(
                          Math.max(1, Number(e.target.value) || 1)
                        )
                      }
                      className="w-20 rounded-lg border border-amber-300 bg-white px-2.5 py-2 text-center text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddDirtySingleToCart}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-800"
                    >
                      <Plus className="h-3.5 w-3.5" /> Tambah Alat
                    </button>
                  </div>
                )}

                {dirtySingleCart.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {dirtySingleCart.map((item) => (
                      <div
                        key={item.singleId}
                        className="flex items-center justify-between rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs"
                      >
                        <span>
                          <strong className="font-mono">{item.code}</strong> —{' '}
                          <strong>{item.name}</strong>{' '}
                          <span className="text-blue-700">[{item.brand}]</span>{' '}
                          — {item.qty} {item.unitMeasure}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDirtySingleCart((prev) =>
                              prev.filter(
                                (i) => !sameId(i.singleId, item.singleId)
                              )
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
                  disabled={!canSubmitDirtyForm}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:bg-slate-300"
                >
                  <Send className="h-3.5 w-3.5" />
                  Ajukan Penyerahan Alat Kotor ke CSSD
                </button>
              </div>
            </form>
          )}

          {unitTab === 'request_sterile' && (
            <form
              onSubmit={handleSubmitSterileRequest}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-[#0F2C69]">
                  Pengajuan Pengambilan Alat Steril, Alat Satuan &amp; BMHP (
                  {myUnit?.code ?? '-'})
                </h2>
                <p className="text-xs text-slate-500">
                  Ketik kode, nama set, alat satuan (merk), atau BMHP lalu
                  masukkan ke keranjang permintaan.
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

              {/* Keranjang Set Instrumen */}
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
                      const s = instrumentSets.find((x) => sameId(x.id, setId));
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
                                prev.filter((id) => !sameId(id, setId))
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

              {/* Keranjang Tambahan Alat Satuan / Instrumen Lepas (Per Merk) */}
              <div className="space-y-2.5 rounded-xl border border-cyan-200 bg-cyan-50/40 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-950">
                    <Wrench className="h-3.5 w-3.5 text-cyan-700" />
                    Tambahan Alat Satuan / Instrumen Lepas (Per Merk) — Opsional
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {sterileSingleCart.length} jenis dipilih
                  </span>
                </div>

                {singleInstruments.length === 0 ? (
                  <div className="text-xs text-slate-500">
                    Belum ada master alat satuan terdaftar di CSSD.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <div className="relative min-w-[240px] flex-1">
                      <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={
                          sterileSinglePickerOpen
                            ? sterileSingleQuery
                            : activeSterileSingleItem
                              ? `${activeSterileSingleItem.code} — ${activeSterileSingleItem.name} [${activeSterileSingleItem.brand}] (Steril: ${activeSterileSingleItem.sterileStock} ${activeSterileSingleItem.unitMeasure})`
                              : ''
                        }
                        onFocus={() => {
                          setSterileSinglePickerOpen(true);
                          setSterileSingleQuery('');
                        }}
                        onChange={(e) => {
                          setSterileSingleQuery(e.target.value);
                          setSterileSinglePickerOpen(true);
                        }}
                        placeholder="Ketik kode, nama alat satuan, atau merk..."
                        className="w-full rounded-lg border border-cyan-300 bg-white py-2 pl-8 pr-7 text-xs focus:border-cyan-600 focus:outline-none"
                      />
                      {sterileSinglePickerOpen && (
                        <button
                          type="button"
                          onClick={() => setSterileSinglePickerOpen(false)}
                          className="absolute right-2 top-2 text-slate-400 hover:text-slate-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}

                      {sterileSinglePickerOpen && (
                        <div className="absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                          {filteredSterileSingles.length === 0 ? (
                            <div className="px-3 py-2 text-xs text-slate-400">
                              Alat satuan tidak ditemukan.
                            </div>
                          ) : (
                            filteredSterileSingles.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => {
                                  setSelectedSterileSingleId(s.id);
                                  setSterileSinglePickerOpen(false);
                                  setSterileSingleQuery('');
                                }}
                                className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left text-xs last:border-none hover:bg-cyan-50"
                              >
                                <span>
                                  <strong className="font-mono">
                                    {s.code}
                                  </strong>{' '}
                                  — {s.name}{' '}
                                  <span className="font-semibold text-blue-700">
                                    [{s.brand}]
                                  </span>
                                </span>
                                <span
                                  className={`text-[11px] font-semibold ${
                                    s.sterileStock > 0
                                      ? 'text-emerald-700'
                                      : 'text-rose-600'
                                  }`}
                                >
                                  Steril: {s.sterileStock} {s.unitMeasure}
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
                      value={selectedSterileSingleQty}
                      onChange={(e) =>
                        setSelectedSterileSingleQty(
                          Math.max(1, Number(e.target.value) || 1)
                        )
                      }
                      className="w-20 rounded-lg border border-cyan-300 bg-white px-2.5 py-2 text-center text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddSterileSingleToCart}
                      className="inline-flex items-center gap-1 rounded-lg bg-cyan-700 px-3 py-2 text-xs font-semibold text-white hover:bg-cyan-800"
                    >
                      <Plus className="h-3.5 w-3.5" /> Tambah Alat
                    </button>
                  </div>
                )}

                {sterileSingleCart.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {sterileSingleCart.map((item) => (
                      <div
                        key={item.singleId}
                        className="flex items-center justify-between rounded-lg border border-cyan-200 bg-white px-3 py-1.5 text-xs"
                      >
                        <span>
                          <strong className="font-mono">{item.code}</strong> —{' '}
                          <strong>{item.name}</strong>{' '}
                          <span className="text-blue-700">[{item.brand}]</span>{' '}
                          — {item.qty} {item.unitMeasure}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setSterileSingleCart((prev) =>
                              prev.filter(
                                (i) => !sameId(i.singleId, item.singleId)
                              )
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

              {/* Keranjang BMHP */}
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
                              prev.filter((i) => !sameId(i.bmhpId, item.bmhpId))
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
                    sterileSingleCart.length === 0 &&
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
              Antrean Verifikasi &amp; Susulan CSSD ({pendingCssdList.length})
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
              {handoverTransactions.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
                  Belum ada riwayat transaksi tercatat.
                </div>
              ) : (
                handoverTransactions.map(renderTransactionCard)
              )}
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