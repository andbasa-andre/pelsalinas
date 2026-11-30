import {
  OperationNature,
  OperationGroup,
  OperationGroupTeamGoal,
  OperationRecord
} from './types';
import { INITIAL_OPERATION_NATURES } from './mock-data';
import { supabase } from './supabase';
import { storage } from './storage';

const OP_STORAGE_KEYS = {
  NATURES: 'sgp_pm_op_natures_v1',
  GROUPS: 'sgp_pm_op_groups_v1',
  GOALS: 'sgp_pm_op_goals_v1',
  RECORDS: 'sgp_pm_op_records_v1',
};

class OperationsStorageService {
  private isBrowser(): boolean {
    return typeof window !== 'undefined';
  }

  /** Equipes definidas no Módulo Escala */
  getEscalaTeams(): string[] {
    return storage.getTeams();
  }

  // ==========================================
  // NATUREZAS DE OPERAÇÕES
  // ==========================================
  getNatures(): OperationNature[] {
    if (!this.isBrowser()) return INITIAL_OPERATION_NATURES;
    const data = localStorage.getItem(OP_STORAGE_KEYS.NATURES);
    if (!data) {
      localStorage.setItem(OP_STORAGE_KEYS.NATURES, JSON.stringify(INITIAL_OPERATION_NATURES));
      return INITIAL_OPERATION_NATURES;
    }
    try {
      const parsed: OperationNature[] = JSON.parse(data);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_OPERATION_NATURES;
    } catch {
      return INITIAL_OPERATION_NATURES;
    }
  }

  saveNatures(natures: OperationNature[]): void {
    if (!this.isBrowser()) return;
    localStorage.setItem(OP_STORAGE_KEYS.NATURES, JSON.stringify(natures));
    if (supabase) {
      Promise.resolve(supabase.from('operacoes_naturezas').upsert(natures)).catch(console.error);
    }
  }

  addNature(codigo: string, descricao: string): { ok: boolean; error?: string; nature?: OperationNature } {
    const cleanCode = codigo.trim().toUpperCase();
    const cleanDesc = descricao.trim().toUpperCase();
    if (!cleanCode || !cleanDesc) {
      return { ok: false, error: 'Código e descrição são obrigatórios.' };
    }
    const list = this.getNatures();
    if (list.some(n => n.codigo === cleanCode)) {
      return { ok: false, error: `Já existe uma natureza com o código ${cleanCode}.` };
    }
    const newNature: OperationNature = {
      id: `nat-${cleanCode}-${Date.now()}`,
      codigo: cleanCode,
      descricao: cleanDesc,
      ativo: true,
      created_at: new Date().toISOString(),
    };
    list.push(newNature);
    this.saveNatures(list);
    return { ok: true, nature: newNature };
  }

  updateNature(id: string, codigo: string, descricao: string): { ok: boolean; error?: string } {
    const cleanCode = codigo.trim().toUpperCase();
    const cleanDesc = descricao.trim().toUpperCase();
    if (!cleanCode || !cleanDesc) {
      return { ok: false, error: 'Código e descrição são obrigatórios.' };
    }
    const list = this.getNatures();
    const idx = list.findIndex(n => n.id === id);
    if (idx === -1) return { ok: false, error: 'Natureza não encontrada.' };
    if (list.some(n => n.id !== id && n.codigo === cleanCode)) {
      return { ok: false, error: `Já existe outra natureza com o código ${cleanCode}.` };
    }

    const oldCode = list[idx].codigo;
    list[idx] = { ...list[idx], codigo: cleanCode, descricao: cleanDesc };
    this.saveNatures(list);

    if (oldCode !== cleanCode) {
      const groups = this.getGroups();
      let updatedGroups = false;
      groups.forEach(g => {
        if (g.natureza_codigos.includes(oldCode)) {
          g.natureza_codigos = g.natureza_codigos.map(c => (c === oldCode ? cleanCode : c));
          updatedGroups = true;
        }
      });
      if (updatedGroups) this.saveGroups(groups);

      const records = this.getRecords();
      let updatedRecords = false;
      records.forEach(r => {
        if (r.natureza_codigo === oldCode) {
          r.natureza_codigo = cleanCode;
          updatedRecords = true;
        }
      });
      if (updatedRecords) this.saveRecords(records);
    }

    return { ok: true };
  }

