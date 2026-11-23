// src/store/useAuthStore.ts

import { create } from 'zustand';
import {
  ApiError,
  cssdApi,
  getStoredToken,
  setStoredToken,
} from '../lib/cssdApi';
import type { User } from '../types/cssd';
import { useCssdStore } from './useCssdStore';

interface AuthState {
  token: string | null;
  authUser: User | null;
  isCheckingSession: boolean;
  isLoggingIn: boolean;
  loginError: string | null;

  restoreSession: () => Promise<void>;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  syncFromServer: (silent?: boolean) => Promise<void>;
}

function hydrateCssdStore(data: Awaited<ReturnType<typeof cssdApi.bootstrap>>) {
  useCssdStore.setState({
    currentUserId: data.currentUser.id,
    units: data.units,
    users: data.users,
    instrumentSets: data.instrumentSets,
    setComponents: data.setComponents,
    bmhpItems: data.bmhpItems,
    handoverTransactions: data.handoverTransactions,
    handoverTransactionItems: data.handoverTransactionItems,
  });
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: getStoredToken(),
  authUser: null,
  isCheckingSession: Boolean(getStoredToken()),
  isLoggingIn: false,
  loginError: null,

  restoreSession: async () => {
    const token = getStoredToken();
    if (!token) {
      set({ token: null, authUser: null, isCheckingSession: false });
      return;
    }

    set({ isCheckingSession: true });
    try {
      const data = await cssdApi.bootstrap();
      hydrateCssdStore(data);
      set({
        token,
        authUser: data.currentUser,
        isCheckingSession: false,
        loginError: null,
      });
    } catch {
      setStoredToken(null);
      set({
        token: null,
        authUser: null,
        isCheckingSession: false,
      });
    }
  },

  login: async (username, password) => {
    set({ isLoggingIn: true, loginError: null });
    try {
      const res = await cssdApi.login(username, password);
      setStoredToken(res.token);
      const bootstrap = await cssdApi.bootstrap();
      hydrateCssdStore(bootstrap);
      set({
        token: res.token,
        authUser: bootstrap.currentUser,
        isLoggingIn: false,
        loginError: null,
      });
      useCssdStore
        .getState()
        .showToast(`Selamat datang, ${bootstrap.currentUser.fullName}!`, 'success');
      return true;
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Tidak dapat terhubung ke server API Laravel (pastikan php artisan serve menyala).';
      set({ isLoggingIn: false, loginError: message });
      return false;
    }
  },

  logout: async () => {
    try {
      if (get().token) {
        await cssdApi.logout();
      }
    } catch {
      // Abaikan error network saat logout lokal
    } finally {
      setStoredToken(null);
      set({ token: null, authUser: null, loginError: null });
    }
  },

  syncFromServer: async (silent = true) => {
    if (!get().token) return;
    try {
      const data = await cssdApi.bootstrap();
      hydrateCssdStore(data);
      set({ authUser: data.currentUser });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setStoredToken(null);
        set({ token: null, authUser: null });
      } else if (!silent) {
        useCssdStore
          .getState()
          .showToast('Gagal menyinkronkan data dari server.', 'warning');
      }
    }
  },
}));