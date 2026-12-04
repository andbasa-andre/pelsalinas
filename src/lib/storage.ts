import { 
  UserProfile, 
  EscalaMilitar, 
  ScheduleLegend, 
  MonthlySchedule, 
  ScheduleItem,
  OfficerDailyDutySummary 
} from './types';
import { 
  DEFAULT_TEAMS, 
  DEFAULT_LEGENDS, 
  INITIAL_MILITARES, 
  INITIAL_USERS, 
  generateInitialSchedule,
  TEAM_ABBREVIATION_MAP 
} from './mock-data';
import { supabase } from './supabase';

const STORAGE_KEYS = {
  USERS: 'sgp_pm_users_v2',
  CURRENT_USER_ID: 'sgp_pm_current_user_id_v2',
  MILITARES: 'sgp_pm_militares_v2',
  TEAMS: 'sgp_pm_teams_v2',
  LEGENDS: 'sgp_pm_legends_v2',
  SCHEDULES: 'sgp_pm_schedules_v2',
};

function normalizeTeam(name: string | undefined): string {
  if (!name) return '';
  const trimmed = name.trim().toUpperCase();
  return TEAM_ABBREVIATION_MAP[trimmed] || trimmed;
}

class StorageService {
  private usersCache: UserProfile[] | null = null;
  private militaresCache: EscalaMilitar[] | null = null;
  private teamsCache: string[] | null = null;
  private legendsCache: ScheduleLegend[] | null = null;
  private schedulesCache: MonthlySchedule[] | null = null;
  private syncPromise: Promise<void> | null = null;

  private isBrowser(): boolean {
    return typeof window !== 'undefined';
  }

  /** Sincroniza todos os dados do Módulo Escala diretamente do Supabase */
  async syncFromSupabase(force = false): Promise<void> {
    const client = supabase;
    if (!client) return;
    if (this.syncPromise && !force) return this.syncPromise;

    const run = async () => {
      try {
        const [usersRes, milRes, teamRes, legRes, schRes] = await Promise.all([
          client.from('perfis_usuarios').select('*'),
          client.from('escala_militares').select('*').order('ordem', { ascending: true }),
          client.from('escala_equipes').select('*'),
          client.from('escala_legendas').select('*'),
          client.from('escalas_mensais').select('*'),
        ]);

        if (!usersRes.error && usersRes.data) {
          if (usersRes.data.length === 0) {
            await client.from('perfis_usuarios').upsert(INITIAL_USERS);
            this.usersCache = INITIAL_USERS;
          } else {
            this.usersCache = usersRes.data as UserProfile[];
          }
        }

        if (!milRes.error && milRes.data) {
          if (milRes.data.length === 0) {
            await client.from('escala_militares').upsert(INITIAL_MILITARES);
            this.militaresCache = INITIAL_MILITARES;
          } else {
            this.militaresCache = (milRes.data as EscalaMilitar[])
              .map(m => ({ ...m, equipe_padrao: normalizeTeam(m.equipe_padrao) }))
              .sort((a, b) => a.ordem - b.ordem);
          }
        }

        if (!teamRes.error && teamRes.data) {
          if (teamRes.data.length === 0) {
            await client.from('escala_equipes').upsert(
              DEFAULT_TEAMS.map(nome => ({ id: `team-${nome}`, nome }))
            );
            this.teamsCache = DEFAULT_TEAMS;
          } else {
            const loaded = (teamRes.data as { id: string; nome: string }[])
              .map(t => normalizeTeam(t.nome))
              .filter(Boolean);
            this.teamsCache = Array.from(new Set(loaded));
          }
        }

        if (!legRes.error && legRes.data) {
          if (legRes.data.length === 0) {
            await client.from('escala_legendas').upsert(DEFAULT_LEGENDS);
            this.legendsCache = DEFAULT_LEGENDS;
          } else {
            this.legendsCache = legRes.data as ScheduleLegend[];
          }
        }

        if (!schRes.error && schRes.data) {
          if (schRes.data.length === 0) {
            const initial = generateInitialSchedule();
            await client.from('escalas_mensais').upsert([{
              id: initial.id,
              mes: initial.mes,
              ano: initial.ano,
              titulo: initial.titulo,
              status: initial.status,
              itens: initial.itens,
              dias_conferidos: initial.dias_conferidos || [],
              observacoes: initial.observacoes || null,
              created_at: initial.created_at,
              updated_at: new Date().toISOString()
            }]);
            this.schedulesCache = [initial];
          } else {
            this.schedulesCache = (schRes.data as MonthlySchedule[]).map(sch => ({
              ...sch,
              itens: Array.isArray(sch.itens)
                ? sch.itens.map(item => ({ ...item, equipe: normalizeTeam(item.equipe) }))
                : []
            }));
          }
        }
      } catch (err) {
        console.error('Erro ao sincronizar Escala com Supabase:', err);
      } finally {
        this.syncPromise = null;
      }
    };

    this.syncPromise = run();
    return this.syncPromise;
  }

