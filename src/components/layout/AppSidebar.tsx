'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Shield,
  Calendar,
  Target,
  ClipboardCheck,
  Users,
  Menu,
  X,
  Sun,
  Moon,
  LogOut,
} from 'lucide-react';
import { UserProfile, SystemModuleKey } from '@/lib/types';
import { userHasModuleAccess, logout } from '@/lib/auth';
import { isSupabaseConfigured } from '@/lib/supabase';

export type ActiveRouteKey = 'escala' | 'operacoes' | 'cartao_programa' | 'acessos';

interface AppSidebarProps {
  activeRoute: ActiveRouteKey;
  currentUser: UserProfile | null;
  isSyncing?: boolean;
  pageLabel: string;
  extraAction?: React.ReactNode;
}

const NAV_ITEMS: {
  key: ActiveRouteKey;
  moduleKey: SystemModuleKey;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'escala', moduleKey: 'escala', label: 'Escala Mensal', href: '/', icon: Calendar },
  { key: 'operacoes', moduleKey: 'operacoes', label: 'Operações', href: '/operacoes', icon: Target },
  {
    key: 'cartao_programa',
    moduleKey: 'cartao_programa',
    label: 'Cartão Programa',
    href: '/cartao-programa',
    icon: ClipboardCheck,
  },
  { key: 'acessos', moduleKey: 'acessos', label: 'Acessos', href: '/acessos', icon: Users },
];

export const AppSidebar: React.FC<AppSidebarProps> = ({
  activeRoute,
  currentUser,
  isSyncing = false,
  pageLabel,
  extraAction,
}) => {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem('sgp_theme');
    if (
      savedTheme === 'dark' ||
      (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)
    ) {
      document.documentElement.classList.add('dark');
      setIsDark(true);
    } else {
      document.documentElement.classList.remove('dark');
      setIsDark(false);
    }
  }, []);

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

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    router.replace('/login');
  };

  const visibleNavItems = NAV_ITEMS.filter(item =>
    userHasModuleAccess(currentUser, item.moduleKey)
  );

  return (
    <>
      {/* ===================================================================== */}
      {/* DESKTOP: MENU VERTICAL RETRÁTIL COM HOVER (lg+) */}
      {/* ===================================================================== */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 z-40 group w-16 hover:w-64 transition-all duration-200 ease-out bg-white/95 dark:bg-[#0c121e]/95 backdrop-blur-md border-r border-slate-200 dark:border-slate-800/90 flex-col justify-between overflow-hidden hover:shadow-2xl no-print">
        {/* Topo: Logo */}
        <div>
          <div className="h-16 px-3 flex items-center space-x-3 border-b border-slate-100 dark:border-slate-800/80">
            <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shadow-sm shrink-0">
              <Shield className="w-5 h-5 text-emerald-300" />
            </div>
            <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap overflow-hidden">
              <div className="font-extrabold text-sm text-slate-900 dark:text-white leading-tight">
                2º Pelotão Salinas
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5 mt-0.5">
                <span>11ª RPM - 2ª Cia PM Ind</span>
                {isSupabaseConfigured() && (
                  <span
                    title={isSyncing ? 'Sincronizando...' : 'Online no Supabase'}
                    className={`w-1.5 h-1.5 rounded-full inline-block ${
                      isSyncing ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'
                    }`}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Links de Módulos */}
          <nav className="p-2.5 space-y-1.5 mt-1">
            {visibleNavItems.map(item => {
              const Icon = item.icon;
              const active = activeRoute === item.key;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  title={item.label}
                  className={`flex items-center space-x-3 px-2.5 py-2.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>

          {/* Ação extra opcional (ex.: Minha Missão na Escala) */}
          {extraAction && (
            <div className="px-2.5 pt-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap">
              {extraAction}
            </div>
          )}
        </div>

        {/* Rodapé: Usuário, Tema e Sair */}
        <div className="p-2.5 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5">
          {currentUser && (
            <div className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-center space-x-3 overflow-hidden">
              <div className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-black flex items-center justify-center shrink-0">
                {currentUser.nome_guerra.slice(0, 2).toUpperCase()}
              </div>
              <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap overflow-hidden">
                <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                  {currentUser.nome_guerra}
                </div>
                <div className="text-[10px] font-mono text-slate-500">
                  PM: {currentUser.numero_pm}
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? 'Modo Claro' : 'Modo Escuro'}
            className="w-full flex items-center space-x-3 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {isDark ? (
              <Sun className="w-5 h-5 text-amber-400 shrink-0" />
            ) : (
              <Moon className="w-5 h-5 text-slate-600 shrink-0" />
            )}
            <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              {isDark ? 'Tema Claro' : 'Tema Escuro'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            title="Sair do sistema"
            className="w-full flex items-center space-x-3 px-2.5 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              Sair
            </span>
          </button>
        </div>
      </aside>

      {/* ===================================================================== */}
      {/* MOBILE: TOP BAR COM BOTÃO SANDUÍCHE (< lg) */}
      {/* ===================================================================== */}
      <header className="lg:hidden sticky top-0 z-40 bg-white/95 dark:bg-[#0c121e]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80 px-3 py-2.5 no-print">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menu"
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5">
                <span className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                  2º Pelotão Salinas
                </span>
                {isSupabaseConfigured() && (
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isSyncing ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'
                    }`}
                  />
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold truncate">
                {pageLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            {extraAction}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Alternar tema"
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* MOBILE: DRAWER LATERAL DO MENU SANDUÍCHE */}
      {/* ===================================================================== */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          {/* Backdrop */}
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />

          {/* Drawer */}
          <div className="relative z-10 w-72 max-w-[82vw] bg-white dark:bg-[#0c121e] h-full shadow-2xl border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between">
            <div>
              <div className="px-4 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center shadow-sm">
                    <Shield className="w-5 h-5 text-emerald-300" />
                  </div>
                  <div>
                    <div className="font-extrabold text-sm text-slate-900 dark:text-white">
                      2º Pelotão Salinas
                    </div>
                    <div className="text-[10px] text-slate-500">11ª RPM - 2ª Cia PM Ind</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Fechar menu"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {currentUser && (
                <div className="mx-3 mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {currentUser.nome_guerra}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                    PM: {currentUser.numero_pm} · {currentUser.role}
                  </div>
                </div>
              )}

              <nav className="p-3 space-y-1.5 mt-1">
                {visibleNavItems.map(item => {
                  const Icon = item.icon;
                  const active = activeRoute === item.key;
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                        active
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="p-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
                <span>{isDark ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro'}</span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800"
              >
                <LogOut className="w-4 h-4" />
                <span>Sair do Sistema</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
