import { UserProfile, UserRole, SystemModuleKey, EscalaMilitar } from './types';
import { supabase } from './supabase';
import { storage } from './storage';

const AUTH_SESSION_KEY = 'sgp_pm_auth_user_id_v1';

export const SYSTEM_MODULES: { key: SystemModuleKey; label: string; shortLabel: string }[] = [
  { key: 'escala', label: 'Escala Mensal', shortLabel: 'Escala' },
  { key: 'operacoes', label: 'Operações', shortLabel: 'Operações' },
  { key: 'cartao_programa', label: 'Cartão Programa', shortLabel: 'Cartão Prog.' },
  { key: 'sof', label: 'Painel SOF (CAD)', shortLabel: 'SOF' },
  { key: 'acessos', label: 'Gestão de Acessos', shortLabel: 'Acessos' },
];

export function normalizeNumeroPm(val: string | undefined): string {
  if (!val) return '';
  return val.replace(/[^0-9a-zA-Z]/g, '').toUpperCase();
}

export async function hashPassword(plain: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(plain);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return plain;
}

export function userHasModuleAccess(user: UserProfile | null | undefined, mod: SystemModuleKey): boolean {
  if (!user || !user.ativo) return false;
  if (user.role === 'administrador') return true;
  const list = Array.isArray(user.modulos_permitidos) ? user.modulos_permitidos : [];
  return list.includes(mod);
}

export function getAuthenticatedUserId(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(AUTH_SESSION_KEY);
}

export function getAuthenticatedUser(): UserProfile | null {
  const id = getAuthenticatedUserId();
  if (!id) return null;
  const users = storage.getUsers();
  const found = users.find(u => u.id === id && u.ativo);
  return found || null;
}

export function setAuthenticatedSession(userId: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(AUTH_SESSION_KEY, userId);
  storage.setCurrentUser(userId);
}

export function logout(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(AUTH_SESSION_KEY);
}

export async function loginWithNumeroPm(
  numeroPmInput: string,
  senhaInput: string
): Promise<{ ok: boolean; error?: string; user?: UserProfile }> {
  const cleanPm = normalizeNumeroPm(numeroPmInput);
  const cleanPass = senhaInput.trim();
  if (!cleanPm || !cleanPass) {
    return { ok: false, error: 'Informe o Número de Polícia e a senha.' };
  }

  await storage.syncFromSupabase(true);
  const users = storage.getUsers();
  const found = users.find(u => normalizeNumeroPm(u.numero_pm) === cleanPm);

  if (!found) {
    return { ok: false, error: 'Número de Polícia não encontrado ou sem acesso cadastrado.' };
  }
  if (!found.ativo) {
    return { ok: false, error: 'Este acesso está desativado. Procure o Administrador.' };
  }

  const inputHash = await hashPassword(cleanPass);
  const expectedHash = found.password_hash || (await hashPassword(cleanPm));

  if (inputHash !== expectedHash && cleanPass !== found.password_hash) {
    return { ok: false, error: 'Senha incorreta.' };
  }

  setAuthenticatedSession(found.id);
  return { ok: true, user: found };
}

export async function changeUserPassword(
  userId: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanPass = newPassword.trim();
  if (!cleanPass) {
    return { ok: false, error: 'Informe a nova senha.' };
  }
  const users = [...storage.getUsers()];
  const idx = users.findIndex(u => u.id === userId);
  if (idx === -1) return { ok: false, error: 'Usuário não encontrado.' };

  const newHash = await hashPassword(cleanPass);
  users[idx] = {
    ...users[idx],
    password_hash: newHash,
    primeiro_acesso: false,
  };
  storage.saveUsers(users);

  if (supabase) {
    const { error } = await supabase
      .from('perfis_usuarios')
      .update({ password_hash: newHash, primeiro_acesso: false })
      .eq('id', userId);
    if (error) {
      return { ok: false, error: 'Erro ao salvar nova senha no Supabase.' };
    }
  }
  return { ok: true };
}

async function buildUserProfileFromMilitar(
  militar: EscalaMilitar,
  role: UserRole,
  modulos: SystemModuleKey[],
  rawPass: string,
  idSuffix = ''
): Promise<UserProfile> {
  const cleanPm = normalizeNumeroPm(militar.numero_pm);
  const passHash = await hashPassword(rawPass);

  return {
    id: `usr-${cleanPm}-${Date.now()}${idSuffix}`,
    numero_pm: militar.numero_pm,
    nome_completo: `${militar.graduacao} ${militar.nome_guerra}`,
    nome_guerra: `${militar.graduacao} ${militar.nome_guerra}`,
    graduacao: militar.graduacao,
    whatsapp: militar.telefone || '',
    password_hash: passHash,
    primeiro_acesso: true,
    modulos_permitidos: role === 'administrador'
      ? ['escala', 'operacoes', 'cartao_programa', 'sof', 'acessos']
      : modulos,
    role,
    equipe_padrao: militar.equipe_padrao || '',
    ativo: true,
    created_at: new Date().toISOString(),
  };
}

