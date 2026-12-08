'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { getAuthenticatedUser, userHasModuleAccess, logout } from '@/lib/auth';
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
  ChevronDown,
  ChevronRight,
  Clock,
  CalendarDays,
  ClipboardCheck,
  Users,
  LogOut,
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
  const router = useRouter();
  const now = new Date();
  const [mes, setMes] = useState<number>(now.getMonth() + 1);
  const [ano, setAno] = useState<number>(now.getFullYear());
  const [activeTab, setActiveTab] = useState<ActiveTab>('painel');

  // Theme & User
  const [isDark, setIsDark] = useState<boolean>(false);
  const [mounted, setMounted] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<UserProfile>(() => getAuthenticatedUser() || storage.getCurrentUser());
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

  // Expansão de detalhes por natureza no painel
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

  // Modals: Distribuição de Metas & Cronograma (Wizard 4 etapas)
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [scheduleStep, setScheduleStep] = useState<1 | 2 | 3 | 4>(1);
  const [scheduleForm, setScheduleForm] = useState<{
    grupo_id: string;
    selectedTeams: string[];
    natureQuantities: Record<string, number>;
    agendarDias: boolean;
    horario_inicio: string;
    horario_fim: string;
    observacoes: string;
    selectedDates: string[];
    selectedWeekdays: number[];
  }>({
    grupo_id: '',
    selectedTeams: [],
    natureQuantities: {},
    agendarDias: false,
    horario_inicio: '',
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

  const buildNatureQuantitiesForGroup = (grpId: string, eq?: string): Record<string, number> => {
    const grp = groupsMap.get(grpId);
    const map: Record<string, number> = {};
    (grp?.natureza_codigos || []).forEach(code => {
      map[code] = eq ? getTeamNatureGoal(grpId, eq, code) : 0;
    });
    return map;
  };

  const totalOperationsPerTeam = useMemo(
    () => Object.values(scheduleForm.natureQuantities).reduce((a, b) => a + (b || 0), 0),
    [scheduleForm.natureQuantities]
  );

  const openScheduleModal = (preselectedGroupId?: string) => {
    const grp = preselectedGroupId ? groupsMap.get(preselectedGroupId) : groups[0];
    const grpId = grp?.id || '';

    setScheduleForm({
      grupo_id: grpId,
      selectedTeams: [],
      natureQuantities: buildNatureQuantitiesForGroup(grpId),
      agendarDias: false,
      horario_inicio: '',
      horario_fim: '',
      observacoes: '',
      selectedDates: [],
      selectedWeekdays: [],
    });
    setScheduleStep(preselectedGroupId ? 2 : 1);
    setScheduleError(null);
    setIsScheduleModalOpen(true);
  };

  const handleChangeScheduleGroup = (grpId: string) => {
    setScheduleForm(prev => ({
      ...prev,
      grupo_id: grpId,
      natureQuantities: buildNatureQuantitiesForGroup(
        grpId,
        prev.selectedTeams.length === 1 ? prev.selectedTeams[0] : undefined
      ),
    }));
  };

  const toggleTeamInScheduleForm = (eq: string) => {
    setScheduleForm(prev => {
      const exists = prev.selectedTeams.includes(eq);
      const nextTeams = exists
        ? prev.selectedTeams.filter(t => t !== eq)
        : [...prev.selectedTeams, eq];
      const nextQuantities =
        nextTeams.length === 1 && Object.values(prev.natureQuantities).every(v => !v)
          ? buildNatureQuantitiesForGroup(prev.grupo_id, nextTeams[0])
          : prev.natureQuantities;
      return {
        ...prev,
        selectedTeams: nextTeams,
        natureQuantities: nextQuantities,
      };
    });
  };

  const toggleScheduleDate = (dateStr: string) => {
    setScheduleError(null);
    setScheduleForm(prev => {
      const exists = prev.selectedDates.includes(dateStr);
      if (!exists && prev.selectedDates.length >= totalOperationsPerTeam) {
        setScheduleError(
          `Limite atingido: você informou ${totalOperationsPerTeam} operação(ões), portanto só pode selecionar ${totalOperationsPerTeam} dia(s).`
        );
        return prev;
      }
      const next = exists
        ? prev.selectedDates.filter(d => d !== dateStr)
        : [...prev.selectedDates, dateStr].sort();
      return { ...prev, selectedDates: next, selectedWeekdays: [] };
    });
  };

  const toggleScheduleWeekday = (weekday: number) => {
    setScheduleError(null);
    setScheduleForm(prev => {
      const exists = prev.selectedWeekdays.includes(weekday);
      const nextWeekdays = exists
        ? prev.selectedWeekdays.filter(w => w !== weekday)
        : [...prev.selectedWeekdays, weekday];
      const allMatching = getDatesForWeekdays(nextWeekdays);
      const limited =
        allMatching.length > totalOperationsPerTeam
          ? allMatching.slice(0, totalOperationsPerTeam)
          : allMatching;
      if (allMatching.length > totalOperationsPerTeam) {
        setScheduleError(
          `Foram encontrados ${allMatching.length} dias, mas como você informou ${totalOperationsPerTeam} operação(ões), selecionamos apenas os ${totalOperationsPerTeam} primeiros.`
        );
      }
      return {
        ...prev,
        selectedWeekdays: nextWeekdays,
        selectedDates: limited,
      };
    });
  };

  const applySchedulePreset = (preset: 'FRIDAYS' | 'WEEKENDS' | 'ALL_DAYS' | 'CLEAR') => {
    setScheduleError(null);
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
    const allMatching = getDatesForWeekdays(weekdays);
    const limited =
      allMatching.length > totalOperationsPerTeam
        ? allMatching.slice(0, totalOperationsPerTeam)
        : allMatching;
    if (allMatching.length > totalOperationsPerTeam) {
      setScheduleError(
        `Foram encontrados ${allMatching.length} dias, mas como você informou ${totalOperationsPerTeam} operação(ões), selecionamos apenas os ${totalOperationsPerTeam} primeiros.`
      );
    }
    setScheduleForm(prev => ({
      ...prev,
      selectedWeekdays: weekdays,
      selectedDates: limited,
    }));
  };

  const handleNextScheduleStep = () => {
    setScheduleError(null);
    if (scheduleStep === 1) {
      if (!scheduleForm.grupo_id) {
        setScheduleError('Selecione um grupo de operações.');
        return;
      }
      if ((groupsMap.get(scheduleForm.grupo_id)?.natureza_codigos.length || 0) === 0) {
        setScheduleError('Este grupo não possui naturezas vinculadas. Vincule na aba "Grupos & Vínculos".');
        return;
      }
      setScheduleStep(2);
      return;
    }
    if (scheduleStep === 2) {
      if (scheduleForm.selectedTeams.length === 0) {
        setScheduleError('Selecione pelo menos uma equipe da escala.');
        return;
      }
      setScheduleStep(3);
      return;
    }
    if (scheduleStep === 3) {
      if (totalOperationsPerTeam <= 0) {
        setScheduleError('Informe a quantidade (maior que 0) para pelo menos uma natureza.');
        return;
      }
      setScheduleForm(prev => ({
        ...prev,
        selectedDates: prev.selectedDates.slice(0, totalOperationsPerTeam),
      }));
      setScheduleStep(4);
    }
  };

  const handlePrevScheduleStep = () => {
    setScheduleError(null);
    setScheduleStep(prev => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : 1));
  };

  const handleSaveSchedules = (e: React.FormEvent) => {
    e.preventDefault();
    if (scheduleStep < 4) {
      handleNextScheduleStep();
      return;
    }
    if (!scheduleForm.grupo_id) {
      setScheduleError('Selecione o grupo de operações.');
      return;
    }
    if (scheduleForm.selectedTeams.length === 0) {
      setScheduleError('Selecione pelo menos uma equipe da escala.');
      return;
    }

    const activeNatures = Object.entries(scheduleForm.natureQuantities).filter(([, qty]) => qty > 0);
    if (activeNatures.length === 0) {
      setScheduleError('Informe a quantidade (maior que 0) para pelo menos uma natureza do grupo.');
      return;
    }

    if (scheduleForm.agendarDias) {
      if (scheduleForm.selectedDates.length !== totalOperationsPerTeam) {
        setScheduleError(
          `A quantidade de dias selecionados (${scheduleForm.selectedDates.length}) deve ser exatamente igual à quantidade de operações informadas (${totalOperationsPerTeam}).`
        );
        return;
      }
    }

    // 1. Sempre salva as metas mensais para todas as equipes selecionadas
    operationsStorage.setMultipleTeamsNatureGoals(
      scheduleForm.grupo_id,
      scheduleForm.selectedTeams,
      mes,
      ano,
      scheduleForm.natureQuantities
    );

    // 2. Se optou por agendar dias e horários, distribui os dias selecionados pelas naturezas informadas
    if (scheduleForm.agendarDias) {
      const expandedNatures: string[] = [];
      activeNatures.forEach(([natCode, qty]) => {
        for (let i = 0; i < qty; i++) {
          expandedNatures.push(natCode);
        }
      });

      const items: Omit<OperationScheduleItem, 'id' | 'mes' | 'ano' | 'created_at' | 'status'>[] = [];
      scheduleForm.selectedTeams.forEach(eq => {
        scheduleForm.selectedDates.forEach((dateStr, idx) => {
          const natCode = expandedNatures[idx] || activeNatures[0][0];
          items.push({
            grupo_id: scheduleForm.grupo_id,
            equipe: eq,
            natureza_codigo: natCode,
            data: dateStr,
            horario_inicio: scheduleForm.horario_inicio,
            horario_fim: scheduleForm.horario_fim || undefined,
            observacoes: scheduleForm.observacoes.trim() || undefined,
          });
        });
      });

      operationsStorage.addScheduleBatch(items);
      showToast(
        `Metas definidas para ${scheduleForm.selectedTeams.length} equipe(s) e ${items.length} agendamento(s) criado(s)!`
      );
    } else {
      showToast(`Metas mensais definidas para ${scheduleForm.selectedTeams.length} equipe(s)!`);
    }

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
        ? `${item.horario_inicio ? `[Cronograma ${item.horario_inicio}] ` : ''}${item.observacoes}`
        : item.horario_inicio
        ? `Cumprida conforme cronograma (${item.horario_inicio})`
        : 'Cumprida conforme cronograma',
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
      <AuthGuard requiredModule="operacoes">
        <div className="min-h-screen flex items-center justify-center bg-[#f4f7fb] dark:bg-[#070b13]">
          <div className="w-8 h-8 rounded-full border-4 border-emerald-600 border-t-transparent animate-spin" />
        </div>
      </AuthGuard>
    );
  }

  return (
    <AuthGuard requiredModule="operacoes">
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
                <span className="hidden sm:inline-block text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold">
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
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-sm whitespace-nowrap shrink-0">
              <Target className="w-3.5 h-3.5" />
              <span>Operações</span>
            </span>
            {userHasModuleAccess(currentUser, 'cartao_programa') && (
              <Link
                href="/cartao-programa"
                className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>Cartão Programa</span>
              </Link>
            )}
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

      {/* MAIN CONTENT */}
      <main className="max-w-[1700px] mx-auto px-3 sm:px-6 py-5 space-y-5">
        {/* Top Title + Month/Year + Primary CTA */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Controle de Operações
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
                              onClick={() => openScheduleModal(grp.id)}
                              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-xs font-bold transition-colors"
                            >
                              <CalendarDays className="w-3.5 h-3.5" />
                              <span>Distribuir Metas / Cronograma</span>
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
                              onClick={() => openScheduleModal(grp.id)}
                              className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline"
                            >
                              Clique aqui para distribuir as metas e cronograma das equipes.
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
                              onClick={() => openScheduleModal(grp.id)}
                              className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
                            >
                              <CalendarDays className="w-3 h-3" />
                              <span>Distribuir Metas / Cronograma</span>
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
                  Códigos e descrições das operações que podem ser vinculadas aos grupos.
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
                              {item.horario_inicio || item.horario_fim ? (
                                <span className="inline-flex items-center space-x-1 font-mono font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 px-2 py-0.5 rounded-md border border-sky-200 dark:border-sky-800">
                                  <Clock className="w-3 h-3" />
                                  <span>
                                    {item.horario_inicio || '--:--'}
                                    {item.horario_fim ? ` - ${item.horario_fim}` : ''}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-400">Sem horário</span>
                              )}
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
      {/* MODAL: REGISTRAR OPERAÇÃO REALIZADA */}
      {/* ===================================================================== */}
      {isRecordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Registrar Operação Realizada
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
      {/* MODAL WIZARD: DISTRIBUIÇÃO DE METAS & CRONOGRAMA (4 ETAPAS) */}
      {/* ===================================================================== */}
      {isScheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Distribuir Metas &amp; Cronograma — {MONTH_NAMES[mes - 1]}/{ano}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Etapa {scheduleStep} de 4
                </p>
              </div>
              <button onClick={() => setIsScheduleModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Stepper Header */}
            <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 grid grid-cols-4 gap-2">
              {[
                { step: 1, label: '1. Grupo' },
                { step: 2, label: '2. Equipes' },
                { step: 3, label: '3. Quantidades' },
                { step: 4, label: '4. Agenda' },
              ].map(s => {
                const isActive = scheduleStep === s.step;
                const isDone = scheduleStep > s.step;
                return (
                  <div
                    key={s.step}
                    className={`flex items-center justify-center py-1.5 px-2 rounded-lg text-[11px] font-bold border transition-colors ${
                      isActive
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : isDone
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                        : 'bg-white dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {isDone && <Check className="w-3 h-3 mr-1 shrink-0" />}
                    <span className="truncate">{s.label}</span>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleSaveSchedules} className="p-5 space-y-4 overflow-y-auto flex-1">
              {scheduleError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
                  {scheduleError}
                </div>
              )}

              {/* ETAPA 1: GRUPO DE OPERAÇÕES */}
              {scheduleStep === 1 && (
                <div className="space-y-3">
                  <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    Selecione o Grupo de Operações *
                  </label>
                  <div className="grid grid-cols-1 gap-2 max-h-72 overflow-y-auto pr-1">
                    {groups.length === 0 ? (
                      <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                        Nenhum grupo cadastrado ainda. Crie um grupo na aba &quot;Grupos &amp; Vínculos&quot;.
                      </div>
                    ) : (
                      groups.map(g => {
                        const selected = scheduleForm.grupo_id === g.id;
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => handleChangeScheduleGroup(g.id)}
                            className={`p-3.5 rounded-xl border text-left transition-colors flex items-center justify-between ${
                              selected
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-100'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            <div>
                              <div className="text-xs font-extrabold">{g.nome}</div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {g.natureza_codigos.length} natureza(s) vinculada(s)
                              </div>
                            </div>
                            {selected && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* ETAPA 2: SELEÇÃO MÚLTIPLA DE EQUIPES */}
              {scheduleStep === 2 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      Selecione as Equipes da Escala ({scheduleForm.selectedTeams.length} selecionada(s)) *
                    </label>
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => setScheduleForm(p => ({ ...p, selectedTeams: [...teams] }))}
                        className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline"
                      >
                        Selecionar Todas
                      </button>
                      <span className="text-slate-300 dark:text-slate-700">|</span>
                      <button
                        type="button"
                        onClick={() => setScheduleForm(p => ({ ...p, selectedTeams: [] }))}
                        className="text-[11px] font-bold text-slate-500 hover:underline"
                      >
                        Limpar
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                    {teams.map(eq => {
                      const selected = scheduleForm.selectedTeams.includes(eq);
                      return (
                        <button
                          key={eq}
                          type="button"
                          onClick={() => toggleTeamInScheduleForm(eq)}
                          className={`px-3.5 py-2 rounded-xl font-mono text-xs font-bold border transition-colors ${
                            selected
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {eq}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ETAPA 3: QUANTIDADE POR NATUREZA */}
              {scheduleStep === 3 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      Quantidade de cada Natureza ({scheduleForm.selectedTeams.join(', ')}) *
                    </label>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      Total: {totalOperationsPerTeam} operação(ões)
                    </span>
                  </div>
                  <div className="border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                    {groupsMap.get(scheduleForm.grupo_id)?.natureza_codigos.map(code => {
                      const nat = naturesMap.get(code);
                      const qty = scheduleForm.natureQuantities[code] ?? 0;
                      return (
                        <div
                          key={code}
                          className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs ${
                            qty > 0 ? 'bg-emerald-50/50 dark:bg-emerald-950/20' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-mono font-extrabold text-slate-900 dark:text-white mr-2">
                              {code}
                            </span>
                            <span className="text-slate-600 dark:text-slate-300">
                              {nat?.descricao || code}
                            </span>
                          </div>
                          <input
                            type="number"
                            min={0}
                            value={qty}
                            onChange={e => {
                              const val = Math.max(0, parseInt(e.target.value || '0', 10) || 0);
                              setScheduleForm(prev => ({
                                ...prev,
                                natureQuantities: {
                                  ...prev.natureQuantities,
                                  [code]: val,
                                },
                              }));
                            }}
                            className="w-20 shrink-0 text-center px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-extrabold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ETAPA 4: AGENDAR DIAS OU APENAS QUANTIDADE */}
              {scheduleStep === 4 && (
                <div className="space-y-3">
                  <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    Deseja agendar os dias e horários ou apenas definir a quantidade para o mês?
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setScheduleError(null);
                        setScheduleForm(p => ({ ...p, agendarDias: false }));
                      }}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        !scheduleForm.agendarDias
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-extrabold">Apenas definir a quantidade no mês</div>
                      <div className="text-[11px] opacity-80 mt-0.5">
                        Salva a meta de {totalOperationsPerTeam} operação(ões) sem data fixa.
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setScheduleError(null);
                        setScheduleForm(p => ({ ...p, agendarDias: true }));
                      }}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        scheduleForm.agendarDias
                          ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-500 text-sky-900 dark:text-sky-200'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-extrabold">Agendar dias e horários no Cronograma</div>
                      <div className="text-[11px] opacity-80 mt-0.5">
                        Selecione exatamente {totalOperationsPerTeam} dia(s) no calendário abaixo.
                      </div>
                    </button>
                  </div>

                  {scheduleForm.agendarDias && (
                    <div className="space-y-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Horário Início (Opcional)
                          </label>
                          <input
                            type="time"
                            value={scheduleForm.horario_inicio}
                            onChange={e => setScheduleForm(p => ({ ...p, horario_inicio: e.target.value }))}
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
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
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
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
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`text-xs font-extrabold px-2.5 py-1 rounded-lg border ${
                            scheduleForm.selectedDates.length === totalOperationsPerTeam
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800'
                              : 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800'
                          }`}
                        >
                          Dias selecionados: {scheduleForm.selectedDates.length} / {totalOperationsPerTeam}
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

                      <div className="pt-1">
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
                    </div>
                  )}
                </div>
              )}

              {/* Footer de Navegação do Wizard */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                <div>
                  {scheduleStep > 1 ? (
                    <button
                      type="button"
                      onClick={handlePrevScheduleStep}
                      className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      ← Voltar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsScheduleModalOpen(false)}
                      className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
                    >
                      Cancelar
                    </button>
                  )}
                </div>

                <div className="flex items-center space-x-2">
                  {scheduleStep < 4 ? (
                    <button
                      key="wizard-next-btn"
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        handleNextScheduleStep();
                      }}
                      className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
                    >
                      Avançar →
                    </button>
                  ) : (
                    <button
                      key="wizard-submit-btn"
                      type="submit"
                      disabled={
                        scheduleForm.agendarDias &&
                        scheduleForm.selectedDates.length !== totalOperationsPerTeam
                      }
                      className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-sm"
                    >
                      {scheduleForm.agendarDias ? 'Salvar Metas e Agendar' : 'Salvar Metas do Mês'}
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    </AuthGuard>
  );
}