  // ==========================================
  // USUÁRIOS E AUTENTICAÇÃO / ROLE SIMULATION
  // ==========================================
  getUsers(): UserProfile[] {
    if (supabase) return this.usersCache || INITIAL_USERS;
    if (!this.isBrowser()) return INITIAL_USERS;
    const data = localStorage.getItem(STORAGE_KEYS.USERS);
    if (!data) {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(INITIAL_USERS));
      return INITIAL_USERS;
    }
    try {
      return JSON.parse(data);
    } catch {
      return INITIAL_USERS;
    }
  }

  saveUsers(users: UserProfile[]): void {
    this.usersCache = users;
    if (!this.isBrowser()) return;
    if (supabase) {
      Promise.resolve(supabase.from('perfis_usuarios').upsert(users)).catch(console.error);
    } else {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    }
  }

  getCurrentUser(): UserProfile {
    const users = this.getUsers();
    if (!this.isBrowser()) return users[0];
    const currentId = localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID);
    const found = users.find(u => u.id === currentId);
    return found || users[0];
  }

  setCurrentUser(userId: string): void {
    if (!this.isBrowser()) return;
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, userId);
  }

  // ==========================================
  // EFETIVO DE MILITARES DA ESCALA (43 PMs)
  // ==========================================
  getMilitares(): EscalaMilitar[] {
    if (supabase) return this.militaresCache || INITIAL_MILITARES;
    if (!this.isBrowser()) return INITIAL_MILITARES;
    const data = localStorage.getItem(STORAGE_KEYS.MILITARES);
    if (!data) {
      localStorage.setItem(STORAGE_KEYS.MILITARES, JSON.stringify(INITIAL_MILITARES));
      return INITIAL_MILITARES;
    }
    try {
      const list: EscalaMilitar[] = JSON.parse(data);
      return list.map(m => ({ ...m, equipe_padrao: normalizeTeam(m.equipe_padrao) })).sort((a, b) => a.ordem - b.ordem);
    } catch {
      return INITIAL_MILITARES;
    }
  }

  saveMilitares(militares: EscalaMilitar[]): void {
    this.militaresCache = militares;
    if (!this.isBrowser()) return;
    if (supabase) {
      Promise.resolve(supabase.from('escala_militares').upsert(militares)).catch(console.error);
    } else {
      localStorage.setItem(STORAGE_KEYS.MILITARES, JSON.stringify(militares));
    }
  }

  addMilitar(militar: Omit<EscalaMilitar, 'id' | 'ordem'>): EscalaMilitar {
    const list = this.getMilitares();
    const maxOrdem = list.reduce((acc, m) => Math.max(acc, m.ordem || 0), 0);
    const newMilitar: EscalaMilitar = {
      ...militar,
      id: `mil-${Date.now()}`,
      ordem: maxOrdem + 1,
      equipe_padrao: normalizeTeam(militar.equipe_padrao),
      ativo: militar.ativo ?? true
    };
    list.push(newMilitar);
    this.saveMilitares(list);
    return newMilitar;
  }

  updateMilitar(id: string, updates: Partial<EscalaMilitar>): EscalaMilitar | null {
    const list = this.getMilitares();
    const idx = list.findIndex(m => m.id === id);
    if (idx === -1) return null;
    const cleanUpdates = {
      ...updates,
      ...(updates.equipe_padrao !== undefined ? { equipe_padrao: normalizeTeam(updates.equipe_padrao) } : {})
    };
    list[idx] = { ...list[idx], ...cleanUpdates };
    this.saveMilitares(list);

    // Sincroniza nome nas escalas abertas
    if (updates.nome_guerra || updates.graduacao || updates.numero_pm) {
      const schedules = this.getSchedules();
      let updatedSch = false;
      schedules.forEach(sch => {
        sch.itens.forEach(item => {
          if (item.militar_id === id) {
            if (updates.nome_guerra || updates.graduacao) {
              item.militar_nome = `${updates.graduacao || list[idx].graduacao} ${updates.nome_guerra || list[idx].nome_guerra}`;
            }
            if (updates.numero_pm) {
              item.militar_numero_pm = updates.numero_pm;
            }
            updatedSch = true;
          }
        });
      });
      if (updatedSch) {
        this.saveSchedules(schedules);
      }
    }

    return list[idx];
  }

  deleteMilitar(id: string): boolean {
    const list = this.getMilitares();
    const filtered = list.filter(m => m.id !== id);
    if (filtered.length === list.length) return false;
    this.militaresCache = filtered;
    if (supabase) {
      Promise.resolve(supabase.from('escala_militares').delete().eq('id', id)).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(STORAGE_KEYS.MILITARES, JSON.stringify(filtered));
    }
    return true;
  }

  // ==========================================
  // EQUIPES OPERACIONAIS
  // ==========================================
  getTeams(): string[] {
    if (supabase) return this.teamsCache || DEFAULT_TEAMS;
    if (!this.isBrowser()) return DEFAULT_TEAMS;
    const data = localStorage.getItem(STORAGE_KEYS.TEAMS);
    if (!data) {
      localStorage.setItem(STORAGE_KEYS.TEAMS, JSON.stringify(DEFAULT_TEAMS));
      return DEFAULT_TEAMS;
    }
    try {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const unique = Array.from(new Set(parsed.map((t: string) => normalizeTeam(t)).filter(Boolean)));
        return unique.length > 0 ? (unique as string[]) : DEFAULT_TEAMS;
      }
      return DEFAULT_TEAMS;
    } catch {
      return DEFAULT_TEAMS;
    }
  }

  saveTeams(teams: string[]): void {
    this.teamsCache = teams;
    if (!this.isBrowser()) return;
    if (supabase) {
      Promise.resolve(
        supabase.from('escala_equipes').upsert(teams.map(nome => ({ id: `team-${nome}`, nome })))
      ).catch(console.error);
    } else {
      localStorage.setItem(STORAGE_KEYS.TEAMS, JSON.stringify(teams));
    }
  }

  addTeam(teamName: string): boolean {
    const clean = teamName.trim().toUpperCase();
    if (!clean) return false;
    const teams = this.getTeams();
    if (teams.includes(clean)) return false;
    teams.push(clean);
    this.saveTeams(teams);
    return true;
  }

  updateTeam(oldName: string, newName: string): boolean {
    const cleanNew = newName.trim().toUpperCase();
    if (!cleanNew) return false;
    const teams = this.getTeams();
    const idx = teams.indexOf(oldName);
    if (idx === -1) return false;
    teams[idx] = cleanNew;
    this.saveTeams(teams);
    if (supabase && oldName !== cleanNew) {
      Promise.resolve(supabase.from('escala_equipes').delete().eq('nome', oldName)).catch(console.error);
    }

    // Atualiza militares com a equipe padrão
    const militares = this.getMilitares();
    let updatedMil = false;
    militares.forEach(m => {
      if (m.equipe_padrao === oldName) {
        m.equipe_padrao = cleanNew;
        updatedMil = true;
      }
    });
    if (updatedMil) this.saveMilitares(militares);

    // Atualiza itens de escalas existentes
    const schedules = this.getSchedules();
    let updatedSch = false;
    schedules.forEach(sch => {
      sch.itens?.forEach(item => {
        if (item.equipe === oldName) {
          item.equipe = cleanNew;
          updatedSch = true;
        }
      });
    });
    if (updatedSch) this.saveSchedules(schedules);

    return true;
  }

  deleteTeam(teamName: string): boolean {
    const teams = this.getTeams();
    const filtered = teams.filter(t => t !== teamName);
    if (filtered.length === teams.length) return false;
    this.teamsCache = filtered;
    if (supabase) {
      Promise.resolve(supabase.from('escala_equipes').delete().eq('nome', teamName)).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(STORAGE_KEYS.TEAMS, JSON.stringify(filtered));
    }
    return true;
  }

  // ==========================================
  // CATÁLOGO DE LEGENDAS DA ESCALA
  // ==========================================
  getLegends(): ScheduleLegend[] {
    if (supabase) return this.legendsCache || DEFAULT_LEGENDS;
    if (!this.isBrowser()) return DEFAULT_LEGENDS;
    const data = localStorage.getItem(STORAGE_KEYS.LEGENDS);
    if (!data) {
      localStorage.setItem(STORAGE_KEYS.LEGENDS, JSON.stringify(DEFAULT_LEGENDS));
      return DEFAULT_LEGENDS;
    }
    try {
      let parsed: ScheduleLegend[] = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        let changed = false;
        parsed = parsed.map(l => {
          if (l.codigo === 'S' && (!l.cor_badge || l.cor_badge.includes('transparent') || l.cor_badge.includes('bg-white'))) {
            changed = true;
            return {
              ...l,
              cor_badge: 'bg-slate-200 text-slate-900 font-extrabold border border-slate-300 dark:bg-slate-700 dark:text-slate-100 dark:border-slate-600'
            };
          }
          return l;
        });
        if (changed) {
          localStorage.setItem(STORAGE_KEYS.LEGENDS, JSON.stringify(parsed));
        }
        return parsed;
      }
      return DEFAULT_LEGENDS;
    } catch {
      return DEFAULT_LEGENDS;
    }
  }

  saveLegends(legends: ScheduleLegend[]): void {
    this.legendsCache = legends;
    if (!this.isBrowser()) return;
    if (supabase) {
      Promise.resolve(supabase.from('escala_legendas').upsert(legends)).catch(console.error);
    } else {
      localStorage.setItem(STORAGE_KEYS.LEGENDS, JSON.stringify(legends));
    }
  }

  addLegend(legend: ScheduleLegend): ScheduleLegend {
    const list = this.getLegends();
    const cleanCode = legend.codigo.trim().toUpperCase();
    const idx = list.findIndex(l => l.codigo === cleanCode);
    const item = { ...legend, codigo: cleanCode };
    if (idx >= 0) {
      list[idx] = item;
    } else {
      list.push(item);
    }
    this.saveLegends(list);
    return item;
  }

  updateLegend(codigo: string, updates: Partial<ScheduleLegend>): ScheduleLegend | null {
    const list = this.getLegends();
    const idx = list.findIndex(l => l.codigo === codigo);
    if (idx === -1) return null;
    list[idx] = { ...list[idx], ...updates };
    this.saveLegends(list);
    return list[idx];
  }

  deleteLegend(codigo: string): boolean {
    const list = this.getLegends();
    const filtered = list.filter(l => l.codigo !== codigo);
    if (filtered.length === list.length) return false;
    this.legendsCache = filtered;
    if (supabase) {
      Promise.resolve(supabase.from('escala_legendas').delete().eq('codigo', codigo)).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(STORAGE_KEYS.LEGENDS, JSON.stringify(filtered));
    }
    return true;
  }

  // ==========================================
  // ESCALAS MENSAIS (MATRIZ COMPLETA)
  // ==========================================
  getSchedules(): MonthlySchedule[] {
    if (supabase) return this.schedulesCache || [];
    if (!this.isBrowser()) return [generateInitialSchedule()];
    const data = localStorage.getItem(STORAGE_KEYS.SCHEDULES);
    if (!data) {
      const initial = generateInitialSchedule();
      localStorage.setItem(STORAGE_KEYS.SCHEDULES, JSON.stringify([initial]));
      return [initial];
    }
    try {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        return parsed.map((sch: MonthlySchedule) => ({
          ...sch,
          itens: sch.itens?.map(item => ({
            ...item,
            equipe: normalizeTeam(item.equipe)
          })) || []
        }));
      }
      return [];
    } catch {
      return [];
    }
  }

  saveSchedules(schedules: MonthlySchedule[]): void {
    this.schedulesCache = schedules;
    if (!this.isBrowser()) return;
    if (supabase) {
      Promise.resolve(supabase.from('escalas_mensais').upsert(schedules.map(s => ({
        id: s.id,
        mes: s.mes,
        ano: s.ano,
        titulo: s.titulo,
        status: s.status,
        itens: s.itens,
        dias_conferidos: s.dias_conferidos,
        observacoes: s.observacoes,
        created_at: s.created_at,
        updated_at: new Date().toISOString()
      })))).catch(console.error);
    } else {
      localStorage.setItem(STORAGE_KEYS.SCHEDULES, JSON.stringify(schedules));
    }
  }

  getSchedule(mes: number, ano: number): MonthlySchedule | null {
    const schedules = this.getSchedules();
    const sch = schedules.find(s => s.mes === mes && s.ano === ano);
    if (!sch) return null;

    // Garante que todos os militares ativos estejam presentes na escala existente
    const militares = this.getMilitares().filter(m => m.ativo);
    const daysInMonth = new Date(ano, mes, 0).getDate();
    const existingMilitarIds = new Set(sch.itens.map(i => i.militar_id));
    let hasChanges = false;

    militares.forEach(mil => {
      if (!existingMilitarIds.has(mil.id)) {
        hasChanges = true;
        for (let d = 1; d <= daysInMonth; d++) {
          sch.itens.push({
            id: `item-${mil.id}-${d}-${Date.now()}`,
            escala_id: sch.id,
            equipe: '',
            militar_id: mil.id,
            militar_nome: `${mil.graduacao} ${mil.nome_guerra}`,
            militar_numero_pm: mil.numero_pm,
            dia_mes: d,
            legenda_codigo: 'F',
            conferido: false
          });
        }
      }
    });

    if (hasChanges) {
      this.saveSchedule(sch);
    }

    return sch;
  }

  deleteSchedule(mes: number, ano: number): boolean {
    const schedules = this.getSchedules();
    const filtered = schedules.filter(s => !(s.mes === mes && s.ano === ano));
    if (filtered.length === schedules.length) return false;
    this.schedulesCache = filtered;
    if (supabase) {
      Promise.resolve(supabase.from('escalas_mensais').delete().match({ mes, ano })).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(STORAGE_KEYS.SCHEDULES, JSON.stringify(filtered));
    }
    return true;
  }

  saveSchedule(schedule: MonthlySchedule): void {
    const schedules = this.getSchedules();
    const idx = schedules.findIndex(s => s.mes === schedule.mes && s.ano === schedule.ano);
    schedule.updated_at = new Date().toISOString();
    if (idx >= 0) {
      schedules[idx] = schedule;
    } else {
      schedules.push(schedule);
    }
    this.saveSchedules(schedules);
  }

  createSchedule(mes: number, ano: number): MonthlySchedule {
    const militares = this.getMilitares().filter(m => m.ativo);
    const daysInMonth = new Date(ano, mes, 0).getDate();
    const items: ScheduleItem[] = [];

    const monthNames = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];

    militares.forEach(mil => {
      for (let d = 1; d <= daysInMonth; d++) {
        items.push({
          id: `item-${mil.id}-${d}-${Date.now()}`,
          escala_id: `sch-${mes}-${ano}`,
          equipe: '',
          militar_id: mil.id,
          militar_nome: `${mil.graduacao} ${mil.nome_guerra}`,
          militar_numero_pm: mil.numero_pm,
          dia_mes: d,
          legenda_codigo: 'F',
          conferido: false
        });
      }
    });

    const newSchedule: MonthlySchedule = {
      id: `sch-${mes}-${ano}`,
      mes,
      ano,
      titulo: `Escala Mensal — ${monthNames[mes - 1]} / ${ano}`,
      status: 'PUBLICADA',
      itens: items,
      dias_conferidos: [],
      created_at: new Date().toISOString()
    };

    this.saveSchedule(newSchedule);
    return newSchedule;
  }

  hasPreviousMonthSchedule(mes: number, ano: number): boolean {
    const prevMes = mes === 1 ? 12 : mes - 1;
    const prevAno = mes === 1 ? ano - 1 : ano;
    const schedules = this.getSchedules();
    return schedules.some(s => s.mes === prevMes && s.ano === prevAno);
  }

  copyScheduleFromPreviousMonth(mes: number, ano: number): { success: boolean; schedule?: MonthlySchedule } {
    const prevMes = mes === 1 ? 12 : mes - 1;
    const prevAno = mes === 1 ? ano - 1 : ano;
    const schedules = this.getSchedules();
    const prevSchedule = schedules.find(s => s.mes === prevMes && s.ano === prevAno);

    if (!prevSchedule) {
      return { success: false };
    }

    const militares = this.getMilitares().filter(m => m.ativo);
    const daysInMonth = new Date(ano, mes, 0).getDate();
    const items: ScheduleItem[] = [];

    militares.forEach(mil => {
      // Pega a equipe que o militar estava no mês anterior
      const prevItem = prevSchedule.itens.find(i => i.militar_id === mil.id);
      const equipe = prevItem?.equipe || mil.equipe_padrao || '';

      for (let d = 1; d <= daysInMonth; d++) {
        items.push({
          id: `item-${mil.id}-${d}-${Date.now()}`,
          escala_id: `sch-${mes}-${ano}`,
          equipe: equipe,
          militar_id: mil.id,
          militar_nome: `${mil.graduacao} ${mil.nome_guerra}`,
          militar_numero_pm: mil.numero_pm,
          dia_mes: d,
          legenda_codigo: 'F',
          conferido: false
        });
      }
    });

    const monthNames = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];

    const newSchedule: MonthlySchedule = {
      id: `sch-${mes}-${ano}`,
      mes,
      ano,
      titulo: `Escala Mensal — ${monthNames[mes - 1]} / ${ano}`,
      status: 'PUBLICADA',
      itens: items,
      dias_conferidos: [],
      created_at: new Date().toISOString()
    };

    this.saveSchedule(newSchedule);
    return { success: true, schedule: newSchedule };
  }

  updateScheduleItem(mes: number, ano: number, militarId: string, dia: number, legendaCodigo: string, equipe?: string): boolean {
    const sch = this.getSchedule(mes, ano);
    if (!sch) return false;
    const item = sch.itens.find(i => i.militar_id === militarId && i.dia_mes === dia);
    if (!item) return false;

    item.legenda_codigo = legendaCodigo.toUpperCase();
    if (equipe !== undefined) {
      item.equipe = equipe;
    }
    this.saveSchedule(sch);
    return true;
  }

  updateMilitarEquipeInSchedule(mes: number, ano: number, militarId: string, novaEquipe: string): boolean {
    const sch = this.getSchedule(mes, ano);
    if (!sch) return false;
    let changed = false;
    sch.itens.forEach(i => {
      if (i.militar_id === militarId) {
        i.equipe = novaEquipe;
        changed = true;
      }
    });
    if (changed) {
      this.saveSchedule(sch);
    }
    return changed;
  }

  toggleDiaConferido(mes: number, ano: number, dia: number): boolean {
    const sch = this.getSchedule(mes, ano);
    if (!sch) return false;
    const conferidos = new Set(sch.dias_conferidos || []);
    if (conferidos.has(dia)) {
      conferidos.delete(dia);
    } else {
      conferidos.add(dia);
    }
    sch.dias_conferidos = Array.from(conferidos);
    this.saveSchedule(sch);
    return true;
  }

  // ==========================================
  // RESUMO OPERACIONAL: MINHA MISSÃO DO DIA
  // (O militar no celular tendo tudo na palma da mão)
  // ==========================================
  getOfficerDailyDutySummary(militarNumeroPmOrId: string, targetDate: Date = new Date()): OfficerDailyDutySummary | null {
    const militares = this.getMilitares();
    const cleanPM = (militarNumeroPmOrId || '').replace(/\D/g, '');
    const militar = militares.find(m => 
      m.id === militarNumeroPmOrId || 
      m.numero_pm.replace(/\D/g, '') === cleanPM
    ) || militares[0];

    if (!militar) return null;

    const dia = targetDate.getDate();
    const mes = targetDate.getMonth() + 1;
    const ano = targetDate.getFullYear();
    const daysInMonth = new Date(ano, mes, 0).getDate();

    const dayNames = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
    const diaSemana = dayNames[targetDate.getDay()];

    const sch = this.getSchedule(mes, ano);
    if (!sch) return null;
    const legends = this.getLegends();
    const legendsMap = new Map(legends.map(l => [l.codigo, l]));

    // Itens do militar no mês
    const militarItens = sch.itens.filter(i => i.militar_id === militar.id);
    const itemHoje = militarItens.find(i => i.dia_mes === dia);

    const legendaHoje = itemHoje?.legenda_codigo || 'F';
    const legendaDefHoje = legendsMap.get(legendaHoje);
    const deServicoHoje = legendaDefHoje ? legendaDefHoje.conta_como_servico : false;
    const equipeHoje = itemHoje?.equipe || militar.equipe_padrao || 'Sem Equipe';

    // Total de serviços no mês
    let totalServicosMes = 0;
    let servicoNumeroNoMes = 0;
    let servicosRestantesMes = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const it = militarItens.find(i => i.dia_mes === d);
      const code = it?.legenda_codigo || 'F';
      const lDef = legendsMap.get(code);
      const contaServico = lDef?.conta_como_servico || false;

      if (contaServico) {
        totalServicosMes++;
        if (d <= dia) {
          servicoNumeroNoMes++;
        }
        if (d > dia) {
          servicosRestantesMes++;
        }
      }
    }

    // Guarnição do dia (militares que estão escalados na mesma equipe ou de serviço no mesmo dia)
    const itensDiaHoje = sch.itens.filter(i => i.dia_mes === dia);
    const guarnicaoHoje = itensDiaHoje
      .filter(i => {
        const lDef = legendsMap.get(i.legenda_codigo);
        // Militares da mesma equipe ou todos de serviço se mesma equipe não definida
        return (i.equipe === equipeHoje && equipeHoje !== '') || (lDef?.conta_como_servico && i.militar_id === militar.id);
      })
      .map(i => {
        const m = militares.find(x => x.id === i.militar_id);
        const lDef = legendsMap.get(i.legenda_codigo);
        return {
          id: i.militar_id,
          militar_nome: m?.nome_guerra || i.militar_nome || 'Militar',
          militar_numero_pm: m?.numero_pm || i.militar_numero_pm || '',
          graduacao: m?.graduacao || '',
          equipe: i.equipe,
          legenda_codigo: i.legenda_codigo,
          legenda_descricao: lDef?.descricao || '',
          isCurrentUser: i.militar_id === militar.id
        };
      });

    // Próximos serviços do mês
    const proximosServicos = militarItens
      .filter(i => {
        if (i.dia_mes <= dia) return false;
        const lDef = legendsMap.get(i.legenda_codigo);
        return lDef?.conta_como_servico;
      })
      .map(i => {
        const dDate = new Date(ano, mes - 1, i.dia_mes);
        return {
          dia: i.dia_mes,
          diaSemana: dayNames[dDate.getDay()],
          equipe: i.equipe,
          legenda_codigo: i.legenda_codigo
        };
      });

    return {
      militar,
      data: `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`,
      dia,
      mes,
      ano,
      diaSemana,
      equipe: equipeHoje,
      legenda_codigo: legendaHoje,
      legenda_descricao: legendaDefHoje?.descricao || 'Folga',
      de_servico_hoje: deServicoHoje,
      total_servicos_mes: totalServicosMes,
      servico_numero_no_mes: servicoNumeroNoMes,
      servicos_restantes_mes: servicosRestantesMes,
      guarnicao_hoje: guarnicaoHoje,
      proximos_servicos: proximosServicos
    };
  }
}

export const storage = new StorageService();