export async function createUserFromMilitar(
  militar: EscalaMilitar,
  role: UserRole,
  modulos: SystemModuleKey[],
  initialPassword?: string
): Promise<{ ok: boolean; error?: string; user?: UserProfile }> {
  const users = [...storage.getUsers()];
  const cleanPm = normalizeNumeroPm(militar.numero_pm);

  if (users.some(u => normalizeNumeroPm(u.numero_pm) === cleanPm)) {
    return { ok: false, error: `O militar ${militar.graduacao} ${militar.nome_guerra} já possui acesso cadastrado.` };
  }

  const rawPass = initialPassword?.trim() || cleanPm;
  const newUser = await buildUserProfileFromMilitar(militar, role, modulos, rawPass);

  users.push(newUser);
  storage.saveUsers(users);

  if (supabase) {
    const { error } = await supabase.from('perfis_usuarios').upsert([newUser]);
    if (error) {
      return { ok: false, error: `Erro ao gravar no Supabase: ${error.message}` };
    }
  }

  return { ok: true, user: newUser };
}

export async function createUsersBatchFromMilitares(
  militaresList: EscalaMilitar[],
  role: UserRole = 'operacional',
  modulos: SystemModuleKey[] = ['cartao_programa']
): Promise<{ ok: boolean; createdCount: number; skippedCount: number; error?: string }> {
  const users = [...storage.getUsers()];
  const existingPms = new Set(users.map(u => normalizeNumeroPm(u.numero_pm)));
  const newUsers: UserProfile[] = [];
  let skippedCount = 0;

  for (let idx = 0; idx < militaresList.length; idx++) {
    const militar = militaresList[idx];
    const cleanPm = normalizeNumeroPm(militar.numero_pm);
    if (!cleanPm || existingPms.has(cleanPm)) {
      skippedCount++;
      continue;
    }
    existingPms.add(cleanPm);
    const newUser = await buildUserProfileFromMilitar(militar, role, modulos, cleanPm, `-${idx}`);
    newUsers.push(newUser);
  }

  if (newUsers.length === 0) {
    return { ok: true, createdCount: 0, skippedCount };
  }

  storage.saveUsers([...users, ...newUsers]);

  if (supabase) {
    const { error } = await supabase.from('perfis_usuarios').upsert(newUsers);
    if (error) {
      return {
        ok: false,
        createdCount: 0,
        skippedCount,
        error: `Erro ao gravar no Supabase: ${error.message}`,
      };
    }
  }

  return { ok: true, createdCount: newUsers.length, skippedCount };
}

export async function updateUserAccess(
  userId: string,
  updates: Partial<Pick<UserProfile, 'role' | 'modulos_permitidos' | 'ativo' | 'equipe_padrao'>>
): Promise<boolean> {
  const users = [...storage.getUsers()];
  const idx = users.findIndex(u => u.id === userId);
  if (idx === -1) return false;

  users[idx] = { ...users[idx], ...updates };
  storage.saveUsers(users);

  if (supabase) {
    await supabase.from('perfis_usuarios').update(updates).eq('id', userId);
  }
  return true;
}

export async function resetUserPassword(userId: string, tempPassword: string): Promise<boolean> {
  const users = [...storage.getUsers()];
  const idx = users.findIndex(u => u.id === userId);
  if (idx === -1) return false;

  const newHash = await hashPassword(tempPassword);
  users[idx] = { ...users[idx], password_hash: newHash, primeiro_acesso: true };
  storage.saveUsers(users);

  if (supabase) {
    await supabase
      .from('perfis_usuarios')
      .update({ password_hash: newHash, primeiro_acesso: true })
      .eq('id', userId);
  }
  return true;
}

export async function deleteUserAccess(userId: string): Promise<boolean> {
  const users = storage.getUsers();
  const filtered = users.filter(u => u.id !== userId);
  if (filtered.length === users.length) return false;
  storage.saveUsers(filtered);

  if (supabase) {
    await supabase.from('perfis_usuarios').delete().eq('id', userId);
  }
  return true;
}
