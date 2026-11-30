// src/store/useAuthStore.ts

import { create } from 'zustand';
import {
  ApiError,
  cssdApi,
  getStoredToken,
  registerUnauthorizedHandler,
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

  clearLoginError: () => void;
  restoreSession: () => Promise<void>;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  syncFromServer: (silent?: boolean) => Promise<void>;
}

function hydrateCssdStore(data: Awaited<ReturnType<typeof cssdApi.bootstrap>>) {
  useCssdStore.setState({
    currentUserId: String(data.currentUser.id),
    units: data.units,
    users: data.users,
    instrumentSets: data.instrumentSets,
    setComponents: data.setComponents,
    bmhpItems: data.bmhpItems,
    handoverTransactions: data.handoverTransactions,
    handoverTransactionItems: data.handoverTransactionItems,
  });
}

function clearCssdStore() {
  useCssdStore.setState({
    currentUserId: '',
    units: [],
    users: [],
    instrumentSets: [],
    setComponents: [],
    bmhpItems: [],
    handoverTransactions: [],
    handoverTransactionItems: [],
  });
}

export const useAuthStore = create<AuthState>((set, get) => {
  // Daftarkan handler global jika token ditolak (401) atau akun dinonaktifkan (403 sesi)
  registerUnauthorizedHandler((reasonMessage) => {
    setStoredToken(null);
    clearCssdStore();
    set({
      token: null,
      authUser: null,
      isCheckingSession: false,
      isLoggingIn: false,
      loginError: reasonMessage,
    });
  });

  return {
    token: getStoredToken(),
    authUser: null,
    isCheckingSession: Boolean(getStoredToken()),
    isLoggingIn: false,
    loginError: null,

    clearLoginError: () => {
      if (get().loginError) {
        set({ loginError: null });
      }
    },

    restoreSession: async () => {
      const token = getStoredToken();
      if (!token) {
        clearCssdStore();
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
      } catch (err) {
        setStoredToken(null);
        clearCssdStore();
        set({
          token: null,
          authUser: null,
          isCheckingSession: false,
          loginError:
            err instanceof ApiError &&
            (err.status === 401 || err.status === 403)
              ? err.message
              : null,
        });
      }
    },

    login: async (username, password) => {
      if (get().isLoggingIn) return false;

      set({ isLoggingIn: true, loginError: null });
      try {
        const res = await cssdApi.login(username.trim(), password);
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
          .showToast(
            `Selamat datang, ${bootstrap.currentUser.fullName}!`,
            'success'
          );
        return true;
      } catch (err) {
        setStoredToken(null);
        clearCssdStore();
        const message =
          err instanceof ApiError
            ? err.message
            : 'Tidak dapat terhubung ke server API CSSD. Periksa koneksi jaringan rumah sakit.';
        set({
          token: null,
          authUser: null,
          isLoggingIn: false,
          loginError: message,
        });
        return false;
      }
    },

    logout: async () => {
      try {
        if (get().token) {
          await cssdApi.logout();
        }
      } catch {
        // Tetap lanjutkan pembersihan sesi lokal meski jaringan terputus
      } finally {
        setStoredToken(null);
        clearCssdStore();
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
        if (
          err instanceof ApiError &&
          (err.status === 401 || err.status === 403)
        ) {
          return; // Sudah ditangani oleh unauthorizedListener
        }
        if (!silent) {
          useCssdStore
            .getState()
            .showToast('Gagal menyinkronkan data dari server.', 'warning');
        }
      }
    },
  };
});