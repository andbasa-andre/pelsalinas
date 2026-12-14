'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  UserPlus,
  Search,
  KeyRound,
  Trash2,
  CheckCircle2,
  X,
  Lock,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { storage } from '@/lib/storage';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  SYSTEM_MODULES,
  normalizeNumeroPm,
  getAuthenticatedUser,
  createUserFromMilitar,
  createUsersBatchFromMilitares,
  updateUserAccess,
  resetUserPassword,
  deleteUserAccess,
} from '@/lib/auth';
import { UserProfile, UserRole, SystemModuleKey, EscalaMilitar } from '@/lib/types';

export default function AcessosPage() {
  const [mounted, setMounted] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [militares, setMilitares] = useState<EscalaMilitar[]>([]);
  const [notification, setNotification] = useState<string | null>(null);

  const [userSearch, setUserSearch] = useState('');
  const [militarSearch, setMilitarSearch] = useState('');

  // Modal: Criar Acesso a partir da pré-lista da Escala
  const [selectedMilitarToCreate, setSelectedMilitarToCreate] = useState<EscalaMilitar | null>(null);
  const [createRole, setCreateRole] = useState<UserRole>('operacional');
  const [createModules, setCreateModules] = useState<SystemModuleKey[]>(['cartao_programa']);
  const [createInitialPassword, setCreateInitialPassword] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Seleção em lote na pré-lista da Escala
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [isBatchCreating, setIsBatchCreating] = useState(false);

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3200);
  };

  const loadData = () => {
    setUsers(storage.getUsers());
    setMilitares(storage.getMilitares().filter(m => m.ativo));
    setCurrentUser(getAuthenticatedUser());
  };

  useEffect(() => {
    setMounted(true);
    loadData();
    if (isSupabaseConfigured()) {
      setIsSyncing(true);
      storage.syncFromSupabase().then(() => {
        loadData();
        setIsSyncing(false);
      });
    }
  }, []);

  const registeredPmSet = useMemo(() => {
    return new Set(users.map(u => normalizeNumeroPm(u.numero_pm)));
  }, [users]);

  const availableMilitares = useMemo(() => {
    const q = militarSearch.trim().toLowerCase();
    return militares.filter(m => {
      if (registeredPmSet.has(normalizeNumeroPm(m.numero_pm))) return false;
      if (!q) return true;
      return (
        m.nome_guerra.toLowerCase().includes(q) ||
        m.graduacao.toLowerCase().includes(q) ||
        m.numero_pm.toLowerCase().includes(q)
      );
    });
  }, [militares, registeredPmSet, militarSearch]);

  const selectedVisibleCount = useMemo(() => {
    return availableMilitares.filter(m => selectedBatchIds.includes(m.id)).length;
  }, [availableMilitares, selectedBatchIds]);

  const allVisibleSelected = availableMilitares.length > 0 && selectedVisibleCount === availableMilitares.length;

  const selectedMilitaresToCreate = useMemo(() => {
    return militares.filter(
      m => selectedBatchIds.includes(m.id) && !registeredPmSet.has(normalizeNumeroPm(m.numero_pm))
    );
  }, [militares, selectedBatchIds, registeredPmSet]);

  const selectedToCreateCount = selectedMilitaresToCreate.length;

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      u =>
        u.nome_guerra.toLowerCase().includes(q) ||
        u.numero_pm.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const openCreateModalForMilitar = (m: EscalaMilitar) => {
    setSelectedMilitarToCreate(m);
    setCreateRole('operacional');
    setCreateModules(['cartao_programa']);
    setCreateInitialPassword(normalizeNumeroPm(m.numero_pm));
    setCreateError(null);
  };

  const handleToggleCreateModule = (mod: SystemModuleKey) => {
    setCreateModules(prev =>
      prev.includes(mod) ? prev.filter(x => x !== mod) : [...prev, mod]
    );
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMilitarToCreate) return;
    setCreateError(null);
    setIsCreating(true);
    const res = await createUserFromMilitar(
      selectedMilitarToCreate,
      createRole,
      createModules,
      createInitialPassword
    );
    setIsCreating(false);
    if (!res.ok) {
      setCreateError(res.error || 'Erro ao criar acesso.');
      return;
    }
    showToast(`Acesso criado para ${selectedMilitarToCreate.graduacao} ${selectedMilitarToCreate.nome_guerra}!`);
    setSelectedMilitarToCreate(null);
    setSelectedBatchIds(prev => prev.filter(id => id !== selectedMilitarToCreate.id));
    loadData();
  };

  const toggleSelectMilitar = (id: string) => {
    setSelectedBatchIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllVisible = () => {
    const visibleIds = availableMilitares.map(m => m.id);
    if (allVisibleSelected) {
      setSelectedBatchIds(prev => prev.filter(id => !visibleIds.includes(id)));
    } else {
      setSelectedBatchIds(prev => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleBatchCreateAccess = async () => {
    if (selectedMilitaresToCreate.length === 0 || isBatchCreating) return;
    setIsBatchCreating(true);
    const res = await createUsersBatchFromMilitares(
      selectedMilitaresToCreate,
      'operacional',
      ['cartao_programa']
    );
    setIsBatchCreating(false);

    if (!res.ok) {
      showToast(res.error || 'Erro ao criar acessos em lote.');
      return;
    }

    setSelectedBatchIds([]);
    loadData();
    showToast(
      `${res.createdCount} acesso${res.createdCount === 1 ? '' : 's'} criado${res.createdCount === 1 ? '' : 's'} com senha inicial (Nº PM). Selecione os módulos na lista ao lado.`
    );
  };

  const handleToggleUserModule = async (u: UserProfile, mod: SystemModuleKey) => {
    if (u.role === 'administrador') {
      showToast('Administradores têm acesso total a todos os módulos.');
      return;
    }
    const currentMods = Array.isArray(u.modulos_permitidos) ? u.modulos_permitidos : [];
    const nextMods = currentMods.includes(mod)
      ? currentMods.filter(x => x !== mod)
      : [...currentMods, mod];
    await updateUserAccess(u.id, { modulos_permitidos: nextMods });
    loadData();
    showToast(`Permissões de ${u.nome_guerra} atualizadas no Supabase.`);
  };

  const handleChangeUserRole = async (u: UserProfile, newRole: UserRole) => {
    let nextMods: SystemModuleKey[] = u.modulos_permitidos || ['cartao_programa'];
    if (newRole === 'administrador') {
      nextMods = ['escala', 'operacoes', 'cartao_programa', 'sof', 'acessos'];
    } else if (newRole === 'sof') {
      const base: SystemModuleKey[] = [...(u.modulos_permitidos || []), 'sof', 'cartao_programa'];
      nextMods = Array.from(new Set<SystemModuleKey>(base));
    }

    await updateUserAccess(u.id, { role: newRole, modulos_permitidos: nextMods });
    loadData();
    showToast(`Perfil de ${u.nome_guerra} atualizado.`);
  };

  const handleToggleUserActive = async (u: UserProfile) => {
    if (currentUser && u.id === currentUser.id) {
      showToast('Você não pode desativar o seu próprio acesso.');
      return;
    }
    await updateUserAccess(u.id, { ativo: !u.ativo });
    loadData();
    showToast(u.ativo ? `Acesso de ${u.nome_guerra} bloqueado.` : `Acesso de ${u.nome_guerra} reativado.`);
  };

  const handleResetPassword = async (u: UserProfile) => {
    const tempPass = normalizeNumeroPm(u.numero_pm);
    if (!confirm(`Resetar a senha de ${u.nome_guerra} para o Nº PM (${tempPass})? Ele será obrigado a trocar no próximo login.`)) {
      return;
    }
    await resetUserPassword(u.id, tempPass);
    loadData();
    showToast(`Senha resetada para ${tempPass} (primeiro acesso ativado).`);
  };

  const handleDeleteUser = async (u: UserProfile) => {
    if (currentUser && u.id === currentUser.id) {
      showToast('Você não pode excluir o seu próprio usuário.');
      return;
    }
    if (!confirm(`Excluir o acesso de ${u.nome_guerra} (${u.numero_pm})?`)) return;
    await deleteUserAccess(u.id);
    loadData();
    showToast('Acesso removido.');
  };

  if (!mounted) return null;

  return (
    <AuthGuard requiredModule="acessos">
      <div className="min-h-screen lg:pl-16 bg-[#f4f7fb] dark:bg-[#070b13] text-slate-900 dark:text-slate-100 transition-colors pb-16 font-sans">
        {notification && (
          <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white dark:bg-sky-600 px-4 py-2.5 rounded-xl shadow-2xl flex items-center space-x-2 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-white" />
            <span>{notification}</span>
          </div>
        )}

        <AppSidebar
          activeRoute="acessos"
          currentUser={currentUser}
          isSyncing={isSyncing}
          pageLabel="Gestão de Acessos"
        />

        <main className="max-w-[1700px] mx-auto px-3 sm:px-6 py-5 space-y-5">
          <div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Gestão de Acessos &amp; Permissões
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Cadastre acessos a partir do efetivo da escala e defina exatamente quais módulos cada militar pode acessar
            </p>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* COLUNA ESQUERDA (8 cols): USUÁRIOS COM ACESSO E PERMISSÕES POR MÓDULO */}
            <section className="xl:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Usuários com Acesso ({users.length})
                </h2>
                <div className="flex items-center space-x-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 min-w-[220px]">
                  <Search className="w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={e => setUserSearch(e.target.value)}
                    placeholder="Buscar usuário ou Nº PM..."
                    className="bg-transparent text-xs w-full focus:outline-none"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/50 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                      <th className="py-2.5 px-4">Militar / Nº PM</th>
                      <th className="py-2.5 px-4">Perfil</th>
                      <th className="py-2.5 px-4">Módulos Permitidos</th>
                      <th className="py-2.5 px-4 text-center">Status</th>
                      <th className="py-2.5 px-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredUsers.map(u => {
                      const isAdmin = u.role === 'administrador';
                      return (
                        <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                          <td className="py-3 px-4">
                            <div className="font-extrabold text-slate-900 dark:text-white">
                              {u.nome_guerra}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 flex items-center gap-2 mt-0.5">
                              <span>PM: {u.numero_pm}</span>
                              {u.primeiro_acesso && (
                                <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-sans text-[10px] font-bold">
                                  1º Acesso
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <select
                              value={u.role}
                              disabled={currentUser?.id === u.id}
                              onChange={e => handleChangeUserRole(u, e.target.value as UserRole)}
                              className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold disabled:opacity-70"
                            >
                              <option value="operacional">Operacional</option>
                              <option value="sof">SOF</option>
                              <option value="adm_alertas">Adm Alertas</option>
                              <option value="administrador">Administrador</option>
                            </select>
                          </td>

                          <td className="py-3 px-4">
                            <div className="flex flex-wrap gap-1.5">
                              {SYSTEM_MODULES.map(mod => {
                                const hasAccess = isAdmin || (u.modulos_permitidos || []).includes(mod.key);
                                return (
                                  <button
                                    key={mod.key}
                                    type="button"
                                    disabled={isAdmin}
                                    onClick={() => handleToggleUserModule(u, mod.key)}
                                    title={isAdmin ? 'Admin possui acesso total' : `Alternar acesso a ${mod.label}`}
                                    className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                      hasAccess
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : 'bg-slate-50 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700 hover:text-slate-700 dark:hover:text-slate-200'
                                    } ${isAdmin ? 'opacity-80 cursor-default' : 'cursor-pointer'}`}
                                  >
                                    {mod.shortLabel}
                                  </button>
                                );
                              })}
                            </div>
                          </td>

                          <td className="py-3 px-4 text-center">
                            <button
                              onClick={() => handleToggleUserActive(u)}
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                u.ativo
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800'
                                  : 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-800'
                              }`}
                            >
                              {u.ativo ? 'Ativo' : 'Bloqueado'}
                            </button>
                          </td>

                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                            <button
                              onClick={() => handleResetPassword(u)}
                              title="Resetar senha para o Nº PM (obrigará troca no próximo login)"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                            </button>
                            {currentUser?.id !== u.id && (
                              <button
                                onClick={() => handleDeleteUser(u)}
                                title="Excluir acesso"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* COLUNA DIREITA (4 cols): PRÉ-LISTA DE MILITARES DA ESCALA */}
            <section className="xl:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col">
              <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 space-y-2.5">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Pré-lista da Escala ({availableMilitares.length} disponíveis)
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Militares do módulo Escala que ainda não possuem acesso
                  </p>
                </div>

                <div className="flex items-center space-x-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                  <Search className="w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={militarSearch}
                    onChange={e => setMilitarSearch(e.target.value)}
                    placeholder="Buscar militar por nome ou Nº PM..."
                    className="bg-transparent text-xs w-full focus:outline-none"
                  />
                </div>

                {availableMilitares.length > 0 && (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center space-x-2 cursor-pointer select-none text-xs font-bold text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAllVisible}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />
                      <span>Selecionar todos</span>
                      {selectedToCreateCount > 0 && (
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          ({selectedToCreateCount})
                        </span>
                      )}
                    </label>

                    <button
                      type="button"
                      disabled={selectedToCreateCount === 0 || isBatchCreating}
                      onClick={handleBatchCreateAccess}
                      className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-[11px] font-bold shrink-0 transition-colors"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>
                        {isBatchCreating
                          ? 'Criando...'
                          : `Criar Acesso (${selectedToCreateCount})`}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[600px] overflow-y-auto">
                {availableMilitares.map(m => {
                  const isChecked = selectedBatchIds.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      className={`px-4 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                        isChecked
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <label className="flex items-center space-x-2.5 min-w-0 flex-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectMilitar(m.id)}
                          className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                            {m.graduacao} {m.nome_guerra}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            PM: {m.numero_pm} {m.equipe_padrao ? `· ${m.equipe_padrao}` : ''}
                          </div>
                        </div>
                      </label>
                      <button
                        onClick={() => openCreateModalForMilitar(m)}
                        className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shrink-0"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Criar Acesso</span>
                      </button>
                    </div>
                  );
                })}
                {availableMilitares.length === 0 && (
                  <div className="p-8 text-center text-xs text-slate-400">
                    Todos os militares encontrados já possuem acesso cadastrado.
                  </div>
                )}
              </div>
            </section>
          </div>
        </main>

        {/* MODAL: CRIAR ACESSO PARA MILITAR DA ESCALA */}
        {selectedMilitarToCreate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Criar Acesso ao Sistema
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {selectedMilitarToCreate.graduacao} {selectedMilitarToCreate.nome_guerra} · PM {selectedMilitarToCreate.numero_pm}
                  </p>
                </div>
                <button onClick={() => setSelectedMilitarToCreate(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateUser} className="p-5 space-y-4">
                {createError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
                    {createError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Perfil do Usuário
                  </label>
                  <select
                    value={createRole}
                    onChange={e => {
                      const r = e.target.value as UserRole;
                      setCreateRole(r);
                      if (r === 'administrador') {
                        setCreateModules(['escala', 'operacoes', 'cartao_programa', 'sof', 'acessos']);
                      } else if (r === 'sof') {
                        setCreateModules(['cartao_programa', 'sof', 'operacoes']);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  >
                    <option value="operacional">Operacional</option>
                    <option value="sof">SOF (Sala de Operações)</option>
                    <option value="adm_alertas">Adm Alertas</option>
                    <option value="administrador">Administrador</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Módulos que o militar terá acesso *
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {SYSTEM_MODULES.map(mod => {
                      const checked = createRole === 'administrador' || createModules.includes(mod.key);
                      return (
                        <button
                          key={mod.key}
                          type="button"
                          disabled={createRole === 'administrador'}
                          onClick={() => handleToggleCreateModule(mod.key)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                            checked
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {mod.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Senha Inicial (Provisória) *
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={createInitialPassword}
                      onChange={e => setCreateInitialPassword(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5" />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Por padrão é o Nº PM sem pontuação. O militar será obrigado a trocar no primeiro acesso.
                  </p>
                </div>

                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedMilitarToCreate(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isCreating}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold"
                  >
                    {isCreating ? 'Criando...' : 'Criar Acesso'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AuthGuard>
  );
}
