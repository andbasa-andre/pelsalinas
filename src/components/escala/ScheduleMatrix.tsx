'use client';

import React, { useState, useMemo } from 'react';
import { 
  MonthlySchedule, 
  EscalaMilitar, 
  ScheduleLegend, 
  UserProfile 
} from '@/lib/types';
import { 
  ChevronLeft, 
  ChevronRight, 
  Copy, 
  Plus, 
  Search, 
  Filter, 
  CheckCircle2, 
  Clock, 
  ShieldCheck, 
  FileCheck 
} from 'lucide-react';

interface ScheduleMatrixProps {
  schedule: MonthlySchedule;
  militares: EscalaMilitar[];
  legends: ScheduleLegend[];
  teams: string[];
  currentUser: UserProfile;
  onUpdateItem: (militarId: string, dia: number, legendaCodigo: string, equipe?: string) => void;
  onUpdateMilitarEquipe: (militarId: string, novaEquipe: string) => void;
  onChangeMonthYear: (mes: number, ano: number) => void;
  onCopyPreviousMonth: () => void;
  onCreateNewSchedule: () => void;
  onToggleStatus: () => void;
  onToggleConferenciaDia: (dia: number) => void;
}

export const ScheduleMatrix: React.FC<ScheduleMatrixProps> = ({
  schedule,
  militares,
  legends,
  teams,
  currentUser,
  onUpdateItem,
  onUpdateMilitarEquipe,
  onChangeMonthYear,
  onCopyPreviousMonth,
  onCreateNewSchedule,
  onToggleStatus,
  onToggleConferenciaDia
}) => {
  const isAdmin = currentUser.role === 'administrador';

  // Estados de filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTeamFilter, setSelectedTeamFilter] = useState('TODAS');
  const [selectedLegendModal, setSelectedLegendModal] = useState<{
    militarId: string;
    militarNome: string;
    dia: number;
    currentCode: string;
    currentEquipe: string;
  } | null>(null);

  const daysInMonth = useMemo(() => {
    return new Date(schedule.ano, schedule.mes, 0).getDate();
  }, [schedule.ano, schedule.mes]);

  const monthNames = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const legendsMap = useMemo(() => {
    return new Map(legends.map(l => [l.codigo, l]));
  }, [legends]);

  // Navegação de mês
  const handlePrevMonth = () => {
    if (schedule.mes === 1) {
      onChangeMonthYear(12, schedule.ano - 1);
    } else {
      onChangeMonthYear(schedule.mes - 1, schedule.ano);
    }
  };

  const handleNextMonth = () => {
    if (schedule.mes === 12) {
      onChangeMonthYear(1, schedule.ano + 1);
    } else {
      onChangeMonthYear(schedule.mes + 1, schedule.ano);
    }
  };

  // Filtragem de militares
  const filteredMilitares = useMemo(() => {
    return militares.filter(m => {
      if (!m.ativo) return false;

      // Pegamos a equipe atual da escala para este militar
      const itemExemplo = schedule.itens.find(i => i.militar_id === m.id);
      const equipeAtual = itemExemplo?.equipe || m.equipe_padrao || '';

      const matchTeam = selectedTeamFilter === 'TODAS' || equipeAtual === selectedTeamFilter;
      const term = searchTerm.toLowerCase();
      const matchSearch = 
        m.nome_guerra.toLowerCase().includes(term) ||
        m.numero_pm.toLowerCase().includes(term) ||
        m.graduacao.toLowerCase().includes(term);

      return matchTeam && matchSearch;
    });
  }, [militares, schedule.itens, selectedTeamFilter, searchTerm]);

  // Helper para mapa de itens (militarId_dia -> item)
  const itemsMap = useMemo(() => {
    const map = new Map<string, string>();
    schedule.itens.forEach(it => {
      map.set(`${it.militar_id}_${it.dia_mes}`, it.legenda_codigo);
    });
    return map;
  }, [schedule.itens]);

  // Helper para mapa de equipes (militarId -> equipe na escala)
  const militarEquipeMap = useMemo(() => {
    const map = new Map<string, string>();
    schedule.itens.forEach(it => {
      if (it.equipe) {
        map.set(it.militar_id, it.equipe);
      }
    });
    return map;
  }, [schedule.itens]);

  // Totais de serviços por militar no mês
  const militarTotals = useMemo(() => {
    const map = new Map<string, number>();
    schedule.itens.forEach(it => {
      const leg = legendsMap.get(it.legenda_codigo);
      if (leg?.conta_como_servico) {
        const curr = map.get(it.militar_id) || 0;
        map.set(it.militar_id, curr + 1);
      }
    });
    return map;
  }, [schedule.itens, legendsMap]);

  // Totais de militares de serviço por dia do mês
  const dailyServiceTotals = useMemo(() => {
    const counts: number[] = new Array(daysInMonth + 1).fill(0);
    schedule.itens.forEach(it => {
      if (it.dia_mes >= 1 && it.dia_mes <= daysInMonth) {
        const leg = legendsMap.get(it.legenda_codigo);
        if (leg?.conta_como_servico) {
          counts[it.dia_mes]++;
        }
      }
    });
    return counts;
  }, [schedule.itens, daysInMonth, legendsMap]);

  // Dias da semana para o cabeçalho
  const daysHeader = useMemo(() => {
    const list = [];
    const dayLabels = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(schedule.ano, schedule.mes - 1, d);
      const dayOfWeek = date.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      list.push({
        dia: d,
        label: dayLabels[dayOfWeek],
        isWeekend
      });
    }
    return list;
  }, [schedule.ano, schedule.mes, daysInMonth]);

  const handleCellClick = (militar: EscalaMilitar, dia: number) => {
    if (!isAdmin) return;
    const currentCode = itemsMap.get(`${militar.id}_${dia}`) || 'F';
    const currentEquipe = militarEquipeMap.get(militar.id) || militar.equipe_padrao || '';
    setSelectedLegendModal({
      militarId: militar.id,
      militarNome: `${militar.graduacao} ${militar.nome_guerra}`,
      dia,
      currentCode,
      currentEquipe
    });
  };

  return (
    <div className="space-y-4">
      
      {/* Barra de Controle de Mês e Ações da Escala */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          
          {/* Seletor de Mês e Ano */}
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
              <button
                onClick={handlePrevMonth}
                className="p-1.5 rounded-md hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors"
                title="Mês anterior"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              
              <div className="px-3 py-1 font-bold text-slate-900 dark:text-white text-base sm:text-lg min-w-[180px] text-center">
                {monthNames[schedule.mes - 1]} / {schedule.ano}
              </div>

              <button
                onClick={handleNextMonth}
                className="p-1.5 rounded-md hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors"
                title="Próximo mês"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Status da Escala */}
            <div className="flex items-center space-x-2">
              <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                schedule.status === 'PUBLICADA'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
              }`}>
                {schedule.status === 'PUBLICADA' ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600 dark:text-emerald-400" />
                    Publicada
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5 mr-1 text-amber-600 dark:text-amber-400" />
                    Rascunho
                  </>
                )}
              </span>

              {isAdmin && (
                <button
                  onClick={onToggleStatus}
                  className="text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 underline font-medium"
                >
                  {schedule.status === 'PUBLICADA' ? 'Mudar para Rascunho' : 'Publicar Escala'}
                </button>
              )}
            </div>
          </div>

          {/* Ações Administrativas */}
          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={onCopyPreviousMonth}
                className="inline-flex items-center px-3 py-2 text-xs font-medium rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors"
                title="Copiar estrutura de equipes do mês anterior"
              >
                <Copy className="w-3.5 h-3.5 mr-1.5" />
                Copiar Mês Anterior
              </button>

              <button
                onClick={onCreateNewSchedule}
                className="inline-flex items-center px-3 py-2 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-700 text-white shadow-sm transition-colors"
                title="Limpar e gerar nova escala em branco"
              >
                <Plus className="w-3.5 h-3.5 mr-1.5" />
                Nova Escala Zerada
              </button>
            </div>
          )}

        </div>

        {/* Barra de Filtros e Busca */}
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          
          <div className="flex items-center space-x-3 w-full sm:w-auto">
            {/* Campo de Busca */}
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar militar, PM, graduação..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            {/* Filtro por Equipe */}
            <div className="flex items-center space-x-1.5">
              <Filter className="w-4 h-4 text-slate-400 hidden sm:inline" />
              <select
                value={selectedTeamFilter}
                onChange={(e) => setSelectedTeamFilter(e.target.value)}
                className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-200 font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="TODAS">Todas as Equipes</option>
                {teams.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400">
            Exibindo <span className="font-semibold text-slate-800 dark:text-slate-200">{filteredMilitares.length}</span> de {militares.length} militares
          </div>

        </div>
      </div>

      {/* Legendas Rápidas (Barra informativa) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-slate-700 dark:text-slate-300 mr-2 flex items-center">
          <ShieldCheck className="w-3.5 h-3.5 mr-1 text-sky-500" />
          Legendas:
        </span>
        {legends.slice(0, 8).map(leg => (
          <div key={leg.codigo} className="flex items-center space-x-1.5 bg-slate-50 dark:bg-slate-800/80 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700">
            <span className={`px-1.5 py-0.2 rounded text-[11px] font-bold ${leg.cor_badge}`}>
              {leg.codigo}
            </span>
            <span className="text-slate-600 dark:text-slate-300 text-[11px] truncate max-w-[130px]">
              {leg.descricao}
            </span>
          </div>
        ))}
      </div>

      {/* Grid Principal da Escala Mensal */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto max-h-[680px] relative scrollbar-thin">
          <table className="w-full text-xs text-left border-collapse">
            
            {/* Cabeçalho */}
            <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 uppercase tracking-wider font-semibold border-b border-slate-300 dark:border-slate-700 shadow-sm">
              <tr>
                <th className="p-2.5 w-10 text-center sticky left-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700">#</th>
                <th className="p-2.5 min-w-[190px] sticky left-10 z-30 bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700">
                  Militar
                </th>
                <th className="p-2.5 min-w-[140px] text-center border-r border-slate-300 dark:border-slate-700">
                  Equipe
                </th>
                
                {/* Colunas dos Dias 1 a N */}
                {daysHeader.map(d => {
                  const isConferido = (schedule.dias_conferidos || []).includes(d.dia);
                  return (
                    <th
                      key={d.dia}
                      onClick={() => isAdmin && onToggleConferenciaDia(d.dia)}
                      title={isAdmin ? `Clique para alternar conferência do dia ${d.dia}` : `Dia ${d.dia}`}
                      className={`p-1 w-8 text-center border-r border-slate-200 dark:border-slate-700 cursor-pointer select-none transition-colors ${
                        d.isWeekend 
                          ? 'bg-slate-200/90 dark:bg-slate-700/80 font-bold text-sky-700 dark:text-sky-300' 
                          : ''
                      } ${isConferido ? 'ring-2 ring-emerald-500 ring-inset' : ''}`}
                    >
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">{d.label}</div>
                      <div className="text-xs font-bold">{d.dia}</div>
                    </th>
                  );
                })}

                <th className="p-2.5 min-w-[65px] text-center font-bold bg-slate-200 dark:bg-slate-700/90 sticky right-0 z-20">
                  Total
                </th>
              </tr>
            </thead>

            {/* Corpo da Tabela */}
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredMilitares.map((militar, idx) => {
                const equipeAtual = militarEquipeMap.get(militar.id) || militar.equipe_padrao || '';
                const totalServicos = militarTotals.get(militar.id) || 0;

                return (
                  <tr 
                    key={militar.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    {/* Ordem */}
                    <td className="p-2 text-center text-slate-400 dark:text-slate-500 font-mono text-[11px] sticky left-0 z-10 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
                      {idx + 1}
                    </td>

                    {/* Nome do Militar */}
                    <td className="p-2 sticky left-10 z-10 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
                      <div className="font-semibold text-slate-900 dark:text-white flex items-center space-x-1">
                        <span className="text-sky-600 dark:text-sky-400 font-bold">{militar.graduacao}</span>
                        <span>{militar.nome_guerra}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {militar.numero_pm}
                      </div>
                    </td>

                    {/* Equipe Operacional */}
                    <td className="p-1.5 text-center border-r border-slate-200 dark:border-slate-800">
                      {isAdmin ? (
                        <select
                          value={equipeAtual}
                          onChange={(e) => onUpdateMilitarEquipe(militar.id, e.target.value)}
                          className="w-full text-[11px] font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-1 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-sky-500"
                        >
                          <option value="">Sem Equipe</option>
                          {teams.map(t => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                          {equipeAtual || '—'}
                        </span>
                      )}
                    </td>

                    {/* Células dos Dias 1 a N */}
                    {daysHeader.map(d => {
                      const code = itemsMap.get(`${militar.id}_${d.dia}`) || 'F';
                      const leg = legendsMap.get(code);
                      const isWeekend = d.isWeekend;

                      return (
                        <td
                          key={d.dia}
                          onClick={() => handleCellClick(militar, d.dia)}
                          className={`p-1 text-center border-r border-slate-100 dark:border-slate-800/80 transition-colors ${
                            isAdmin ? 'cursor-pointer hover:ring-2 hover:ring-sky-500 hover:ring-inset' : ''
                          } ${isWeekend ? 'bg-slate-50/70 dark:bg-slate-800/30' : ''}`}
                        >
                          <span className={`inline-block w-6 h-6 leading-6 rounded text-[11px] font-bold select-none ${
                            leg?.cor_badge || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}>
                            {code}
                          </span>
                        </td>
                      );
                    })}

                    {/* Total de Serviços */}
                    <td className="p-2 text-center font-bold text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800/80 sticky right-0 z-10 border-l border-slate-200 dark:border-slate-700">
                      <span className={`px-2 py-0.5 rounded-full text-xs ${
                        totalServicos > 0 ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-300' : 'text-slate-400'
                      }`}>
                        {totalServicos}
                      </span>
                    </td>

                  </tr>
                );
              })}
            </tbody>

            {/* Rodapé com Totalizadores Diários */}
            <tfoot className="sticky bottom-0 z-20 bg-slate-100 dark:bg-slate-800 border-t-2 border-slate-300 dark:border-slate-700 font-bold text-slate-800 dark:text-slate-200 shadow-md">
              <tr>
                <td colSpan={3} className="p-2 text-right sticky left-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700">
                  <div className="flex items-center justify-end space-x-1 text-xs">
                    <FileCheck className="w-3.5 h-3.5 text-sky-600" />
                    <span>Efetivo de Serviço no Dia:</span>
                  </div>
                </td>

                {daysHeader.map(d => {
                  const count = dailyServiceTotals[d.dia] || 0;
                  return (
                    <td key={d.dia} className="p-1 text-center border-r border-slate-200 dark:border-slate-700">
                      <span className={`text-[11px] font-mono ${count > 0 ? 'text-sky-600 dark:text-sky-400 font-bold' : 'text-slate-400'}`}>
                        {count}
                      </span>
                    </td>
                  );
                })}

                <td className="p-2 text-center sticky right-0 z-20 bg-slate-200 dark:bg-slate-700/90 text-xs">
                  {dailyServiceTotals.reduce((a, b) => a + b, 0)}
                </td>
              </tr>
            </tfoot>

          </table>
        </div>
      </div>

      {/* Modal / Quick Picker para Troca de Legenda */}
      {selectedLegendModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Alterar Escala — Dia {selectedLegendModal.dia}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedLegendModal.militarNome} • {selectedLegendModal.currentEquipe || 'Sem equipe'}
                </p>
              </div>
              <button
                onClick={() => setSelectedLegendModal(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            {/* Seleção de Legenda */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Selecione a Legenda de Serviço:
              </label>
              
              <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                {legends.map(leg => (
                  <button
                    key={leg.codigo}
                    type="button"
                    onClick={() => {
                      onUpdateItem(
                        selectedLegendModal.militarId,
                        selectedLegendModal.dia,
                        leg.codigo,
                        selectedLegendModal.currentEquipe
                      );
                      setSelectedLegendModal(null);
                    }}
                    className={`flex items-center space-x-2 p-2 rounded-lg border text-left transition-all ${
                      selectedLegendModal.currentCode === leg.codigo
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 ring-2 ring-sky-400'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className={`px-2 py-0.5 rounded text-xs font-bold shrink-0 ${leg.cor_badge}`}>
                      {leg.codigo}
                    </span>
                    <span className="text-xs text-slate-800 dark:text-slate-200 truncate">
                      {leg.descricao}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedLegendModal(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
              >
                Fechar
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