  deleteNature(id: string): boolean {
    const list = this.getNatures();
    const target = list.find(n => n.id === id);
    if (!target) return false;
    const filtered = list.filter(n => n.id !== id);
    this.saveNatures(filtered);

    const groups = this.getGroups();
    let updatedGroups = false;
    groups.forEach(g => {
      if (g.natureza_codigos.includes(target.codigo)) {
        g.natureza_codigos = g.natureza_codigos.filter(c => c !== target.codigo);
        updatedGroups = true;
      }
    });
    if (updatedGroups) this.saveGroups(groups);
    return true;
  }

  // ==========================================
  // GRUPOS DE OPERAÇÕES
  // ==========================================
  getGroups(): OperationGroup[] {
    if (!this.isBrowser()) return [];
    const data = localStorage.getItem(OP_STORAGE_KEYS.GROUPS);
    if (!data) return [];
    try {
      const parsed: OperationGroup[] = JSON.parse(data);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  saveGroups(groups: OperationGroup[]): void {
    if (!this.isBrowser()) return;
    localStorage.setItem(OP_STORAGE_KEYS.GROUPS, JSON.stringify(groups));
    if (supabase) {
      Promise.resolve(supabase.from('operacoes_grupos').upsert(groups)).catch(console.error);
    }
  }

  addGroup(
    nome: string,
    descricao?: string,
    cor?: string,
    naturezaCodigos: string[] = []
  ): { ok: boolean; error?: string; group?: OperationGroup } {
    const cleanName = nome.trim();
    if (!cleanName) return { ok: false, error: 'Nome do grupo é obrigatório.' };
    const groups = this.getGroups();
    if (groups.some(g => g.nome.toLowerCase() === cleanName.toLowerCase())) {
      return { ok: false, error: `Já existe um grupo chamado "${cleanName}".` };
    }
    const newGroup: OperationGroup = {
      id: `grp-${Date.now()}`,
      nome: cleanName,
      descricao: descricao?.trim() || '',
      cor: cor || 'emerald',
      natureza_codigos: Array.from(new Set(naturezaCodigos)),
      ativo: true,
      created_at: new Date().toISOString(),
    };
    groups.push(newGroup);
    this.saveGroups(groups);
    return { ok: true, group: newGroup };
  }

  updateGroup(
    id: string,
    updates: Partial<Pick<OperationGroup, 'nome' | 'descricao' | 'cor' | 'natureza_codigos' | 'ativo'>>
  ): { ok: boolean; error?: string } {
    const groups = this.getGroups();
    const idx = groups.findIndex(g => g.id === id);
    if (idx === -1) return { ok: false, error: 'Grupo não encontrado.' };
    if (updates.nome !== undefined) {
      const cleanName = updates.nome.trim();
      if (!cleanName) return { ok: false, error: 'Nome do grupo é obrigatório.' };
      if (groups.some(g => g.id !== id && g.nome.toLowerCase() === cleanName.toLowerCase())) {
        return { ok: false, error: `Já existe outro grupo chamado "${cleanName}".` };
      }
      updates.nome = cleanName;
    }
    groups[idx] = {
      ...groups[idx],
      ...updates,
      ...(updates.natureza_codigos ? { natureza_codigos: Array.from(new Set(updates.natureza_codigos)) } : {}),
    };
    this.saveGroups(groups);
    return { ok: true };
  }

  deleteGroup(id: string): boolean {
    const groups = this.getGroups();
    const filtered = groups.filter(g => g.id !== id);
    if (filtered.length === groups.length) return false;
    this.saveGroups(filtered);

    const goals = this.getGoals().filter(goal => goal.grupo_id !== id);
    this.saveGoals(goals);
    return true;
  }

  // ==========================================
  // METAS POR EQUIPE DENTRO DE CADA GRUPO
  // ==========================================
  getGoals(mes?: number, ano?: number): OperationGroupTeamGoal[] {
    if (!this.isBrowser()) return [];
    const data = localStorage.getItem(OP_STORAGE_KEYS.GOALS);
    if (!data) return [];
    try {
      const parsed: OperationGroupTeamGoal[] = JSON.parse(data);
      const list = Array.isArray(parsed) ? parsed : [];
      if (mes !== undefined && ano !== undefined) {
        return list.filter(g => g.mes === mes && g.ano === ano);
      }
      return list;
    } catch {
      return [];
    }
  }

  saveGoals(goals: OperationGroupTeamGoal[]): void {
    if (!this.isBrowser()) return;
    localStorage.setItem(OP_STORAGE_KEYS.GOALS, JSON.stringify(goals));
    if (supabase) {
      Promise.resolve(supabase.from('operacoes_metas_equipes').upsert(goals)).catch(console.error);
    }
  }

  setTeamGoal(grupoId: string, equipe: string, mes: number, ano: number, metaQuantidade: number): void {
    const all = this.getGoals();
    const cleanQty = Math.max(0, Math.floor(metaQuantidade || 0));
    const idx = all.findIndex(
      g => g.grupo_id === grupoId && g.equipe === equipe && g.mes === mes && g.ano === ano
    );
    if (idx >= 0) {
      all[idx] = {
        ...all[idx],
        meta_quantidade: cleanQty,
        updated_at: new Date().toISOString(),
      };
    } else {
      all.push({
        id: `goal-${grupoId}-${equipe}-${mes}-${ano}`,
        grupo_id: grupoId,
        equipe,
        mes,
        ano,
        meta_quantidade: cleanQty,
        updated_at: new Date().toISOString(),
      });
    }
    this.saveGoals(all);
  }

  copyGoalsFromPreviousMonth(mes: number, ano: number): number {
    const prevMes = mes === 1 ? 12 : mes - 1;
    const prevAno = mes === 1 ? ano - 1 : ano;
    const prevGoals = this.getGoals(prevMes, prevAno);
    if (prevGoals.length === 0) return 0;

    const all = this.getGoals();
    let copied = 0;
    prevGoals.forEach(pg => {
      if (pg.meta_quantidade <= 0) return;
      const existsIdx = all.findIndex(
        g => g.grupo_id === pg.grupo_id && g.equipe === pg.equipe && g.mes === mes && g.ano === ano
      );
      if (existsIdx === -1) {
        all.push({
          id: `goal-${pg.grupo_id}-${pg.equipe}-${mes}-${ano}`,
          grupo_id: pg.grupo_id,
          equipe: pg.equipe,
          mes,
          ano,
          meta_quantidade: pg.meta_quantidade,
          updated_at: new Date().toISOString(),
        });
        copied++;
      }
    });
    if (copied > 0) this.saveGoals(all);
    return copied;
  }

  // ==========================================
  // REGISTROS DE OPERAÇÕES REALIZADAS
  // ==========================================
  getRecords(mes?: number, ano?: number): OperationRecord[] {
    if (!this.isBrowser()) return [];
    const data = localStorage.getItem(OP_STORAGE_KEYS.RECORDS);
    if (!data) return [];
    try {
      const parsed: OperationRecord[] = JSON.parse(data);
      const list = Array.isArray(parsed) ? parsed : [];
      const filtered =
        mes !== undefined && ano !== undefined
          ? list.filter(r => r.mes === mes && r.ano === ano)
          : list;
      return filtered.sort((a, b) => b.data.localeCompare(a.data) || b.created_at.localeCompare(a.created_at));
    } catch {
      return [];
    }
  }

  saveRecords(records: OperationRecord[]): void {
    if (!this.isBrowser()) return;
    localStorage.setItem(OP_STORAGE_KEYS.RECORDS, JSON.stringify(records));
    if (supabase) {
      Promise.resolve(supabase.from('operacoes_realizadas').upsert(records)).catch(console.error);
    }
  }

  addRecord(record: Omit<OperationRecord, 'id' | 'mes' | 'ano' | 'created_at'>): OperationRecord {
    const [yStr, mStr] = record.data.split('-');
    const ano = Number(yStr) || new Date().getFullYear();
    const mes = Number(mStr) || new Date().getMonth() + 1;
    const all = this.getRecords();
    const newRec: OperationRecord = {
      ...record,
      id: `op-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      mes,
      ano,
      quantidade: Math.max(1, Math.floor(record.quantidade || 1)),
      created_at: new Date().toISOString(),
    };
    all.push(newRec);
    this.saveRecords(all);
    return newRec;
  }

  deleteRecord(id: string): boolean {
    const all = this.getRecords();
    const filtered = all.filter(r => r.id !== id);
    if (filtered.length === all.length) return false;
    this.saveRecords(filtered);
    return true;
  }
}

export const operationsStorage = new OperationsStorageService();
