// src/components/cssd/ToastBanner.tsx

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from 'lucide-react';
import { useCssdStore } from '../../store/useCssdStore';
import type { ToastType } from '../../types/cssd';

const STYLES: Record<ToastType, { wrap: string; icon: React.ReactNode }> = {
  success: {
    wrap: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />,
  },
  warning: {
    wrap: 'border-amber-200 bg-amber-50 text-amber-900',
    icon: <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />,
  },
  error: {
    wrap: 'border-rose-200 bg-rose-50 text-rose-900',
    icon: <XCircle className="h-4 w-4 shrink-0 text-rose-600" />,
  },
  info: {
    wrap: 'border-blue-200 bg-blue-50 text-blue-900',
    icon: <Info className="h-4 w-4 shrink-0 text-blue-600" />,
  },
};

export const ToastBanner: React.FC = () => {
  const { toast, clearToast } = useCssdStore();

  if (!toast) return null;

  const style = STYLES[toast.type];

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-md">
      <div
        className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${style.wrap}`}
      >
        <div className="mt-0.5">{style.icon}</div>
        <div className="flex-1 leading-snug">{toast.message}</div>
        <button
          type="button"
          onClick={clearToast}
          aria-label="Tutup notifikasi"
          className="rounded p-0.5 opacity-70 transition hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};