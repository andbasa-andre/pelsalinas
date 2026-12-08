'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { getAuthenticatedUser, userHasModuleAccess, logout } from '@/lib/auth';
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
  Trash2,
  X,
  Check,
  Repeat,
  CalendarDays,
  Search,
  Bell,
  Send,
  Users,
  LogOut,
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
  CadOperationRequest,
  EscalaMilitar,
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
  const router = useRouter();
  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedTeam, setSelectedTeam] = useState<string>('');
  const [viewMode, setViewMode] = useState<'ordem' | 'gerenciar'>('ordem');
  const [showOnlyPendingGoals, setShowOnlyPendingGoals] = useState<boolean>(true);
  const [goalSearch, setGoalSearch] = useState<string>('');
  const [isDemandsViewModalOpen, setIsDemandsViewModalOpen] = useState<boolean>(false);
  const [isSchedulesViewModalOpen, setIsSchedulesViewModalOpen] = useState<boolean>(false);

  // Theme & User
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile>(() => getAuthenticatedUser() || storage.getCurrentUser());
  const [notification, setNotification] = useState<string | null>(null);

  // Domain Data
  const [teams, setTeams] = useState<string[]>([]);
  const [natures, setNatures] = useState<OperationNature[]>([]);
  const [groups, setGroups] = useState<OperationGroup[]>([]);
  const [goals, setGoals] = useState<OperationGroupTeamGoal[]>([]);
  const [records, setRecords] = useState<OperationRecord[]>([]);
  const [schedules, setSchedules] = useState<OperationScheduleItem[]>([]);
  const [demands, setDemands] = useState<ProgramCardDemand[]>([]);
  const [cadRequests, setCadRequests] = useState<CadOperationRequest[]>([]);
  const [militares, setMilitares] = useState<EscalaMilitar[]>([]);

  // Modais de Detalhes da Operação, Solicitação CAD (SOF) e Central SOF
  const [selectedOperationDetail, setSelectedOperationDetail] = useState<{
    codigo: string;
    descricao: string;
    grupo: OperationGroup;
    meta: number;
    realizado: number;
  } | null>(null);
  const [cadRequestModalTarget, setCadRequestModalTarget] = useState<{
    grupoId: string;
    grupoNome: string;
    codigo: string;
    descricao: string;
  } | null>(null);
  const [cadRequestForm, setCadRequestForm] = useState({
    militar_mais_antigo: '',
    observacoes: '',
  });
  const [cadRequestError, setCadRequestError] = useState<string | null>(null);
  const [isSofInboxModalOpen, setIsSofInboxModalOpen] = useState(false);
  const [sofInboxFilter, setSofInboxFilter] = useState<'PENDENTE' | 'CONCLUIDA' | 'TODAS'>('PENDENTE');
  const [sofCadNumbers, setSofCadNumbers] = useState<Record<string, string>>({});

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
    setCadRequests(programCardStorage.getCadRequests());
    setMilitares(storage.getMilitares().filter(m => m.ativo));
    const authUser = getAuthenticatedUser();
    if (authUser) setCurrentUser(authUser);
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

  const pendingCadCount = useMemo(
    () => cadRequests.filter(r => r.status === 'PENDENTE').length,
    [cadRequests]
  );

  const openCadRequestModal = (grupoId: string, grupoNome: string, codigo: string, descricao: string) => {
    setCadRequestModalTarget({ grupoId, grupoNome, codigo, descricao });
    setCadRequestForm({
      militar_mais_antigo: '',
      observacoes: '',
    });
    setCadRequestError(null);
  };

  const handleSubmitCadRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cadRequestModalTarget || !selectedTeam) return;
    if (!cadRequestForm.militar_mais_antigo.trim()) {
      setCadRequestError('Informe o militar mais antigo da guarnição para integração no CAD.');
      return;
    }

    programCardStorage.addCadRequest({
      equipe: selectedTeam,
      grupo_id: cadRequestModalTarget.grupoId,
      natureza_codigo: cadRequestModalTarget.codigo,
      data: selectedDate,
      militar_mais_antigo: cadRequestForm.militar_mais_antigo.trim().toUpperCase(),
      observacoes: cadRequestForm.observacoes.trim() || undefined,
      solicitado_por: currentUser.nome_guerra,
    });

    showToast(`Solicitação enviada para a SOF gerar ${cadRequestModalTarget.codigo} no CAD!`);
    setCadRequestModalTarget(null);
    loadData();
  };

  const handleConfirmCadGenerated = (reqId: string) => {
    const numCad = sofCadNumbers[reqId] || '';
    programCardStorage.completeCadRequest(reqId, currentUser.nome_guerra, numCad);
    showToast('Operação confirmada no CAD e contabilizada para a equipe!');
    loadData();
  };

  const handleCancelCadRequest = (reqId: string) => {
    if (!confirm('Deseja cancelar esta solicitação?')) return;
    programCardStorage.cancelCadRequest(reqId);
    showToast('Solicitação cancelada.');
    loadData();
  };

  if (!mounted) {
    return (
      <AuthGuard requiredModule="cartao_programa">
        <div className="min-h-screen flex items-center justify-center bg-[#f4f7fb] dark:bg-[#070b13]">
          <div className="w-8 h-8 rounded-full border-4 border-emerald-600 border-t-transparent animate-spin" />
        </div>
      </AuthGuard>
    );
  }

  return (
    <AuthGuard requiredModule="cartao_programa">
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
                <span className="hidden sm:inline-block text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-bold">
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
          <div className="order-3 lg:order-2 w-full lg:w-auto max-w-full overflow-x-auto flex items-center bg-slate-100 dark:bg-slate-800/90 p-1 rounded-full border border-slate-200 dark:border-slate-700 gap-0.5">
            {userHasModuleAccess(currentUser, 'escala') && (
              <Link
                href="/"
                className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Escala Mensal</span>
              </Link>
            )}
            {userHasModuleAccess(currentUser, 'operacoes') && (
              <Link
                href="/operacoes"
                className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Target className="w-3.5 h-3.5" />
                <span>Operações</span>
              </Link>
            )}
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-sm whitespace-nowrap shrink-0">
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Cartão Programa</span>
            </span>
            {userHasModuleAccess(currentUser, 'acessos') && (
              <Link
                href="/acessos"
                className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Acessos</span>
              </Link>
            )}
          </div>

          {/* Perfil & Dark Mode */}
          <div className="order-2 lg:order-3 flex items-center space-x-1.5 sm:space-x-2.5">
            <div className="hidden md:flex items-center space-x-2 bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-700">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {currentUser.nome_guerra}
              </span>
              <span className="text-[10px] font-mono text-slate-500">({currentUser.numero_pm})</span>
            </div>

            <button
              onClick={() => {
                logout();
                router.replace('/login');
              }}
              title="Sair do sistema"
              className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sair</span>
            </button>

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
              Cartão Programa
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Acompanhamento diário por equipe: metas do mês, demandas e solicitações de CAD para a SOF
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

            {userHasModuleAccess(currentUser, 'sof') && (
              <button
                onClick={() => setIsSofInboxModalOpen(true)}
                className={`relative inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold border shadow-sm transition-colors ${
                  pendingCadCount > 0
                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/70 dark:hover:bg-rose-950 dark:text-rose-200 dark:border-rose-800'
                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                }`}
              >
                <Bell className={`w-4 h-4 ${pendingCadCount > 0 ? 'text-rose-600 dark:text-rose-400 animate-pulse' : 'text-slate-500'}`} />
                <span>Solicitações SOF</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                    pendingCadCount > 0
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {pendingCadCount}
                </span>
              </button>
            )}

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
          <div className="space-y-4">
            {/* Barra de Seleção de Equipe (Botões) e Data */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              {/* Seletor de Equipe */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Selecione sua Equipe de Serviço
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {teams.map(eq => {
                    const active = selectedTeam === eq;
                    return (
                      <button
                        key={eq}
                        onClick={() => setSelectedTeam(eq)}
                        className={`px-3 py-1.5 rounded-xl font-mono text-xs font-extrabold border transition-all ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm scale-[1.02]'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {eq}
                      </button>
                    );
                  })}
                </div>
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

            {/* Barra de Botões: Demandas + Agendadas Hoje */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => setIsDemandsViewModalOpen(true)}
                  className={`inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-extrabold border shadow-xs transition-colors ${
                    teamDemandsToday.some(d => !d.concluida_datas.includes(selectedDate))
                      ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:hover:bg-amber-950 dark:text-amber-200 dark:border-amber-700'
                      : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Megaphone className="w-4 h-4 text-amber-500" />
                  <span>Demandas &amp; Orientações</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-900/10 dark:bg-white/10 font-mono text-[11px]">
                    {teamDemandsToday.length}
                  </span>
                </button>

                <button
                  onClick={() => setIsSchedulesViewModalOpen(true)}
                  className={`inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-extrabold border shadow-xs transition-colors ${
                    teamSchedulesToday.some(s => s.status === 'PROGRAMADA')
                      ? 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950/60 dark:hover:bg-sky-950 dark:text-sky-200 dark:border-sky-700'
                      : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                  }`}
                >
                  <CalendarDays className="w-4 h-4 text-sky-500" />
                  <span>Operações Agendadas Hoje</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-900/10 dark:bg-white/10 font-mono text-[11px]">
                    {teamSchedulesToday.length}
                  </span>
                </button>
              </div>

              <div className="text-xs font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800">
                Resumo de {MONTH_NAMES[selMonth - 1]} ({selectedTeam}):{' '}
                <span className="text-emerald-600 dark:text-emerald-400 font-black">
                  {monthSummary.totalReal} / {monthSummary.totalMeta}
                </span>{' '}
                realizadas
              </div>
            </div>

            {/* LISTA PRINCIPAL DE OPERAÇÕES DA EQUIPE (EM DESTAQUE) */}
            <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center space-x-2">
                  <Target className="w-4 h-4 text-emerald-500" />
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Operações da Equipe {selectedTeam} — {MONTH_NAMES[selMonth - 1]}/{selYear}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {teamMonthlyGoals.length > 0 && (
                    <div className="flex items-center space-x-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 min-w-[210px]">
                      <Search className="w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={goalSearch}
                        onChange={e => setGoalSearch(e.target.value)}
                        placeholder="Buscar operação..."
                        className="bg-transparent text-xs w-full focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-[11px] font-bold">
                    <button
                      onClick={() => setShowOnlyPendingGoals(true)}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        showOnlyPendingGoals
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Pendentes
                    </button>
                    <button
                      onClick={() => setShowOnlyPendingGoals(false)}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        !showOnlyPendingGoals
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Todas
                    </button>
                  </div>
                </div>
              </div>

              {teamMonthlyGoals.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-400">
                  Nenhuma operação com meta definida para a equipe <strong>{selectedTeam}</strong> em{' '}
                  {MONTH_NAMES[selMonth - 1]}/{selYear}.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/50 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                        <th className="py-2.5 px-4 w-24">Código</th>
                        <th className="py-2.5 px-4">Descrição da Operação</th>
                        <th className="py-2.5 px-4">Grupo</th>
                        <th className="py-2.5 px-4 text-center w-24">Meta</th>
                        <th className="py-2.5 px-4 text-center w-24">Feitas</th>
                        <th className="py-2.5 px-4 text-center w-24">Faltam</th>
                        <th className="py-2.5 px-4 w-44">Progresso</th>
                        <th className="py-2.5 px-4 text-right w-28">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(() => {
                        const q = goalSearch.trim().toLowerCase();
                        const flatRows = teamMonthlyGoals.flatMap(({ grupo, items }) =>
                          items
                            .filter(it => {
                              if (showOnlyPendingGoals && it.realizado >= it.meta) return false;
                              if (!q) return true;
                              return (
                                it.codigo.toLowerCase().includes(q) ||
                                it.descricao.toLowerCase().includes(q) ||
                                grupo.nome.toLowerCase().includes(q)
                              );
                            })
                            .map(it => ({ ...it, grupo }))
                        );

                        if (flatRows.length === 0) {
                          return (
                            <tr>
                              <td colSpan={8} className="py-10 text-center text-xs text-emerald-600 dark:text-emerald-400 font-bold">
                                {showOnlyPendingGoals
                                  ? `Todas as metas do mês foram cumpridas pela equipe ${selectedTeam}!`
                                  : 'Nenhuma operação encontrada com esse filtro.'}
                              </td>
                            </tr>
                          );
                        }

                        return flatRows.map((row, idx) => {
                          const faltam = Math.max(0, row.meta - row.realizado);
                          const pct =
                            row.meta > 0 ? Math.min(100, Math.round((row.realizado / row.meta) * 100)) : 0;
                          const done = row.realizado >= row.meta;
                          const pendingForRow = cadRequests.filter(
                            r =>
                              r.status === 'PENDENTE' &&
                              r.equipe === selectedTeam &&
                              r.natureza_codigo === row.codigo &&
                              r.grupo_id === row.grupo.id
                          ).length;

                          return (
                            <tr
                              key={`${row.grupo.id}-${row.codigo || idx}`}
                              onClick={() =>
                                setSelectedOperationDetail({
                                  codigo: row.codigo,
                                  descricao: row.descricao,
                                  grupo: row.grupo,
                                  meta: row.meta,
                                  realizado: row.realizado,
                                })
                              }
                              title="Clique para ver detalhes da operação"
                              className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 cursor-pointer"
                            >
                              <td className="py-2.5 px-4">
                                <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono font-bold text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700">
                                  {row.codigo || '—'}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-100">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span>{row.descricao}</span>
                                  {pendingForRow > 0 && (
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-bold">
                                      {pendingForRow} aguardando SOF
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-4 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                {row.grupo.nome}
                              </td>
                              <td className="py-2.5 px-4 text-center font-bold text-slate-700 dark:text-slate-300">
                                {row.meta}
                              </td>
                              <td className="py-2.5 px-4 text-center font-black text-emerald-600 dark:text-emerald-400">
                                {row.realizado}
                              </td>
                              <td className="py-2.5 px-4 text-center font-bold text-amber-600 dark:text-amber-400">
                                {done ? '0' : faltam}
                              </td>
                              <td className="py-2.5 px-4">
                                <div className="flex items-center space-x-2">
                                  <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full transition-all duration-300 ${
                                        done ? 'bg-emerald-500' : 'bg-sky-500'
                                      }`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <span className="text-[11px] font-bold w-9 text-right text-slate-500 dark:text-slate-400 tabular-nums">
                                    {pct}%
                                  </span>
                                </div>
                              </td>
                              <td className="py-2.5 px-4 text-right">
                                {row.codigo && (
                                  <button
                                    onClick={e => {
                                      e.stopPropagation();
                                      openCadRequestModal(
                                        row.grupo.id,
                                        row.grupo.nome,
                                        row.codigo,
                                        row.descricao
                                      );
                                    }}
                                    title="Solicitar à SOF geração da operação no CAD"
                                    className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-2xs"
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>1 Feita</span>
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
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

      {/* ===================================================================== */}
      {/* MODAL: VISUALIZAR DEMANDAS & ORIENTAÇÕES DO DIA */}
      {/* ===================================================================== */}
      {isDemandsViewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Megaphone className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Demandas &amp; Orientações — {selectedTeam} ({formatDateBR(selectedDate)})
                </h3>
              </div>
              <button onClick={() => setIsDemandsViewModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 divide-y divide-slate-100 dark:divide-slate-800">
              {teamDemandsToday.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Não há demandas ou orientações para a equipe <strong>{selectedTeam}</strong> em{' '}
                    {formatDateBR(selectedDate)}.
                  </p>
                  <button
                    onClick={() => {
                      setIsDemandsViewModalOpen(false);
                      openNewDemandModal();
                    }}
                    className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Criar Demanda / Orientação</span>
                  </button>
                </div>
              ) : (
                teamDemandsToday.map(d => {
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
                          <h4 className={`text-sm font-extrabold ${isDone ? 'line-through text-slate-500' : 'text-slate-900 dark:text-white'}`}>
                            {d.titulo}
                          </h4>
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
                })
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <button
                onClick={() => {
                  setIsDemandsViewModalOpen(false);
                  openNewDemandModal();
                }}
                className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nova Demanda</span>
              </button>
              <button
                onClick={() => setIsDemandsViewModalOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: VISUALIZAR OPERAÇÕES AGENDADAS PARA HOJE */}
      {/* ===================================================================== */}
      {isSchedulesViewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <CalendarDays className="w-4 h-4 text-sky-500" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Operações Agendadas — {selectedTeam} ({formatDateBR(selectedDate)} · {selectedWeekdayName})
                </h3>
              </div>
              <button onClick={() => setIsSchedulesViewModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 divide-y divide-slate-100 dark:divide-slate-800">
              {teamSchedulesToday.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Não há operações agendadas com data fixa para a equipe <strong>{selectedTeam}</strong> em{' '}
                    {formatDateBR(selectedDate)}.
                  </p>
                </div>
              ) : (
                teamSchedulesToday.map(item => {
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
                })
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setIsSchedulesViewModalOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: DETALHES DA OPERAÇÃO */}
      {/* ===================================================================== */}
      {selectedOperationDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-xs font-extrabold text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 mb-1">
                  {selectedOperationDetail.codigo || 'META'}
                </span>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {selectedOperationDetail.descricao}
                </h3>
              </div>
              <button onClick={() => setSelectedOperationDetail(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Equipe</div>
                  <div className="font-mono font-extrabold text-sm mt-0.5">{selectedTeam}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Meta do Mês</div>
                  <div className="font-extrabold text-sm mt-0.5">{selectedOperationDetail.meta}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Realizadas</div>
                  <div className="font-extrabold text-sm text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {selectedOperationDetail.realizado}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Faltam</div>
                  <div className="font-extrabold text-sm text-amber-600 dark:text-amber-400 mt-0.5">
                    {Math.max(0, selectedOperationDetail.meta - selectedOperationDetail.realizado)}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-1">
                <div className="text-[11px] font-bold text-slate-500 uppercase">Grupo de Operação</div>
                <div className="font-bold text-slate-900 dark:text-white">{selectedOperationDetail.grupo.nome}</div>
                {selectedOperationDetail.grupo.descricao && (
                  <p className="text-slate-600 dark:text-slate-300">{selectedOperationDetail.grupo.descricao}</p>
                )}
              </div>

              {/* Agendamentos no mês */}
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase mb-1.5">
                  Datas Agendadas no Mês ({MONTH_NAMES[selMonth - 1]})
                </div>
                {(() => {
                  const opSchedules = schedules.filter(
                    s =>
                      s.equipe === selectedTeam &&
                      s.natureza_codigo === selectedOperationDetail.codigo &&
                      s.grupo_id === selectedOperationDetail.grupo.id
                  );
                  if (opSchedules.length === 0) {
                    return <p className="text-slate-400 italic">Sem datas fixas agendadas no cronograma.</p>;
                  }
                  return (
                    <div className="flex flex-wrap gap-1.5">
                      {opSchedules.map(s => (
                        <span
                          key={s.id}
                          className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold border ${
                            s.status === 'REALIZADA'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                              : 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800'
                          }`}
                        >
                          {formatDateBR(s.data)}
                          {s.horario_inicio ? ` (${s.horario_inicio})` : ''}
                        </span>
                      ))}
                    </div>
                  );
                })()}
              </div>

              {/* Lançamentos realizados no mês */}
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase mb-1.5">
                  Registros Realizados no Mês
                </div>
                {(() => {
                  const opRecords = records.filter(
                    r =>
                      r.equipe === selectedTeam &&
                      r.natureza_codigo === selectedOperationDetail.codigo &&
                      (r.grupo_id ? r.grupo_id === selectedOperationDetail.grupo.id : true)
                  );
                  if (opRecords.length === 0) {
                    return <p className="text-slate-400 italic">Nenhum lançamento registrado neste mês.</p>;
                  }
                  return (
                    <div className="border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-40 overflow-y-auto">
                      {opRecords.map(r => (
                        <div key={r.id} className="px-3 py-2 flex items-center justify-between gap-2">
                          <div>
                            <span className="font-mono font-bold mr-2">{formatDateBR(r.data)}</span>
                            {r.numero_reds && <span className="font-mono text-sky-600 mr-2">CAD/REDS: {r.numero_reds}</span>}
                            {r.observacoes && <span className="text-slate-500">{r.observacoes}</span>}
                          </div>
                          <span className="font-black text-emerald-600">+{r.quantidade}</span>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
              {selectedOperationDetail.codigo ? (
                <button
                  onClick={() => {
                    const d = selectedOperationDetail;
                    setSelectedOperationDetail(null);
                    openCadRequestModal(d.grupo.id, d.grupo.nome, d.codigo, d.descricao);
                  }}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Solicitar no CAD (+1 Feita)</span>
                </button>
              ) : (
                <span />
              )}
              <button
                onClick={() => setSelectedOperationDetail(null)}
                className="px-4 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: SOLICITAR CRIAÇÃO DE OPERAÇÃO NO CAD (SOF) */}
      {/* ===================================================================== */}
      {cadRequestModalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Send className="w-4 h-4 text-emerald-500" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Solicitar Operação no CAD (SOF)
                </h3>
              </div>
              <button onClick={() => setCadRequestModalTarget(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitCadRequest} className="p-5 space-y-4">
              {cadRequestError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
                  {cadRequestError}
                </div>
              )}

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-extrabold text-emerald-700 dark:text-emerald-400">
                    Equipe {selectedTeam}
                  </span>
                  <span className="font-mono text-slate-500">{formatDateBR(selectedDate)}</span>
                </div>
                <div className="font-bold text-slate-900 dark:text-white">
                  {cadRequestModalTarget.codigo} — {cadRequestModalTarget.descricao}
                </div>
                <div className="text-[11px] text-slate-500">
                  Grupo: {cadRequestModalTarget.grupoNome}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Militar Mais Antigo (para integrar no CAD) *
                </label>
                <input
                  type="text"
                  list="militares-escala-list"
                  required
                  value={cadRequestForm.militar_mais_antigo}
                  onChange={e => setCadRequestForm(p => ({ ...p, militar_mais_antigo: e.target.value }))}
                  placeholder="Digite ou selecione (ex: SGT CLEBER - 154.704-1)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <datalist id="militares-escala-list">
                  {militares.map(m => (
                    <option key={m.id} value={`${m.graduacao} ${m.nome_guerra} (${m.numero_pm})`} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Horário / Local / Observações para a SOF (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={cadRequestForm.observacoes}
                  onChange={e => setCadRequestForm(p => ({ ...p, observacoes: e.target.value }))}
                  placeholder="Ex: Início 18h00 na Praça Central, VTR 31234..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Esta solicitação será enviada como notificação para a SOF gerar a operação no CAD e integrar ao militar mais antigo. Após confirmada pela SOF, será contabilizada na meta.
              </p>

              <div className="flex justify-end space-x-2 pt-1">
                <button
                  type="button"
                  onClick={() => setCadRequestModalTarget(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Enviar para a SOF</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: CENTRAL DE SOLICITAÇÕES CAD (SOF) */}
      {/* ===================================================================== */}
      {isSofInboxModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <Bell className="w-4 h-4 text-rose-500" />
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Solicitações de Operação no CAD — Painel SOF
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Gere a operação no sistema CAD, integre ao militar mais antigo e confirme abaixo
                  </p>
                </div>
              </div>
              <button onClick={() => setIsSofInboxModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 flex items-center space-x-2">
              {[
                { id: 'PENDENTE', label: `Pendentes (${cadRequests.filter(r => r.status === 'PENDENTE').length})` },
                { id: 'CONCLUIDA', label: `Atendidas (${cadRequests.filter(r => r.status === 'CONCLUIDA').length})` },
                { id: 'TODAS', label: `Todas (${cadRequests.length})` },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setSofInboxFilter(tab.id as 'PENDENTE' | 'CONCLUIDA' | 'TODAS')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                    sofInboxFilter === tab.id
                      ? 'bg-slate-900 text-white dark:bg-sky-600'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="overflow-y-auto flex-1 divide-y divide-slate-100 dark:divide-slate-800">
              {(() => {
                const list = cadRequests.filter(
                  r => sofInboxFilter === 'TODAS' || r.status === sofInboxFilter
                );
                if (list.length === 0) {
                  return (
                    <div className="p-10 text-center text-xs text-slate-400">
                      Nenhuma solicitação {sofInboxFilter === 'PENDENTE' ? 'pendente' : 'encontrada'} para a SOF.
                    </div>
                  );
                }
                return list.map(req => {
                  const nat = naturesMap.get(req.natureza_codigo);
                  const grp = groupsMap.get(req.grupo_id);
                  return (
                    <div key={req.id} className="p-4 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-mono text-xs font-extrabold">
                              {req.equipe}
                            </span>
                            <span className="font-mono text-xs font-bold text-slate-500">
                              {formatDateBR(req.data)}
                            </span>
                            {grp && (
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                                {grp.nome}
                              </span>
                            )}
                            {req.status === 'PENDENTE' && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-[10px] font-extrabold">
                                AGUARDANDO CAD
                              </span>
                            )}
                            {req.status === 'CONCLUIDA' && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] font-extrabold">
                                GERADA NO CAD
                              </span>
                            )}
                            {req.status === 'CANCELADA' && (
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold">
                                CANCELADA
                              </span>
                            )}
                          </div>

                          <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                            <span className="font-mono mr-1.5">{req.natureza_codigo}</span>
                            <span>— {nat?.descricao || req.natureza_codigo}</span>
                          </div>

                          <div className="text-xs text-slate-700 dark:text-slate-300">
                            <strong>Integrar CAD para:</strong>{' '}
                            <span className="font-bold text-sky-700 dark:text-sky-300">
                              {req.militar_mais_antigo}
                            </span>
                          </div>

                          {req.observacoes && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Obs: {req.observacoes}
                            </p>
                          )}

                          <div className="text-[10px] text-slate-400">
                            Solicitado por: <strong>{req.solicitado_por || 'Equipe'}</strong>
                            {req.atendido_por && (
                              <> · Atendido por SOF: <strong>{req.atendido_por}</strong></>
                            )}
                            {req.numero_cad && (
                              <> · Nº CAD: <strong className="font-mono">{req.numero_cad}</strong></>
                            )}
                          </div>
                        </div>
                      </div>

                      {req.status === 'PENDENTE' && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={sofCadNumbers[req.id] || ''}
                            onChange={e =>
                              setSofCadNumbers(prev => ({ ...prev, [req.id]: e.target.value }))
                            }
                            placeholder="Nº CAD / REDS (opcional)"
                            className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono w-48 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                          <button
                            onClick={() => handleConfirmCadGenerated(req.id)}
                            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Gerada no CAD (Concluir)</span>
                          </button>
                          <button
                            onClick={() => handleCancelCadRequest(req.id)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Cancelar
                          </button>
                        </div>
                      )}
                    </div>
                  );
                });
              })()}
            </div>

            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setIsSofInboxModalOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </AuthGuard>
  );
}
