'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Shield,
  Calendar,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  Layers,
  Tag,
  Target,
  ClipboardList,
  BarChart3,
  Sun,
  Moon,
  Copy,
  Link2,
  AlertCircle,
  Check,
  Users,
  ChevronDown,
  ChevronRight,
  Clock,
  CalendarDays,
} from 'lucide-react';
import { storage } from '@/lib/storage';
import { operationsStorage } from '@/lib/operations-storage';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  UserProfile,
  OperationNature,
  OperationGroup,
  OperationGroupTeamGoal,
  OperationRecord,
  OperationScheduleItem,
  OperationScheduleStatus,
} from '@/lib/types';

type ActiveTab = 'painel' | 'cronograma' | 'grupos' | 'naturezas' | 'lancamentos';

const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WEEKDAY_FULL_NAMES = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

const GROUP_COLORS: { key: string; label: string; badge: string; bar: string; border: string }[] = [
  {
    key: 'emerald',
    label: 'Verde Esmeralda',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    bar: 'bg-emerald-500',
    border: 'border-l-emerald-500',
  },
  {
    key: 'sky',
    label: 'Azul Operacional',
    badge: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300 border-sky-200 dark:border-sky-800',
    bar: 'bg-sky-500',
    border: 'border-l-sky-500',
  },
  {
    key: 'amber',
    label: 'Âmbar / Preventivo',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    bar: 'bg-amber-500',
    border: 'border-l-amber-500',
  },
  {
    key: 'indigo',
    label: 'Índigo / Noturno',
    badge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
    bar: 'bg-indigo-500',
    border: 'border-l-indigo-500',
  },
  {
    key: 'rose',
    label: 'Vermelho / Repressivo',
    badge: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    bar: 'bg-rose-500',
    border: 'border-l-rose-500',
  },
  {
    key: 'teal',
    label: 'Verde Petróleo',
    badge: 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300 border-teal-200 dark:border-teal-800',
    bar: 'bg-teal-500',
    border: 'border-l-teal-500',
  },
];

const getGroupColorConfig = (key?: string) =>
  GROUP_COLORS.find(c => c.key === key) || GROUP_COLORS[0];

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const AVAILABLE_YEARS = [2024, 2025, 2026, 2027, 2028, 2029, 2030];

