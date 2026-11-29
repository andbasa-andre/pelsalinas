'use client';

import React, { useState, useMemo } from 'react';
import { 
  UserProfile, 
  EscalaMilitar, 
  OfficerDailyDutySummary 
} from '@/lib/types';
import { storage } from '@/lib/storage';
import { Calendar, Users } from 'lucide-react';

interface DailyOfficerDutyProps {
  currentUser: UserProfile;
  militares: EscalaMilitar[];
}

export const DailyOfficerDuty: React.FC<DailyOfficerDutyProps> = ({
  currentUser,
  militares
}) => {
  const [selectedMilitarId, setSelectedMilitarId] = useState<string>(currentUser.id);
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  });

  const dutySummary: OfficerDailyDutySummary | null = useMemo(() => {
    const [ano, mes, dia] = selectedDate.split('-').map(Number);
    const d = new Date(ano, mes - 1, dia);
    return storage.getOfficerDailyDutySummary(selectedMilitarId || currentUser.numero_pm, d);
  }, [selectedMilitarId, selectedDate, currentUser.numero_pm]);

  if (!dutySummary) {
    return (
      <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
        <p className="text-slate-500">Nenhuma informação de escala encontrada para este militar.</p>
      </div>
    );
  }

  const {
    militar,
    dia,
    mes,
    ano,
    diaSemana,
    equipe,
    legenda_codigo,
    legenda_descricao,
    de_servico_hoje,
    total_servicos_mes,
    servico_numero_no_mes,
    servicos_restantes_mes,
    guarnicao_hoje,
    proximos_servicos
  } = dutySummary;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      
      {/* Seletor de Militar e Data de Consulta */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
            Consultar Militar:
          </label>
          <select
            value={selectedMilitarId}
            onChange={(e) => setSelectedMilitarId(e.target.value)}
            className="w-full sm:w-64 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            {militares.filter(m => m.ativo).map(m => (
              <option key={m.id} value={m.id}>
                {m.graduacao} {m.nome_guerra} ({m.numero_pm})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
            Data:
          </label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-full sm:w-auto text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      {/* Cartão Principal: Status do Turno Hoje */}
      <div className={`rounded-2xl p-6 border shadow-md transition-all ${
        de_servico_hoje
          ? 'bg-gradient-to-br from-sky-900 via-slate-900 to-slate-950 text-white border-sky-600/40 shadow-sky-950/30'
          : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-slate-200 dark:border-slate-800'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          
          <div>
            <div className="flex items-center space-x-2 mb-2">
              <span className={`text-xs font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                de_servico_hoje 
                  ? 'bg-sky-500 text-white' 
                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
              }`}>
                {de_servico_hoje ? '• DE SERVIÇO HOJE' : '• FOLGA / DISPENSADO'}
              </span>
              <span className="text-xs text-slate-400 font-medium">
                {diaSemana}, {dia} de {mes}/{ano}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {militar.graduacao} {militar.nome_guerra}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 font-mono mt-0.5">
              Número PM: {militar.numero_pm} • Equipe: <span className="text-sky-400 font-semibold">{equipe || 'Sem equipe'}</span>
            </p>
          </div>

          <div className="flex items-center space-x-3 bg-white/10 dark:bg-slate-800/80 p-3 rounded-xl border border-white/10 dark:border-slate-700">
            <div className="text-center px-2">
              <span className="text-xs uppercase text-slate-400 block">Legenda</span>
              <span className="text-xl font-black text-sky-400">{legenda_codigo}</span>
            </div>
            <div className="h-8 w-px bg-white/20 dark:bg-slate-700" />
            <div className="text-left pr-2">
              <span className="text-xs uppercase text-slate-400 block">Enquadramento</span>
              <span className="text-xs font-semibold block max-w-[170px] truncate">{legenda_descricao}</span>
            </div>
          </div>

        </div>

        {/* Métricas do Militar no Mês */}
        <div className="grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-white/10 dark:border-slate-800 text-center">
          <div className="bg-white/5 dark:bg-slate-800/50 p-2.5 rounded-xl border border-white/5 dark:border-slate-700/50">
            <span className="text-[11px] text-slate-400 block">Total de Serviços no Mês</span>
            <span className="text-lg font-bold text-sky-400">{total_servicos_mes}</span>
          </div>

          <div className="bg-white/5 dark:bg-slate-800/50 p-2.5 rounded-xl border border-white/5 dark:border-slate-700/50">
            <span className="text-[11px] text-slate-400 block">Plantão Atual</span>
            <span className="text-lg font-bold text-emerald-400">{servico_numero_no_mes}º</span>
          </div>

          <div className="bg-white/5 dark:bg-slate-800/50 p-2.5 rounded-xl border border-white/5 dark:border-slate-700/50">
            <span className="text-[11px] text-slate-400 block">Restantes no Mês</span>
            <span className="text-lg font-bold text-amber-400">{servicos_restantes_mes}</span>
          </div>
        </div>

      </div>

      {/* Guarnição de Serviço do Dia */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2">
            <Users className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            <h2 className="font-bold text-base text-slate-900 dark:text-white">
              Guarnição / Militares Escalados no Turno
            </h2>
          </div>
          <span className="text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2.5 py-1 rounded-full font-semibold">
            {guarnicao_hoje.length} militares
          </span>
        </div>

        {guarnicao_hoje.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">Nenhum militar escalado nesta equipe para este dia.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {guarnicao_hoje.map((m) => (
              <div 
                key={m.id} 
                className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                  m.isCurrentUser 
                    ? 'border-sky-400 bg-sky-50/70 dark:bg-sky-950/40 ring-1 ring-sky-400' 
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center space-x-1.5 font-semibold text-xs text-slate-900 dark:text-white">
                    <span className="text-sky-600 dark:text-sky-400">{m.graduacao}</span>
                    <span>{m.militar_nome}</span>
                    {m.isCurrentUser && (
                      <span className="text-[10px] bg-sky-600 text-white px-1.5 py-0.2 rounded font-bold">Você</span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono">
                    PM: {m.militar_numero_pm} • {m.equipe || 'Geral'}
                  </div>
                </div>

                <span className="px-2 py-0.5 rounded text-xs font-bold bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                  {m.legenda_codigo}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Próximos Serviços Escalados no Mês */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex items-center space-x-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <Calendar className="w-5 h-5 text-sky-600 dark:text-sky-400" />
          <h2 className="font-bold text-base text-slate-900 dark:text-white">
            Próximos Serviços no Mês
          </h2>
        </div>

        {proximos_servicos.length === 0 ? (
          <p className="text-xs text-slate-500 py-3 text-center">Nenhum próximo serviço agendado para o restante do mês.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {proximos_servicos.map((s, idx) => (
              <div 
                key={idx}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-center space-y-1"
              >
                <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  {s.diaSemana.slice(0, 3)}
                </div>
                <div className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Dia {s.dia}
                </div>
                <div className="text-[10px] font-semibold text-sky-600 dark:text-sky-400 truncate">
                  {s.equipe || 'Geral'}
                </div>
                <div className="pt-1">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                    {s.legenda_codigo}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};
