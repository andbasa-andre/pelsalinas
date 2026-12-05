import { ProgramCardDemand, DemandPriority, CadOperationRequest } from './types';
import { supabase } from './supabase';
import { operationsStorage } from './operations-storage';

const STORAGE_KEY_DEMANDS = 'sgp_pm_cartao_programa_demandas_v1';
const STORAGE_KEY_CAD_REQUESTS = 'sgp_pm_solicitacoes_cad_v1';

const PRIORITY_WEIGHT: Record<DemandPriority, number> = {
  URGENTE: 0,
  IMPORTANTE: 1,
  NORMAL: 2,
};

class ProgramCardStorageService {
  private demandsCache: ProgramCardDemand[] | null = null;
  private cadRequestsCache: CadOperationRequest[] | null = null;
  private syncPromise: Promise<void> | null = null;

  private isBrowser(): boolean {
    return typeof window !== 'undefined';
  }

  async syncFromSupabase(force = false): Promise<void> {
    const client = supabase;
    if (!client) return;
    if (this.syncPromise && !force) return this.syncPromise;

    const run = async () => {
      try {
        await operationsStorage.syncFromSupabase(force);
        const [demRes, cadRes] = await Promise.all([
          client
            .from('cartao_programa_demandas')
            .select('*')
            .order('created_at', { ascending: false }),
          client
            .from('operacoes_solicitacoes_cad')
            .select('*')
            .order('created_at', { ascending: false }),
        ]);

        if (!demRes.error && demRes.data) {
          this.demandsCache = (demRes.data as ProgramCardDemand[]).map(d => ({
            ...d,
            concluida_datas: Array.isArray(d.concluida_datas) ? d.concluida_datas : [],
          }));
        }

        if (!cadRes.error && cadRes.data) {
          this.cadRequestsCache = cadRes.data as CadOperationRequest[];
        }
      } catch (err) {
        console.error('Erro ao sincronizar Cartão Programa com Supabase:', err);
      } finally {
        this.syncPromise = null;
      }
    };

    this.syncPromise = run();
    return this.syncPromise;
  }

