// src/components/cssd/CssdBadges.tsx

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Send,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type {
  InstrumentSetStatus,
  ItemCondition,
  TransactionStatus,
  TransactionType,
  UserRole,
} from '../../types/cssd';

type BadgeTone =
  | 'emerald'
  | 'blue'
  | 'amber'
  | 'rose'
  | 'slate'
  | 'purple'
  | 'cyan';

const TONE_CLASSES: Record<BadgeTone, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  purple: 'bg-purple-50 text-purple-700 border-purple-200',
  cyan: 'bg-cyan-50 text-cyan-700 border-cyan-200',
};

export const CssdBadge: React.FC<{
  label: string;
  tone?: BadgeTone;
  icon?: React.ReactNode;
  className?: string;
}> = ({ label, tone = 'slate', icon, className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[tone]}${className}`}
  >
    {icon}
    {label}
  </span>
);

export const SetStatusBadge: React.FC<{ status: InstrumentSetStatus }> = ({
  status,
}) => {
  const config: Record<
    InstrumentSetStatus,
    { label: string; tone: BadgeTone; icon?: React.ReactNode }
  > = {
    STERILE: {
      label: 'Steril / Siap Pakai',
      tone: 'emerald',
      icon: <ShieldCheck className="h-3 w-3" />,
    },
    IN_USE: {
      label: 'Dipakai di Unit',
      tone: 'blue',
    },
    DIRTY: {
      label: 'Kotor (Retur)',
      tone: 'amber',
    },
    IN_PROCESSING: {
      label: 'Diproses CSSD',
      tone: 'cyan',
      icon: <Clock className="h-3 w-3" />,
    },
    INCOMPLETE: {
      label: 'Tidak Lengkap',
      tone: 'rose',
      icon: <AlertTriangle className="h-3 w-3" />,
    },
    EXPIRED: {
      label: 'Kedaluwarsa',
      tone: 'rose',
      icon: <ShieldAlert className="h-3 w-3" />,
    },
    MAINTENANCE: {
      label: 'Perbaikan',
      tone: 'slate',
      icon: <Wrench className="h-3 w-3" />,
    },
  };

  const cfg = config[status];
  return <CssdBadge label={cfg.label} tone={cfg.tone} icon={cfg.icon} />;
};

export const RoleBadge: React.FC<{ role: UserRole }> = ({ role }) => {
  const map: Record<UserRole, { label: string; tone: BadgeTone }> = {
    ADMIN: { label: 'ADMIN', tone: 'purple' },
    CSSD: { label: 'CSSD', tone: 'cyan' },
    UNIT: { label: 'UNIT', tone: 'blue' },
  };
  return <CssdBadge label={map[role].label} tone={map[role].tone} />;
};

export const TransactionTypeBadge: React.FC<{ type: TransactionType }> = ({
  type,
}) => {
  const map: Record<TransactionType, { label: string; tone: BadgeTone }> = {
    HANDOVER_TO_CSSD: { label: 'Penyerahan ke CSSD', tone: 'amber' },
    PICKUP_FROM_CSSD: { label: 'Pengambilan dari CSSD', tone: 'emerald' },
    UNIT_TRANSFER: { label: 'Transfer Antar-Unit', tone: 'blue' },
  };
  return <CssdBadge label={map[type].label} tone={map[type].tone} />;
};

export const TransactionStatusBadge: React.FC<{
  status: TransactionStatus;
}> = ({ status }) => {
  const map: Record<
    TransactionStatus,
    { label: string; tone: BadgeTone; icon?: React.ReactNode }
  > = {
    PENDING_CSSD_APPROVAL: {
      label: 'Menunggu Verifikasi CSSD',
      tone: 'amber',
      icon: <Clock className="h-3 w-3" />,
    },
    DISTRIBUTED_PENDING_UNIT: {
      label: 'Dikirim — Menunggu Approve Unit',
      tone: 'blue',
      icon: <Send className="h-3 w-3" />,
    },
    COMPLETED: {
      label: 'Selesai (Lengkap)',
      tone: 'emerald',
      icon: <CheckCircle2 className="h-3 w-3" />,
    },
    COMPLETED_WITH_DISCREPANCY: {
      label: 'Selesai (Ada Selisih)',
      tone: 'rose',
      icon: <AlertTriangle className="h-3 w-3" />,
    },
    CANCELLED: {
      label: 'Dibatalkan',
      tone: 'slate',
    },
  };
  const cfg = map[status];
  return <CssdBadge label={cfg.label} tone={cfg.tone} icon={cfg.icon} />;
};

export const ItemConditionBadge: React.FC<{ condition: ItemCondition }> = ({
  condition,
}) => {
  const map: Record<ItemCondition, { label: string; tone: BadgeTone }> = {
    GOOD: { label: 'Baik', tone: 'emerald' },
    DAMAGED: { label: 'Rusak', tone: 'amber' },
    MISSING: { label: 'Kurang / Hilang', tone: 'rose' },
  };
  return <CssdBadge label={map[condition].label} tone={map[condition].tone} />;
};

export function getExpiryDaysLeft(expiredAt: string | null): number | null {
  if (!expiredAt) return null;
  const target = new Date(expiredAt);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export const ExpiryBadge: React.FC<{ expiredAt: string | null }> = ({
  expiredAt,
}) => {
  if (!expiredAt) {
    return <span className="text-xs text-slate-400">-</span>;
  }
  const daysLeft = getExpiryDaysLeft(expiredAt);
  if (daysLeft === null) {
    return <span className="text-xs text-slate-500">{expiredAt}</span>;
  }
  if (daysLeft < 0) {
    return (
      <CssdBadge
        label={`Lewat ${Math.abs(daysLeft)} hr (${expiredAt})`}
        tone="rose"
      />
    );
  }
  if (daysLeft <= 7) {
    return (
      <CssdBadge
        label={`Sisa ${daysLeft} hr (${expiredAt})`}
        tone="amber"
      />
    );
  }
  return <span className="text-xs font-medium text-slate-600">{expiredAt}</span>;
};