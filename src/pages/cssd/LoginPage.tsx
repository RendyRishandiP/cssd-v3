// src/pages/cssd/LoginPage.tsx

import React, { useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { HospitalLogo } from '../../components/cssd/HospitalLogo';
import { useAuthStore } from '../../store/useAuthStore';

const SHOW_DEV_SEEDER_HINT = Boolean(import.meta.env.DEV);

export const LoginPage: React.FC = () => {
  const { login, isLoggingIn, loginError, clearLoginError } = useAuthStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const isSubmitDisabled = isLoggingIn || !username.trim() || !password;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitDisabled) return;
    await login(username.trim(), password);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#0F2C69] via-[#153B8A] to-[#0B214F] px-4 py-8">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-blue-900/40 bg-white shadow-2xl">
        <div className="bg-[#0F2C69] px-6 py-6 text-white">
          <HospitalLogo size="md" showText darkBackground />
          <div className="mt-4 border-t border-blue-800/70 pt-3">
            <h1 className="text-lg font-bold tracking-tight text-white">
              CSSD Tracker — Login Petugas
            </h1>
            <p className="mt-0.5 text-xs text-blue-200">
              Sistem Pelacakan Serah-Terima &amp; Sterilisasi Instrumen
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6" noValidate>
          {loginError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{loginError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="cssd-login-username"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Username
            </label>
            <div className="relative">
              <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="cssd-login-username"
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  clearLoginError();
                }}
                placeholder={
                  SHOW_DEV_SEEDER_HINT
                    ? 'contoh: admin / cssd1 / igd1 / ibs1'
                    : 'Masukkan username petugas'
                }
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={60}
                disabled={isLoggingIn}
                required
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-[#1D6FD8] focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="cssd-login-password"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="cssd-login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearLoginError();
                }}
                placeholder="Masukkan password"
                autoComplete="current-password"
                maxLength={128}
                disabled={isLoggingIn}
                required
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-10 text-sm text-slate-900 focus:border-[#1D6FD8] focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={isLoggingIn}
                aria-label={
                  showPassword ? 'Sembunyikan password' : 'Lihat password'
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitDisabled}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2C69] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#153B8A] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            {isLoggingIn ? 'Memverifikasi...' : 'Masuk ke Sistem'}
          </button>

          {SHOW_DEV_SEEDER_HINT && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-700">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Mode Pengembangan — Akun Awal Seeder (Password:{' '}
                <code className="font-mono">password123</code>)
              </div>
              <div className="grid grid-cols-2 gap-1 font-mono text-[11px]">
                <span>• admin (Admin IT)</span>
                <span>• cssd1 (Petugas CSSD)</span>
                <span>• igd1 (Unit IGD)</span>
                <span>• ibs1 (Unit IBS/OK)</span>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};