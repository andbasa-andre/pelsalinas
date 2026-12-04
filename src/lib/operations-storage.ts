import {
  OperationNature,
  OperationGroup,
  OperationGroupTeamGoal,
  OperationRecord,
  OperationScheduleItem,
  OperationScheduleStatus
} from './types';
import { INITIAL_OPERATION_NATURES } from './mock-data';
import { supabase } from './supabase';
import { storage } from './storage';

const OP_STORAGE_KEYS = {
  NATURES: 'sgp_pm_op_natures_v1',
  GROUPS: 'sgp_pm_op_groups_v1',
  GOALS: 'sgp_pm_op_goals_v1',
  RECORDS: 'sgp_pm_op_records_v1',
  SCHEDULES: 'sgp_pm_op_schedules_v1',
};

class OperationsStorageService {
  private naturesCache: OperationNature[] | null = null;
  private groupsCache: OperationGroup[] | null = null;
  private goalsCache: OperationGroupTeamGoal[] | null = null;
  private recordsCache: OperationRecord[] | null = null;
  private schedulesCache: OperationScheduleItem[] | null = null;
  private syncPromise: Promise<void> | null = null;

  private isBrowser(): boolean {
    return typeof window !== 'undefined';
  }

  /** Sincroniza todos os dados do módulo de operações diretamente do Supabase */
  async syncFromSupabase(force = false): Promise<void> {
    const client = supabase;
    if (!client) return;
    if (this.syncPromise && !force) return this.syncPromise;

    const run = async () => {
      try {
        await storage.syncFromSupabase(force);

        const [natRes, grpRes, goalRes, recRes, schRes] = await Promise.all([
          client.from('operacoes_naturezas').select('*').order('codigo', { ascending: true }),
          client.from('operacoes_grupos').select('*').order('created_at', { ascending: true }),
          client.from('operacoes_metas_equipes').select('*'),
          client.from('operacoes_realizadas').select('*').order('data', { ascending: false }),
          client.from('operacoes_cronograma').select('*').order('data', { ascending: true }),
        ]);

        if (!natRes.error && natRes.data) {
          if (natRes.data.length === 0) {
            await client.from('operacoes_naturezas').upsert(INITIAL_OPERATION_NATURES);
            this.naturesCache = INITIAL_OPERATION_NATURES;
          } else {
            this.naturesCache = natRes.data as OperationNature[];
          }
        }

        if (!grpRes.error && grpRes.data) {
          this.groupsCache = (grpRes.data as OperationGroup[]).map(g => ({
            ...g,
            natureza_codigos: Array.isArray(g.natureza_codigos) ? g.natureza_codigos : [],
          }));
        }

        if (!goalRes.error && goalRes.data) {
          this.goalsCache = goalRes.data as OperationGroupTeamGoal[];
        }

        if (!recRes.error && recRes.data) {
          this.recordsCache = recRes.data as OperationRecord[];
        }

        if (!schRes.error && schRes.data) {
          this.schedulesCache = schRes.data as OperationScheduleItem[];
        }
      } catch (err) {
        console.error('Erro ao sincronizar operações com Supabase:', err);
      } finally {
        this.syncPromise = null;
      }
    };

    this.syncPromise = run();
    return this.syncPromise;
  }

  /** Equipes definidas no Módulo Escala */
  getEscalaTeams(): string[] {
    return storage.getTeams();
  }

  // ==========================================
  // NATUREZAS DE OPERAÇÕES
  // ==========================================
  getNatures(): OperationNature[] {
    if (supabase && this.naturesCache) {
      return this.naturesCache;
    }
    if (!this.isBrowser()) return INITIAL_OPERATION_NATURES;
    if (supabase) return this.naturesCache || INITIAL_OPERATION_NATURES;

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
    this.naturesCache = natures;
    if (!this.isBrowser()) return;
    if (supabase) {
      Promise.resolve(supabase.from('operacoes_naturezas').upsert(natures)).catch(console.error);
    } else {
      localStorage.setItem(OP_STORAGE_KEYS.NATURES, JSON.stringify(natures));
    }
  }

