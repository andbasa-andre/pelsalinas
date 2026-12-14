'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Shield, Lock, KeyRound, LogOut, AlertTriangle, Eye, EyeOff } from 'lucide-react';
import { UserProfile, SystemModuleKey } from '@/lib/types';
import { storage } from '@/lib/storage';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  getAuthenticatedUser,
  userHasModuleAccess,
  changeUserPassword,
  logout,
} from '@/lib/auth';

interface AuthGuardProps {
  requiredModule?: SystemModuleKey;
  children: React.ReactNode;
}

export const AuthGuard: React.FC<AuthGuardProps> = ({ requiredModule, children }) => {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);

  // Primeiro acesso: troca de senha obrigatória
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      if (isSupabaseConfigured()) {
        await storage.syncFromSupabase();
      }
      if (!active) return;
      const authUser = getAuthenticatedUser();
      if (!authUser) {
        router.replace('/login');
        return;
      }
      setUser(authUser);
      setChecking(false);
    };
    verify();
    return () => {
      active = false;
    };
  }, [router]);

  const handleFirstAccessPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (!newPassword.trim()) {
      setPwError('Informe a nova senha.');
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      setPwError('As senhas não conferem.');
      return;
    }
    if (!user) return;
    setPwSaving(true);
    const res = await changeUserPassword(user.id, newPassword);
    setPwSaving(false);
    if (!res.ok) {
      setPwError(res.error || 'Erro ao atualizar senha.');
      return;
    }
    setUser({ ...user, primeiro_acesso: false });
    setNewPassword('');
    setConfirmPassword('');
  };

  if (checking || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f4f7fb] dark:bg-[#070b13] space-y-3">
        <div className="w-9 h-9 rounded-full border-4 border-emerald-600 border-t-transparent animate-spin" />
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Verificando acesso...
        </p>
      </div>
    );
  }

  // Tela obrigatória de troca de senha no primeiro acesso
  if (user.primeiro_acesso) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f7fb] dark:bg-[#070b13] p-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Primeiro Acesso — Definir Nova Senha
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Olá, {user.nome_guerra}. Crie sua senha pessoal para continuar.
              </p>
            </div>
          </div>

          <form onSubmit={handleFirstAccessPasswordChange} className="p-6 space-y-4">
            {pwError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
                {pwError}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Nova Senha *
              </label>
              <div className="relative">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  placeholder="Digite sua nova senha"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(p => !p)}
                  title={showNewPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Confirmar Nova Senha *
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="Repita a nova senha"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(p => !p)}
                  title={showConfirmPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  logout();
                  router.replace('/login');
                }}
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sair</span>
              </button>
              <button
                type="submit"
                disabled={pwSaving}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm"
              >
                {pwSaving ? 'Salvando...' : 'Salvar Senha e Entrar'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Bloqueio caso o usuário não tenha permissão para o módulo atual
  if (requiredModule && !userHasModuleAccess(user, requiredModule)) {
    const fallbackHref = userHasModuleAccess(user, 'cartao_programa')
      ? '/cartao-programa'
      : userHasModuleAccess(user, 'operacoes')
      ? '/operacoes'
      : userHasModuleAccess(user, 'escala')
      ? '/'
      : null;

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f7fb] dark:bg-[#070b13] p-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 shadow-xl p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            Acesso Não Liberado a Este Módulo
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Seu perfil ({user.nome_guerra}) não possui permissão para acessar este módulo. Solicite liberação ao Administrador.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            {fallbackHref && (
              <Link
                href={fallbackHref}
                className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Ir para Meu Módulo</span>
              </Link>
            )}
            <button
              onClick={() => {
                logout();
                router.replace('/login');
              }}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Trocar Usuário</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
