'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Shield, LogIn, Sun, Moon, Eye, EyeOff } from 'lucide-react';
import { loginWithNumeroPm, getAuthenticatedUser, userHasModuleAccess } from '@/lib/auth';
import { isSupabaseConfigured } from '@/lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const [numeroPm, setNumeroPm] = useState('');
  const [senha, setSenha] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem('sgp_theme');
    if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
      setIsDark(true);
    } else {
      document.documentElement.classList.remove('dark');
      setIsDark(false);
    }

    const existing = getAuthenticatedUser();
    if (existing) {
      if (userHasModuleAccess(existing, 'escala')) router.replace('/');
      else if (userHasModuleAccess(existing, 'cartao_programa')) router.replace('/cartao-programa');
      else if (userHasModuleAccess(existing, 'operacoes')) router.replace('/operacoes');
    }
  }, [router]);

  const toggleTheme = () => {
    if (isDark) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('sgp_theme', 'light');
      setIsDark(false);
    } else {
      document.documentElement.classList.add('dark');
      localStorage.setItem('sgp_theme', 'dark');
      setIsDark(true);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const res = await loginWithNumeroPm(numeroPm, senha);
    setLoading(false);

    if (!res.ok || !res.user) {
      setError(res.error || 'Falha na autenticação.');
      return;
    }

    const u = res.user;
    if (userHasModuleAccess(u, 'escala')) router.replace('/');
    else if (userHasModuleAccess(u, 'cartao_programa')) router.replace('/cartao-programa');
    else if (userHasModuleAccess(u, 'operacoes')) router.replace('/operacoes');
    else router.replace('/');
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#f4f7fb] dark:bg-[#070b13] text-slate-900 dark:text-slate-100 p-4 font-sans">
      <div className="absolute top-4 right-4">
        <button
          onClick={toggleTheme}
          className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold shadow-xs"
        >
          {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
          <span>{isDark ? 'Claro' : 'Escuro'}</span>
        </button>
      </div>

      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-6 py-6 bg-gradient-to-br from-slate-900 to-emerald-950 text-white flex items-center space-x-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-600/90 flex items-center justify-center shadow-md shrink-0">
            <Shield className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-lg font-extrabold tracking-tight">2º Pelotão Salinas</h1>
              {isSupabaseConfigured() && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-bold">
                  Online
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              11ª RPM - 2ª Cia PM Ind · Sistema de Gestão
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Acesso ao Sistema
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Entre utilizando seu Número de Polícia (Nº PM) e senha.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Número de Polícia (Nº PM) *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={numeroPm}
              onChange={e => setNumeroPm(e.target.value)}
              placeholder="Ex: 1578426 ou 157.842-6"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Senha *
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={senha}
                onChange={e => setSenha(e.target.value)}
                placeholder="Digite sua senha"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword(p => !p)}
                title={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center space-x-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold shadow-sm transition-colors"
          >
            <LogIn className="w-4 h-4" />
            <span>{loading ? 'Autenticando...' : 'Entrar no Sistema'}</span>
          </button>

          <p className="text-[11px] text-center text-slate-400 pt-1">
            No primeiro acesso, utilize a senha inicial definida pelo Administrador para cadastrar sua senha pessoal.
          </p>
        </form>
      </div>
    </div>
  );
}
