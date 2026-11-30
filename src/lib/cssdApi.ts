// src/lib/cssdApi.ts

import type {
  BmhpItem,
  CssdStateData,
  HandoverTransaction,
  HandoverTransactionItem,
  InstrumentSet,
  SetComponent,
  SingleInstrument,
  Unit,
  User,
} from '../types/cssd';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ||
  'http://127.0.0.1:8000/api';

const TOKEN_STORAGE_KEY = 'cssd_djuansih_auth_token';

type UnauthorizedListener = (reasonMessage: string) => void;
let unauthorizedListener: UnauthorizedListener | null = null;

export function registerUnauthorizedHandler(
  listener: UnauthorizedListener | null
): void {
  unauthorizedListener = listener;
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Abaikan jika storage diblokir browser
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function resolveSafeErrorMessage(
  status: number,
  payload: Record<string, unknown>
): string {
  if (status >= 500) {
    return 'Terjadi gangguan internal pada server. Silakan coba beberapa saat lagi.';
  }

  const errors = payload?.errors;
  if (errors && typeof errors === 'object') {
    const firstErr = Object.values(errors).flat()[0];
    if (typeof firstErr === 'string' && firstErr.trim()) {
      return firstErr;
    }
  }

  if (typeof payload?.message === 'string' && payload.message.trim()) {
    return payload.message;
  }

  if (status === 401) {
    return 'Sesi Anda telah berakhir. Silakan login kembali.';
  }
  if (status === 403) {
    return 'Anda tidak memiliki izin untuk mengakses fitur ini.';
  }
  if (status === 429) {
    return 'Terlalu banyak permintaan. Silakan tunggu sebentar.';
  }

  return `Permintaan gagal diproses (Kode ${status}).`;
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const payload = (await res.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;

  if (!res.ok) {
    const safeMessage = resolveSafeErrorMessage(res.status, payload);
    const isAuthLoginEndpoint = path === '/auth/login';
    const isSessionCheckEndpoint =
      path === '/auth/me' || path === '/bootstrap';

    if (
      !isAuthLoginEndpoint &&
      (res.status === 401 || (res.status === 403 && isSessionCheckEndpoint))
    ) {
      setStoredToken(null);
      unauthorizedListener?.(safeMessage);
    }

    throw new ApiError(safeMessage, res.status);
  }

  return payload as T;
}

export interface LoginResponse {
  token: string;
  expiresAt?: string;
  user: User;
}

export interface BootstrapResponse extends CssdStateData {
  currentUser: User;
}

export const cssdApi = {
  // Auth
  login: (username: string, password: string) =>
    request<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  me: () => request<{ user: User }>('/auth/me'),

  logout: () =>
    request<{ message: string }>('/auth/logout', {
      method: 'POST',
    }),

  bootstrap: () => request<BootstrapResponse>('/bootstrap'),

  // Units (ADMIN)
  createUnit: (body: { code: string; name: string; category: string }) =>
    request<{ message: string; data: Unit }>('/units', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  importUnits: (rows: unknown[]) =>
    request<{ message: string; added: number; skipped: number }>(
      '/units/import',
      {
        method: 'POST',
        body: JSON.stringify({ rows }),
      }
    ),

  updateUnit: (id: string, body: Partial<Unit>) =>
    request<{ message: string; data: Unit }>(`/units/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  toggleUnitActive: (id: string) =>
    request<{ message: string; data: Unit }>(`/units/${id}/toggle-active`, {
      method: 'PATCH',
    }),

  deleteUnit: (id: string) =>
    request<{ message: string }>(`/units/${id}`, { method: 'DELETE' }),

  // Users (ADMIN)
  createUser: (body: {
    username: string;
    fullName: string;
    password?: string;
    role: string;
    unitId: string | null;
  }) =>
    request<{ message: string; data: User }>('/users', {
      method: 'POST',
      body: JSON.stringify({
        ...body,
        unitId: body.unitId ? Number(body.unitId) : null,
      }),
    }),

  importUsers: (rows: unknown[]) =>
    request<{ message: string; added: number; skippedRows: string[] }>(
      '/users/import',
      {
        method: 'POST',
        body: JSON.stringify({ rows }),
      }
    ),

  updateUser: (id: string, body: Record<string, unknown>) =>
    request<{ message: string; data: User }>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  toggleUserActive: (id: string) =>
    request<{ message: string; data: User }>(`/users/${id}/toggle-active`, {
      method: 'PATCH',
    }),

  deleteUser: (id: string) =>
    request<{ message: string }>(`/users/${id}`, { method: 'DELETE' }),

  // Instrument Sets & Components (ADMIN, CSSD)
  createInstrumentSet: (body: Record<string, unknown>) =>
    request<{
      message: string;
      data: InstrumentSet;
      components: SetComponent[];
    }>('/instrument-sets', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  importInstrumentSets: (rows: unknown[]) =>
    request<{
      message: string;
      setsAdded: number;
      componentsAdded: number;
      skippedRows: string[];
    }>('/instrument-sets/import', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    }),

  updateInstrumentSet: (id: string, body: Record<string, unknown>) =>
    request<{ message: string; data: InstrumentSet }>(`/instrument-sets/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  updateSetStatus: (
    id: string,
    body: {
      status: string;
      sterileExpiredAt?: string | null;
      notes?: string | null;
    }
  ) =>
    request<{ message: string; data: InstrumentSet }>(
      `/instrument-sets/${id}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      }
    ),

  deleteInstrumentSet: (id: string) =>
    request<{ message: string }>(`/instrument-sets/${id}`, { method: 'DELETE' }),

  createSetComponent: (setId: string, body: Record<string, unknown>) =>
    request<{ message: string; data: SetComponent }>(
      `/instrument-sets/${setId}/components`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    ),

  deleteSetComponent: (componentId: string) =>
    request<{ message: string }>(`/set-components/${componentId}`, {
      method: 'DELETE',
    }),

  // BMHP (ADMIN, CSSD)
  createBmhp: (body: Record<string, unknown>) =>
    request<{ message: string; data: BmhpItem }>('/bmhp-items', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  importBmhpItems: (rows: unknown[]) =>
    request<{
      message: string;
      added: number;
      skipped: number;
    }>('/bmhp-items/import', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    }),

  updateBmhp: (id: string, body: Record<string, unknown>) =>
    request<{ message: string; data: BmhpItem }>(`/bmhp-items/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  adjustBmhpStock: (id: string, currentStock: number, reason?: string) =>
    request<{ message: string; data: BmhpItem }>(`/bmhp-items/${id}/stock`, {
      method: 'PATCH',
      body: JSON.stringify({ currentStock, reason }),
    }),

  deleteBmhp: (id: string) =>
    request<{ message: string }>(`/bmhp-items/${id}`, { method: 'DELETE' }),

  // Single Instruments / Alat Satuan per Merk (ADMIN, CSSD)
  createSingleInstrument: (body: Record<string, unknown>) =>
    request<{ message: string; data: SingleInstrument }>('/single-instruments', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  importSingleInstruments: (rows: unknown[]) =>
    request<{
      message: string;
      added: number;
      skipped: number;
    }>('/single-instruments/import', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    }),

  updateSingleInstrument: (id: string, body: Record<string, unknown>) =>
    request<{ message: string; data: SingleInstrument }>(
      `/single-instruments/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      }
    ),

  adjustSingleInstrumentStock: (
    id: string,
    sterileStock: number,
    reason?: string
  ) =>
    request<{ message: string; data: SingleInstrument }>(
      `/single-instruments/${id}/stock`,
      {
        method: 'PATCH',
        body: JSON.stringify({ sterileStock, reason }),
      }
    ),

  processSingleInstrumentStage: (
    id: string,
    body: {
      action: 'START_PROCESSING' | 'MARK_STERILE';
      qty: number;
      sterileExpiredAt?: string | null;
    }
  ) =>
    request<{ message: string; data: SingleInstrument }>(
      `/single-instruments/${id}/process`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    ),

  deleteSingleInstrument: (id: string) =>
    request<{ message: string }>(`/single-instruments/${id}`, {
      method: 'DELETE',
    }),

  // Handover Transactions
  createHandover: (body: Record<string, unknown>) =>
    request<{
      message: string;
      transaction: HandoverTransaction;
      items: HandoverTransactionItem[];
    }>('/handovers', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  cssdApprove: (transactionId: string, body: Record<string, unknown>) =>
    request<{
      message: string;
      transaction: HandoverTransaction;
      items: HandoverTransactionItem[];
    }>(`/handovers/${transactionId}/cssd-approve`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  unitApprove: (transactionId: string, body: Record<string, unknown>) =>
    request<{
      message: string;
      transaction: HandoverTransaction;
      items: HandoverTransactionItem[];
    }>(`/handovers/${transactionId}/unit-approve`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  submitFollowUp: (transactionId: string, body: Record<string, unknown>) =>
    request<{
      message: string;
      transaction: HandoverTransaction;
      items: HandoverTransactionItem[];
    }>(`/handovers/${transactionId}/follow-up`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  approveFollowUp: (transactionId: string, body: Record<string, unknown>) =>
    request<{
      message: string;
      transaction: HandoverTransaction;
      items: HandoverTransactionItem[];
    }>(`/handovers/${transactionId}/follow-up-approve`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  cancelHandover: (transactionId: string) =>
    request<{ message: string; transaction: HandoverTransaction }>(
      `/handovers/${transactionId}/cancel`,
      { method: 'POST' }
    ),
};