  addNature(codigo: string, descricao: string): { ok: boolean; error?: string; nature?: OperationNature } {
    const cleanCode = codigo.trim().toUpperCase();
    const cleanDesc = descricao.trim().toUpperCase();
    if (!cleanCode || !cleanDesc) {
      return { ok: false, error: 'Código e descrição são obrigatórios.' };
    }
    const list = [...this.getNatures()];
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
    const list = [...this.getNatures()];
    const idx = list.findIndex(n => n.id === id);
    if (idx === -1) return { ok: false, error: 'Natureza não encontrada.' };
    if (list.some(n => n.id !== id && n.codigo === cleanCode)) {
      return { ok: false, error: `Já existe outra natureza com o código ${cleanCode}.` };
    }

    const oldCode = list[idx].codigo;
    list[idx] = { ...list[idx], codigo: cleanCode, descricao: cleanDesc };
    this.saveNatures(list);

    if (oldCode !== cleanCode) {
      const groups = [...this.getGroups()];
      let updatedGroups = false;
      groups.forEach(g => {
        if (g.natureza_codigos.includes(oldCode)) {
          g.natureza_codigos = g.natureza_codigos.map(c => (c === oldCode ? cleanCode : c));
          updatedGroups = true;
        }
      });
      if (updatedGroups) this.saveGroups(groups);

      const records = [...this.getRecords()];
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
    this.naturesCache = filtered;

    if (supabase) {
      Promise.resolve(supabase.from('operacoes_naturezas').delete().eq('id', id)).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(OP_STORAGE_KEYS.NATURES, JSON.stringify(filtered));
    }

    const groups = [...this.getGroups()];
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
    if (supabase) return this.groupsCache || [];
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
    this.groupsCache = groups;
    if (!this.isBrowser()) return;
    if (supabase) {
      Promise.resolve(supabase.from('operacoes_grupos').upsert(groups)).catch(console.error);
    } else {
      localStorage.setItem(OP_STORAGE_KEYS.GROUPS, JSON.stringify(groups));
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
    const groups = [...this.getGroups()];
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
    const groups = [...this.getGroups()];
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
    this.groupsCache = filtered;

    const goals = this.getGoals().filter(goal => goal.grupo_id !== id);
    this.goalsCache = goals;

    if (supabase) {
      Promise.resolve(supabase.from('operacoes_grupos').delete().eq('id', id)).catch(console.error);
      Promise.resolve(supabase.from('operacoes_metas_equipes').delete().eq('grupo_id', id)).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(OP_STORAGE_KEYS.GROUPS, JSON.stringify(filtered));
      localStorage.setItem(OP_STORAGE_KEYS.GOALS, JSON.stringify(goals));
    }
    return true;
  }

  // ==========================================
  // METAS POR EQUIPE DENTRO DE CADA GRUPO
  // ==========================================
  getGoals(mes?: number, ano?: number): OperationGroupTeamGoal[] {
    let list: OperationGroupTeamGoal[] = [];
    if (supabase) {
      list = this.goalsCache || [];
    } else if (this.isBrowser()) {
      const data = localStorage.getItem(OP_STORAGE_KEYS.GOALS);
      if (data) {
        try {
          const parsed = JSON.parse(data);
          list = Array.isArray(parsed) ? parsed : [];
        } catch {
          list = [];
        }
      }
    }
    if (mes !== undefined && ano !== undefined) {
      return list.filter(g => g.mes === mes && g.ano === ano);
    }
    return list;
  }

  saveGoals(goals: OperationGroupTeamGoal[]): void {
    this.goalsCache = goals;
    if (!this.isBrowser()) return;
    if (supabase) {
      if (goals.length > 0) {
        Promise.resolve(supabase.from('operacoes_metas_equipes').upsert(goals)).catch(console.error);
      }
    } else {
      localStorage.setItem(OP_STORAGE_KEYS.GOALS, JSON.stringify(goals));
    }
  }

  setTeamGoal(grupoId: string, equipe: string, mes: number, ano: number, metaQuantidade: number, naturezaCodigo = ''): void {
    const all = [...this.getGoals()];
    const cleanQty = Math.max(0, Math.floor(metaQuantidade || 0));
    const cleanNature = naturezaCodigo.trim().toUpperCase();
    const idx = all.findIndex(
      g =>
        g.grupo_id === grupoId &&
        g.equipe === equipe &&
        (g.natureza_codigo || '') === cleanNature &&
        g.mes === mes &&
        g.ano === ano
    );
    const updatedItem: OperationGroupTeamGoal = {
      id: cleanNature
        ? `goal-${grupoId}-${equipe}-${cleanNature}-${mes}-${ano}`
        : `goal-${grupoId}-${equipe}-${mes}-${ano}`,
      grupo_id: grupoId,
      equipe,
      natureza_codigo: cleanNature,
      mes,
      ano,
      meta_quantidade: cleanQty,
      updated_at: new Date().toISOString(),
    };
    if (idx >= 0) {
      all[idx] = updatedItem;
    } else {
      all.push(updatedItem);
    }
    this.goalsCache = all;

    if (supabase) {
      Promise.resolve(supabase.from('operacoes_metas_equipes').upsert([updatedItem])).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(OP_STORAGE_KEYS.GOALS, JSON.stringify(all));
    }
  }

  /** Salva todas as metas por equipe e natureza de um grupo em lote */
  saveGroupMatrixGoals(
    grupoId: string,
    mes: number,
    ano: number,
    matrix: Record<string, Record<string, number>>
  ): void {
    const otherGoals = this.getGoals().filter(
      g => !(g.grupo_id === grupoId && g.mes === mes && g.ano === ano)
    );
    const newGroupGoals: OperationGroupTeamGoal[] = [];
    const nowIso = new Date().toISOString();

    Object.entries(matrix).forEach(([equipe, byNature]) => {
      Object.entries(byNature).forEach(([natCode, qty]) => {
        const cleanQty = Math.max(0, Math.floor(qty || 0));
        if (cleanQty > 0) {
          newGroupGoals.push({
            id: `goal-${grupoId}-${equipe}-${natCode}-${mes}-${ano}`,
            grupo_id: grupoId,
            equipe,
            natureza_codigo: natCode,
            mes,
            ano,
            meta_quantidade: cleanQty,
            updated_at: nowIso,
          });
        }
      });
    });

    this.goalsCache = [...otherGoals, ...newGroupGoals];

    if (supabase) {
      const client = supabase;
      Promise.resolve(
        client
          .from('operacoes_metas_equipes')
          .delete()
          .match({ grupo_id: grupoId, mes, ano })
          .then(() => {
            if (newGroupGoals.length > 0) {
              return client.from('operacoes_metas_equipes').upsert(newGroupGoals);
            }
          })
      ).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(OP_STORAGE_KEYS.GOALS, JSON.stringify(this.goalsCache));
    }
  }

  /** Define as metas por natureza para várias equipes ao mesmo tempo dentro de um grupo */
  setMultipleTeamsNatureGoals(
    grupoId: string,
    equipes: string[],
    mes: number,
    ano: number,
    byNature: Record<string, number>
  ): void {
    const teamSet = new Set(equipes);
    const otherGoals = this.getGoals().filter(
      g => !(g.grupo_id === grupoId && g.mes === mes && g.ano === ano && teamSet.has(g.equipe))
    );
    const newGoals: OperationGroupTeamGoal[] = [];
    const nowIso = new Date().toISOString();

    equipes.forEach(equipe => {
      Object.entries(byNature).forEach(([natCode, qty]) => {
        const cleanQty = Math.max(0, Math.floor(qty || 0));
        if (cleanQty > 0) {
          newGoals.push({
            id: `goal-${grupoId}-${equipe}-${natCode}-${mes}-${ano}`,
            grupo_id: grupoId,
            equipe,
            natureza_codigo: natCode,
            mes,
            ano,
            meta_quantidade: cleanQty,
            updated_at: nowIso,
          });
        }
      });
    });

    this.goalsCache = [...otherGoals, ...newGoals];

    if (supabase) {
      const client = supabase;
      Promise.resolve(
        client
          .from('operacoes_metas_equipes')
          .delete()
          .eq('grupo_id', grupoId)
          .eq('mes', mes)
          .eq('ano', ano)
          .in('equipe', equipes)
          .then(() => {
            if (newGoals.length > 0) {
              return client.from('operacoes_metas_equipes').upsert(newGoals);
            }
          })
      ).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(OP_STORAGE_KEYS.GOALS, JSON.stringify(this.goalsCache));
    }
  }

  copyGoalsFromPreviousMonth(mes: number, ano: number): number {
    const prevMes = mes === 1 ? 12 : mes - 1;
    const prevAno = mes === 1 ? ano - 1 : ano;
    const prevGoals = this.getGoals(prevMes, prevAno);
    if (prevGoals.length === 0) return 0;

    const all = [...this.getGoals()];
    const toInsert: OperationGroupTeamGoal[] = [];
    prevGoals.forEach(pg => {
      if (pg.meta_quantidade <= 0) return;
      const natCode = pg.natureza_codigo || '';
      const existsIdx = all.findIndex(
        g =>
          g.grupo_id === pg.grupo_id &&
          g.equipe === pg.equipe &&
          (g.natureza_codigo || '') === natCode &&
          g.mes === mes &&
          g.ano === ano
      );
      if (existsIdx === -1) {
        const item: OperationGroupTeamGoal = {
          id: natCode
            ? `goal-${pg.grupo_id}-${pg.equipe}-${natCode}-${mes}-${ano}`
            : `goal-${pg.grupo_id}-${pg.equipe}-${mes}-${ano}`,
          grupo_id: pg.grupo_id,
          equipe: pg.equipe,
          natureza_codigo: natCode,
          mes,
          ano,
          meta_quantidade: pg.meta_quantidade,
          updated_at: new Date().toISOString(),
        };
        all.push(item);
        toInsert.push(item);
      }
    });

    if (toInsert.length > 0) {
      this.goalsCache = all;
      if (supabase) {
        Promise.resolve(supabase.from('operacoes_metas_equipes').upsert(toInsert)).catch(console.error);
      } else if (this.isBrowser()) {
        localStorage.setItem(OP_STORAGE_KEYS.GOALS, JSON.stringify(all));
      }
    }
    return toInsert.length;
  }

  // ==========================================
  // REGISTROS DE OPERAÇÕES REALIZADAS
  // ==========================================
  getRecords(mes?: number, ano?: number): OperationRecord[] {
    let list: OperationRecord[] = [];
    if (supabase) {
      list = this.recordsCache || [];
    } else if (this.isBrowser()) {
      const data = localStorage.getItem(OP_STORAGE_KEYS.RECORDS);
      if (data) {
        try {
          const parsed = JSON.parse(data);
          list = Array.isArray(parsed) ? parsed : [];
        } catch {
          list = [];
        }
      }
    }

    const filtered =
      mes !== undefined && ano !== undefined
        ? list.filter(r => r.mes === mes && r.ano === ano)
        : list;
    return [...filtered].sort((a, b) => b.data.localeCompare(a.data) || b.created_at.localeCompare(a.created_at));
  }

  saveRecords(records: OperationRecord[]): void {
    this.recordsCache = records;
    if (!this.isBrowser()) return;
    if (supabase) {
      if (records.length > 0) {
        Promise.resolve(supabase.from('operacoes_realizadas').upsert(records)).catch(console.error);
      }
    } else {
      localStorage.setItem(OP_STORAGE_KEYS.RECORDS, JSON.stringify(records));
    }
  }

  addRecord(record: Omit<OperationRecord, 'id' | 'mes' | 'ano' | 'created_at'>): OperationRecord {
    const [yStr, mStr] = record.data.split('-');
    const ano = Number(yStr) || new Date().getFullYear();
    const mes = Number(mStr) || new Date().getMonth() + 1;
    const all = [...this.getRecords()];
    const newRec: OperationRecord = {
      ...record,
      id: `op-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      mes,
      ano,
      quantidade: Math.max(1, Math.floor(record.quantidade || 1)),
      created_at: new Date().toISOString(),
    };
    all.push(newRec);
    this.recordsCache = all;

    if (supabase) {
      Promise.resolve(supabase.from('operacoes_realizadas').upsert([newRec])).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(OP_STORAGE_KEYS.RECORDS, JSON.stringify(all));
    }
    return newRec;
  }

  deleteRecord(id: string): boolean {
    const all = this.getRecords();
    const filtered = all.filter(r => r.id !== id);
    if (filtered.length === all.length) return false;
    this.recordsCache = filtered;

    if (supabase) {
      Promise.resolve(supabase.from('operacoes_realizadas').delete().eq('id', id)).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(OP_STORAGE_KEYS.RECORDS, JSON.stringify(filtered));
    }
    return true;
  }

  // ==========================================
  // CRONOGRAMA / AGENDAMENTO (DIA E HORÁRIO)
  // ==========================================
  getSchedules(mes?: number, ano?: number): OperationScheduleItem[] {
    let list: OperationScheduleItem[] = [];
    if (supabase) {
      list = this.schedulesCache || [];
    } else if (this.isBrowser()) {
      const data = localStorage.getItem(OP_STORAGE_KEYS.SCHEDULES);
      if (data) {
        try {
          const parsed = JSON.parse(data);
          list = Array.isArray(parsed) ? parsed : [];
        } catch {
          list = [];
        }
      }
    }

    const filtered =
      mes !== undefined && ano !== undefined
        ? list.filter(s => s.mes === mes && s.ano === ano)
        : list;

    return [...filtered].sort(
      (a, b) => a.data.localeCompare(b.data) || a.horario_inicio.localeCompare(b.horario_inicio)
    );
  }

  addScheduleBatch(
    items: Omit<OperationScheduleItem, 'id' | 'mes' | 'ano' | 'created_at' | 'status'>[]
  ): OperationScheduleItem[] {
    const all = [...this.getSchedules()];
    const nowIso = new Date().toISOString();
    const created: OperationScheduleItem[] = items.map((item, idx) => {
      const [yStr, mStr] = item.data.split('-');
      const ano = Number(yStr) || new Date().getFullYear();
      const mes = Number(mStr) || new Date().getMonth() + 1;
      return {
        ...item,
        id: `sch-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        mes,
        ano,
        status: 'PROGRAMADA',
        created_at: nowIso,
      };
    });

    const updated = [...all, ...created];
    this.schedulesCache = updated;

    if (supabase) {
      if (created.length > 0) {
        Promise.resolve(supabase.from('operacoes_cronograma').upsert(created)).catch(console.error);
      }
    } else if (this.isBrowser()) {
      localStorage.setItem(OP_STORAGE_KEYS.SCHEDULES, JSON.stringify(updated));
    }

    return created;
  }

  updateScheduleStatus(id: string, status: OperationScheduleStatus): boolean {
    const all = [...this.getSchedules()];
    const idx = all.findIndex(s => s.id === id);
    if (idx === -1) return false;
    all[idx] = { ...all[idx], status };
    this.schedulesCache = all;

    if (supabase) {
      Promise.resolve(supabase.from('operacoes_cronograma').update({ status }).eq('id', id)).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(OP_STORAGE_KEYS.SCHEDULES, JSON.stringify(all));
    }
    return true;
  }

  deleteSchedule(id: string): boolean {
    const all = this.getSchedules();
    const filtered = all.filter(s => s.id !== id);
    if (filtered.length === all.length) return false;
    this.schedulesCache = filtered;

    if (supabase) {
      Promise.resolve(supabase.from('operacoes_cronograma').delete().eq('id', id)).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(OP_STORAGE_KEYS.SCHEDULES, JSON.stringify(filtered));
    }
    return true;
  }
}

export const operationsStorage = new OperationsStorageService();
