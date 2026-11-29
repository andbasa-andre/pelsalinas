'use client';

import React, { useMemo } from 'react';
import { MonthlySchedule, EscalaMilitar, ScheduleLegend } from '@/lib/types';
import { Printer, ArrowLeft } from 'lucide-react';

interface PrintScheduleProps {
  schedule: MonthlySchedule;
  militares: EscalaMilitar[];
  legends: ScheduleLegend[];
  onBack: () => void;
}

export const PrintSchedule: React.FC<PrintScheduleProps> = ({
  schedule,
  militares,
  legends,
  onBack
}) => {
  const daysInMonth = useMemo(() => {
    return new Date(schedule.ano, schedule.mes, 0).getDate();
  }, [schedule.ano, schedule.mes]);

  const monthNames = [
    'JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO',
    'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'
  ];

  const legendsMap = useMemo(() => {
    return new Map(legends.map(l => [l.codigo, l]));
  }, [legends]);

  const activeMilitares = useMemo(() => {
    return militares.filter(m => m.ativo).sort((a, b) => a.ordem - b.ordem);
  }, [militares]);

  const itemsMap = useMemo(() => {
    const map = new Map<string, string>();
    schedule.itens.forEach(it => {
      map.set(`${it.militar_id}_${it.dia_mes}`, it.legenda_codigo);
    });
    return map;
  }, [schedule.itens]);

  const militarEquipeMap = useMemo(() => {
    const map = new Map<string, string>();
    schedule.itens.forEach(it => {
      if (it.equipe) {
        map.set(it.militar_id, it.equipe);
      }
    });
    return map;
  }, [schedule.itens]);

  const daysHeader = useMemo(() => {
    const list = [];
    const dayLabels = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(schedule.ano, schedule.mes - 1, d);
      const dayOfWeek = date.getDay();
      list.push({
        dia: d,
        label: dayLabels[dayOfWeek],
        isWeekend: dayOfWeek === 0 || dayOfWeek === 6
      });
    }
    return list;
  }, [schedule.ano, schedule.mes, daysInMonth]);

  return (
    <div className="space-y-6">
      
      {/* Botões de Ação na Tela (Ocultos na Impressão) */}
      <div className="no-print flex items-center justify-between bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <button
          onClick={onBack}
          className="inline-flex items-center px-3 py-2 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          Voltar para a Matriz
        </button>

        <button
          onClick={() => window.print()}
          className="inline-flex items-center px-5 py-2.5 text-xs font-bold rounded-xl bg-sky-600 hover:bg-sky-700 text-white shadow-md transition-all"
        >
          <Printer className="w-4 h-4 mr-2" />
          Imprimir / Salvar em PDF (A4 Paisagem)
        </button>
      </div>

      {/* DOCUMENTO OFICIAL DE ESCALA DE SERVIÇO */}
      <div className="bg-white text-black p-6 sm:p-8 rounded-2xl border border-slate-300 shadow-sm font-sans">
        
        {/* Cabeçalho Oficial */}
        <div className="text-center border-b-2 border-black pb-3 mb-3">
          <h2 className="text-xs font-bold tracking-wider">POLÍCIA MILITAR DE MINAS GERAIS</h2>
          <h3 className="text-[11px] font-semibold">2ª CIA PM IND / 1º PELOTÃO PM — SALINAS</h3>
          <h1 className="text-sm font-extrabold uppercase mt-1 tracking-tight">
            ESCALA GERAL DE SERVIÇO OPERACIONAL — {monthNames[schedule.mes - 1]} / {schedule.ano}
          </h1>
        </div>

        {/* Tabela de Impressão */}
        <div className="overflow-x-auto">
          <table className="print-matrix-table w-full border-collapse text-[10px]">
            <thead>
              <tr className="bg-slate-100 font-bold">
                <th className="border border-black p-1 w-6 text-center">Nº</th>
                <th className="border border-black p-1 text-left min-w-[140px]">GRAD / NOME GUERRA</th>
                <th className="border border-black p-1 text-center min-w-[80px]">NÚMERO PM</th>
                <th className="border border-black p-1 text-center min-w-[90px]">EQUIPE</th>
                {daysHeader.map(d => (
                  <th 
                    key={d.dia} 
                    className={`border border-black p-0.5 w-6 text-center ${d.isWeekend ? 'bg-slate-200' : ''}`}
                  >
                    <div className="text-[8px] leading-tight">{d.label}</div>
                    <div className="font-bold">{d.dia}</div>
                  </th>
                ))}
                <th className="border border-black p-1 w-8 text-center font-bold">TOT</th>
              </tr>
            </thead>
            <tbody>
              {activeMilitares.map((m, idx) => {
                const equipe = militarEquipeMap.get(m.id) || m.equipe_padrao || '';
                let totalServicos = 0;

                return (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="border border-black p-0.5 text-center font-mono text-[9px]">{idx + 1}</td>
                    <td className="border border-black p-0.5 text-left font-semibold truncate max-w-[140px]">
                      {m.graduacao} {m.nome_guerra}
                    </td>
                    <td className="border border-black p-0.5 text-center font-mono text-[9px]">
                      {m.numero_pm}
                    </td>
                    <td className="border border-black p-0.5 text-center text-[9px] truncate max-w-[90px]">
                      {equipe || '—'}
                    </td>
                    {daysHeader.map(d => {
                      const code = itemsMap.get(`${m.id}_${d.dia}`) || 'F';
                      const leg = legendsMap.get(code);
                      if (leg?.conta_como_servico) totalServicos++;

                      return (
                        <td 
                          key={d.dia} 
                          className={`border border-black p-0.5 text-center font-bold text-[9px] ${
                            d.isWeekend ? 'bg-slate-100' : ''
                          }`}
                        >
                          {code}
                        </td>
                      );
                    })}
                    <td className="border border-black p-0.5 text-center font-bold bg-slate-100">
                      {totalServicos}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Quadro de Legendas no Rodapé */}
        <div className="mt-4 pt-2 border-t border-slate-300">
          <div className="text-[9px] font-bold uppercase mb-1">Quadro de Legendas de Serviço:</div>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-x-2 gap-y-1 text-[8.5px]">
            {legends.map(l => (
              <div key={l.codigo} className="flex items-center space-x-1">
                <span className="font-bold font-mono">[{l.codigo}]</span>
                <span className="truncate">{l.descricao}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Bloco de Assinaturas */}
        <div className="mt-8 pt-6 grid grid-cols-2 gap-8 text-center text-[10px]">
          <div>
            <div className="w-48 border-t border-black mx-auto mb-1"></div>
            <div className="font-bold">OFICIAL / SARGENTO ESCALANTE</div>
            <div className="text-[9px] text-slate-600">Responsável pela Confecção da Escala</div>
          </div>
          <div>
            <div className="w-48 border-t border-black mx-auto mb-1"></div>
            <div className="font-bold">COMANDANTE DO PELOTÃO PM</div>
            <div className="text-[9px] text-slate-600">Visto / Aprovado</div>
          </div>
        </div>

      </div>

    </div>
  );
};
