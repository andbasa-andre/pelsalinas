'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Shield,
  Calendar,
  Target,
  ClipboardCheck,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Megaphone,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Trash2,
  X,
  Check,
  Repeat,
  CalendarDays,
  BarChart3,
  Search,
} from 'lucide-react';
import { storage } from '@/lib/storage';
import { operationsStorage } from '@/lib/operations-storage';
import { programCardStorage } from '@/lib/program-card-storage';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  UserProfile,
  OperationNature,
  OperationGroup,
  OperationGroupTeamGoal,
  OperationRecord,
  OperationScheduleItem,
  ProgramCardDemand,
  DemandPriority,
  DemandRecurrence,
} from '@/lib/types';

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const WEEKDAY_FULL = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

function formatDateBR(dateStr: string): string {
  const [y, m, d] = dateStr.split('-');
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}

function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export default function CartaoProgramaPage() {
  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedTeam, setSelectedTeam] = useState<string>('');
  const [viewMode, setViewMode] = useState<'ordem' | 'gerenciar'>('ordem');
  const [showOnlyPendingGoals, setShowOnlyPendingGoals] = useState<boolean>(true);
  const [goalSearch, setGoalSearch] = useState<string>('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Theme & User
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile>(() => storage.getCurrentUser());
  const [availableUsers, setAvailableUsers] = useState<UserProfile[]>(() => storage.getUsers());
  const [notification, setNotification] = useState<string | null>(null);

  // Domain Data
  const [teams, setTeams] = useState<string[]>([]);
  const [natures, setNatures] = useState<OperationNature[]>([]);
  const [groups, setGroups] = useState<OperationGroup[]>([]);
  const [goals, setGoals] = useState<OperationGroupTeamGoal[]>([]);
  const [records, setRecords] = useState<OperationRecord[]>([]);
  const [schedules, setSchedules] = useState<OperationScheduleItem[]>([]);
  const [demands, setDemands] = useState<ProgramCardDemand[]>([]);

  // Modal: Nova Demanda
  const [isDemandModalOpen, setIsDemandModalOpen] = useState(false);
  const [demandForm, setDemandForm] = useState<{
    equipe: string;
    titulo: string;
    mensagem: string;
    prioridade: DemandPriority;
    tipo_recorrencia: DemandRecurrence;
    data_inicio: string;
    data_fim: string;
  }>({
    equipe: 'TODAS',
    titulo: '',
    mensagem: '',
    prioridade: 'NORMAL',
    tipo_recorrencia: 'UNICO_DIA',
    data_inicio: todayStr,
    data_fim: todayStr,
  });
  const [demandError, setDemandError] = useState<string | null>(null);

  const [selYear, selMonth, selDay] = useMemo(() => {
    const parts = selectedDate.split('-').map(Number);
    return [parts[0] || new Date().getFullYear(), parts[1] || new Date().getMonth() + 1, parts[2] || 1];
  }, [selectedDate]);

  const selectedWeekdayName = useMemo(() => {
    const dt = new Date(selYear, selMonth - 1, selDay);
    return WEEKDAY_FULL[dt.getDay()];
  }, [selYear, selMonth, selDay]);

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3200);
  };

  const loadData = () => {
    const loadedTeams = operationsStorage.getEscalaTeams();
    setTeams(loadedTeams);
    setSelectedTeam(prev => {
      if (prev && loadedTeams.includes(prev)) return prev;
      if (currentUser.equipe_padrao && loadedTeams.includes(currentUser.equipe_padrao)) {
        return currentUser.equipe_padrao;
      }
      return loadedTeams[0] || '';
    });
    setNatures(operationsStorage.getNatures());
    setGroups(operationsStorage.getGroups());
    setGoals(operationsStorage.getGoals(selMonth, selYear));
    setRecords(operationsStorage.getRecords(selMonth, selYear));
    setSchedules(operationsStorage.getSchedules(selMonth, selYear));
    setDemands(programCardStorage.getDemands());
    setAvailableUsers(storage.getUsers());
  };

  useEffect(() => {
    setMounted(true);
    const savedTheme = localStorage.getItem('sgp_theme');
    if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
      setIsDark(true);
    } else {
      document.documentElement.classList.remove('dark');
      setIsDark(false);
    }
    loadData();
    if (isSupabaseConfigured()) {
      setIsSyncing(true);
      programCardStorage.syncFromSupabase().then(() => {
        loadData();
        setIsSyncing(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selMonth, selYear]);

  const toggleTheme = () => {
    if (isDark) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('sgp_theme', 'light');
      setIsDark(false);
    } else {
      document.documentElement.classList.add('dark');
      localStorage.setItem('sgp_theme', 'dark');
      setIsDark(true);
    }
  };

  const naturesMap = useMemo(() => {
    const m = new Map<string, OperationNature>();
    natures.forEach(n => m.set(n.codigo, n));
    return m;
  }, [natures]);

  const groupsMap = useMemo(() => {
    const m = new Map<string, OperationGroup>();
    groups.forEach(g => m.set(g.id, g));
    return m;
  }, [groups]);

  // Demandas ativas para a equipe e data selecionadas
  const teamDemandsToday = useMemo(() => {
    if (!selectedTeam) return [];
    return programCardStorage.getDemandsForTeamAndDate(selectedTeam, selectedDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demands, selectedTeam, selectedDate]);

  // Operações agendadas no cronograma para a equipe na data selecionada
  const teamSchedulesToday = useMemo(() => {
    if (!selectedTeam) return [];
    return schedules.filter(s => s.equipe === selectedTeam && s.data === selectedDate);
  }, [schedules, selectedTeam, selectedDate]);

  // Metas mensais da equipe agrupadas por Grupo & Natureza
  const teamMonthlyGoals = useMemo(() => {
    if (!selectedTeam) return [];
    const teamGoals = goals.filter(g => g.equipe === selectedTeam && g.meta_quantidade > 0);
    if (teamGoals.length === 0) return [];

    return groups
      .map(grp => {
        const grpGoals = teamGoals.filter(g => g.grupo_id === grp.id);
        if (grpGoals.length === 0) return null;

        const perNature = grpGoals.filter(g => g.natureza_codigo && g.natureza_codigo !== '');
        const items =
          perNature.length > 0
            ? perNature.map(g => {
                const natCode = g.natureza_codigo || '';
                const realized = records.reduce((sum, r) => {
                  if (r.equipe !== selectedTeam || r.natureza_codigo !== natCode) return sum;
                  const matchesGrp = r.grupo_id
                    ? r.grupo_id === grp.id
                    : grp.natureza_codigos.includes(r.natureza_codigo);
                  return matchesGrp ? sum + (r.quantidade || 1) : sum;
                }, 0);
                return {
                  codigo: natCode,
                  descricao: naturesMap.get(natCode)?.descricao || natCode,
                  meta: g.meta_quantidade,
                  realizado: realized,
                };
              })
            : grpGoals.map(g => {
                const realized = records.reduce((sum, r) => {
                  if (r.equipe !== selectedTeam) return sum;
                  const matchesGrp = r.grupo_id
                    ? r.grupo_id === grp.id
                    : grp.natureza_codigos.includes(r.natureza_codigo);
                  return matchesGrp ? sum + (r.quantidade || 1) : sum;
                }, 0);
                return {
                  codigo: '',
                  descricao: 'Meta Geral do Grupo',
                  meta: g.meta_quantidade,
                  realizado: realized,
                };
              });

        const totalMeta = items.reduce((s, i) => s + i.meta, 0);
        const totalReal = items.reduce((s, i) => s + i.realizado, 0);

        return {
          grupo: grp,
          items,
          totalMeta,
          totalReal,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [selectedTeam, goals, groups, records, naturesMap]);

  const monthSummary = useMemo(() => {
    const totalMeta = teamMonthlyGoals.reduce((s, g) => s + g.totalMeta, 0);
    const totalReal = teamMonthlyGoals.reduce((s, g) => s + g.totalReal, 0);
    return { totalMeta, totalReal };
  }, [teamMonthlyGoals]);

  // Handlers
  const openNewDemandModal = () => {
    setDemandForm({
      equipe: selectedTeam || 'TODAS',
      titulo: '',
      mensagem: '',
      prioridade: 'NORMAL',
      tipo_recorrencia: 'UNICO_DIA',
      data_inicio: selectedDate,
      data_fim: selectedDate,
    });
    setDemandError(null);
    setIsDemandModalOpen(true);
  };

  const handleSaveDemand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!demandForm.titulo.trim() || !demandForm.mensagem.trim()) {
      setDemandError('Informe o título e a orientação/mensagem.');
      return;
    }
    if (demandForm.tipo_recorrencia === 'VARIOS_DIAS' && demandForm.data_fim < demandForm.data_inicio) {
      setDemandError('A data final deve ser igual ou posterior à data inicial.');
      return;
    }

    programCardStorage.addDemand({
      equipe: demandForm.equipe,
      titulo: demandForm.titulo.trim(),
      mensagem: demandForm.mensagem.trim(),
      prioridade: demandForm.prioridade,
      tipo_recorrencia: demandForm.tipo_recorrencia,
      data_inicio: demandForm.data_inicio,
      data_fim: demandForm.tipo_recorrencia === 'VARIOS_DIAS' ? demandForm.data_fim : undefined,
      criado_por: currentUser.nome_guerra,
    });

    showToast('Demanda / Orientação registrada no Cartão Programa!');
    setIsDemandModalOpen(false);
    loadData();
  };

  const handleToggleDemandDone = (id: string) => {
    programCardStorage.toggleDemandDoneForDate(id, selectedDate);
    loadData();
  };

  const handleDeleteDemand = (id: string) => {
    if (!confirm('Deseja excluir esta demanda/orientação?')) return;
    programCardStorage.deleteDemand(id);
    showToast('Demanda removida.');
    loadData();
  };

  const handleCompleteScheduleToday = (item: OperationScheduleItem) => {
    operationsStorage.updateScheduleStatus(item.id, 'REALIZADA');
    operationsStorage.addRecord({
      data: item.data,
      equipe: item.equipe,
      natureza_codigo: item.natureza_codigo,
      grupo_id: item.grupo_id,
      quantidade: 1,
      observacoes: item.observacoes
        ? `${item.horario_inicio ? `[Cartão Programa ${item.horario_inicio}] ` : ''}${item.observacoes}`
        : 'Cumprida via Cartão Programa',
      registrado_por: currentUser.nome_guerra,
    });
    showToast('Operação concluída e contabilizada na meta do mês!');
    loadData();
  };

  const handleQuickRegisterOperation = (grupoId: string, natCode: string) => {
    if (!selectedTeam || !natCode) return;
    operationsStorage.addRecord({
      data: selectedDate,
      equipe: selectedTeam,
      natureza_codigo: natCode,
      grupo_id: grupoId,
      quantidade: 1,
      observacoes: 'Lançamento rápido via Cartão Programa',
      registrado_por: currentUser.nome_guerra,
    });
    showToast(`+1 operação ${natCode} registrada para ${selectedTeam}!`);
    loadData();
  };

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f7fb] dark:bg-[#070b13]">
        <div className="w-8 h-8 rounded-full border-4 border-emerald-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f7fb] dark:bg-[#070b13] text-slate-900 dark:text-slate-100 transition-colors pb-16 font-sans">
      {notification && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white dark:bg-sky-600 px-4 py-2.5 rounded-xl shadow-2xl flex items-center space-x-2 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-white" />
          <span>{notification}</span>
        </div>
      )}

      {/* HEADER */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0c121e]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80 px-4 sm:px-6 py-2.5">
        <div className="max-w-[1700px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-black text-sm shadow-sm">
              <Shield className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-extrabold text-slate-900 dark:text-white text-sm sm:text-base tracking-tight">
                  2º Pelotão Salinas
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-bold">
                  Cartão Programa
                </span>
                {isSupabaseConfigured() && (
                  <span className="hidden sm:inline-flex items-center space-x-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold">
                    <span className={`w-1.5 h-1.5 rounded-full ${isSyncing ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'}`} />
                    <span>{isSyncing ? 'Sincronizando...' : 'Online'}</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                11ª RPM - 2ª Cia PM Ind
              </p>
            </div>
          </div>

          {/* Seletor de Módulo */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800/90 p-1 rounded-full border border-slate-200 dark:border-slate-700">
            <Link
              href="/"
              className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Escala Mensal</span>
            </Link>
            <Link
              href="/operacoes"
              className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <Target className="w-3.5 h-3.5" />
              <span>Operações</span>
            </Link>
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-sm">
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Cartão Programa</span>
            </span>
          </div>

          {/* Perfil & Dark Mode */}
          <div className="flex items-center space-x-2.5">
            <div className="flex items-center space-x-2 bg-slate-100 dark:bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700">
              <select
                value={currentUser.id}
                onChange={(e) => {
                  const u = availableUsers.find(x => x.id === e.target.value);
                  if (u) {
                    storage.setCurrentUser(u.id);
                    setCurrentUser(u);
                  }
                }}
                className="bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer pr-1"
              >
                {availableUsers.map(u => (
                  <option key={u.id} value={u.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                    {u.nome_guerra}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={toggleTheme}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors"
            >
              {isDark ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Claro</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-slate-700" />
                  <span className="hidden sm:inline">Escuro</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1700px] mx-auto px-3 sm:px-6 py-5 space-y-5">
        {/* TOP TITLE & ACTION BAR */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Cartão Programa — Ordem de Serviço
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Visão rápida do turno: demandas específicas, operações agendadas para o dia e metas mensais da equipe
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1 shadow-xs">
              <button
                onClick={() => setViewMode('ordem')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  viewMode === 'ordem'
                    ? 'bg-slate-900 text-white dark:bg-sky-600'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Ordem do Dia
              </button>
              <button
                onClick={() => setViewMode('gerenciar')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  viewMode === 'gerenciar'
                    ? 'bg-slate-900 text-white dark:bg-sky-600'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Todas as Demandas ({demands.length})
              </button>
            </div>

            <button
              onClick={openNewDemandModal}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Nova Demanda / Orientação</span>
            </button>
          </div>
        </div>

        {/* ===================================================================== */}
        {/* MODO 1: ORDEM DO DIA DA EQUIPE */}
        {/* ===================================================================== */}
        {viewMode === 'ordem' && (
          <div className="space-y-5">
            {/* Barra Compacta de Seleção de Equipe e Data */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl px-4 py-3 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-3">
              {/* Seletor de Equipe */}
              <div className="flex items-center space-x-3">
                <span className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                  Equipe de Serviço:
                </span>
                <select
                  value={selectedTeam}
                  onChange={e => setSelectedTeam(e.target.value)}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-mono text-xs font-extrabold shadow-xs focus:outline-none cursor-pointer"
                >
                  {teams.map(eq => (
                    <option key={eq} value={eq} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                      {eq}
                    </option>
                  ))}
                </select>
              </div>

              {/* Seletor de Data */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
                <div className="flex items-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-1 space-x-1">
                  <button
                    onClick={() => setSelectedDate(prev => addDays(prev, -1))}
                    title="Dia anterior"
                    className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={e => e.target.value && setSelectedDate(e.target.value)}
                    className="bg-transparent text-xs font-bold px-2 py-1 focus:outline-none text-slate-900 dark:text-white"
                  />
                  <button
                    onClick={() => setSelectedDate(prev => addDays(prev, 1))}
                    title="Próximo dia"
                    className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                {selectedDate !== todayStr && (
                  <button
                    onClick={() => setSelectedDate(todayStr)}
                    className="px-3 py-2 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-800 dark:bg-sky-950 dark:text-sky-300 text-xs font-bold"
                  >
                    Hoje
                  </button>
                )}
              </div>
            </div>

            {/* Resumo Rápido do Turno */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Demandas / Orientações ({formatDateBR(selectedDate)})
                  </div>
                  <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                    {teamDemandsToday.length}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {teamDemandsToday.filter(d => !d.concluida_datas.includes(selectedDate)).length} pendente(s) hoje
                  </div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Megaphone className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Agendadas para {selectedWeekdayName}
                  </div>
                  <div className="text-2xl font-black text-sky-600 dark:text-sky-400 mt-1">
                    {teamSchedulesToday.length}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {teamSchedulesToday.filter(s => s.status === 'PROGRAMADA').length} programada(s)
                  </div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                  <CalendarDays className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Metas de {MONTH_NAMES[selMonth - 1]} ({selectedTeam})
                  </div>
                  <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                    {monthSummary.totalReal} / {monthSummary.totalMeta}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {Math.max(0, monthSummary.totalMeta - monthSummary.totalReal)} restante(s) no mês
                  </div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <BarChart3 className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* GRID PRINCIPAL DE ORDEM DE SERVIÇO */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* COLUNA ESQUERDA (7 cols): DEMANDAS + CRONOGRAMA DO DIA */}
              <div className="lg:col-span-7 space-y-5">
                {/* BLOCO 1: DEMANDAS E ORIENTAÇÕES */}
                <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
                  <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Megaphone className="w-4 h-4 text-amber-500" />
                      <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        Demandas &amp; Orientações — {selectedTeam} ({formatDateBR(selectedDate)})
                      </h2>
                    </div>
                    <button
                      onClick={openNewDemandModal}
                      className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar</span>
                    </button>
                  </div>

                  {teamDemandsToday.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      Nenhuma demanda ou orientação específica para a equipe <strong>{selectedTeam}</strong> em{' '}
                      {formatDateBR(selectedDate)}.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {teamDemandsToday.map(d => {
                        const isDone = d.concluida_datas.includes(selectedDate);
                        const borderClass =
                          d.prioridade === 'URGENTE'
                            ? 'border-l-4 border-l-rose-500'
                            : d.prioridade === 'IMPORTANTE'
                            ? 'border-l-4 border-l-amber-500'
                            : 'border-l-4 border-l-sky-500';
                        return (
                          <div
                            key={d.id}
                            className={`p-4 ${borderClass} ${isDone ? 'opacity-65 bg-slate-50/60 dark:bg-slate-800/30' : ''}`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="space-y-1 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {d.prioridade === 'URGENTE' && (
                                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 text-[10px] font-extrabold">
                                      <AlertTriangle className="w-3 h-3" />
                                      <span>URGENTE</span>
                                    </span>
                                  )}
                                  {d.prioridade === 'IMPORTANTE' && (
                                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-[10px] font-extrabold">
                                      IMPORTANTE
                                    </span>
                                  )}
                                  <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                                    {d.equipe === 'TODAS' ? 'Todas as Equipes' : `Equipe ${d.equipe}`}
                                  </span>
                                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[10px] font-bold">
                                    <Repeat className="w-2.5 h-2.5" />
                                    <span>
                                      {d.tipo_recorrencia === 'FIXA'
                                        ? 'Fixa'
                                        : d.tipo_recorrencia === 'VARIOS_DIAS'
                                        ? `${formatDateBR(d.data_inicio)} a ${formatDateBR(d.data_fim || d.data_inicio)}`
                                        : 'Hoje'}
                                    </span>
                                  </span>
                                </div>

                                <h3 className={`text-sm font-extrabold ${isDone ? 'line-through text-slate-500' : 'text-slate-900 dark:text-white'}`}>
                                  {d.titulo}
                                </h3>
                                <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line">
                                  {d.mensagem}
                                </p>
                                {d.criado_por && (
                                  <p className="text-[10px] text-slate-400 pt-1">
                                    Emitida por: <strong>{d.criado_por}</strong>
                                  </p>
                                )}
                              </div>

                              <button
                                onClick={() => handleToggleDemandDone(d.id)}
                                className={`shrink-0 inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                                  isDone
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{isDone ? 'Cumprida' : 'Marcar Cumprida'}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* BLOCO 2: OPERAÇÕES AGENDADAS PARA HOJE (CRONOGRAMA) */}
                <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
                  <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <CalendarDays className="w-4 h-4 text-sky-500" />
                      <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        Operações Agendadas para {formatDateBR(selectedDate)} ({selectedWeekdayName})
                      </h2>
                    </div>
                    <Link
                      href="/operacoes"
                      className="text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline"
                    >
                      Ver Cronograma
                    </Link>
                  </div>

                  {teamSchedulesToday.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      Nenhuma operação agendada com data fixa para <strong>{selectedTeam}</strong> neste dia. Confira ao lado as metas do mês!
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {teamSchedulesToday.map(item => {
                        const nat = naturesMap.get(item.natureza_codigo);
                        const grp = groupsMap.get(item.grupo_id);
                        return (
                          <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {item.horario_inicio || item.horario_fim ? (
                                  <span className="inline-flex items-center space-x-1 font-mono text-xs font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 px-2 py-0.5 rounded-md border border-sky-200 dark:border-sky-800">
                                    <Clock className="w-3 h-3" />
                                    <span>
                                      {item.horario_inicio || '--:--'}
                                      {item.horario_fim ? ` - ${item.horario_fim}` : ''}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-semibold text-slate-400">Sem horário fixo</span>
                                )}
                                {grp && (
                                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                                    {grp.nome}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                                <span className="font-mono mr-1.5">{item.natureza_codigo}</span>
                                <span>— {nat?.descricao || item.natureza_codigo}</span>
                              </div>
                              {item.observacoes && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Obs: {item.observacoes}
                                </p>
                              )}
                            </div>

                            <div className="shrink-0">
                              {item.status === 'REALIZADA' ? (
                                <span className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-bold">
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Realizada</span>
                                </span>
                              ) : item.status === 'CANCELADA' ? (
                                <span className="inline-flex px-3 py-1.5 rounded-xl bg-slate-100 text-slate-500 text-xs font-semibold">
                                  Cancelada
                                </span>
                              ) : (
                                <button
                                  onClick={() => handleCompleteScheduleToday(item)}
                                  className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Concluir &amp; Lançar</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>

              {/* COLUNA DIREITA (5 cols): METAS DE OPERAÇÕES DO MÊS (COMPACTO) */}
              <div className="lg:col-span-5">
                <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center space-x-2">
                        <Target className="w-4 h-4 text-emerald-500" />
                        <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          Metas de {MONTH_NAMES[selMonth - 1]} ({selectedTeam})
                        </h2>
                      </div>
                      <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-[11px] font-bold">
                        <button
                          onClick={() => setShowOnlyPendingGoals(true)}
                          className={`px-2 py-0.5 rounded-md transition-colors ${
                            showOnlyPendingGoals
                              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          Pendentes
                        </button>
                        <button
                          onClick={() => setShowOnlyPendingGoals(false)}
                          className={`px-2 py-0.5 rounded-md transition-colors ${
                            !showOnlyPendingGoals
                              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          Todas
                        </button>
                      </div>
                    </div>

                    {teamMonthlyGoals.length > 0 && (
                      <div className="flex items-center space-x-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1">
                        <Search className="w-3.5 h-3.5 text-slate-400" />
                        <input
                          type="text"
                          value={goalSearch}
                          onChange={e => setGoalSearch(e.target.value)}
                          placeholder="Filtrar operação por código ou nome..."
                          className="bg-transparent text-xs w-full focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {teamMonthlyGoals.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      Nenhuma meta mensal definida para a equipe <strong>{selectedTeam}</strong> em{' '}
                      {MONTH_NAMES[selMonth - 1]}/{selYear}.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[620px] overflow-y-auto">
                      {teamMonthlyGoals.map(({ grupo, items, totalMeta, totalReal }) => {
                        const q = goalSearch.trim().toLowerCase();
                        const visibleItems = items.filter(it => {
                          if (showOnlyPendingGoals && it.realizado >= it.meta) return false;
                          if (!q) return true;
                          return (
                            it.codigo.toLowerCase().includes(q) ||
                            it.descricao.toLowerCase().includes(q)
                          );
                        });
                        if (visibleItems.length === 0) return null;
                        const isCollapsed = Boolean(collapsedGroups[grupo.id]);

                        return (
                          <div key={grupo.id}>
                            <button
                              type="button"
                              onClick={() =>
                                setCollapsedGroups(prev => ({ ...prev, [grupo.id]: !prev[grupo.id] }))
                              }
                              className="w-full px-4 py-2 bg-slate-50/80 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between text-left"
                            >
                              <div className="flex items-center space-x-1.5">
                                {isCollapsed ? (
                                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                                )}
                                <span className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                                  {grupo.nome}
                                </span>
                              </div>
                              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                {totalReal}/{totalMeta}
                              </span>
                            </button>

                            {!isCollapsed && (
                              <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                                {visibleItems.map((it, idx) => {
                                  const pct =
                                    it.meta > 0
                                      ? Math.min(100, Math.round((it.realizado / it.meta) * 100))
                                      : 0;
                                  const done = it.realizado >= it.meta;
                                  return (
                                    <div
                                      key={`${grupo.id}-${it.codigo || idx}`}
                                      className="px-4 py-2 flex items-center justify-between gap-2.5 hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                                    >
                                      <div className="min-w-0 flex-1">
                                        <div
                                          title={`${it.codigo ? `${it.codigo} — ` : ''}${it.descricao}`}
                                          className="text-xs truncate"
                                        >
                                          {it.codigo && (
                                            <span className="font-mono font-extrabold text-slate-900 dark:text-white mr-1.5">
                                              {it.codigo}
                                            </span>
                                          )}
                                          <span className="text-slate-600 dark:text-slate-300">
                                            {it.descricao}
                                          </span>
                                        </div>
                                        <div className="flex items-center space-x-2 mt-1">
                                          <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                            <div
                                              className={`h-full transition-all duration-300 ${
                                                done ? 'bg-emerald-500' : 'bg-sky-500'
                                              }`}
                                              style={{ width: `${pct}%` }}
                                            />
                                          </div>
                                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                                            {it.realizado}/{it.meta}
                                          </span>
                                        </div>
                                      </div>

                                      {it.codigo && (
                                        <button
                                          onClick={() => handleQuickRegisterOperation(grupo.id, it.codigo)}
                                          title="Registrar +1 realizada hoje"
                                          className="shrink-0 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                                        >
                                          +1
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {showOnlyPendingGoals &&
                        teamMonthlyGoals.every(({ items }) => items.every(it => it.realizado >= it.meta)) && (
                          <div className="p-6 text-center text-xs text-emerald-600 dark:text-emerald-400 font-bold">
                            Todas as metas do mês foram batidas para {selectedTeam}!
                          </div>
                        )}
                    </div>
                  )}
                </section>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* MODO 2: GERENCIAR TODAS AS DEMANDAS */}
        {/* ===================================================================== */}
        {viewMode === 'gerenciar' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Todas as Demandas &amp; Orientações Cadastradas ({demands.length})
              </h2>
              <button
                onClick={openNewDemandModal}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nova Demanda</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/50 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                    <th className="py-2.5 px-4">Equipe</th>
                    <th className="py-2.5 px-4">Prioridade</th>
                    <th className="py-2.5 px-4">Título / Orientação</th>
                    <th className="py-2.5 px-4">Vigência</th>
                    <th className="py-2.5 px-4">Emitida por</th>
                    <th className="py-2.5 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {demands.map(d => (
                    <tr key={d.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-2.5 px-4 font-mono font-bold">
                        {d.equipe === 'TODAS' ? 'TODAS' : d.equipe}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            d.prioridade === 'URGENTE'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                              : d.prioridade === 'IMPORTANTE'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              : 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                          }`}
                        >
                          {d.prioridade}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 max-w-md">
                        <div className="font-bold text-slate-900 dark:text-white">{d.titulo}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {d.mensagem}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px]">
                        {d.tipo_recorrencia === 'FIXA'
                          ? `Fixa (desde ${formatDateBR(d.data_inicio)})`
                          : d.tipo_recorrencia === 'VARIOS_DIAS'
                          ? `${formatDateBR(d.data_inicio)} até ${formatDateBR(d.data_fim || d.data_inicio)}`
                          : formatDateBR(d.data_inicio)}
                      </td>
                      <td className="py-2.5 px-4 text-[11px] text-slate-500">{d.criado_por || '—'}</td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          onClick={() => handleDeleteDemand(d.id)}
                          title="Excluir demanda"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {demands.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                        Nenhuma demanda cadastrada ainda.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* ===================================================================== */}
      {/* MODAL: NOVA DEMANDA / ORIENTAÇÃO */}
      {/* ===================================================================== */}
      {isDemandModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Nova Demanda / Orientação para Equipe
              </h3>
              <button onClick={() => setIsDemandModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDemand} className="p-5 space-y-4 overflow-y-auto flex-1">
              {demandError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
                  {demandError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Equipe Destino *
                  </label>
                  <select
                    value={demandForm.equipe}
                    onChange={e => setDemandForm(p => ({ ...p, equipe: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="TODAS">TODAS AS EQUIPES</option>
                    {teams.map(t => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Prioridade
                  </label>
                  <select
                    value={demandForm.prioridade}
                    onChange={e => setDemandForm(p => ({ ...p, prioridade: e.target.value as DemandPriority }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="NORMAL">Normal</option>
                    <option value="IMPORTANTE">Importante</option>
                    <option value="URGENTE">Urgente</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Título / Assunto *
                </label>
                <input
                  type="text"
                  required
                  value={demandForm.titulo}
                  onChange={e => setDemandForm(p => ({ ...p, titulo: e.target.value }))}
                  placeholder="Ex: Ponto base na Praça Central / Atenção Bairro X"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Mensagem / Orientação *
                </label>
                <textarea
                  rows={3}
                  required
                  value={demandForm.mensagem}
                  onChange={e => setDemandForm(p => ({ ...p, mensagem: e.target.value }))}
                  placeholder="Descreva o que a equipe deve cumprir no turno..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Recorrência */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Vigência da Demanda *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'UNICO_DIA', label: 'Único Dia' },
                    { id: 'VARIOS_DIAS', label: 'Vários Dias' },
                    { id: 'FIXA', label: 'Fixa (Contínua)' },
                  ].map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDemandForm(p => ({ ...p, tipo_recorrencia: opt.id as DemandRecurrence }))}
                      className={`py-2 px-2 rounded-xl text-xs font-bold border transition-colors ${
                        demandForm.tipo_recorrencia === opt.id
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      {demandForm.tipo_recorrencia === 'UNICO_DIA'
                        ? 'Data *'
                        : demandForm.tipo_recorrencia === 'VARIOS_DIAS'
                        ? 'Data Início *'
                        : 'A partir de *'}
                    </label>
                    <input
                      type="date"
                      required
                      value={demandForm.data_inicio}
                      onChange={e => setDemandForm(p => ({ ...p, data_inicio: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  {demandForm.tipo_recorrencia === 'VARIOS_DIAS' && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Data Fim *
                      </label>
                      <input
                        type="date"
                        required
                        value={demandForm.data_fim}
                        onChange={e => setDemandForm(p => ({ ...p, data_fim: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsDemandModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Salvar Demanda
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
