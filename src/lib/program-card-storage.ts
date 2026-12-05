import { ProgramCardDemand, DemandPriority } from './types';
import { supabase } from './supabase';
import { operationsStorage } from './operations-storage';

const STORAGE_KEY_DEMANDS = 'sgp_pm_cartao_programa_demandas_v1';

const PRIORITY_WEIGHT: Record<DemandPriority, number> = {
  URGENTE: 0,
  IMPORTANTE: 1,
  NORMAL: 2,
};

class ProgramCardStorageService {
  private demandsCache: ProgramCardDemand[] | null = null;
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
        const { data, error } = await client
          .from('cartao_programa_demandas')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && data) {
          this.demandsCache = (data as ProgramCardDemand[]).map(d => ({
            ...d,
            concluida_datas: Array.isArray(d.concluida_datas) ? d.concluida_datas : [],
          }));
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
}

export const programCardStorage = new ProgramCardStorageService();