  getDemands(): ProgramCardDemand[] {
    let list: ProgramCardDemand[] = [];
    if (supabase) {
      list = this.demandsCache || [];
    } else if (this.isBrowser()) {
      const raw = localStorage.getItem(STORAGE_KEY_DEMANDS);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          list = Array.isArray(parsed) ? parsed : [];
        } catch {
          list = [];
        }
      }
    }

    return [...list].sort(
      (a, b) =>
        (PRIORITY_WEIGHT[a.prioridade] ?? 2) - (PRIORITY_WEIGHT[b.prioridade] ?? 2) ||
        b.created_at.localeCompare(a.created_at)
    );
  }

  getDemandsForTeamAndDate(equipe: string, dateStr: string): ProgramCardDemand[] {
    return this.getDemands().filter(d => {
      if (!d.ativo) return false;
      if (d.equipe !== equipe && d.equipe !== 'TODAS') return false;

      if (d.tipo_recorrencia === 'UNICO_DIA') {
        return d.data_inicio === dateStr;
      }
      if (d.tipo_recorrencia === 'VARIOS_DIAS') {
        if (dateStr < d.data_inicio) return false;
        if (d.data_fim && dateStr > d.data_fim) return false;
        return true;
      }
      // FIXA
      return dateStr >= d.data_inicio;
    });
  }

  addDemand(
    input: Omit<ProgramCardDemand, 'id' | 'concluida_datas' | 'ativo' | 'created_at'>
  ): ProgramCardDemand {
    const all = [...this.getDemands()];
    const newItem: ProgramCardDemand = {
      ...input,
      id: `dem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      concluida_datas: [],
      ativo: true,
      created_at: new Date().toISOString(),
    };
    all.unshift(newItem);
    this.demandsCache = all;

    if (supabase) {
      Promise.resolve(supabase.from('cartao_programa_demandas').upsert([newItem])).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(STORAGE_KEY_DEMANDS, JSON.stringify(all));
    }
    return newItem;
  }

  toggleDemandDoneForDate(id: string, dateStr: string): boolean {
    const all = [...this.getDemands()];
    const idx = all.findIndex(d => d.id === id);
    if (idx === -1) return false;

    const current = all[idx];
    const hasDate = current.concluida_datas.includes(dateStr);
    const nextDates = hasDate
      ? current.concluida_datas.filter(dt => dt !== dateStr)
      : [...current.concluida_datas, dateStr];

    all[idx] = { ...current, concluida_datas: nextDates };
    this.demandsCache = all;

    if (supabase) {
      Promise.resolve(
        supabase
          .from('cartao_programa_demandas')
          .update({ concluida_datas: nextDates })
          .eq('id', id)
      ).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(STORAGE_KEY_DEMANDS, JSON.stringify(all));
    }
    return true;
  }

  deleteDemand(id: string): boolean {
    const all = this.getDemands();
    const filtered = all.filter(d => d.id !== id);
    if (filtered.length === all.length) return false;
    this.demandsCache = filtered;

    if (supabase) {
      Promise.resolve(supabase.from('cartao_programa_demandas').delete().eq('id', id)).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(STORAGE_KEY_DEMANDS, JSON.stringify(filtered));
    }
    return true;
  }

  // ==========================================
  // SOLICITAÇÕES DE OPERAÇÃO NO CAD (SOF)
  // ==========================================
  getCadRequests(): CadOperationRequest[] {
    let list: CadOperationRequest[] = [];
    if (supabase) {
      list = this.cadRequestsCache || [];
    } else if (this.isBrowser()) {
      const raw = localStorage.getItem(STORAGE_KEY_CAD_REQUESTS);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          list = Array.isArray(parsed) ? parsed : [];
        } catch {
          list = [];
        }
      }
    }
    const weight: Record<string, number> = { PENDENTE: 0, CONCLUIDA: 1, CANCELADA: 2 };
    return [...list].sort(
      (a, b) =>
        (weight[a.status] ?? 9) - (weight[b.status] ?? 9) ||
        b.created_at.localeCompare(a.created_at)
    );
  }

  addCadRequest(
    input: Omit<CadOperationRequest, 'id' | 'status' | 'created_at'>
  ): CadOperationRequest {
    const all = [...this.getCadRequests()];
    const newReq: CadOperationRequest = {
      ...input,
      id: `cad-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      status: 'PENDENTE',
      created_at: new Date().toISOString(),
    };
    all.unshift(newReq);
    this.cadRequestsCache = all;

    if (supabase) {
      Promise.resolve(supabase.from('operacoes_solicitacoes_cad').upsert([newReq])).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(STORAGE_KEY_CAD_REQUESTS, JSON.stringify(all));
    }
    return newReq;
  }

  completeCadRequest(id: string, atendidoPor: string, numeroCad?: string): boolean {
    const all = [...this.getCadRequests()];
    const idx = all.findIndex(r => r.id === id);
    if (idx === -1) return false;

    const req = all[idx];
    const nowIso = new Date().toISOString();
    all[idx] = {
      ...req,
      status: 'CONCLUIDA',
      atendido_por: atendidoPor,
      numero_cad: numeroCad?.trim() || undefined,
      atendido_em: nowIso,
    };
    this.cadRequestsCache = all;

    if (supabase) {
      Promise.resolve(
        supabase
          .from('operacoes_solicitacoes_cad')
          .update({
            status: 'CONCLUIDA',
            atendido_por: atendidoPor,
            numero_cad: numeroCad?.trim() || null,
            atendido_em: nowIso,
          })
          .eq('id', id)
      ).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(STORAGE_KEY_CAD_REQUESTS, JSON.stringify(all));
    }

    // Contabiliza automaticamente +1 operação realizada para a equipe
    operationsStorage.addRecord({
      data: req.data,
      equipe: req.equipe,
      natureza_codigo: req.natureza_codigo,
      grupo_id: req.grupo_id,
      quantidade: 1,
      numero_reds: numeroCad?.trim() || undefined,
      observacoes: `Gerada no CAD (SOF: ${atendidoPor}) · Mais antigo: ${req.militar_mais_antigo}${
        req.observacoes ? ` · ${req.observacoes}` : ''
      }`,
      registrado_por: atendidoPor,
    });

    return true;
  }

  cancelCadRequest(id: string): boolean {
    const all = [...this.getCadRequests()];
    const idx = all.findIndex(r => r.id === id);
    if (idx === -1) return false;
    all[idx] = { ...all[idx], status: 'CANCELADA' };
    this.cadRequestsCache = all;

    if (supabase) {
      Promise.resolve(
        supabase.from('operacoes_solicitacoes_cad').update({ status: 'CANCELADA' }).eq('id', id)
      ).catch(console.error);
    } else if (this.isBrowser()) {
      localStorage.setItem(STORAGE_KEY_CAD_REQUESTS, JSON.stringify(all));
    }
    return true;
  }
}

export const programCardStorage = new ProgramCardStorageService();