export default function OperacoesPage() {
  const now = new Date();
  const [mes, setMes] = useState<number>(now.getMonth() + 1);
  const [ano, setAno] = useState<number>(now.getFullYear());
  const [activeTab, setActiveTab] = useState<ActiveTab>('painel');

  // Theme & User
  const [isDark, setIsDark] = useState<boolean>(false);
  const [mounted, setMounted] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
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

  // Filters
  const [panelGroupFilter, setPanelGroupFilter] = useState<string>('TODOS');
  const [panelTeamFilter, setPanelTeamFilter] = useState<string>('TODAS');
  const [showAllTeamsInPanel, setShowAllTeamsInPanel] = useState<boolean>(false);
  const [natureSearch, setNatureSearch] = useState<string>('');
  const [recordSearch, setRecordSearch] = useState<string>('');
  const [recordTeamFilter, setRecordTeamFilter] = useState<string>('TODAS');
  const [recordGroupFilter, setRecordGroupFilter] = useState<string>('TODOS');
  const [scheduleTeamFilter, setScheduleTeamFilter] = useState<string>('TODAS');
  const [scheduleGroupFilter, setScheduleGroupFilter] = useState<string>('TODOS');
  const [scheduleStatusFilter, setScheduleStatusFilter] = useState<string>('TODOS');

  // Modals: Natureza
  const [isNatureModalOpen, setIsNatureModalOpen] = useState(false);
  const [editingNatureId, setEditingNatureId] = useState<string | null>(null);
  const [natureForm, setNatureForm] = useState({ codigo: '', descricao: '' });
  const [natureError, setNatureError] = useState<string | null>(null);

  // Modals: Grupo
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupForm, setGroupForm] = useState<{
    nome: string;
    descricao: string;
    cor: string;
    natureza_codigos: string[];
  }>({ nome: '', descricao: '', cor: 'emerald', natureza_codigos: [] });
  const [groupNatureSearch, setGroupNatureSearch] = useState('');
  const [groupError, setGroupError] = useState<string | null>(null);

  // Modals: Metas por Equipe no Grupo
  const [goalsModalGroup, setGoalsModalGroup] = useState<OperationGroup | null>(null);
  const [goalsDraft, setGoalsDraft] = useState<Record<string, Record<string, number>>>({});
  const [goalsModalTeamSearch, setGoalsModalTeamSearch] = useState<string>('');
  const [expandedTeamRows, setExpandedTeamRows] = useState<Record<string, boolean>>({});

  // Modals: Registrar Operação Realizada
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [recordForm, setRecordForm] = useState({
    data: new Date().toISOString().slice(0, 10),
    equipe: '',
    natureza_codigo: '',
    grupo_id: '',
    quantidade: 1,
    numero_reds: '',
    observacoes: '',
  });
  const [recordError, setRecordError] = useState<string | null>(null);

  // Modals: Agendar / Replicar Operação (Cronograma)
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [scheduleForm, setScheduleForm] = useState<{
    grupo_id: string;
    equipe: string;
    natureza_codigo: string;
    horario_inicio: string;
    horario_fim: string;
    observacoes: string;
    selectedDates: string[];
    selectedWeekdays: number[];
  }>({
    grupo_id: '',
    equipe: '',
    natureza_codigo: '',
    horario_inicio: '18:00',
    horario_fim: '',
    observacoes: '',
    selectedDates: [],
    selectedWeekdays: [],
  });
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3200);
  };

  const loadData = () => {
    setTeams(operationsStorage.getEscalaTeams());
    setNatures(operationsStorage.getNatures());
    setGroups(operationsStorage.getGroups());
    setGoals(operationsStorage.getGoals(mes, ano));
    setRecords(operationsStorage.getRecords(mes, ano));
    setSchedules(operationsStorage.getSchedules(mes, ano));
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
      operationsStorage.syncFromSupabase().then(() => {
        loadData();
        setIsSyncing(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mes, ano]);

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

  // Mapas auxiliares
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

  // Helper para calcular realizadas por (grupo, equipe) no mês selecionado
  const getRealizedCount = (grupo: OperationGroup, equipe: string): number => {
    return records.reduce((acc, r) => {
      if (r.equipe !== equipe) return acc;
      const belongsToGroup = r.grupo_id
        ? r.grupo_id === grupo.id
        : grupo.natureza_codigos.includes(r.natureza_codigo);
      return belongsToGroup ? acc + (r.quantidade || 1) : acc;
    }, 0);
  };

  const getRealizedByNatureCount = (grupo: OperationGroup, equipe: string, natCode: string): number => {
    return records.reduce((acc, r) => {
      if (r.equipe !== equipe || r.natureza_codigo !== natCode) return acc;
      const belongsToGroup = r.grupo_id
        ? r.grupo_id === grupo.id
        : grupo.natureza_codigos.includes(r.natureza_codigo);
      return belongsToGroup ? acc + (r.quantidade || 1) : acc;
    }, 0);
  };

  const getTeamNatureGoal = (grupoId: string, equipe: string, natCode: string): number => {
    const found = goals.find(
      g => g.grupo_id === grupoId && g.equipe === equipe && (g.natureza_codigo || '') === natCode
    );
    return found ? found.meta_quantidade : 0;
  };

  const getTeamGoal = (grupoId: string, equipe: string): number => {
    const perNature = goals.filter(
      g => g.grupo_id === grupoId && g.equipe === equipe && g.natureza_codigo && g.natureza_codigo !== ''
    );
    if (perNature.length > 0) {
      return perNature.reduce((sum, g) => sum + (g.meta_quantidade || 0), 0);
    }
    const legacy = goals.find(
      g => g.grupo_id === grupoId && g.equipe === equipe && (!g.natureza_codigo || g.natureza_codigo === '')
    );
    return legacy ? legacy.meta_quantidade : 0;
  };

  // KPIs Gerais
  const kpis = useMemo(() => {
    let totalMeta = 0;
    let totalRealizado = 0;
    let metasBatidas = 0;
    let totalMetasDefinidas = 0;

    groups.forEach(grp => {
      teams.forEach(eq => {
        const meta = getTeamGoal(grp.id, eq);
        const real = getRealizedCount(grp, eq);
        totalMeta += meta;
        if (meta > 0) {
          totalMetasDefinidas++;
          if (real >= meta) metasBatidas++;
        }
      });
    });

    totalRealizado = records.reduce((acc, r) => acc + (r.quantidade || 1), 0);
    const pct = totalMeta > 0 ? Math.min(100, Math.round((totalRealizado / totalMeta) * 100)) : 0;

    return {
      totalGroups: groups.length,
      totalNatures: natures.length,
      totalMeta,
      totalRealizado,
      pct,
      metasBatidas,
      totalMetasDefinidas,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups, teams, goals, records, natures]);

  // ==========================================
  // HANDLERS: NATUREZAS
  // ==========================================
  const openNewNatureModal = () => {
    setEditingNatureId(null);
    setNatureForm({ codigo: '', descricao: '' });
    setNatureError(null);
    setIsNatureModalOpen(true);
  };

  const openEditNatureModal = (n: OperationNature) => {
    setEditingNatureId(n.id);
    setNatureForm({ codigo: n.codigo, descricao: n.descricao });
    setNatureError(null);
    setIsNatureModalOpen(true);
  };

  const handleSaveNature = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingNatureId) {
      const res = operationsStorage.updateNature(editingNatureId, natureForm.codigo, natureForm.descricao);
      if (!res.ok) {
        setNatureError(res.error || 'Erro ao atualizar natureza.');
        return;
      }
      showToast('Natureza atualizada com sucesso!');
    } else {
      const res = operationsStorage.addNature(natureForm.codigo, natureForm.descricao);
      if (!res.ok) {
        setNatureError(res.error || 'Erro ao cadastrar natureza.');
        return;
      }
      showToast('Natureza cadastrada com sucesso!');
    }
    setIsNatureModalOpen(false);
    loadData();
  };

  const handleDeleteNature = (n: OperationNature) => {
    if (!confirm(`Deseja excluir a natureza ${n.codigo} — ${n.descricao}?`)) return;
    operationsStorage.deleteNature(n.id);
    showToast('Natureza excluída.');
    loadData();
  };

  // ==========================================
  // HANDLERS: GRUPOS & VÍNCULOS
  // ==========================================
  const openNewGroupModal = () => {
    setEditingGroupId(null);
    setGroupForm({ nome: '', descricao: '', cor: 'emerald', natureza_codigos: [] });
    setGroupNatureSearch('');
    setGroupError(null);
    setIsGroupModalOpen(true);
  };

  const openEditGroupModal = (g: OperationGroup) => {
    setEditingGroupId(g.id);
    setGroupForm({
      nome: g.nome,
      descricao: g.descricao || '',
      cor: g.cor || 'emerald',
      natureza_codigos: [...g.natureza_codigos],
    });
    setGroupNatureSearch('');
    setGroupError(null);
    setIsGroupModalOpen(true);
  };

  const toggleNatureInGroupForm = (codigo: string) => {
    setGroupForm(prev => {
      const exists = prev.natureza_codigos.includes(codigo);
      return {
        ...prev,
        natureza_codigos: exists
          ? prev.natureza_codigos.filter(c => c !== codigo)
          : [...prev.natureza_codigos, codigo],
      };
    });
  };

  const handleSaveGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingGroupId) {
      const res = operationsStorage.updateGroup(editingGroupId, {
        nome: groupForm.nome,
        descricao: groupForm.descricao,
        cor: groupForm.cor,
        natureza_codigos: groupForm.natureza_codigos,
      });
      if (!res.ok) {
        setGroupError(res.error || 'Erro ao atualizar grupo.');
        return;
      }
      showToast('Grupo atualizado com sucesso!');
    } else {
      const res = operationsStorage.addGroup(
        groupForm.nome,
        groupForm.descricao,
        groupForm.cor,
        groupForm.natureza_codigos
      );
      if (!res.ok) {
        setGroupError(res.error || 'Erro ao criar grupo.');
        return;
      }
      showToast('Grupo criado com sucesso!');
    }
    setIsGroupModalOpen(false);
    loadData();
  };

  const handleDeleteGroup = (g: OperationGroup) => {
    if (!confirm(`Deseja excluir o grupo "${g.nome}" e suas metas vinculadas?`)) return;
    operationsStorage.deleteGroup(g.id);
    showToast('Grupo excluído.');
    loadData();
  };

  // ==========================================
  // HANDLERS: METAS POR EQUIPE NO GRUPO
  // ==========================================
  const openGoalsModal = (g: OperationGroup) => {
    const draft: Record<string, Record<string, number>> = {};
    teams.forEach(eq => {
      draft[eq] = {};
      g.natureza_codigos.forEach(code => {
        draft[eq][code] = getTeamNatureGoal(g.id, eq, code);
      });
    });
    setGoalsDraft(draft);
    setGoalsModalTeamSearch('');
    setGoalsModalGroup(g);
  };

  const handleSaveGroupGoals = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalsModalGroup) return;
    operationsStorage.saveGroupMatrixGoals(goalsModalGroup.id, mes, ano, goalsDraft);
    showToast(`Metas por operação do grupo "${goalsModalGroup.nome}" salvas para ${MONTH_NAMES[mes - 1]}/${ano}!`);
    setGoalsModalGroup(null);
    loadData();
  };

  const handleCopyPrevMonthGoals = () => {
    const count = operationsStorage.copyGoalsFromPreviousMonth(mes, ano);
    if (count > 0) {
      showToast(`${count} meta(s) copiada(s) do mês anterior!`);
      loadData();
    } else {
      showToast('Nenhuma nova meta encontrada no mês anterior para copiar.');
    }
  };

  // ==========================================
  // HANDLERS: REGISTRO DE OPERAÇÕES REALIZADAS
  // ==========================================
  const openRegisterRecordModal = (preselectedGroupId?: string) => {
    const defaultDate = `${ano}-${String(mes).padStart(2, '0')}-${String(
      Math.min(now.getDate(), new Date(ano, mes, 0).getDate())
    ).padStart(2, '0')}`;

    const grp = preselectedGroupId ? groupsMap.get(preselectedGroupId) : undefined;
    const firstNature = grp && grp.natureza_codigos.length > 0
      ? grp.natureza_codigos[0]
      : natures[0]?.codigo || '';

    setRecordForm({
      data: defaultDate,
      equipe: teams[0] || '',
      natureza_codigo: firstNature,
      grupo_id: preselectedGroupId || '',
      quantidade: 1,
      numero_reds: '',
      observacoes: '',
    });
    setRecordError(null);
    setIsRecordModalOpen(true);
  };

  // Grupos compatíveis com a natureza selecionada no modal de registro
  const matchingGroupsForSelectedNature = useMemo(() => {
    if (!recordForm.natureza_codigo) return [];
    return groups.filter(g => g.natureza_codigos.includes(recordForm.natureza_codigo));
  }, [groups, recordForm.natureza_codigo]);

  const handleSaveRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordForm.data || !recordForm.equipe || !recordForm.natureza_codigo) {
      setRecordError('Preencha data, equipe e natureza da operação.');
      return;
    }

    let resolvedGroupId = recordForm.grupo_id;
    if (!resolvedGroupId && matchingGroupsForSelectedNature.length === 1) {
      resolvedGroupId = matchingGroupsForSelectedNature[0].id;
    }

    operationsStorage.addRecord({
      data: recordForm.data,
      equipe: recordForm.equipe,
      natureza_codigo: recordForm.natureza_codigo,
      grupo_id: resolvedGroupId || undefined,
      quantidade: Number(recordForm.quantidade) || 1,
      numero_reds: recordForm.numero_reds.trim() || undefined,
      observacoes: recordForm.observacoes.trim() || undefined,
      registrado_por: currentUser.nome_guerra,
    });

    showToast('Operação registrada com sucesso!');
    setIsRecordModalOpen(false);
    loadData();
  };

  const handleDeleteRecord = (id: string) => {
    if (!confirm('Deseja excluir este lançamento de operação?')) return;
    operationsStorage.deleteRecord(id);
    showToast('Lançamento excluído.');
    loadData();
  };

  // ==========================================
  // HANDLERS: CRONOGRAMA / AGENDAMENTO (DIA E HORÁRIO)
  // ==========================================
  const daysInSelectedMonth = useMemo(() => new Date(ano, mes, 0).getDate(), [ano, mes]);
  const firstWeekdayOfMonth = useMemo(() => new Date(ano, mes - 1, 1).getDay(), [ano, mes]);

  const getDatesForWeekdays = (weekdays: number[]): string[] => {
    const result: string[] = [];
    for (let d = 1; d <= daysInSelectedMonth; d++) {
      const dt = new Date(ano, mes - 1, d);
      if (weekdays.includes(dt.getDay())) {
        result.push(`${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
      }
    }
    return result;
  };

  const openScheduleModal = (preselectedGroupId?: string) => {
    const grp = preselectedGroupId ? groupsMap.get(preselectedGroupId) : groups[0];
    const firstNat =
      grp && grp.natureza_codigos.length > 0
        ? grp.natureza_codigos[0]
        : natures[0]?.codigo || '';
    const defaultDate = `${ano}-${String(mes).padStart(2, '0')}-${String(
      Math.min(now.getDate(), daysInSelectedMonth)
    ).padStart(2, '0')}`;

    setScheduleForm({
      grupo_id: grp?.id || '',
      equipe: teams[0] || '',
      natureza_codigo: firstNat,
      horario_inicio: '18:00',
      horario_fim: '',
      observacoes: '',
      selectedDates: [defaultDate],
      selectedWeekdays: [],
    });
    setScheduleError(null);
    setIsScheduleModalOpen(true);
  };

  const toggleScheduleDate = (dateStr: string) => {
    setScheduleForm(prev => {
      const exists = prev.selectedDates.includes(dateStr);
      const next = exists
        ? prev.selectedDates.filter(d => d !== dateStr)
        : [...prev.selectedDates, dateStr].sort();
      return { ...prev, selectedDates: next, selectedWeekdays: [] };
    });
  };

  const toggleScheduleWeekday = (weekday: number) => {
    setScheduleForm(prev => {
      const exists = prev.selectedWeekdays.includes(weekday);
      const nextWeekdays = exists
        ? prev.selectedWeekdays.filter(w => w !== weekday)
        : [...prev.selectedWeekdays, weekday];
      return {
        ...prev,
        selectedWeekdays: nextWeekdays,
        selectedDates: getDatesForWeekdays(nextWeekdays),
      };
    });
  };

  const applySchedulePreset = (preset: 'FRIDAYS' | 'WEEKENDS' | 'ALL_DAYS' | 'CLEAR') => {
    if (preset === 'CLEAR') {
      setScheduleForm(prev => ({ ...prev, selectedWeekdays: [], selectedDates: [] }));
      return;
    }
    const weekdays =
      preset === 'FRIDAYS'
        ? [5]
        : preset === 'WEEKENDS'
        ? [0, 6]
        : [0, 1, 2, 3, 4, 5, 6];
    setScheduleForm(prev => ({
      ...prev,
      selectedWeekdays: weekdays,
      selectedDates: getDatesForWeekdays(weekdays),
    }));
  };

  const handleSaveSchedules = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleForm.grupo_id || !scheduleForm.equipe || !scheduleForm.natureza_codigo) {
      setScheduleError('Selecione o grupo, a equipe e a natureza da operação.');
      return;
    }
    if (scheduleForm.selectedDates.length === 0) {
      setScheduleError('Selecione pelo menos um dia do mês para agendar.');
      return;
    }
    if (!scheduleForm.horario_inicio) {
      setScheduleError('Informe o horário de início.');
      return;
    }

    const items = scheduleForm.selectedDates.map(dateStr => ({
      grupo_id: scheduleForm.grupo_id,
      equipe: scheduleForm.equipe,
      natureza_codigo: scheduleForm.natureza_codigo,
      data: dateStr,
      horario_inicio: scheduleForm.horario_inicio,
      horario_fim: scheduleForm.horario_fim || undefined,
      observacoes: scheduleForm.observacoes.trim() || undefined,
    }));

    operationsStorage.addScheduleBatch(items);
    showToast(`${items.length} operação(ões) agendada(s) no cronograma!`);
    setIsScheduleModalOpen(false);
    loadData();
  };

  const handleCompleteSchedule = (item: OperationScheduleItem) => {
    operationsStorage.updateScheduleStatus(item.id, 'REALIZADA');
    operationsStorage.addRecord({
      data: item.data,
      equipe: item.equipe,
      natureza_codigo: item.natureza_codigo,
      grupo_id: item.grupo_id,
      quantidade: 1,
      observacoes: item.observacoes
        ? `[Cronograma ${item.horario_inicio}] ${item.observacoes}`
        : `Cumprida conforme cronograma (${item.horario_inicio})`,
      registrado_por: currentUser.nome_guerra,
    });
    showToast('Operação marcada como realizada e contabilizada!');
    loadData();
  };

  const handleUpdateScheduleStatus = (id: string, status: OperationScheduleStatus) => {
    operationsStorage.updateScheduleStatus(id, status);
    showToast('Status atualizado.');
    loadData();
  };

  const handleDeleteSchedule = (id: string) => {
    if (!confirm('Deseja excluir este agendamento do cronograma?')) return;
    operationsStorage.deleteSchedule(id);
    showToast('Agendamento removido.');
    loadData();
  };

  const filteredSchedules = useMemo(() => {
    return schedules.filter(s => {
      if (scheduleTeamFilter !== 'TODAS' && s.equipe !== scheduleTeamFilter) return false;
      if (scheduleGroupFilter !== 'TODOS' && s.grupo_id !== scheduleGroupFilter) return false;
      if (scheduleStatusFilter !== 'TODOS' && s.status !== scheduleStatusFilter) return false;
      return true;
    });
  }, [schedules, scheduleTeamFilter, scheduleGroupFilter, scheduleStatusFilter]);

  // Listas filtradas
  const filteredNatures = useMemo(() => {
    const q = natureSearch.trim().toLowerCase();
    if (!q) return natures;
    return natures.filter(
      n => n.codigo.toLowerCase().includes(q) || n.descricao.toLowerCase().includes(q)
    );
  }, [natures, natureSearch]);

  const filteredRecords = useMemo(() => {
    const q = recordSearch.trim().toLowerCase();
    return records.filter(r => {
      if (recordTeamFilter !== 'TODAS' && r.equipe !== recordTeamFilter) return false;
      if (recordGroupFilter !== 'TODOS') {
        const grp = groupsMap.get(recordGroupFilter);
        const matchesGrp = r.grupo_id
          ? r.grupo_id === recordGroupFilter
          : grp?.natureza_codigos.includes(r.natureza_codigo);
        if (!matchesGrp) return false;
      }
      if (!q) return true;
      const natDesc = naturesMap.get(r.natureza_codigo)?.descricao || '';
      return (
        r.natureza_codigo.toLowerCase().includes(q) ||
        natDesc.toLowerCase().includes(q) ||
        r.equipe.toLowerCase().includes(q) ||
        (r.numero_reds || '').toLowerCase().includes(q) ||
        (r.observacoes || '').toLowerCase().includes(q)
      );
    });
  }, [records, recordSearch, recordTeamFilter, recordGroupFilter, groupsMap, naturesMap]);

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f7fb] dark:bg-[#070b13]">
        <div className="w-8 h-8 rounded-full border-4 border-emerald-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f7fb] dark:bg-[#070b13] text-slate-900 dark:text-slate-100 transition-colors pb-16 font-sans">
      {/* Toast */}
      {notification && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white dark:bg-sky-600 px-4 py-2.5 rounded-xl shadow-2xl flex items-center space-x-2 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-white" />
          <span>{notification}</span>
        </div>
      )}

      {/* HEADER */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0c121e]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80 px-4 sm:px-6 py-2.5">
        <div className="max-w-[1700px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Logo & Pelotão */}
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-black text-sm shadow-sm">
              <Shield className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-extrabold text-slate-900 dark:text-white text-sm sm:text-base tracking-tight">
                  2º Pelotão Salinas
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold">
                  Operações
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

          {/* Seletor de Módulo (Escala <-> Operações) */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800/90 p-1 rounded-full border border-slate-200 dark:border-slate-700">
            <Link
              href="/"
              className="inline-flex items-center space-x-1.5 px-3.5 py-1 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Escala Mensal</span>
            </Link>
            <span className="inline-flex items-center space-x-1.5 px-3.5 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-sm">
              <Target className="w-3.5 h-3.5" />
              <span>Operações Policiais</span>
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

      {/* MAIN CONTENT */}
      <main className="max-w-[1700px] mx-auto px-3 sm:px-6 py-5 space-y-5">
        {/* Top Title + Month/Year + Primary CTA */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Controle de Operações Policiais
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Grupos de operações, naturezas vinculadas, metas por equipe da escala ({teams.length} equipes) e acompanhamento de realizadas
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Seletor de Mês/Ano */}
            <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-1.5 shadow-xs space-x-2">
              <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <select
                value={mes}
                onChange={e => setMes(Number(e.target.value))}
                className="bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
              >
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx + 1} className="bg-white dark:bg-slate-900">
                    {m}
                  </option>
                ))}
              </select>
              <span className="text-slate-300 dark:text-slate-700">/</span>
              <select
                value={ano}
                onChange={e => setAno(Number(e.target.value))}
                className="bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
              >
                {AVAILABLE_YEARS.map(y => (
                  <option key={y} value={y} className="bg-white dark:bg-slate-900">
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={() => openScheduleModal()}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <CalendarDays className="w-4 h-4" />
              <span>Agendar / Replicar</span>
            </button>

            <button
              onClick={() => openRegisterRecordModal()}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar Operação</span>
            </button>
          </div>
        </div>

        {/* SUB-NAVIGATION TABS */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
          <button
            onClick={() => setActiveTab('painel')}
            className={`inline-flex items-center space-x-2 px-4 py-2 rounded-t-xl text-xs font-bold transition-colors whitespace-nowrap ${
              activeTab === 'painel'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 border border-b-0 border-slate-200 dark:border-slate-800 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Painel & Metas ({MONTH_NAMES[mes - 1]})</span>
          </button>

          <button
            onClick={() => setActiveTab('cronograma')}
            className={`inline-flex items-center space-x-2 px-4 py-2 rounded-t-xl text-xs font-bold transition-colors whitespace-nowrap ${
              activeTab === 'cronograma'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 border border-b-0 border-slate-200 dark:border-slate-800 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            <span>Cronograma (Dia/Hora) ({schedules.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('grupos')}
            className={`inline-flex items-center space-x-2 px-4 py-2 rounded-t-xl text-xs font-bold transition-colors whitespace-nowrap ${
              activeTab === 'grupos'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 border border-b-0 border-slate-200 dark:border-slate-800 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Grupos & Vínculos ({groups.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('naturezas')}
            className={`inline-flex items-center space-x-2 px-4 py-2 rounded-t-xl text-xs font-bold transition-colors whitespace-nowrap ${
              activeTab === 'naturezas'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 border border-b-0 border-slate-200 dark:border-slate-800 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Tag className="w-4 h-4" />
            <span>Naturezas ({natures.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('lancamentos')}
            className={`inline-flex items-center space-x-2 px-4 py-2 rounded-t-xl text-xs font-bold transition-colors whitespace-nowrap ${
              activeTab === 'lancamentos'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 border border-b-0 border-slate-200 dark:border-slate-800 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>Lançamentos Realizados ({records.length})</span>
          </button>
        </div>

        {/* ===================================================================== */}
        {/* TAB 1: PAINEL & METAS */}
        {/* ===================================================================== */}
        {activeTab === 'painel' && (
          <div className="space-y-5">
            {/* KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Grupos Configurados</span>
                  <Layers className="w-4 h-4 text-sky-500" />
                </div>
                <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                  {kpis.totalGroups}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {kpis.totalNatures} naturezas cadastradas
                </p>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Meta Total ({MONTH_NAMES[mes - 1]})</span>
                  <Target className="w-4 h-4 text-amber-500" />
                </div>
                <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                  {kpis.totalMeta}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {kpis.totalMetasDefinidas} metas equipe/grupo definidas
                </p>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Operações Realizadas</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                </div>
                <div className="mt-2 text-2xl font-black text-emerald-600 dark:text-emerald-400">
                  {kpis.totalRealizado}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {kpis.metasBatidas} de {kpis.totalMetasDefinidas} metas atingidas
                </p>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Cumprimento Geral</span>
                  <BarChart3 className="w-4 h-4 text-indigo-500" />
                </div>
                <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                  {kpis.pct}%
                </div>
                <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-2">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${kpis.pct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Filtros do Painel */}
            {groups.length > 0 && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-semibold text-slate-500">Grupo:</span>
                    <select
                      value={panelGroupFilter}
                      onChange={e => setPanelGroupFilter(e.target.value)}
                      className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <option value="TODOS">Todos os Grupos</option>
                      {groups.map(g => (
                        <option key={g.id} value={g.id}>
                          {g.nome}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-semibold text-slate-500">Equipe (Escala):</span>
                    <select
                      value={panelTeamFilter}
                      onChange={e => setPanelTeamFilter(e.target.value)}
                      className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <option value="TODAS">Todas as Equipes</option>
                      {teams.map(t => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <label className="inline-flex items-center space-x-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showAllTeamsInPanel}
                    onChange={e => setShowAllTeamsInPanel(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Exibir também equipes sem meta (0)</span>
                </label>
              </div>
            )}

            {/* Empty State quando não há grupos */}
            {groups.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <Layers className="w-6 h-6" />
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Nenhum Grupo de Operações cadastrado ainda
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
                  As {natures.length} naturezas iniciais já estão carregadas! Crie seus grupos de operações, vincule as naturezas desejadas e alimente a quantidade de operações que cada equipe da escala deve realizar.
                </p>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    onClick={() => {
                      setActiveTab('grupos');
                      openNewGroupModal();
                    }}
                    className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Criar Primeiro Grupo</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('naturezas')}
                    className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold"
                  >
                    <Tag className="w-4 h-4" />
                    <span>Ver Naturezas ({natures.length})</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Lista de Grupos no Painel */
              <div className="space-y-4">
                {groups
                  .filter(g => panelGroupFilter === 'TODOS' || g.id === panelGroupFilter)
                  .map(grp => {
                    const colorCfg = getGroupColorConfig(grp.cor);
                    const visibleTeams = teams.filter(eq => {
                      if (panelTeamFilter !== 'TODAS' && eq !== panelTeamFilter) return false;
                      if (showAllTeamsInPanel) return true;
                      return getTeamGoal(grp.id, eq) > 0 || getRealizedCount(grp, eq) > 0;
                    });

                    const grpMetaTotal = teams.reduce((sum, eq) => sum + getTeamGoal(grp.id, eq), 0);
                    const grpRealTotal = teams.reduce((sum, eq) => sum + getRealizedCount(grp, eq), 0);
                    const grpPct = grpMetaTotal > 0 ? Math.min(100, Math.round((grpRealTotal / grpMetaTotal) * 100)) : 0;

                    return (
                      <div
                        key={grp.id}
                        className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-l-4 ${colorCfg.border} shadow-xs overflow-hidden`}
                      >
                        {/* Group Card Header */}
                        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                                {grp.nome}
                              </h3>
                              <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold border ${colorCfg.badge}`}>
                                {grpRealTotal} / {grpMetaTotal} realizadas ({grpPct}%)
                              </span>
                            </div>
                            {grp.descricao && (
                              <p className="text-xs text-slate-500 dark:text-slate-400">{grp.descricao}</p>
                            )}
                            {/* Naturezas vinculadas */}
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              {grp.natureza_codigos.length === 0 ? (
                                <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1">
                                  <AlertCircle className="w-3.5 h-3.5" />
                                  Nenhuma natureza vinculada
                                </span>
                              ) : (
                                grp.natureza_codigos.map(code => {
                                  const nat = naturesMap.get(code);
                                  return (
                                    <span
                                      key={code}
                                      title={nat?.descricao || code}
                                      className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-mono font-semibold border border-slate-200 dark:border-slate-700"
                                    >
                                      {code}
                                    </span>
                                  );
                                })
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              onClick={() => openGoalsModal(grp)}
                              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors"
                            >
                              <Users className="w-3.5 h-3.5" />
                              <span>Alimentar Metas por Equipe</span>
                            </button>
                            <button
                              onClick={() => openRegisterRecordModal(grp.id)}
                              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Lançar neste Grupo</span>
                            </button>
                          </div>
                        </div>

                        {/* Tabela de Equipes */}
                        {visibleTeams.length === 0 ? (
                          <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400">
                            Nenhuma equipe com meta definida neste grupo para {MONTH_NAMES[mes - 1]}/{ano}.{' '}
                            <button
                              onClick={() => openGoalsModal(grp)}
                              className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline"
                            >
                              Clique aqui para alimentar as metas das equipes.
                            </button>
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="bg-slate-50 dark:bg-slate-800/50 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                                  <th className="py-2.5 px-4">Equipe (Escala)</th>
                                  <th className="py-2.5 px-4 text-center">Meta</th>
                                  <th className="py-2.5 px-4 text-center">Realizadas</th>
                                  <th className="py-2.5 px-4 text-center">Faltam</th>
                                  <th className="py-2.5 px-4 w-56">Progresso</th>
                                  <th className="py-2.5 px-4 text-right">Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                {visibleTeams.map(eq => {
                                  const meta = getTeamGoal(grp.id, eq);
                                  const real = getRealizedCount(grp, eq);
                                  const faltam = Math.max(0, meta - real);
                                  const pct = meta > 0 ? Math.min(100, Math.round((real / meta) * 100)) : real > 0 ? 100 : 0;
                                  const completed = meta > 0 && real >= meta;
                                  const rowKey = `${grp.id}::${eq}`;
                                  const isExpanded = Boolean(expandedTeamRows[rowKey]);

                                  const natureBreakdown = grp.natureza_codigos
                                    .map(code => ({
                                      code,
                                      desc: naturesMap.get(code)?.descricao || code,
                                      meta: getTeamNatureGoal(grp.id, eq, code),
                                      real: getRealizedByNatureCount(grp, eq, code),
                                    }))
                                    .filter(item => item.meta > 0 || item.real > 0);

                                  return (
                                    <React.Fragment key={eq}>
                                      <tr
                                        onClick={() =>
                                          natureBreakdown.length > 0 &&
                                          setExpandedTeamRows(prev => ({ ...prev, [rowKey]: !prev[rowKey] }))
                                        }
                                        className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/30 ${
                                          natureBreakdown.length > 0 ? 'cursor-pointer' : ''
                                        }`}
                                      >
                                        <td className="py-2.5 px-4 font-extrabold text-slate-900 dark:text-white">
                                          <div className="flex items-center space-x-2">
                                            {natureBreakdown.length > 0 ? (
                                              isExpanded ? (
                                                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                              ) : (
                                                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                              )
                                            ) : (
                                              <span className="w-3.5 shrink-0" />
                                            )}
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">
                                              {eq}
                                            </span>
                                            {natureBreakdown.length > 0 && (
                                              <span className="text-[10px] font-semibold text-slate-400 hidden sm:inline">
                                                ({natureBreakdown.length} {natureBreakdown.length === 1 ? 'operação' : 'operações'})
                                              </span>
                                            )}
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-4 text-center font-bold text-slate-700 dark:text-slate-300">
                                          {meta}
                                        </td>
                                        <td className="py-2.5 px-4 text-center font-black text-emerald-600 dark:text-emerald-400">
                                          {real}
                                        </td>
                                        <td className="py-2.5 px-4 text-center font-semibold text-slate-500 dark:text-slate-400">
                                          {meta > 0 ? faltam : '—'}
                                        </td>
                                        <td className="py-2.5 px-4">
                                          <div className="flex items-center space-x-2">
                                            <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                              <div
                                                className={`h-full transition-all duration-300 ${
                                                  completed ? 'bg-emerald-500' : colorCfg.bar
                                                }`}
                                                style={{ width: `${pct}%` }}
                                              />
                                            </div>
                                            <span className="text-[11px] font-bold w-9 text-right text-slate-600 dark:text-slate-300">
                                              {pct}%
                                            </span>
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-4 text-right">
                                          {completed ? (
                                            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[11px] font-bold">
                                              <Check className="w-3 h-3" />
                                              <span>Meta Batida</span>
                                            </span>
                                          ) : meta === 0 ? (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 text-[11px] font-semibold">
                                              Sem Meta
                                            </span>
                                          ) : real > 0 ? (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-[11px] font-bold">
                                              Em Andamento
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 text-[11px] font-bold">
                                              Pendente
                                            </span>
                                          )}
                                        </td>
                                      </tr>
                                      {isExpanded &&
                                        natureBreakdown.map(nb => {
                                          const nbFaltam = Math.max(0, nb.meta - nb.real);
                                          const nbPct =
                                            nb.meta > 0
                                              ? Math.min(100, Math.round((nb.real / nb.meta) * 100))
                                              : nb.real > 0
                                              ? 100
                                              : 0;
                                          const nbDone = nb.meta > 0 && nb.real >= nb.meta;
                                          return (
                                            <tr
                                              key={`${eq}-${nb.code}`}
                                              className="bg-slate-50/80 dark:bg-slate-800/40 text-[11px]"
                                            >
                                              <td className="py-2 pl-11 pr-4 text-slate-600 dark:text-slate-300">
                                                <span className="font-mono font-bold text-slate-800 dark:text-slate-100 mr-1.5">
                                                  {nb.code}
                                                </span>
                                                <span className="text-slate-500 dark:text-slate-400">
                                                  — {nb.desc}
                                                </span>
                                              </td>
                                              <td className="py-2 px-4 text-center font-semibold text-slate-600 dark:text-slate-300">
                                                {nb.meta}
                                              </td>
                                              <td className="py-2 px-4 text-center font-bold text-emerald-600 dark:text-emerald-400">
                                                {nb.real}
                                              </td>
                                              <td className="py-2 px-4 text-center text-slate-500 dark:text-slate-400">
                                                {nb.meta > 0 ? nbFaltam : '—'}
                                              </td>
                                              <td className="py-2 px-4">
                                                <div className="flex items-center space-x-2">
                                                  <div className="flex-1 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                                    <div
                                                      className={`h-full ${nbDone ? 'bg-emerald-500' : colorCfg.bar}`}
                                                      style={{ width: `${nbPct}%` }}
                                                    />
                                                  </div>
                                                  <span className="w-9 text-right font-semibold text-slate-500">
                                                    {nbPct}%
                                                  </span>
                                                </div>
                                              </td>
                                              <td className="py-2 px-4 text-right">
                                                {nbDone ? (
                                                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                                    Concluída
                                                  </span>
                                                ) : nb.meta > 0 ? (
                                                  <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                                    Restam {nbFaltam}
                                                  </span>
                                                ) : (
                                                  <span className="text-slate-400">Extra</span>
                                                )}
                                              </td>
                                            </tr>
                                          );
                                        })}
                                    </React.Fragment>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 2: GRUPOS & VÍNCULOS */}
        {/* ===================================================================== */}
        {activeTab === 'grupos' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Grupos de Operações & Vínculo de Naturezas
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Cadastre os grupos, vincule as naturezas específicas a cada grupo e alimente a quantidade de operações que cada equipe da escala deve realizar.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleCopyPrevMonthGoals}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar Metas do Mês Anterior</span>
                </button>
                <button
                  onClick={openNewGroupModal}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>Novo Grupo</span>
                </button>
              </div>
            </div>

            {groups.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Nenhum grupo cadastrado ainda.
                </p>
                <button
                  onClick={openNewGroupModal}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  <Plus className="w-4 h-4" />
                  <span>Criar Primeiro Grupo</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {groups.map(grp => {
                  const colorCfg = getGroupColorConfig(grp.cor);
                  const activeTeamGoals = teams
                    .map(eq => ({ eq, meta: getTeamGoal(grp.id, eq) }))
                    .filter(x => x.meta > 0);

                  return (
                    <div
                      key={grp.id}
                      className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-l-4 ${colorCfg.border} p-4 shadow-xs flex flex-col justify-between space-y-4`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                              {grp.nome}
                            </h3>
                            {grp.descricao && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {grp.descricao}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center space-x-1">
                            <button
                              onClick={() => openEditGroupModal(grp)}
                              title="Editar grupo e naturezas vinculadas"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteGroup(grp)}
                              title="Excluir grupo"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Naturezas Vinculadas */}
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              Naturezas Vinculadas ({grp.natureza_codigos.length})
                            </span>
                            <button
                              onClick={() => openEditGroupModal(grp)}
                              className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                            >
                              <Link2 className="w-3 h-3" />
                              <span>Vincular / Alterar</span>
                            </button>
                          </div>
                          {grp.natureza_codigos.length === 0 ? (
                            <p className="text-xs text-amber-600 dark:text-amber-400 italic">
                              Nenhuma natureza vinculada a este grupo.
                            </p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                              {grp.natureza_codigos.map(code => {
                                const nat = naturesMap.get(code);
                                return (
                                  <span
                                    key={code}
                                    className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] border border-slate-200 dark:border-slate-700"
                                  >
                                    <span className="font-mono font-bold text-slate-900 dark:text-white">{code}</span>
                                    {nat && (
                                      <span className="text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                                        — {nat.descricao}
                                      </span>
                                    )}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Metas do Mês */}
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              Metas por Equipe ({MONTH_NAMES[mes - 1]}/{ano})
                            </span>
                            <button
                              onClick={() => openGoalsModal(grp)}
                              className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
                            >
                              <Target className="w-3 h-3" />
                              <span>Alimentar Metas</span>
                            </button>
                          </div>
                          {activeTeamGoals.length === 0 ? (
                            <p className="text-xs text-slate-400 italic">
                              Nenhuma meta definida para as equipes neste mês.
                            </p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {activeTeamGoals.map(({ eq, meta }) => {
                                const parts = grp.natureza_codigos
                                  .map(code => ({ code, q: getTeamNatureGoal(grp.id, eq, code) }))
                                  .filter(p => p.q > 0);
                                return (
                                  <span
                                    key={eq}
                                    title={parts.map(p => `${p.code}: ${p.q}`).join(' | ')}
                                    className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold"
                                  >
                                    <span className="font-mono">{eq}:</span>
                                    <span>{meta}</span>
                                    {parts.length > 0 && (
                                      <span className="text-[10px] font-normal text-emerald-700/80 dark:text-emerald-300/80">
                                        ({parts.map(p => `${p.code}:${p.q}`).join(', ')})
                                      </span>
                                    )}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 3: NATUREZAS */}
        {/* ===================================================================== */}
        {activeTab === 'naturezas' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Catálogo de Naturezas de Operações
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Códigos e descrições das operações policiais que podem ser vinculadas aos grupos.
                </p>
              </div>
              <button
                onClick={openNewNatureModal}
                className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Nova Natureza</span>
              </button>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
              <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center space-x-2">
                <Search className="w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={natureSearch}
                  onChange={e => setNatureSearch(e.target.value)}
                  placeholder="Buscar natureza por código (ex: Y15010) ou descrição..."
                  className="w-full bg-transparent text-xs focus:outline-none text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/50 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                      <th className="py-2.5 px-4 w-32">Código</th>
                      <th className="py-2.5 px-4">Descrição da Operação</th>
                      <th className="py-2.5 px-4">Grupos Vinculados</th>
                      <th className="py-2.5 px-4 text-right w-28">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {filteredNatures.map(nat => {
                      const linkedGroups = groups.filter(g => g.natureza_codigos.includes(nat.codigo));
                      return (
                        <tr key={nat.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                          <td className="py-2.5 px-4">
                            <span className="inline-flex px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono font-bold text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700">
                              {nat.codigo}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200">
                            {nat.descricao}
                          </td>
                          <td className="py-2.5 px-4">
                            {linkedGroups.length === 0 ? (
                              <span className="text-[11px] text-slate-400 italic">Sem vínculo</span>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {linkedGroups.map(g => {
                                  const c = getGroupColorConfig(g.cor);
                                  return (
                                    <span
                                      key={g.id}
                                      className={`text-[11px] px-2 py-0.5 rounded-full font-bold border ${c.badge}`}
                                    >
                                      {g.nome}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right space-x-1">
                            <button
                              onClick={() => openEditNatureModal(nat)}
                              title="Editar"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteNature(nat)}
                              title="Excluir"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredNatures.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-xs text-slate-400">
                          Nenhuma natureza encontrada.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 4: LANÇAMENTOS REALIZADOS */}
        {/* ===================================================================== */}
        {activeTab === 'lancamentos' && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="flex items-center space-x-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 min-w-[220px] flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={recordSearch}
                    onChange={e => setRecordSearch(e.target.value)}
                    placeholder="Buscar código, REDS, observação..."
                    className="bg-transparent text-xs w-full focus:outline-none"
                  />
                </div>

                <select
                  value={recordTeamFilter}
                  onChange={e => setRecordTeamFilter(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="TODAS">Todas as Equipes</option>
                  {teams.map(t => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>

                <select
                  value={recordGroupFilter}
                  onChange={e => setRecordGroupFilter(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="TODOS">Todos os Grupos</option>
                  {groups.map(g => (
                    <option key={g.id} value={g.id}>
                      {g.nome}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={() => openRegisterRecordModal()}
                className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                <Plus className="w-4 h-4" />
                <span>Registrar Operação</span>
              </button>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/50 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                      <th className="py-2.5 px-4">Data</th>
                      <th className="py-2.5 px-4">Equipe</th>
                      <th className="py-2.5 px-4">Natureza</th>
                      <th className="py-2.5 px-4">Grupo</th>
                      <th className="py-2.5 px-4 text-center">Qtd</th>
                      <th className="py-2.5 px-4">Nº REDS / Obs</th>
                      <th className="py-2.5 px-4">Registrado por</th>
                      <th className="py-2.5 px-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {filteredRecords.map(rec => {
                      const nat = naturesMap.get(rec.natureza_codigo);
                      const grp = rec.grupo_id
                        ? groupsMap.get(rec.grupo_id)
                        : groups.find(g => g.natureza_codigos.includes(rec.natureza_codigo));
                      const [y, m, d] = rec.data.split('-');
                      return (
                        <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                          <td className="py-2.5 px-4 font-mono font-semibold whitespace-nowrap">
                            {`${d}/${m}/${y}`}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono font-bold border border-slate-200 dark:border-slate-700">
                              {rec.equipe}
                            </span>
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-mono font-bold text-slate-900 dark:text-white">
                              {rec.natureza_codigo}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
                              {nat?.descricao || '—'}
                            </div>
                          </td>
                          <td className="py-2.5 px-4">
                            {grp ? (
                              <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold border ${getGroupColorConfig(grp.cor).badge}`}>
                                {grp.nome}
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">Sem grupo</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-center font-black text-emerald-600 dark:text-emerald-400">
                            {rec.quantidade}
                          </td>
                          <td className="py-2.5 px-4 text-[11px] text-slate-600 dark:text-slate-300">
                            {rec.numero_reds && <div className="font-mono font-bold">REDS: {rec.numero_reds}</div>}
                            {rec.observacoes && <div className="truncate max-w-[200px]">{rec.observacoes}</div>}
                            {!rec.numero_reds && !rec.observacoes && '—'}
                          </td>
                          <td className="py-2.5 px-4 text-[11px] text-slate-500">
                            {rec.registrado_por || '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              onClick={() => handleDeleteRecord(rec.id)}
                              title="Excluir lançamento"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredRecords.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-xs text-slate-400">
                          Nenhuma operação registrada em {MONTH_NAMES[mes - 1]}/{ano}.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 5: CRONOGRAMA (DIA E HORÁRIO + REPLICAÇÃO) */}
        {/* ===================================================================== */}
        {activeTab === 'cronograma' && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={scheduleTeamFilter}
                  onChange={e => setScheduleTeamFilter(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="TODAS">Todas as Equipes</option>
                  {teams.map(t => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>

                <select
                  value={scheduleGroupFilter}
                  onChange={e => setScheduleGroupFilter(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="TODOS">Todos os Grupos</option>
                  {groups.map(g => (
                    <option key={g.id} value={g.id}>
                      {g.nome}
                    </option>
                  ))}
                </select>

                <select
                  value={scheduleStatusFilter}
                  onChange={e => setScheduleStatusFilter(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="TODOS">Todos os Status</option>
                  <option value="PROGRAMADA">Programada</option>
                  <option value="REALIZADA">Realizada</option>
                  <option value="CANCELADA">Cancelada</option>
                </select>
              </div>

              <button
                onClick={() => openScheduleModal()}
                className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
              >
                <CalendarDays className="w-4 h-4" />
                <span>Agendar / Replicar Operação</span>
              </button>
            </div>

            {filteredSchedules.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-400 flex items-center justify-center mx-auto">
                  <CalendarDays className="w-6 h-6" />
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Nenhuma operação agendada em {MONTH_NAMES[mes - 1]}/{ano}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
                  Defina dia e horário para operações pontuais (1x no mês) ou replique automaticamente para todas as sextas-feiras, finais de semana ou dias da semana desejados.
                </p>
                <button
                  onClick={() => openScheduleModal()}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
                >
                  <Plus className="w-4 h-4" />
                  <span>Agendar / Replicar Agora</span>
                </button>
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/50 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                        <th className="py-2.5 px-4">Data / Dia</th>
                        <th className="py-2.5 px-4">Horário</th>
                        <th className="py-2.5 px-4">Equipe</th>
                        <th className="py-2.5 px-4">Operação (Natureza)</th>
                        <th className="py-2.5 px-4">Grupo</th>
                        <th className="py-2.5 px-4">Observações</th>
                        <th className="py-2.5 px-4 text-center">Status</th>
                        <th className="py-2.5 px-4 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {filteredSchedules.map(item => {
                        const [y, m, d] = item.data.split('-').map(Number);
                        const dt = new Date(y, (m || 1) - 1, d || 1);
                        const weekdayName = WEEKDAY_FULL_NAMES[dt.getDay()];
                        const nat = naturesMap.get(item.natureza_codigo);
                        const grp = groupsMap.get(item.grupo_id);
                        return (
                          <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                            <td className="py-2.5 px-4 whitespace-nowrap">
                              <div className="font-mono font-bold text-slate-900 dark:text-white">
                                {`${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {weekdayName}
                              </div>
                            </td>
                            <td className="py-2.5 px-4 whitespace-nowrap">
                              <span className="inline-flex items-center space-x-1 font-mono font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 px-2 py-0.5 rounded-md border border-sky-200 dark:border-sky-800">
                                <Clock className="w-3 h-3" />
                                <span>
                                  {item.horario_inicio}
                                  {item.horario_fim ? ` - ${item.horario_fim}` : ''}
                                </span>
                              </span>
                            </td>
                            <td className="py-2.5 px-4">
                              <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono font-bold border border-slate-200 dark:border-slate-700">
                                {item.equipe}
                              </span>
                            </td>
                            <td className="py-2.5 px-4">
                              <div className="font-mono font-bold text-slate-900 dark:text-white">
                                {item.natureza_codigo}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
                                {nat?.descricao || '—'}
                              </div>
                            </td>
                            <td className="py-2.5 px-4">
                              {grp ? (
                                <span
                                  className={`text-[11px] px-2 py-0.5 rounded-full font-bold border ${
                                    getGroupColorConfig(grp.cor).badge
                                  }`}
                                >
                                  {grp.nome}
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-400">—</span>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-[11px] text-slate-600 dark:text-slate-300 max-w-[180px] truncate">
                              {item.observacoes || '—'}
                            </td>
                            <td className="py-2.5 px-4 text-center">
                              {item.status === 'REALIZADA' ? (
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[11px] font-bold">
                                  <Check className="w-3 h-3" />
                                  <span>Realizada</span>
                                </span>
                              ) : item.status === 'CANCELADA' ? (
                                <span className="inline-flex px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 text-[11px] font-semibold">
                                  Cancelada
                                </span>
                              ) : (
                                <span className="inline-flex px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-[11px] font-bold">
                                  Programada
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-1">
                              {item.status === 'PROGRAMADA' && (
                                <button
                                  onClick={() => handleCompleteSchedule(item)}
                                  title="Marcar como Realizada e lançar nas operações"
                                  className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>Concluir</span>
                                </button>
                              )}
                              {item.status === 'PROGRAMADA' && (
                                <button
                                  onClick={() => handleUpdateScheduleStatus(item.id, 'CANCELADA')}
                                  title="Cancelar agendamento"
                                  className="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  Cancelar
                                </button>
                              )}
                              <button
                                onClick={() => handleDeleteSchedule(item.id)}
                                title="Excluir agendamento"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ===================================================================== */}
      {/* MODAL: NATUREZA DE OPERAÇÃO */}
      {/* ===================================================================== */}
      {isNatureModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editingNatureId ? 'Editar Natureza' : 'Nova Natureza de Operação'}
              </h3>
              <button onClick={() => setIsNatureModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveNature} className="p-5 space-y-4">
              {natureError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
                  {natureError}
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Código da Operação *
                </label>
                <input
                  type="text"
                  required
                  value={natureForm.codigo}
                  onChange={e => setNatureForm(p => ({ ...p, codigo: e.target.value.toUpperCase() }))}
                  placeholder="Ex: Y15010"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Descrição *
                </label>
                <input
                  type="text"
                  required
                  value={natureForm.descricao}
                  onChange={e => setNatureForm(p => ({ ...p, descricao: e.target.value.toUpperCase() }))}
                  placeholder="Ex: AÇÃO / OPERAÇÃO EM ZONA RURAL"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNatureModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: GRUPO DE OPERAÇÕES + VINCULAR NATUREZAS */}
      {/* ===================================================================== */}
      {isGroupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editingGroupId ? 'Editar Grupo & Naturezas Vinculadas' : 'Novo Grupo de Operações'}
              </h3>
              <button onClick={() => setIsGroupModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveGroup} className="p-5 space-y-4 overflow-y-auto flex-1">
              {groupError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
                  {groupError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nome do Grupo *
                  </label>
                  <input
                    type="text"
                    required
                    value={groupForm.nome}
                    onChange={e => setGroupForm(p => ({ ...p, nome: e.target.value }))}
                    placeholder="Ex: Operações Preventivas"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Cor de Destaque
                  </label>
                  <select
                    value={groupForm.cor}
                    onChange={e => setGroupForm(p => ({ ...p, cor: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {GROUP_COLORS.map(c => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Descrição (Opcional)
                </label>
                <input
                  type="text"
                  value={groupForm.descricao}
                  onChange={e => setGroupForm(p => ({ ...p, descricao: e.target.value }))}
                  placeholder="Ex: Operações de prevenção e visibilidade"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Vincular Naturezas */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Vincular Naturezas ao Grupo ({groupForm.natureza_codigos.length} selecionadas)
                  </label>
                </div>
                <div className="flex items-center space-x-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5">
                  <Search className="w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={groupNatureSearch}
                    onChange={e => setGroupNatureSearch(e.target.value)}
                    placeholder="Filtrar naturezas..."
                    className="bg-transparent text-xs w-full focus:outline-none"
                  />
                </div>
                <div className="border border-slate-200 dark:border-slate-700 rounded-xl max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {natures
                    .filter(n => {
                      const q = groupNatureSearch.trim().toLowerCase();
                      if (!q) return true;
                      return n.codigo.toLowerCase().includes(q) || n.descricao.toLowerCase().includes(q);
                    })
                    .map(n => {
                      const checked = groupForm.natureza_codigos.includes(n.codigo);
                      return (
                        <label
                          key={n.id}
                          className={`flex items-center space-x-3 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                            checked ? 'bg-emerald-50/60 dark:bg-emerald-950/30' : ''
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleNatureInGroupForm(n.codigo)}
                            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span className="font-mono font-bold text-slate-900 dark:text-white w-16 shrink-0">
                            {n.codigo}
                          </span>
                          <span className="text-slate-700 dark:text-slate-300">{n.descricao}</span>
                        </label>
                      );
                    })}
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsGroupModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Salvar Grupo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: ALIMENTAR METAS POR EQUIPE E OPERAÇÃO DENTRO DO GRUPO */}
      {/* ===================================================================== */}
      {goalsModalGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-6xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Distribuição de Metas por Operação — {goalsModalGroup.nome}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Informe quantas operações de cada natureza cada equipe da escala deve realizar em {MONTH_NAMES[mes - 1]}/{ano}
                </p>
              </div>
              <button onClick={() => setGoalsModalGroup(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveGroupGoals} className="p-5 space-y-4 overflow-hidden flex flex-col flex-1">
              {goalsModalGroup.natureza_codigos.length === 0 ? (
                <div className="p-6 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-center space-y-2">
                  <AlertCircle className="w-6 h-6 text-amber-500 mx-auto" />
                  <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                    Este grupo ainda não possui naturezas vinculadas.
                  </p>
                  <p className="text-[11px] text-amber-700 dark:text-amber-400">
                    Feche este modal e clique em &quot;Vincular / Alterar&quot; no grupo para escolher as operações primeiro.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center space-x-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 max-w-xs">
                    <Search className="w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={goalsModalTeamSearch}
                      onChange={e => setGoalsModalTeamSearch(e.target.value)}
                      placeholder="Filtrar equipe (ex: EA1, PR1)..."
                      className="bg-transparent text-xs w-full focus:outline-none"
                    />
                  </div>

                  <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-auto flex-1">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                        <tr>
                          <th className="py-2.5 px-3 sticky left-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 min-w-[90px]">
                            Equipe
                          </th>
                          {goalsModalGroup.natureza_codigos.map(code => {
                            const nat = naturesMap.get(code);
                            return (
                              <th
                                key={code}
                                title={nat?.descricao || code}
                                className="py-2 px-2 text-center min-w-[110px] border-r border-slate-200/70 dark:border-slate-700/70"
                              >
                                <div className="font-mono font-extrabold text-slate-900 dark:text-white">
                                  {code}
                                </div>
                                <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400 truncate max-w-[105px] mx-auto">
                                  {nat?.descricao || ''}
                                </div>
                              </th>
                            );
                          })}
                          <th className="py-2.5 px-3 text-center sticky right-0 z-30 bg-slate-100 dark:bg-slate-800 border-l border-slate-200 dark:border-slate-700 min-w-[75px]">
                            Total
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {teams
                          .filter(eq =>
                            !goalsModalTeamSearch.trim() ||
                            eq.toLowerCase().includes(goalsModalTeamSearch.trim().toLowerCase())
                          )
                          .map(eq => {
                            const rowTotal = goalsModalGroup.natureza_codigos.reduce(
                              (sum, code) => sum + (goalsDraft[eq]?.[code] || 0),
                              0
                            );
                            return (
                              <tr key={eq} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                <td className="py-2 px-3 sticky left-0 z-10 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 font-mono font-extrabold text-slate-900 dark:text-white">
                                  {eq}
                                </td>
                                {goalsModalGroup.natureza_codigos.map(code => (
                                  <td
                                    key={code}
                                    className="py-1.5 px-2 text-center border-r border-slate-100 dark:border-slate-800"
                                  >
                                    <input
                                      type="number"
                                      min={0}
                                      value={goalsDraft[eq]?.[code] ?? 0}
                                      onChange={e => {
                                        const val = Math.max(0, parseInt(e.target.value || '0', 10) || 0);
                                        setGoalsDraft(prev => ({
                                          ...prev,
                                          [eq]: {
                                            ...(prev[eq] || {}),
                                            [code]: val,
                                          },
                                        }));
                                      }}
                                      className="w-16 text-center px-1.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                    />
                                  </td>
                                ))}
                                <td className="py-2 px-3 text-center sticky right-0 z-10 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-700 font-black text-emerald-600 dark:text-emerald-400">
                                  {rowTotal}
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                      <tfoot className="sticky bottom-0 z-20 bg-slate-100 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 font-extrabold text-xs">
                        <tr>
                          <td className="py-2 px-3 sticky left-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700">
                            Total
                          </td>
                          {goalsModalGroup.natureza_codigos.map(code => {
                            const colTotal = teams.reduce(
                              (sum, eq) => sum + (goalsDraft[eq]?.[code] || 0),
                              0
                            );
                            return (
                              <td
                                key={code}
                                className="py-2 px-2 text-center border-r border-slate-200/70 dark:border-slate-700/70 text-slate-800 dark:text-slate-100"
                              >
                                {colTotal}
                              </td>
                            );
                          })}
                          <td className="py-2 px-3 text-center sticky right-0 z-30 bg-slate-100 dark:bg-slate-800 border-l border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400">
                            {teams.reduce(
                              (sum, eq) =>
                                sum +
                                goalsModalGroup.natureza_codigos.reduce(
                                  (s, code) => s + (goalsDraft[eq]?.[code] || 0),
                                  0
                                ),
                              0
                            )}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Total de metas no grupo:{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {teams.reduce(
                      (sum, eq) =>
                        sum +
                        goalsModalGroup.natureza_codigos.reduce(
                          (s, code) => s + (goalsDraft[eq]?.[code] || 0),
                          0
                        ),
                      0
                    )}
                  </strong>
                </span>
                <div className="flex space-x-2">
                  <button
                    type="button"
                    onClick={() => setGoalsModalGroup(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
                  >
                    Cancelar
                  </button>
                  {goalsModalGroup.natureza_codigos.length > 0 && (
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      Salvar Metas
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: REGISTRAR OPERAÇÃO REALIZADA */}
      {/* ===================================================================== */}
      {isRecordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Registrar Operação Policial Realizada
              </h3>
              <button onClick={() => setIsRecordModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveRecord} className="p-5 space-y-4">
              {recordError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
                  {recordError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Data *
                  </label>
                  <input
                    type="date"
                    required
                    value={recordForm.data}
                    onChange={e => setRecordForm(p => ({ ...p, data: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Equipe (Escala) *
                  </label>
                  <select
                    required
                    value={recordForm.equipe}
                    onChange={e => setRecordForm(p => ({ ...p, equipe: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {teams.map(t => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Natureza da Operação *
                </label>
                <select
                  required
                  value={recordForm.natureza_codigo}
                  onChange={e => setRecordForm(p => ({ ...p, natureza_codigo: e.target.value, grupo_id: '' }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {natures.map(n => (
                    <option key={n.id} value={n.codigo}>
                      {n.codigo} — {n.descricao}
                    </option>
                  ))}
                </select>
              </div>

              {matchingGroupsForSelectedNature.length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Grupo Contabilizado
                  </label>
                  <select
                    value={
                      recordForm.grupo_id ||
                      (matchingGroupsForSelectedNature.length === 1 ? matchingGroupsForSelectedNature[0].id : '')
                    }
                    onChange={e => setRecordForm(p => ({ ...p, grupo_id: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {matchingGroupsForSelectedNature.map(g => (
                      <option key={g.id} value={g.id}>
                        {g.nome}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Quantidade Realizada *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={recordForm.quantidade}
                    onChange={e => setRecordForm(p => ({ ...p, quantidade: Math.max(1, parseInt(e.target.value || '1', 10) || 1) }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nº REDS / Registro (Opcional)
                  </label>
                  <input
                    type="text"
                    value={recordForm.numero_reds}
                    onChange={e => setRecordForm(p => ({ ...p, numero_reds: e.target.value }))}
                    placeholder="Ex: 2026-012345678-001"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Observações (Opcional)
                </label>
                <input
                  type="text"
                  value={recordForm.observacoes}
                  onChange={e => setRecordForm(p => ({ ...p, observacoes: e.target.value }))}
                  placeholder="Detalhes adicionais da operação..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRecordModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Registrar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: AGENDAR / REPLICAR OPERAÇÃO (DIA E HORÁRIO) */}
      {/* ===================================================================== */}
      {isScheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Agendar / Replicar Operação — {MONTH_NAMES[mes - 1]}/{ano}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Escolha a operação, equipe, horário e selecione os dias ou replique automaticamente pelos dias da semana
                </p>
              </div>
              <button onClick={() => setIsScheduleModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSchedules} className="p-5 space-y-4 overflow-y-auto flex-1">
              {scheduleError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
                  {scheduleError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Grupo de Operações *
                  </label>
                  <select
                    required
                    value={scheduleForm.grupo_id}
                    onChange={e => {
                      const gid = e.target.value;
                      const grp = groupsMap.get(gid);
                      const firstNat =
                        grp && grp.natureza_codigos.length > 0
                          ? grp.natureza_codigos[0]
                          : natures[0]?.codigo || '';
                      setScheduleForm(p => ({ ...p, grupo_id: gid, natureza_codigo: firstNat }));
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    {groups.length === 0 && <option value="">Nenhum grupo cadastrado</option>}
                    {groups.map(g => (
                      <option key={g.id} value={g.id}>
                        {g.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Equipe (Escala) *
                  </label>
                  <select
                    required
                    value={scheduleForm.equipe}
                    onChange={e => setScheduleForm(p => ({ ...p, equipe: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    {teams.map(t => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Natureza da Operação *
                </label>
                <select
                  required
                  value={scheduleForm.natureza_codigo}
                  onChange={e => setScheduleForm(p => ({ ...p, natureza_codigo: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {(groupsMap.get(scheduleForm.grupo_id)?.natureza_codigos.length
                    ? natures.filter(n =>
                        groupsMap.get(scheduleForm.grupo_id)?.natureza_codigos.includes(n.codigo)
                      )
                    : natures
                  ).map(n => (
                    <option key={n.id} value={n.codigo}>
                      {n.codigo} — {n.descricao}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Horário Início *
                  </label>
                  <input
                    type="time"
                    required
                    value={scheduleForm.horario_inicio}
                    onChange={e => setScheduleForm(p => ({ ...p, horario_inicio: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Horário Fim (Opcional)
                  </label>
                  <input
                    type="time"
                    value={scheduleForm.horario_fim}
                    onChange={e => setScheduleForm(p => ({ ...p, horario_fim: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Observações / Local
                  </label>
                  <input
                    type="text"
                    value={scheduleForm.observacoes}
                    onChange={e => setScheduleForm(p => ({ ...p, observacoes: e.target.value }))}
                    placeholder="Ex: Centro / Zona Rural"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              {/* Atalhos de Replicação + Dias da Semana */}
              <div className="space-y-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    Replicar Automaticamente em {MONTH_NAMES[mes - 1]}/{ano}:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => applySchedulePreset('FRIDAYS')}
                      className="px-2.5 py-1 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-800 dark:bg-sky-950 dark:text-sky-300 text-[11px] font-bold"
                    >
                      Todas as Sextas
                    </button>
                    <button
                      type="button"
                      onClick={() => applySchedulePreset('WEEKENDS')}
                      className="px-2.5 py-1 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 text-[11px] font-bold"
                    >
                      Finais de Semana
                    </button>
                    <button
                      type="button"
                      onClick={() => applySchedulePreset('CLEAR')}
                      className="px-2.5 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 dark:bg-slate-700 dark:text-slate-200 text-[11px] font-bold"
                    >
                      Limpar
                    </button>
                  </div>
                </div>

                {/* Checkboxes por Dia da Semana */}
                <div className="grid grid-cols-7 gap-1.5">
                  {WEEKDAY_LABELS.map((label, wd) => {
                    const active = scheduleForm.selectedWeekdays.includes(wd);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => toggleScheduleWeekday(wd)}
                        className={`py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                          active
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                {/* Mini-Calendário Clicável do Mês */}
                <div className="pt-2">
                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 mb-1">
                    {WEEKDAY_LABELS.map(l => (
                      <div key={l}>{l}</div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {Array.from({ length: firstWeekdayOfMonth }).map((_, idx) => (
                      <div key={`empty-${idx}`} />
                    ))}
                    {Array.from({ length: daysInSelectedMonth }).map((_, idx) => {
                      const day = idx + 1;
                      const dateStr = `${ano}-${String(mes).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                      const selected = scheduleForm.selectedDates.includes(dateStr);
                      return (
                        <button
                          key={dateStr}
                          type="button"
                          onClick={() => toggleScheduleDate(dateStr)}
                          className={`py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                            selected
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="text-[11px] text-slate-600 dark:text-slate-300 font-semibold pt-1">
                  {scheduleForm.selectedDates.length === 0 ? (
                    <span className="text-amber-600 dark:text-amber-400">
                      Nenhum dia selecionado. Clique nos dias acima ou use um atalho.
                    </span>
                  ) : (
                    <span>
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        {scheduleForm.selectedDates.length} dia(s)
                      </strong>{' '}
                      selecionado(s):{' '}
                      <span className="font-mono">
                        {scheduleForm.selectedDates
                          .map(d => `${d.slice(8, 10)}/${d.slice(5, 7)}`)
                          .join(', ')}
                      </span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsScheduleModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
                >
                  Agendar {scheduleForm.selectedDates.length > 0 ? `(${scheduleForm.selectedDates.length})` : ''}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
