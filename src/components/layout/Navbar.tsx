'use client';

import React from 'react';
import { Shield, Calendar, Smartphone, Users, Settings, Printer, UserCheck } from 'lucide-react';
import { UserProfile, UserRole } from '@/lib/types';
import { ThemeToggle } from './ThemeToggle';

interface NavbarProps {
  currentUser: UserProfile;
  availableUsers: UserProfile[];
  onSelectUser: (user: UserProfile) => void;
  activeTab: 'matriz' | 'minha_escala' | 'efetivo' | 'configuracoes' | 'impressao';
  onChangeTab: (tab: 'matriz' | 'minha_escala' | 'efetivo' | 'configuracoes' | 'impressao') => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  availableUsers,
  onSelectUser,
  activeTab,
  onChangeTab
}) => {
  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'administrador':
        return <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-800 dark:bg-red-950/80 dark:text-red-300 font-medium border border-red-200 dark:border-red-900">Administrador</span>;
      case 'adm_alertas':
        return <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 font-medium border border-amber-200 dark:border-amber-900">Adm Alertas</span>;
      case 'operacional':
      default:
        return <span className="text-xs px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-300 font-medium border border-sky-200 dark:border-sky-900">Operacional</span>;
    }
  };

  const isAdmin = currentUser.role === 'administrador';

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 no-print transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Logo & Sistema */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 dark:bg-sky-600 text-white flex items-center justify-center shadow-sm">
              <Shield className="w-5 h-5 text-sky-400 dark:text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-slate-900 dark:text-white tracking-tight text-base sm:text-lg">
                  SGP Salinas
                </span>
                <span className="text-xs px-1.5 py-0.2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded font-semibold border border-slate-200 dark:border-slate-700">
                  Módulo Escala
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
                Gestão e Controle Operacional do Pelotão
              </p>
            </div>
          </div>

          {/* Navegação Principal */}
          <nav className="hidden md:flex items-center space-x-1">
            <button
              onClick={() => onChangeTab('matriz')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'matriz'
                  ? 'bg-slate-900 text-white dark:bg-sky-600 dark:text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>Matriz Mensal</span>
            </button>

            <button
              onClick={() => onChangeTab('minha_escala')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'minha_escala'
                  ? 'bg-slate-900 text-white dark:bg-sky-600 dark:text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              <span>Na Palma da Mão</span>
            </button>

            {isAdmin && (
              <>
                <button
                  onClick={() => onChangeTab('efetivo')}
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === 'efetivo'
                      ? 'bg-slate-900 text-white dark:bg-sky-600 dark:text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>Efetivo (43 PMs)</span>
                </button>

                <button
                  onClick={() => onChangeTab('configuracoes')}
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === 'configuracoes'
                      ? 'bg-slate-900 text-white dark:bg-sky-600 dark:text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                  <span>Equipes & Legendas</span>
                </button>
              </>
            )}

            <button
              onClick={() => onChangeTab('impressao')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'impressao'
                  ? 'bg-slate-900 text-white dark:bg-sky-600 dark:text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Printer className="w-4 h-4" />
              <span>Impressão / PDF</span>
            </button>
          </nav>

          {/* Lado Direito: Seletor de Perfil / Nível de Acesso e Theme Toggle */}
          <div className="flex items-center space-x-2.5">
            {/* Seletor rápido de Perfil / Nível de Acesso (RBAC) */}
            <div className="flex items-center space-x-2 bg-slate-50 dark:bg-slate-800/80 p-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
              <UserCheck className="w-4 h-4 text-slate-500 dark:text-slate-400 hidden sm:inline" />
              <div className="flex flex-col text-left">
                <select
                  value={currentUser.id}
                  onChange={(e) => {
                    const u = availableUsers.find(x => x.id === e.target.value);
                    if (u) onSelectUser(u);
                  }}
                  className="bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer pr-1"
                >
                  {availableUsers.map((u) => (
                    <option key={u.id} value={u.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                      {u.nome_guerra} ({u.role})
                    </option>
                  ))}
                </select>
                <div className="mt-0.5">
                  {getRoleBadge(currentUser.role)}
                </div>
              </div>
            </div>

            <ThemeToggle />
          </div>

        </div>

        {/* Menu Mobile Tabs */}
        <div className="md:hidden flex items-center justify-around py-2 border-t border-slate-100 dark:border-slate-800 overflow-x-auto space-x-1">
          <button
            onClick={() => onChangeTab('matriz')}
            className={`flex items-center space-x-1 px-2.5 py-1.5 rounded text-xs font-medium whitespace-nowrap ${
              activeTab === 'matriz'
                ? 'bg-slate-900 text-white dark:bg-sky-600'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Matriz</span>
          </button>
          <button
            onClick={() => onChangeTab('minha_escala')}
            className={`flex items-center space-x-1 px-2.5 py-1.5 rounded text-xs font-medium whitespace-nowrap ${
              activeTab === 'minha_escala'
                ? 'bg-slate-900 text-white dark:bg-sky-600'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Minha Escala</span>
          </button>
          {isAdmin && (
            <>
              <button
                onClick={() => onChangeTab('efetivo')}
                className={`flex items-center space-x-1 px-2.5 py-1.5 rounded text-xs font-medium whitespace-nowrap ${
                  activeTab === 'efetivo'
                    ? 'bg-slate-900 text-white dark:bg-sky-600'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Efetivo</span>
              </button>
              <button
                onClick={() => onChangeTab('configuracoes')}
                className={`flex items-center space-x-1 px-2.5 py-1.5 rounded text-xs font-medium whitespace-nowrap ${
                  activeTab === 'configuracoes'
                    ? 'bg-slate-900 text-white dark:bg-sky-600'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Equipes</span>
              </button>
            </>
          )}
          <button
            onClick={() => onChangeTab('impressao')}
            className={`flex items-center space-x-1 px-2.5 py-1.5 rounded text-xs font-medium whitespace-nowrap ${
              activeTab === 'impressao'
                ? 'bg-slate-900 text-white dark:bg-sky-600'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir</span>
          </button>
        </div>

      </div>
    </header>
  );
};
