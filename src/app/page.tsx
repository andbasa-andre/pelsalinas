'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { getAuthenticatedUser, userHasModuleAccess, logout } from '@/lib/auth';
import { storage } from '@/lib/storage';
import { isSupabaseConfigured } from '@/lib/supabase';
import { DEFAULT_TEAMS } from '@/lib/mock-data';
import { MonthlySchedule, ScheduleLegend, EscalaMilitar, UserProfile, ScheduleItem } from '@/lib/types';
import { generatePmmgSchedulePdf } from '@/lib/pdf-service';
import { 
  Download, 
  Plus, 
  Save, 
  Trash2, 
  CheckCircle2,
  Users, 
  Calendar,
  Search, 
  Pencil, 
  X, 
  Shield, 
  Filter, 
  Clock, 
  Layers, 
  ChevronRight, 
  ChevronLeft, 
  ChevronDown, 
  ChevronUp, 
  Sparkles, 
  Tag, 
  Settings2, 
  Table, 
  CheckSquare, 
  Sun,
  Moon,
  Compass,
  ArrowUpDown,
  UserPlus,
  Target,
  ClipboardCheck,
  LogOut
} from 'lucide-react';

interface EditingShiftData {
  militarId: string;
  militarNome: string;
  militarNumeroPm: string;
  equipePadrao: string;
  day: number;
  code: string;
  team: string;
}

const COLOR_PRESETS = [
  { name: 'Verde Vivo (Folga)', value: 'bg-[#00E676] text-black font-extrabold border border-emerald-500' },
  { name: 'Verde Claro (Descanso / Permuta / BH)', value: 'bg-[#b2f2bb] text-emerald-950 font-bold border border-emerald-300' },
  { name: 'Cinza Claro (Serviço Normal)', value: 'bg-gray-200 text-gray-900 font-bold border border-gray-300 dark:bg-gray-700 dark:text-gray-100' },
  { name: 'Preto (Extraordinário / Ordem Cmt)', value: 'bg-black text-white font-extrabold border border-gray-700' },
  { name: 'Azul Escuro (Férias / Treinamento)', value: 'bg-[#0d47a1] text-white font-bold border border-blue-900' },
  { name: 'Azul Médio (Licenças / Feriado)', value: 'bg-[#1976d2] text-white font-bold border border-blue-700' },
  { name: 'Roxo / Noturno', value: 'bg-indigo-600 text-white font-bold' },
  { name: 'Âmbar / Aviso', value: 'bg-amber-500 text-black font-bold border border-amber-600' },
  { name: 'Vermelho / Urgência', value: 'bg-rose-600 text-white font-bold border border-rose-700' },
  { name: 'Verde Petróleo / Curso', value: 'bg-teal-600 text-white font-bold' }
];

// Ordem de antiguidade das graduações
const RANK_PRIORITY: Record<string, number> = {
  'CEL': 1,
  'TEN CEL': 2,
  'MAJ': 3,
  'CAP': 4,
  '1º TEN': 5,
  '2º TEN': 6,
  'TEN': 7,
  'ASP': 8,
  'ST': 9,
  '1º SGT': 10,
  '2º SGT': 11,
  '3º SGT': 12,
  'SGT': 13,
  'CB': 14,
  'SD': 15
};

export default function EscalaPage() {
  const router = useRouter();
  const currentDate = new Date();
  const [mes, setMes] = useState<number>(currentDate.getMonth() + 1);
  const [ano, setAno] = useState<number>(currentDate.getFullYear());
  const [schedule, setSchedule] = useState<MonthlySchedule | null>(null);
  const [legends, setLegends] = useState<ScheduleLegend[]>([]);
  const [militares, setMilitares] = useState<EscalaMilitar[]>([]);
  const [teams, setTeams] = useState<string[]>(DEFAULT_TEAMS);
  const [currentUser, setCurrentUser] = useState<UserProfile>(() => getAuthenticatedUser() || storage.getCurrentUser());

  // Dark Mode State
  const [isDark, setIsDark] = useState<boolean>(false);
  const [mounted, setMounted] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Filtros & Ordenação
  const [searchTerm, setSearchTerm] = useState('');
  const [teamFilter, setTeamFilter] = useState('TODAS');
  const [sortBy, setSortBy] = useState<'ORDEM_PADRAO' | 'ANTIGUIDADE' | 'EQUIPE'>('ORDEM_PADRAO');
  const [notification, setNotification] = useState<string | null>(null);

  // Modo de Visualização: 'GRADE' (Matriz Geral) ou 'DIARIA' (Conferência Diária)
  const [activeViewMode, setActiveViewMode] = useState<'GRADE' | 'DIARIA'>('GRADE');
  const [selectedDay, setSelectedDay] = useState<number>(() => Math.min(new Date().getDate(), 31));
  const [isFolgasExpandedInDaily, setIsFolgasExpandedInDaily] = useState<boolean>(false);
  const [dailySearchTerm, setDailySearchTerm] = useState<string>('');

  // Modais
  const [isMinhaMissaoModalOpen, setIsMinhaMissaoModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<EditingShiftData | null>(null);
  const [batchDaysCount, setBatchDaysCount] = useState(1);

  // Modal de Lançamento em Lote
  const [isBatchPatternModalOpen, setIsBatchPatternModalOpen] = useState(false);
  const [batchTargetType, setBatchTargetType] = useState<'SINGLE' | 'TEAM' | 'ALL'>('ALL');
  const [batchSelectedMilitarId, setBatchSelectedMilitarId] = useState<string>('');
  const [batchSelectedTeam, setBatchSelectedTeam] = useState<string>('SA1');
  const [batchPatternType, setBatchPatternType] = useState<'ADMINISTRATIVA' | 'DOBRADINHA_A' | 'DOBRADINHA_B' | 'ALTERNADO_1X1' | 'ZERAR_FOLGAS'>('DOBRADINHA_A');
  const [batchDutyCode, setBatchDutyCode] = useState<string>('S');

  // Modal de Gestão de Equipes
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [isEditTeamModalOpen, setIsEditTeamModalOpen] = useState(false);
  const [editingTeamOldName, setEditingTeamOldName] = useState<string | null>(null);
  const [teamFormName, setTeamFormName] = useState('');

  // Modal de Gestão de Legendas
  const [isLegendModalOpen, setIsLegendModalOpen] = useState(false);
  const [isEditLegendModalOpen, setIsEditLegendModalOpen] = useState(false);
  const [editingLegendCode, setEditingLegendCode] = useState<string | null>(null);
  const initialLegendForm = {
    codigo: '',
    descricao: '',
    conta_como_servico: true,
    cor_badge: COLOR_PRESETS[0].value
  };
  const [legendFormData, setLegendFormData] = useState(initialLegendForm);

  // Modal de Gestão do Efetivo
  const [isRosterModalOpen, setIsRosterModalOpen] = useState(false);
  const [isEditMilitarModalOpen, setIsEditMilitarModalOpen] = useState(false);
  const [editingMilitarId, setEditingMilitarId] = useState<string | null>(null);
  const initialMilitarForm = {
    graduacao: 'SD',
    nome_guerra: '',
    numero_pm: '',
    equipe_padrao: ''
  };
  const [militarFormData, setMilitarFormData] = useState(initialMilitarForm);

  // Modal de Confirmação para Apagar Escala
  const [isDeleteScheduleModalOpen, setIsDeleteScheduleModalOpen] = useState(false);

  const legendSectionRef = useRef<HTMLDivElement>(null);

  const daysInMonth = useMemo(() => new Date(ano, mes, 0).getDate(), [ano, mes]);
  const monthNames = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  const availableYears = [2024, 2025, 2026, 2027, 2028, 2029, 2030];
  const graduacoes = ['TEN', 'ST', '1º SGT', '2º SGT', '3º SGT', 'SGT', 'CB', 'SD'];

  // Carregamento de dados e tema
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

    loadAllData();
    if (isSupabaseConfigured()) {
      setIsSyncing(true);
      storage.syncFromSupabase().then(() => {
        loadAllData();
        setIsSyncing(false);
      });
    }
  }, [mes, ano]);

  const loadAllData = () => {
    setMilitares(storage.getMilitares());
    setLegends(storage.getLegends());
    setTeams(storage.getTeams());
    setSchedule(storage.getSchedule(mes, ano));
    const authUser = getAuthenticatedUser();
    if (authUser) setCurrentUser(authUser);
  };

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3200);
  };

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

  const getDayOfWeekInfo = (day: number) => {
    const date = new Date(ano, mes - 1, day);
    const dayIndex = date.getDay(); // 0 = DOM, 1 = SEG, ...
    const daysOfWeek = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
    return {
      name: daysOfWeek[dayIndex],
      isWeekend: dayIndex === 0 || dayIndex === 6
    };
  };

  const getBadgeForLegend = (code: string) => {
    if (code === 'S') return 'bg-slate-200 text-slate-900 font-extrabold border border-slate-300 dark:bg-slate-700 dark:text-slate-100 dark:border-slate-600';
    if (code === 'F') return 'bg-[#00E676] text-black font-extrabold border border-emerald-500';
    const found = legends.find(l => l.codigo === code);
    if (found?.cor_badge && !found.cor_badge.includes('transparent')) return found.cor_badge;
    return 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold';
  };

  const isServiceCode = (code: string) => {
    const leg = legends.find(l => l.codigo === code);
    if (leg) return leg.conta_como_servico;
    return code === 'S' || code === 'SN' || code === 'E' || code === 'TPM';
  };

  // --- ORDENAÇÃO E FILTRAGEM DO EFETIVO ---
  const sortedMilitaryList = useMemo(() => {
    const list = militares.map(mil => {
      const item = schedule?.itens.find(i => i.militar_id === mil.id);
      return {
        ...mil,
        equipeAtual: schedule ? (item ? (item.equipe || '') : '') : (mil.equipe_padrao || '')
      };
    });

    if (sortBy === 'ANTIGUIDADE') {
      return list.sort((a, b) => {
        const rankA = RANK_PRIORITY[a.graduacao] || 99;
        const rankB = RANK_PRIORITY[b.graduacao] || 99;
        if (rankA !== rankB) return rankA - rankB;
        return a.ordem - b.ordem;
      });
    }

    if (sortBy === 'EQUIPE') {
      return list.sort((a, b) => {
        if (!a.equipeAtual && b.equipeAtual) return 1;
        if (a.equipeAtual && !b.equipeAtual) return -1;
        if (a.equipeAtual !== b.equipeAtual) return a.equipeAtual.localeCompare(b.equipeAtual);
        return a.ordem - b.ordem;
      });
    }

    // Default: ORDEM_PADRAO
    return list.sort((a, b) => a.ordem - b.ordem);
  }, [militares, schedule, sortBy]);

  const filteredMilitaryList = useMemo(() => {
    return sortedMilitaryList.filter(m => {
      const term = searchTerm.toLowerCase();
      const matchesSearch = 
        m.nome_guerra.toLowerCase().includes(term) ||
        m.numero_pm.includes(term) ||
        m.graduacao.toLowerCase().includes(term) ||
        m.equipeAtual.toLowerCase().includes(term);

      let matchesTeam = true;
      if (teamFilter === 'TODAS') {
        matchesTeam = true;
      } else if (teamFilter === 'SEM_EQUIPE') {
        matchesTeam = !m.equipeAtual;
      } else {
        matchesTeam = m.equipeAtual === teamFilter;
      }

      return matchesSearch && matchesTeam;
    });
  }, [sortedMilitaryList, searchTerm, teamFilter]);

  // Contagem de militares alocados por equipe
  const teamAllocationsMap = useMemo(() => {
    const map: Record<string, number> = {};
    teams.forEach(t => { map[t] = 0; });
    schedule?.itens.forEach(it => {
      if (it.dia_mes === 1 && it.equipe) {
        map[it.equipe] = (map[it.equipe] || 0) + 1;
      }
    });
    return map;
  }, [teams, schedule]);

  // Total de militares alocados com equipe no mês
  const totalAlocados = useMemo(() => {
    if (!schedule) return 0;
    const unique = new Set(schedule.itens.filter(i => i.dia_mes === 1 && i.equipe).map(i => i.militar_id));
    return unique.size;
  }, [schedule]);

  // Totais por militar no mês
  const militaryTotalsMap = useMemo(() => {
    const map: Record<string, number> = {};
    schedule?.itens.forEach(it => {
      if (isServiceCode(it.legenda_codigo)) {
        map[it.militar_id] = (map[it.militar_id] || 0) + 1;
      }
    });
    return map;
  }, [schedule, legends]);

  // Mapa de conferência por dia
  const dailySummaryMap = useMemo(() => {
    if (!schedule) return {};
    const map: Record<number, { serviceCount: number; checkedCount: number; isAllChecked: boolean }> = {};

    for (let d = 1; d <= daysInMonth; d++) {
      const dayItems = schedule.itens.filter(i => i.dia_mes === d);
      const servItems = dayItems.filter(i => isServiceCode(i.legenda_codigo));
      const chkCount = servItems.filter(i => i.conferido).length;
      map[d] = {
        serviceCount: servItems.length,
        checkedCount: chkCount,
        isAllChecked: servItems.length > 0 && chkCount === servItems.length
      };
    }
    return map;
  }, [schedule, daysInMonth, legends]);

  // Dados da Visão Diária & Conferência
  const dailyData = useMemo(() => {
    if (!schedule) return null;
    const clampedDay = Math.max(1, Math.min(daysInMonth, selectedDay));
    const itemsForDay = schedule.itens.filter(i => i.dia_mes === clampedDay);

    const enriched = itemsForDay.map(it => {
      const mil = militares.find(m => m.id === it.militar_id);
      const isServ = isServiceCode(it.legenda_codigo);

      return {
        ...it,
        ordem: mil?.ordem || 999,
        graduacao: mil?.graduacao || '',
        nome_guerra: mil?.nome_guerra || it.militar_nome || '',
        numero_pm: mil?.numero_pm || it.militar_numero_pm || '',
        legenda_cor: getBadgeForLegend(it.legenda_codigo),
        isServico: isServ,
        conferido: !!it.conferido
      };
    }).sort((a, b) => a.ordem - b.ordem);

    const servicos = enriched.filter(i => i.isServico);
    const folgas = enriched.filter(i => !i.isServico);

    // Agrupamento por Equipe
    const groupedByTeam: Record<string, typeof servicos> = {};
    servicos.forEach(item => {
      const teamName = item.equipe || 'Sem Equipe';
      if (!groupedByTeam[teamName]) {
        groupedByTeam[teamName] = [];
      }
      groupedByTeam[teamName].push(item);
    });

    const checkedTotal = servicos.filter(i => i.conferido).length;
    const percent = servicos.length > 0 ? Math.round((checkedTotal / servicos.length) * 100) : 100;

    return {
      day: clampedDay,
      dayInfo: getDayOfWeekInfo(clampedDay),
      servicos,
      folgas,
      groupedByTeam,
      totalServicos: servicos.length,
      checkedTotal,
      percent
    };
  }, [schedule, selectedDay, daysInMonth, militares, legends]);

  const getCellDisplayInfo = (item: ScheduleItem | undefined, militarBaseTeam: string) => {
    if (!item) {
      return { 
        label: 'F', 
        badgeColor: 'bg-[#00E676] text-black font-extrabold border border-emerald-500', 
        isDifferentDuty: false 
      };
    }

    const code = item.legenda_codigo || 'F';
    const dayTeam = item.equipe;

    if (code === 'F') {
      return { 
        label: 'F', 
        badgeColor: 'bg-[#00E676] text-black font-extrabold border border-emerald-500', 
        isDifferentDuty: false 
      };
    }

    if (code !== 'S') {
      return { 
        label: code, 
        badgeColor: getBadgeForLegend(code), 
        isDifferentDuty: false 
      };
    }

    // code === 'S'
    // Se o militar estiver escalado em equipe/serviço diferente da sua equipe padrão
    if (dayTeam && militarBaseTeam && dayTeam !== militarBaseTeam) {
      return { 
        label: dayTeam, 
        badgeColor: 'bg-amber-400 text-amber-950 font-black border border-amber-500 px-1', 
        isDifferentDuty: true 
      };
    }

    return { 
      label: 'S', 
      badgeColor: 'bg-slate-200 text-slate-900 font-extrabold border border-slate-300 dark:bg-slate-700 dark:text-slate-100 dark:border-slate-600', 
      isDifferentDuty: false 
    };
  };

  // --- ACTIONS ---
  const handleCreateNewSchedule = () => {
    const newSch = storage.createSchedule(mes, ano);
    setSchedule(newSch);
    showToast(`Nova escala de ${monthNames[mes - 1]}/${ano} criada (militares sem equipe e em Folga F).`);
  };

  const handleCopyPreviousMonthSchedule = () => {
    const result = storage.copyScheduleFromPreviousMonth(mes, ano);
    const prevMes = mes === 1 ? 12 : mes - 1;
    const prevAno = mes === 1 ? ano - 1 : ano;

    if (result.success && result.schedule) {
      setSchedule(result.schedule);
      showToast(`Equipes copiadas de ${monthNames[prevMes - 1]}/${prevAno}. Todos os dias iniciados em folga (F).`);
    } else {
      const newSch = storage.createSchedule(mes, ano);
      setSchedule(newSch);
      showToast(`Não havia escala no mês anterior. Nova escala zerada criada.`);
    }
  };

  const handleSaveSchedule = () => {
    if (!schedule) return;
    storage.saveSchedule(schedule);
    showToast('Escala salva com sucesso.');
  };

  const handleExportPdf = () => {
    if (!schedule) return;
    generatePmmgSchedulePdf(schedule, legends);
  };

  const handleConfirmDeleteSchedule = () => {
    storage.deleteSchedule(mes, ano);
    setSchedule(null);
    setIsDeleteScheduleModalOpen(false);
    showToast(`Escala de ${monthNames[mes - 1]}/${ano} apagada com sucesso.`);
  };

  const handleBaseTeamChange = (militarId: string, newTeam: string) => {
    if (!schedule) return;
    const updatedItens = schedule.itens.map(i => {
      if (i.militar_id === militarId) {
        return { ...i, equipe: newTeam };
      }
      return i;
    });
    const updated = { ...schedule, itens: updatedItens };
    setSchedule(updated);
    storage.saveSchedule(updated);
    showToast(`Equipe base alterada com sucesso.`);
  };

  // Abrir editor de plantão da célula
  const handleOpenShiftEditor = (militarId: string, militarNome: string, militarNumeroPm: string, defaultTeam: string, day: number) => {
    if (!schedule) return;
    const item = schedule.itens.find(i => i.militar_id === militarId && i.dia_mes === day);
    const code = item?.legenda_codigo || 'F';
    const currentTeam = item?.equipe !== undefined ? item.equipe : (defaultTeam || '');

    setEditingShift({
      militarId,
      militarNome,
      militarNumeroPm,
      equipePadrao: defaultTeam || '',
      day,
      code,
      team: currentTeam
    });
    setBatchDaysCount(1);
  };

  const handleSaveShift = (applyBatch: boolean = false) => {
    if (!schedule || !editingShift) return;
    const startDay = editingShift.day;
    const endDay = applyBatch ? Math.min(daysInMonth, startDay + batchDaysCount - 1) : startDay;

    const updatedItens = schedule.itens.map(i => {
      if (i.militar_id === editingShift.militarId && i.dia_mes >= startDay && i.dia_mes <= endDay) {
        return {
          ...i,
          legenda_codigo: editingShift.code,
          equipe: editingShift.team
        };
      }
      return i;
    });

    const updated = { ...schedule, itens: updatedItens };
    setSchedule(updated);
    storage.saveSchedule(updated);
    setEditingShift(null);
    showToast(`Plantão do dia ${startDay} atualizado.`);
  };

  // --- CÁLCULO DE PADRÕES (LANÇAMENTO EM LOTE) ---
  const calculateDayPattern = (day: number, patternType: string, dutyCode: string) => {
    const dow = (new Date(ano, mes - 1, day).getDay() + 6) % 7; // 0=Seg..6=Dom

    if (patternType === 'ADMINISTRATIVA') {
      return dow >= 0 && dow <= 4 ? dutyCode : 'F';
    }

    if (patternType === 'DOBRADINHA_A' || patternType === 'DOBRADINHA_B') {
      const firstOfMonth = new Date(ano, mes - 1, 1);
      const firstDow = (firstOfMonth.getDay() + 6) % 7;
      const firstMonday = new Date(ano, mes - 1, 1 - firstDow);
      const currentDay = new Date(ano, mes - 1, day);
      const diffWeeks = Math.floor((currentDay.getTime() - firstMonday.getTime()) / (7 * 24 * 60 * 60 * 1000));

      const isWeekA = patternType === 'DOBRADINHA_A' ? (diffWeeks % 2 === 0) : (diffWeeks % 2 !== 0);
      const weekAPattern = [true, false, true, false, false, true, true];
      const weekBPattern = [false, true, false, true, true, false, false];

      const isDuty = isWeekA ? weekAPattern[dow] : weekBPattern[dow];
      return isDuty ? dutyCode : 'F';
    }

    if (patternType === 'ALTERNADO_1X1') {
      return day % 2 !== 0 ? dutyCode : 'F';
    }

    if (patternType === 'ZERAR_FOLGAS') {
      return 'F';
    }

    return 'F';
  };

  const handleApplyBatchPattern = () => {
    if (!schedule) return;
    let targetIds: string[] = [];

    if (batchTargetType === 'SINGLE') {
      if (!batchSelectedMilitarId) return;
      targetIds = [batchSelectedMilitarId];
    } else if (batchTargetType === 'TEAM') {
      targetIds = sortedMilitaryList.filter(m => m.equipeAtual === batchSelectedTeam).map(m => m.id);
    } else {
      targetIds = militares.map(m => m.id);
    }

    if (targetIds.length === 0) {
      showToast('Nenhum militar selecionado para aplicação em lote.');
      return;
    }

    const updatedItens = schedule.itens.map(i => {
      if (targetIds.includes(i.militar_id)) {
        const newCode = calculateDayPattern(i.dia_mes, batchPatternType, batchDutyCode);
        return {
          ...i,
          legenda_codigo: newCode
        };
      }
      return i;
    });

    const updated = { ...schedule, itens: updatedItens };
    setSchedule(updated);
    storage.saveSchedule(updated);
    setIsBatchPatternModalOpen(false);
    showToast(`Modelo de escala aplicado para ${targetIds.length} militar(es).`);
  };

  // Conferência diária
  const handleToggleCheckMilitar = (militarId: string, day: number) => {
    if (!schedule) return;
    const updatedItens = schedule.itens.map(it => {
      if (it.militar_id === militarId && it.dia_mes === day) {
        return { ...it, conferido: !it.conferido };
      }
      return it;
    });
    const updated = { ...schedule, itens: updatedItens };
    setSchedule(updated);
    storage.saveSchedule(updated);
  };

  const handleToggleTeamDailyChecks = (day: number, teamName: string, checked: boolean) => {
    if (!schedule) return;
    const updatedItens = schedule.itens.map(it => {
      if (it.dia_mes === day && (it.equipe === teamName || (!it.equipe && teamName === 'Sem Equipe'))) {
        return { ...it, conferido: checked };
      }
      return it;
    });
    const updated = { ...schedule, itens: updatedItens };
    setSchedule(updated);
    storage.saveSchedule(updated);
    showToast(checked ? `Equipe ${teamName} conferida no dia ${day}.` : `Conferência desmarcada.`);
  };

  // --- CRUD EQUIPES ---
  const handleSaveTeam = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = teamFormName.trim().toUpperCase();
    if (!clean) return;

    if (editingTeamOldName) {
      storage.updateTeam(editingTeamOldName, clean);
      showToast(`Equipe alterada para ${clean}.`);
    } else {
      const ok = storage.addTeam(clean);
      if (!ok) { showToast(`A equipe ${clean} já existe.`); return; }
      showToast(`Nova equipe ${clean} criada.`);
    }
    setIsEditTeamModalOpen(false);
    setTeamFormName('');
    setEditingTeamOldName(null);
    loadAllData();
  };

  const handleDeleteTeam = (teamName: string) => {
    if (confirm(`Deseja remover a equipe ${teamName}?`)) {
      storage.deleteTeam(teamName);
      loadAllData();
      showToast(`Equipe ${teamName} removida.`);
    }
  };

  // --- CRUD LEGENDAS ---
  const handleSaveLegend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!legendFormData.codigo.trim() || !legendFormData.descricao.trim()) return;
    const cleanCode = legendFormData.codigo.trim().toUpperCase();

    if (editingLegendCode) {
      storage.updateLegend(editingLegendCode, {
        codigo: cleanCode,
        descricao: legendFormData.descricao.trim(),
        conta_como_servico: legendFormData.conta_como_servico,
        cor_badge: legendFormData.cor_badge
      });
      showToast(`Legenda ${cleanCode} atualizada.`);
    } else {
      storage.addLegend({
        codigo: cleanCode,
        descricao: legendFormData.descricao.trim(),
        conta_como_servico: legendFormData.conta_como_servico,
        cor_badge: legendFormData.cor_badge
      });
      showToast(`Nova legenda ${cleanCode} criada.`);
    }
    setIsEditLegendModalOpen(false);
    setEditingLegendCode(null);
    setLegendFormData(initialLegendForm);
    loadAllData();
  };

  const handleDeleteLegend = (codigo: string) => {
    if (confirm(`Deseja excluir a legenda ${codigo}?`)) {
      storage.deleteLegend(codigo);
      loadAllData();
      showToast(`Legenda ${codigo} excluída.`);
    }
  };

  // --- CRUD EFETIVO ---
  const handleSaveMilitar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!militarFormData.nome_guerra.trim() || !militarFormData.numero_pm.trim()) return;

    if (editingMilitarId) {
      storage.updateMilitar(editingMilitarId, {
        graduacao: militarFormData.graduacao,
        nome_guerra: militarFormData.nome_guerra.trim().toUpperCase(),
        numero_pm: militarFormData.numero_pm.trim(),
        equipe_padrao: militarFormData.equipe_padrao
      });
      showToast('Militar atualizado.');
    } else {
      storage.addMilitar({
        graduacao: militarFormData.graduacao,
        nome_guerra: militarFormData.nome_guerra.trim().toUpperCase(),
        numero_pm: militarFormData.numero_pm.trim(),
        equipe_padrao: militarFormData.equipe_padrao,
        ativo: true
      });
      showToast('Novo militar cadastrado no efetivo.');
    }
    setIsEditMilitarModalOpen(false);
    setEditingMilitarId(null);
    setMilitarFormData(initialMilitarForm);
    loadAllData();
  };

  const handleDeleteMilitar = (m: EscalaMilitar) => {
    if (confirm(`Remover ${m.graduacao} ${m.nome_guerra} do efetivo?`)) {
      storage.deleteMilitar(m.id);
      loadAllData();
      showToast(`Militar removido.`);
    }
  };

  if (!mounted) {
    return (
      <AuthGuard requiredModule="escala">
        <div className="min-h-screen flex items-center justify-center bg-[#f4f7fb] dark:bg-[#070b13]">
          <div className="animate-spin rounded-full h-8 w-8 border-4 border-emerald-600 border-t-transparent" />
        </div>
      </AuthGuard>
    );
  }

  return (
    <AuthGuard requiredModule="escala">
    <div className="min-h-screen bg-[#f4f7fb] dark:bg-[#070b13] text-slate-900 dark:text-slate-100 transition-colors pb-16 font-sans">
      
      {/* Toast Notification */}
      {notification && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white dark:bg-sky-600 dark:text-white px-4 py-2.5 rounded-xl shadow-2xl flex items-center space-x-2 text-xs font-semibold animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-white" />
          <span>{notification}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* HEADER SUPERIOR (Identical to Screenshot 1) */}
      {/* ========================================================================= */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0c121e]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80 px-3 sm:px-6 py-2.5">
        <div className="max-w-[1700px] mx-auto flex flex-wrap items-center justify-between gap-2.5">
          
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
                <span className="text-xs text-slate-400 font-medium hidden sm:inline">
                  • sábado, 26 de set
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
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-sm whitespace-nowrap shrink-0">
              <Calendar className="w-3.5 h-3.5" />
              <span>Escala Mensal</span>
            </span>
            {userHasModuleAccess(currentUser, 'operacoes') && (
              <Link
                href="/operacoes"
                className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Target className="w-3.5 h-3.5" />
                <span>Operações</span>
              </Link>
            )}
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

          {/* Lado Direito: Minha Missão, Perfil e Dark Mode */}
          <div className="order-2 lg:order-3 flex items-center space-x-1.5 sm:space-x-2.5">
            {/* Botão Minha Missão */}
            <button
              onClick={() => setIsMinhaMissaoModalOpen(true)}
              title="Minha Missão"
              className="inline-flex items-center space-x-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-amber-400 text-xs font-bold shadow-sm transition-all border border-slate-800"
            >
              <Compass className="w-3.5 h-3.5 text-amber-400 animate-spin-slow" />
              <span className="hidden sm:inline">Minha Missão</span>
            </button>

            {/* Usuário Autenticado */}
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

            {/* Dark / Light Toggle */}
            <button
              onClick={toggleTheme}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors"
            >
              {isDark ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>Claro</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-slate-700" />
                  <span>Escuro</span>
                </>
              )}
            </button>
          </div>

        </div>
      </header>

      {/* ========================================================================= */}
      {/* CONTEÚDO DA PÁGINA */}
      {/* ========================================================================= */}
      <main className="max-w-[1700px] mx-auto px-3 sm:px-6 py-5 space-y-4">
        
        {/* TÍTULO E BARRA DE FERRAMENTAS SUPERIOR (Matching Screenshot 1) */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          
          {/* Título */}
          <div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Escala Mensal
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              2º Pelotão Salinas • {militares.length} militares no efetivo • {totalAlocados} alocados em {monthNames[mes - 1]}/{ano}
            </p>
          </div>

          {/* Botões de Ação */}
          <div className="flex flex-wrap items-center gap-2">
            
            {/* Seletor Mês / Ano */}
            <div className="flex items-center space-x-1 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs text-xs font-semibold">
              <Calendar className="w-3.5 h-3.5 text-slate-400 mr-1" />
              <select
                value={mes}
                onChange={(e) => setMes(Number(e.target.value))}
                className="bg-transparent text-slate-900 dark:text-white focus:outline-none cursor-pointer"
              >
                {monthNames.map((m, idx) => (
                  <option key={m} value={idx + 1} className="bg-white dark:bg-slate-900">{m}</option>
                ))}
              </select>
              <span className="text-slate-400">/</span>
              <select
                value={ano}
                onChange={(e) => setAno(Number(e.target.value))}
                className="bg-transparent text-slate-900 dark:text-white focus:outline-none cursor-pointer font-semibold"
              >
                {availableYears.map(y => (
                  <option key={y} value={y} className="bg-white dark:bg-slate-900">{y}</option>
                ))}
              </select>
            </div>

            {/* Efetivo Button */}
            <button
              onClick={() => setIsRosterModalOpen(true)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-emerald-700 dark:text-emerald-400 text-xs font-bold border border-slate-200 dark:border-slate-800 shadow-2xs"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Efetivo ({militares.length})</span>
            </button>

            {/* Equipes Button */}
            <button
              onClick={() => setIsTeamModalOpen(true)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-indigo-600 dark:text-indigo-400 text-xs font-bold border border-slate-200 dark:border-slate-800 shadow-2xs"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Equipes ({teams.length})</span>
            </button>

            {/* Ver Legendas Button */}
            <button
              onClick={() => {
                if (legendSectionRef.current) {
                  legendSectionRef.current.scrollIntoView({ behavior: 'smooth' });
                } else {
                  setIsLegendModalOpen(true);
                }
              }}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-sky-600 dark:text-sky-400 text-xs font-bold border border-slate-200 dark:border-slate-800 shadow-2xs"
            >
              <Tag className="w-3.5 h-3.5" />
              <span>Ver Legendas ({legends.length})</span>
            </button>

            {/* Lançar em Lote Button */}
            {schedule && (
              <button
                onClick={() => setIsBatchPatternModalOpen(true)}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-sky-50 dark:hover:bg-sky-950/40 text-sky-600 dark:text-sky-400 text-xs font-bold border border-sky-300 dark:border-sky-800/80 shadow-2xs"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-500" />
                <span>Lançar em Lote</span>
              </button>
            )}

            {/* Salvar Escala (Dark button) */}
            {schedule && (
              <button
                onClick={handleSaveSchedule}
                className="inline-flex items-center space-x-1.5 px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-extrabold shadow-sm transition-all"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Salvar Escala</span>
              </button>
            )}

            {/* Exportar PDF */}
            {schedule && (
              <button
                onClick={handleExportPdf}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200 dark:border-slate-800 shadow-2xs"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>Exportar PDF</span>
              </button>
            )}

            {/* Apagar Escala */}
            {schedule && (
              <button
                onClick={() => setIsDeleteScheduleModalOpen(true)}
                className="p-2 rounded-xl text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-800 shadow-2xs transition-colors cursor-pointer"
                title="Apagar escala do mês"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}

          </div>
        </div>

        {!schedule ? (
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 sm:p-12 border border-slate-200/80 dark:border-slate-800/80 shadow-xs text-center max-w-2xl mx-auto space-y-6 my-8">
            <div className="w-16 h-16 rounded-3xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto border border-emerald-200 dark:border-emerald-800 shadow-inner">
              <Calendar className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                Nenhuma escala criada para {monthNames[mes - 1]} de {ano}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Não há escala de serviço cadastrada para este mês. Você pode iniciar uma nova escala zerada (onde todos os {militares.length} militares iniciarão de folga &quot;F&quot;) ou copiar a distribuição de equipes do mês anterior.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                onClick={handleCreateNewSchedule}
                className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Criar Nova Escala Zerada</span>
              </button>
              
              <button
                onClick={handleCopyPreviousMonthSchedule}
                className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs border border-slate-200 dark:border-slate-700 transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Copiar do Mês Anterior</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* TABS DE VISUALIZAÇÃO: Visão Mensal (Grade) vs Visão Diária & Conferência */}
            <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-2 border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex items-center justify-between">
              <div className="flex items-center space-x-2">
                
                {/* Tab 1: Visão Mensal (Grade) */}
                <button
                  onClick={() => setActiveViewMode('GRADE')}
                  className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    activeViewMode === 'GRADE'
                      ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Table className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Visão Mensal (Grade)</span>
                </button>

            {/* Tab 2: Visão Diária & Conferência */}
            <button
              onClick={() => setActiveViewMode('DIARIA')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeViewMode === 'DIARIA'
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Visão Diária & Conferência</span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                Dia {selectedDay} ({dailySummaryMap[selectedDay]?.checkedCount || 0}/{dailySummaryMap[selectedDay]?.serviceCount || 0})
              </span>
            </button>

          </div>

          {activeViewMode === 'DIARIA' && (
            <button
              onClick={() => setSelectedDay(new Date().getDate())}
              className="hidden sm:inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Ir para Hoje ({new Date().getDate()}/{String(mes).padStart(2, '0')})</span>
            </button>
          )}
        </div>

        {/* ========================================================================= */}
        {/* VIEW MODE: GRADE MENSAL (Matching Screenshots 1 & 2) */}
        {/* ========================================================================= */}
        {activeViewMode === 'GRADE' && (
          <div className="space-y-4">
            
            {/* Search, Ordering and Team Filters */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
              
              {/* Controles: 1. Ordenação & 2. Filtro de Equipes */}
              <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                
                {/* 1. Seletor de Ordenação */}
                <div className="flex items-center space-x-1.5 bg-slate-50 dark:bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                  <ArrowUpDown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Ordenar:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'ORDEM_PADRAO' | 'ANTIGUIDADE' | 'EQUIPE')}
                    className="bg-transparent font-bold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
                  >
                    <option value="ORDEM_PADRAO" className="bg-white dark:bg-slate-900">Ordem Padrão (1 a {militares.length})</option>
                    <option value="ANTIGUIDADE" className="bg-white dark:bg-slate-900">Antiguidade (Ten, Sgt, Cb, Sd)</option>
                    <option value="EQUIPE" className="bg-white dark:bg-slate-900">Por Equipes</option>
                  </select>
                </div>

                {/* 2. Filtro por Equipe */}
                <div className="flex items-center space-x-1.5 bg-slate-50 dark:bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                  <Filter className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Equipes:</span>
                  <select
                    value={teamFilter}
                    onChange={(e) => setTeamFilter(e.target.value)}
                    className="bg-transparent font-bold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
                  >
                    <option value="TODAS" className="bg-white dark:bg-slate-900">Todas as Equipes ({militares.length})</option>
                    <option value="SEM_EQUIPE" className="bg-white dark:bg-slate-900">Sem Equipe</option>
                    {teams.map(t => (
                      <option key={t} value={t} className="bg-white dark:bg-slate-900">{t} ({teamAllocationsMap[t] || 0})</option>
                    ))}
                  </select>
                </div>

              </div>

              {/* 3. Campo de Busca por Nome */}
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Pesquisar por nome, graduação ou Nº PM..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

            </div>

            {/* TABELA MATRIZ DA GRADE */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-hidden">
              <div className="overflow-x-auto max-h-[700px] scrollbar-thin">
                <table className="w-full text-xs text-left border-collapse select-none">
                  
                  {/* Cabeçalho */}
                  <thead className="sticky top-0 z-30 bg-[#f8fafc] dark:bg-[#0f172a] text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="p-2.5 w-10 text-center sticky left-0 z-40 bg-[#f8fafc] dark:bg-[#0f172a] border-r border-slate-200 dark:border-slate-800 text-slate-400">
                        Nº
                      </th>
                      <th className="p-2.5 min-w-[180px] sticky left-10 z-40 bg-[#f8fafc] dark:bg-[#0f172a] border-r border-slate-200 dark:border-slate-800">
                        Militar
                      </th>
                      <th className="p-2.5 min-w-[140px] text-center border-r border-slate-200 dark:border-slate-800">
                        Equipe Base
                      </th>

                      {/* Dias 01 a N */}
                      {Array.from({ length: daysInMonth }).map((_, i) => {
                        const day = i + 1;
                        const info = getDayOfWeekInfo(day);
                        return (
                          <th
                            key={day}
                            onClick={() => {
                              setSelectedDay(day);
                              setActiveViewMode('DIARIA');
                            }}
                            title={`Clique para conferência do dia ${day}`}
                            className={`p-1 w-8 text-center border-r border-slate-200/80 dark:border-slate-800/80 cursor-pointer hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors ${
                              info.isWeekend ? 'bg-slate-100/70 dark:bg-slate-800/40' : ''
                            }`}
                          >
                            <div className="text-[10px] font-black">{String(day).padStart(2, '0')}</div>
                            <div className={`text-[9px] font-black tracking-tighter ${
                              info.isWeekend ? 'text-rose-500 font-black' : 'text-slate-500 dark:text-slate-400'
                            }`}>
                              {info.name}
                            </div>
                          </th>
                        );
                      })}

                      <th className="p-2.5 min-w-[50px] text-center font-black sticky right-0 z-30 bg-[#f1f5f9] dark:bg-[#1e293b] border-l border-slate-200 dark:border-slate-800">
                        Tot
                      </th>
                    </tr>
                  </thead>

                  {/* Corpo da Tabela */}
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredMilitaryList.map((m, idx) => {
                      const totalServ = militaryTotalsMap[m.id] || 0;

                      return (
                        <tr key={m.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                          
                          {/* Nº */}
                          <td className="p-2 text-center text-slate-400 dark:text-slate-500 font-mono text-[11px] sticky left-0 z-20 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
                            {idx + 1}
                          </td>

                          {/* Militar */}
                          <td className="p-2 sticky left-10 z-20 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
                            <div className="font-extrabold text-slate-900 dark:text-white">
                              {m.graduacao} {m.nome_guerra}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              PM {m.numero_pm}
                            </div>
                          </td>

                          {/* Equipe Base Dropdown */}
                          <td className="p-1.5 text-center border-r border-slate-200 dark:border-slate-800">
                            <select
                              value={m.equipeAtual}
                              onChange={(e) => handleBaseTeamChange(m.id, e.target.value)}
                              className={`w-full text-xs font-bold rounded-lg px-2 py-1 focus:outline-none transition-all cursor-pointer ${
                                m.equipeAtual 
                                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700' 
                                  : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-300 dark:border-amber-800/80'
                              }`}
                            >
                              <option value="">— Sem Equipe</option>
                              {teams.map(t => (
                                <option key={t} value={t}>{t}</option>
                              ))}
                            </select>
                          </td>

                          {/* Células dos Dias */}
                          {Array.from({ length: daysInMonth }).map((_, i) => {
                            const day = i + 1;
                            const item = schedule.itens.find(it => it.militar_id === m.id && it.dia_mes === day);
                            const cellInfo = getCellDisplayInfo(item, m.equipeAtual);
                            const isChecked = !!item?.conferido;

                            return (
                              <td
                                key={day}
                                onClick={() => handleOpenShiftEditor(m.id, `${m.graduacao} ${m.nome_guerra}`, m.numero_pm, m.equipeAtual, day)}
                                className="p-1 text-center border-r border-slate-100 dark:border-slate-800/60 cursor-pointer hover:ring-2 hover:ring-sky-500 hover:ring-inset transition-all relative"
                                title={cellInfo.isDifferentDuty ? `Serviço na equipe: ${cellInfo.label}` : undefined}
                              >
                                <span className={`inline-flex items-center justify-center min-w-[24px] h-6 px-1 rounded text-[11px] font-black select-none shadow-2xs ${cellInfo.badgeColor}`}>
                                  {cellInfo.label}
                                </span>
                                {isChecked && (
                                  <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-600" />
                                )}
                              </td>
                            );
                          })}

                          {/* Total */}
                          <td className="p-2 text-center font-extrabold text-slate-900 dark:text-white sticky right-0 z-20 bg-slate-50 dark:bg-slate-800/80 border-l border-slate-200 dark:border-slate-700 font-mono text-xs">
                            {totalServ}
                          </td>

                        </tr>
                      );
                    })}
                  </tbody>

                </table>
              </div>
            </div>

            {/* ========================================================================= */}
            {/* FOOTER LEGENDA (Matching Screenshot 2) */}
            {/* ========================================================================= */}
            <div ref={legendSectionRef} className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center space-x-2">
                  <Tag className="w-4 h-4 text-sky-500" />
                  <div>
                    <h3 className="font-extrabold text-xs tracking-wider uppercase text-slate-900 dark:text-white">
                      Legenda da Escala Mensal
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {legends.length} siglas ativas configuradas para as escalas
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => {
                      setEditingLegendCode(null);
                      setLegendFormData(initialLegendForm);
                      setIsEditLegendModalOpen(true);
                    }}
                    className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 text-xs font-bold shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nova Legenda</span>
                  </button>

                  <button
                    onClick={() => setIsLegendModalOpen(true)}
                    className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200 dark:border-slate-700"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    <span>Gerenciar Legendas</span>
                  </button>
                </div>
              </div>

              {/* Badges Horizontais */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {legends.map(l => (
                  <span
                    key={l.codigo}
                    className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold shadow-2xs ${l.cor_badge}`}
                  >
                    {l.codigo} - {l.descricao}
                  </span>
                ))}
              </div>

            </div>

          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW MODE: VISÃO DIÁRIA & CONFERÊNCIA (Matching Screenshot 4) */}
        {/* ========================================================================= */}
        {activeViewMode === 'DIARIA' && dailyData && (
          <div className="space-y-4">
            
            {/* Cartão de Navegação do Dia */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4">
              
              {/* Barra do Dia Selecionado */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <div className="flex items-center space-x-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                    <button
                      onClick={() => setSelectedDay(prev => Math.max(1, prev - 1))}
                      className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <h2 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white px-2">
                      Dia {dailyData.day} de {monthNames[mes - 1]} de {ano}
                    </h2>
                    <span className={`px-2 py-0.5 rounded text-xs font-black uppercase ${
                      dailyData.dayInfo.isWeekend ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' : 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-300'
                    }`}>
                      {dailyData.dayInfo.name}
                    </span>
                    <button
                      onClick={() => setSelectedDay(prev => Math.min(daysInMonth, prev + 1))}
                      className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="text-xs font-extrabold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl">
                  {dailyData.checkedTotal}/{dailyData.totalServicos} conferidos ({dailyData.percent}%)
                </div>
              </div>

              {/* Régua de Dias (Mini Day Strip) */}
              <div className="overflow-x-auto pb-1 scrollbar-thin">
                <div className="flex items-center space-x-1.5 min-w-max">
                  {Array.from({ length: daysInMonth }).map((_, i) => {
                    const day = i + 1;
                    const info = getDayOfWeekInfo(day);
                    const isCurrent = day === selectedDay;

                    return (
                      <button
                        key={day}
                        onClick={() => setSelectedDay(day)}
                        className={`flex flex-col items-center px-2.5 py-1.5 rounded-xl border text-xs transition-all ${
                          isCurrent
                            ? 'bg-sky-50 text-sky-800 border-sky-400 dark:bg-sky-950 dark:text-sky-300 font-bold ring-2 ring-sky-400'
                            : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:bg-slate-100 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <span className="font-extrabold">{String(day).padStart(2, '0')}</span>
                        <span className={`text-[9px] font-black ${
                          info.isWeekend ? 'text-rose-500' : 'text-slate-400'
                        }`}>
                          {info.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Campo de Busca Rápida na Conferência */}
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={dailySearchTerm}
                  onChange={(e) => setDailySearchTerm(e.target.value)}
                  placeholder="Filtrar por nome, PM ou equipe..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
                />
              </div>

            </div>

            {/* Grupos de Equipes no Dia (Matching Screenshot 4) */}
            <div className="space-y-3">
              {Object.keys(dailyData.groupedByTeam).length === 0 ? (
                <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-400">Nenhum militar de serviço escalado para este dia.</p>
                </div>
              ) : (
                Object.entries(dailyData.groupedByTeam).map(([teamName, teamMembers]) => {
                  const filteredMembers = teamMembers.filter(m => {
                    const term = dailySearchTerm.toLowerCase();
                    return (
                      m.nome_guerra.toLowerCase().includes(term) ||
                      m.numero_pm.includes(term) ||
                      m.graduacao.toLowerCase().includes(term)
                    );
                  });

                  if (filteredMembers.length === 0) return null;

                  const checkedCount = teamMembers.filter(m => m.conferido).length;
                  const isTeamFullChecked = checkedCount === teamMembers.length;

                  return (
                    <div 
                      key={teamName}
                      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-hidden"
                    >
                      {/* Cabeçalho da Equipe */}
                      <div className="p-3.5 bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className={`w-3.5 h-3.5 rounded-full border-2 ${
                            isTeamFullChecked ? 'bg-emerald-500 border-emerald-600' : 'border-slate-400'
                          }`} />
                          <h3 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white">
                            {teamName}
                          </h3>
                          <span className="text-xs text-slate-400">
                            ({checkedCount}/{teamMembers.length} conferidos)
                          </span>
                        </div>

                        <button
                          onClick={() => handleToggleTeamDailyChecks(dailyData.day, teamName, !isTeamFullChecked)}
                          className="text-xs font-bold text-emerald-700 hover:text-emerald-900 dark:text-emerald-400 hover:underline"
                        >
                          {isTeamFullChecked ? 'Desmarcar Equipe' : 'Marcar Equipe'}
                        </button>
                      </div>

                      {/* Lista de Militares da Equipe */}
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredMembers.map((m) => (
                          <div 
                            key={m.militar_id}
                            className="p-3 px-4 flex items-center justify-between hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                          >
                            <label className="flex items-center space-x-3 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={m.conferido}
                                onChange={() => handleToggleCheckMilitar(m.militar_id, dailyData.day)}
                                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-700"
                              />
                              <div className="text-xs">
                                <span className="font-extrabold text-slate-900 dark:text-white">
                                  {m.graduacao} {m.nome_guerra}
                                </span>
                                <span className="text-slate-400 font-mono ml-2">
                                  (PM {m.numero_pm})
                                </span>
                              </div>
                            </label>

                            <div className="flex items-center space-x-2">
                              <span className={`px-2 py-0.5 rounded text-xs font-bold shadow-2xs ${m.legenda_cor}`}>
                                {m.legenda_codigo}
                              </span>
                              <button
                                onClick={() => handleOpenShiftEditor(m.militar_id, `${m.graduacao} ${m.nome_guerra}`, m.numero_pm, m.equipe, dailyData.day)}
                                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                title="Editar escala"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                    </div>
                  );
                })
              )}

              {/* Accordion: Folgas e Afastamentos */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-hidden">
                <button
                  onClick={() => setIsFolgasExpandedInDaily(!isFolgasExpandedInDaily)}
                  className="w-full p-3.5 px-4 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <div className="flex items-center space-x-2">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span>Folgas e Afastamentos ({dailyData.folgas.length} militares)</span>
                  </div>
                  {isFolgasExpandedInDaily ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {isFolgasExpandedInDaily && (
                  <div className="p-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {dailyData.folgas.map(f => (
                      <div 
                        key={f.militar_id} 
                        onClick={() => handleOpenShiftEditor(f.militar_id, `${f.graduacao} ${f.nome_guerra}`, f.numero_pm, f.equipe, dailyData.day)}
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex items-center justify-between cursor-pointer hover:border-sky-400"
                      >
                        <div className="text-[11px] truncate pr-2">
                          <span className="font-bold text-slate-800 dark:text-slate-200">{f.graduacao} {f.nome_guerra}</span>
                          <span className="text-[10px] text-slate-400 font-mono block">PM {f.numero_pm}</span>
                        </div>
                        <span className={`px-1.5 py-0.2 rounded text-[10px] font-black ${f.legenda_cor}`}>
                          {f.legenda_codigo}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

          </div>
        )}
        </>
      )}

      </main>

      {/* ========================================================================= */}
      {/* MODAL: LANÇAMENTO EM LOTE (Matching Screenshot 5) */}
      {/* ========================================================================= */}
      {isBatchPatternModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-5 animate-in fade-in zoom-in duration-200">
            
            {/* Header Modal */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-sky-600 text-white flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-black text-base text-slate-900 dark:text-white">
                    Lançamento em Lote — Modelos de Escala
                  </h2>
                  <p className="text-xs text-slate-400">
                    Preenchimento automático para {monthNames[mes - 1]} de {ano}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsBatchPatternModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Passo 1: Aplicar escala para quem? */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                1. Aplicar escala para quem?
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setBatchTargetType('SINGLE')}
                  className={`p-2 rounded-xl text-xs font-bold border transition-all ${
                    batchTargetType === 'SINGLE'
                      ? 'border-sky-600 bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300 ring-2 ring-sky-400'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Um Militar
                </button>

                <button
                  type="button"
                  onClick={() => setBatchTargetType('TEAM')}
                  className={`p-2 rounded-xl text-xs font-bold border transition-all ${
                    batchTargetType === 'TEAM'
                      ? 'border-sky-600 bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300 ring-2 ring-sky-400'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Toda a Equipe
                </button>

                <button
                  type="button"
                  onClick={() => setBatchTargetType('ALL')}
                  className={`p-2 rounded-xl text-xs font-bold border transition-all ${
                    batchTargetType === 'ALL'
                      ? 'border-sky-600 bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300 ring-2 ring-sky-400'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Todo o Efetivo ({militares.length})
                </button>
              </div>

              {/* Seletor específico se for um militar ou uma equipe */}
              {batchTargetType === 'SINGLE' && (
                <div className="pt-1">
                  <select
                    value={batchSelectedMilitarId}
                    onChange={(e) => setBatchSelectedMilitarId(e.target.value)}
                    className="w-full text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-white"
                  >
                    {sortedMilitaryList.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.graduacao} {m.nome_guerra} (PM {m.numero_pm}) • {m.equipeAtual || 'Sem Equipe'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {batchTargetType === 'TEAM' && (
                <div className="pt-1">
                  <select
                    value={batchSelectedTeam}
                    onChange={(e) => setBatchSelectedTeam(e.target.value)}
                    className="w-full text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-white"
                  >
                    {teams.map(t => (
                      <option key={t} value={t}>{t} ({teamAllocationsMap[t] || 0} militares)</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Passo 2: Escolha o Modelo de Escala */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                2. Escolha o Modelo de Escala
              </label>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                
                {/* Opção 1: Escala Administrativa */}
                <label className={`block p-3 rounded-2xl border cursor-pointer transition-all ${
                  batchPatternType === 'ADMINISTRATIVA' 
                    ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 ring-2 ring-emerald-500' 
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}>
                  <div className="flex items-start space-x-3">
                    <input
                      type="radio"
                      name="batchPattern"
                      checked={batchPatternType === 'ADMINISTRATIVA'}
                      onChange={() => setBatchPatternType('ADMINISTRATIVA')}
                      className="mt-1 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div className="space-y-0.5">
                      <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center space-x-1.5">
                        <span>🏢</span>
                        <span>Escala Administrativa (Segunda a Sexta)</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Trabalha de <strong>Segunda a Sexta-feira</strong> e folga aos <strong>Sábados e Domingos</strong>.
                      </p>
                    </div>
                  </div>
                </label>

                {/* Opção 2: Dobradinha Turma A */}
                <label className={`block p-3 rounded-2xl border cursor-pointer transition-all ${
                  batchPatternType === 'DOBRADINHA_A' 
                    ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 ring-2 ring-emerald-500' 
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}>
                  <div className="flex items-start space-x-3">
                    <input
                      type="radio"
                      name="batchPattern"
                      checked={batchPatternType === 'DOBRADINHA_A'}
                      onChange={() => setBatchPatternType('DOBRADINHA_A')}
                      className="mt-1 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div className="space-y-0.5">
                      <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center space-x-1.5">
                        <span>🔄</span>
                        <span>Escala Dobradinha — Turma A (Trabalha 1ª Seg, Qua, Sáb, Dom)</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        <strong>Semana 1:</strong> Seg, Qua, Sáb, Dom (Folga Ter, Qui, Sex).<br />
                        <strong>Semana 2:</strong> Ter, Qui, Sex (Folga Seg, Qua, Sáb, Dom).<br />
                        <span className="text-emerald-600 font-semibold">* Regra: Como trabalhou na quarta, folga qui/sex e trabalha sáb/dom.</span>
                      </p>
                    </div>
                  </div>
                </label>

                {/* Opção 3: Dobradinha Turma B */}
                <label className={`block p-3 rounded-2xl border cursor-pointer transition-all ${
                  batchPatternType === 'DOBRADINHA_B' 
                    ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 ring-2 ring-emerald-500' 
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}>
                  <div className="flex items-start space-x-3">
                    <input
                      type="radio"
                      name="batchPattern"
                      checked={batchPatternType === 'DOBRADINHA_B'}
                      onChange={() => setBatchPatternType('DOBRADINHA_B')}
                      className="mt-1 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div className="space-y-0.5">
                      <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center space-x-1.5">
                        <span>🔄</span>
                        <span>Escala Dobradinha — Turma B (Trabalha 1ª Ter, Qui, Sex)</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        <strong>Semana 1:</strong> Ter, Qui, Sex (Folga Seg, Qua, Sáb, Dom).<br />
                        <strong>Semana 2:</strong> Seg, Qua, Sáb, Dom (Folga Ter, Qui, Sex).<br />
                        <span className="text-emerald-600 font-semibold">* Regra: Como folgou na quarta, dobra na qui/sex e folga sáb/dom.</span>
                      </p>
                    </div>
                  </div>
                </label>

                {/* Opção 4: Dias Alternados Simples (1x1) */}
                <label className={`block p-3 rounded-2xl border cursor-pointer transition-all ${
                  batchPatternType === 'ALTERNADO_1X1' 
                    ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 ring-2 ring-emerald-500' 
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}>
                  <div className="flex items-start space-x-3">
                    <input
                      type="radio"
                      name="batchPattern"
                      checked={batchPatternType === 'ALTERNADO_1X1'}
                      onChange={() => setBatchPatternType('ALTERNADO_1X1')}
                      className="mt-1 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div className="space-y-0.5">
                      <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center space-x-1.5">
                        <span>⏰</span>
                        <span>Dias Alternados Simples (Dia Sim / Dia Não)</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Trabalha em dias ímpares (01, 03, 05...) e folga em dias pares (02, 04, 06...).
                      </p>
                    </div>
                  </div>
                </label>

                {/* Opção 5: Zerar Escala */}
                <label className={`block p-3 rounded-2xl border cursor-pointer transition-all ${
                  batchPatternType === 'ZERAR_FOLGAS' 
                    ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-950/40 ring-2 ring-rose-500' 
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}>
                  <div className="flex items-start space-x-3">
                    <input
                      type="radio"
                      name="batchPattern"
                      checked={batchPatternType === 'ZERAR_FOLGAS'}
                      onChange={() => setBatchPatternType('ZERAR_FOLGAS')}
                      className="mt-1 text-rose-600 focus:ring-rose-500"
                    />
                    <div className="space-y-0.5">
                      <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center space-x-1.5">
                        <span>🚨</span>
                        <span>Zerar Escala (Todas Folgas - F)</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Reseta todos os dias do período para <strong>F (Folga)</strong>.
                      </p>
                    </div>
                  </div>
                </label>

              </div>
            </div>

            {/* Passo 3: Legenda a aplicar nos dias de trabalho */}
            {batchPatternType !== 'ZERAR_FOLGAS' && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                  3. Legenda a aplicar nos dias de trabalho
                </label>
                <select
                  value={batchDutyCode}
                  onChange={(e) => setBatchDutyCode(e.target.value)}
                  className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-white"
                >
                  {legends.filter(l => l.codigo !== 'F').map(l => (
                    <option key={l.codigo} value={l.codigo}>
                      {l.codigo} — {l.descricao} {l.conta_como_servico ? '(Conta como Sv)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Botões do Rodapé */}
            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsBatchPatternModalOpen(false)}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleApplyBatchPattern}
                className="inline-flex items-center space-x-1.5 px-5 py-2 text-xs font-black rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 shadow-md"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Aplicar Modelo na Escala</span>
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: GERENCIAMENTO DE EQUIPES (Matching Screenshot 3) */}
      {/* ========================================================================= */}
      {isTeamModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 animate-in fade-in zoom-in duration-200">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-black text-base text-slate-900 dark:text-white">
                    Gerenciamento de Equipes Operacionais
                  </h2>
                  <p className="text-xs text-slate-400">
                    {teams.length} equipes cadastradas para o 2º Pelotão Salinas
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => {
                    setEditingTeamOldName(null);
                    setTeamFormName('');
                    setIsEditTeamModalOpen(true);
                  }}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nova Equipe</span>
                </button>
                <button 
                  onClick={() => setIsTeamModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Tabela de Equipes */}
            <div className="max-h-80 overflow-y-auto border border-slate-100 dark:border-slate-800 rounded-2xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-bold border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="p-3 w-10 text-center">Nº</th>
                    <th className="p-3">Nome da Equipe</th>
                    <th className="p-3 text-center">Efetivo Alocado</th>
                    <th className="p-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {teams.map((t, idx) => (
                    <tr key={t} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="p-3 text-center font-mono text-slate-400">{idx + 1}</td>
                      <td className="p-3">
                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/80">
                          {t}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {teamAllocationsMap[t] || 0} militar(es)
                        </span>
                      </td>
                      <td className="p-3 text-right space-x-1">
                        <button
                          onClick={() => {
                            setEditingTeamOldName(t);
                            setTeamFormName(t);
                            setIsEditTeamModalOpen(true);
                          }}
                          className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteTeam(t)}
                          className="p-1 text-rose-500 hover:text-rose-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] text-slate-400">
                Você pode cadastrar, renomear ou remover equipes para alocar seus militares.
              </span>
              <button
                type="button"
                onClick={() => setIsTeamModalOpen(false)}
                className="px-4 py-1.5 text-xs font-bold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300"
              >
                Fechar
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Modal Add/Edit Equipe */}
      {isEditTeamModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 max-w-sm w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-3">
            <h3 className="font-bold text-xs text-slate-900 dark:text-white">
              {editingTeamOldName ? 'Editar Equipe' : 'Nova Equipe'}
            </h3>
            <form onSubmit={handleSaveTeam} className="space-y-3">
              <input
                type="text"
                required
                value={teamFormName}
                onChange={(e) => setTeamFormName(e.target.value.toUpperCase())}
                placeholder="Ex: TÁTICO MÓVEL 1"
                className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-white"
                autoFocus
              />
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsEditTeamModalOpen(false)}
                  className="px-3 py-1.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-bold rounded-xl bg-indigo-600 text-white"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: EDITOR DE PLANTÃO (Ao clicar em qualquer célula da escala) */}
      {/* ========================================================================= */}
      {editingShift && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Lançar Escala — Dia {editingShift.day} de {monthNames[mes - 1]}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {editingShift.militarNome} • PM {editingShift.militarNumeroPm}
                </p>
              </div>
              <button 
                onClick={() => setEditingShift(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Seleção de Legenda */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                Selecione a Legenda:
              </label>
              <div className="grid grid-cols-2 gap-1.5 max-h-52 overflow-y-auto pr-1">
                {legends.map(leg => (
                  <button
                    key={leg.codigo}
                    type="button"
                    onClick={() => setEditingShift({ ...editingShift, code: leg.codigo })}
                    className={`flex items-center space-x-2 p-2 rounded-xl border text-left transition-all ${
                      editingShift.code === leg.codigo
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 ring-2 ring-sky-400'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className={`px-1.5 py-0.2 rounded text-[11px] font-black shrink-0 ${leg.cor_badge}`}>
                      {leg.codigo}
                    </span>
                    <span className="text-xs text-slate-800 dark:text-slate-200 truncate">
                      {leg.descricao}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Equipe do Turno */}
            <div className="space-y-1.5 pt-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                Equipe deste Plantão:
              </label>
              <select
                value={editingShift.team}
                onChange={(e) => setEditingShift({ ...editingShift, team: e.target.value })}
                className="w-full text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-white"
              >
                <option value="">Sem Equipe</option>
                {teams.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            {/* Replicar para N dias subsequentes */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">Replicar para:</span>
              <div className="flex items-center space-x-1.5">
                {[1, 2, 3, 5, 7].map(num => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setBatchDaysCount(num)}
                    className={`px-2.5 py-1 rounded-lg font-bold ${
                      batchDaysCount === num 
                        ? 'bg-sky-600 text-white' 
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {num === 1 ? '1 dia' : `${num}d`}
                  </button>
                ))}
              </div>
            </div>

            {/* Botões */}
            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingShift(null)}
                className="px-3 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => handleSaveShift(batchDaysCount > 1)}
                className="px-4 py-2 text-xs font-black rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-md"
              >
                Salvar Plantão
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: GESTÃO DO EFETIVO (43 MILITARES) */}
      {/* ========================================================================= */}
      {isRosterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-2xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-700 text-white flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-black text-base text-slate-900 dark:text-white">
                    Efetivo de Militares ({militares.length})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Militares vinculados à escala do 2º Pelotão Salinas
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => {
                    setEditingMilitarId(null);
                    setMilitarFormData(initialMilitarForm);
                    setIsEditMilitarModalOpen(true);
                  }}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Novo Militar</span>
                </button>
                <button 
                  onClick={() => setIsRosterModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Tabela do Efetivo */}
            <div className="max-h-80 overflow-y-auto border border-slate-100 dark:border-slate-800 rounded-2xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-bold border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="p-3 w-10 text-center">Nº</th>
                    <th className="p-3">Grad / Nome de Guerra</th>
                    <th className="p-3">Número PM</th>
                    <th className="p-3">Equipe Padrão</th>
                    <th className="p-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sortedMilitaryList.map((m, idx) => (
                    <tr key={m.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="p-3 text-center font-mono text-slate-400">{idx + 1}</td>
                      <td className="p-3 font-extrabold text-slate-900 dark:text-white">
                        <span className="text-emerald-600 dark:text-emerald-400 mr-1">{m.graduacao}</span>
                        <span>{m.nome_guerra}</span>
                      </td>
                      <td className="p-3 font-mono text-slate-500">{m.numero_pm}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {m.equipe_padrao || '—'}
                        </span>
                      </td>
                      <td className="p-3 text-right space-x-1">
                        <button
                          onClick={() => {
                            setEditingMilitarId(m.id);
                            setMilitarFormData({
                              graduacao: m.graduacao,
                              nome_guerra: m.nome_guerra,
                              numero_pm: m.numero_pm,
                              equipe_padrao: m.equipe_padrao || ''
                            });
                            setIsEditMilitarModalOpen(true);
                          }}
                          className="p-1 text-slate-400 hover:text-slate-700"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteMilitar(m)}
                          className="p-1 text-rose-500 hover:text-rose-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsRosterModalOpen(false)}
                className="px-4 py-1.5 text-xs font-bold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300"
              >
                Fechar
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Modal Add/Edit Militar */}
      {isEditMilitarModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              {editingMilitarId ? 'Editar Militar' : 'Novo Militar no Efetivo'}
            </h3>
            <form onSubmit={handleSaveMilitar} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">Graduação</label>
                  <select
                    value={militarFormData.graduacao}
                    onChange={(e) => setMilitarFormData({ ...militarFormData, graduacao: e.target.value })}
                    className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-slate-900 dark:text-white"
                  >
                    {graduacoes.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">Número PM</label>
                  <input
                    type="text"
                    required
                    value={militarFormData.numero_pm}
                    onChange={(e) => setMilitarFormData({ ...militarFormData, numero_pm: e.target.value })}
                    placeholder="Ex: 123.456-7"
                    className="w-full text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Nome de Guerra</label>
                <input
                  type="text"
                  required
                  value={militarFormData.nome_guerra}
                  onChange={(e) => setMilitarFormData({ ...militarFormData, nome_guerra: e.target.value.toUpperCase() })}
                  placeholder="Ex: ANDRÉ"
                  className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Equipe Padrão</label>
                <select
                  value={militarFormData.equipe_padrao}
                  onChange={(e) => setMilitarFormData({ ...militarFormData, equipe_padrao: e.target.value })}
                  className="w-full text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-slate-900 dark:text-white"
                >
                  <option value="">Sem Equipe</option>
                  {teams.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditMilitarModalOpen(false)}
                  className="px-3 py-1.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 text-white"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: MINHA MISSÃO DO DIA (Visão Mobile "Na Palma da Mão") */}
      {/* ========================================================================= */}
      {isMinhaMissaoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-lg w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-2xl bg-amber-500 text-black flex items-center justify-center font-bold">
                  <Compass className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                    Minha Missão do Turno
                  </h3>
                  <p className="text-xs text-slate-400">
                    Dossiê do militar de serviço
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsMinhaMissaoModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cartão de Status do Turno Hoje */}
            <div className="bg-slate-900 text-white rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-emerald-500 text-black">
                  • DE SERVIÇO HOJE
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  {selectedDay}/{String(mes).padStart(2, '0')}/{ano}
                </span>
              </div>

              <div>
                <h4 className="text-lg font-black">{currentUser.graduacao} {currentUser.nome_guerra}</h4>
                <p className="text-xs text-slate-400 font-mono">PM {currentUser.numero_pm} • Equipe: <span className="text-amber-400 font-bold">{currentUser.equipe_padrao || 'SA1'}</span></p>
              </div>
            </div>

            {/* Guarnição de Serviço do Turno */}
            <div className="space-y-2">
              <h4 className="font-bold text-xs text-slate-700 dark:text-slate-300">
                Guarnição de Serviço com Você Hoje:
              </h4>
              <div className="space-y-1.5">
                {militares.filter(m => m.equipe_padrao === (currentUser.equipe_padrao || 'SA1')).map(m => (
                  <div key={m.id} className="p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between text-xs">
                    <div className="font-extrabold text-slate-900 dark:text-white">
                      {m.graduacao} {m.nome_guerra}
                      <span className="text-slate-400 font-mono text-[10px] ml-1.5">PM {m.numero_pm}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-black bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100 border border-slate-300 dark:border-slate-600">
                      S
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setIsMinhaMissaoModalOpen(false)}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
              >
                Fechar
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Modal Edit/Add Legenda */}
      {isEditLegendModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              {editingLegendCode ? 'Editar Legenda' : 'Cadastrar Nova Legenda'}
            </h3>
            <form onSubmit={handleSaveLegend} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Código da Sigla (Ex: S, F, SN)</label>
                <input
                  type="text"
                  required
                  value={legendFormData.codigo}
                  onChange={(e) => setLegendFormData({ ...legendFormData, codigo: e.target.value.toUpperCase() })}
                  placeholder="Ex: SD"
                  className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Descrição</label>
                <input
                  type="text"
                  required
                  value={legendFormData.descricao}
                  onChange={(e) => setLegendFormData({ ...legendFormData, descricao: e.target.value })}
                  placeholder="Ex: Serviço Diurno Ordinário"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1.5">Cor do Badge</label>
                <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-1">
                  {COLOR_PRESETS.map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setLegendFormData({ ...legendFormData, cor_badge: preset.value })}
                      className={`p-2 rounded-xl text-left border text-[11px] font-bold ${preset.value} ${
                        legendFormData.cor_badge === preset.value ? 'ring-2 ring-sky-500' : ''
                      }`}
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-1">
                <label className="flex items-center space-x-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={legendFormData.conta_como_servico}
                    onChange={(e) => setLegendFormData({ ...legendFormData, conta_como_servico: e.target.checked })}
                    className="rounded text-emerald-600"
                  />
                  <span>Conta como dia de serviço operacional (Sv)</span>
                </label>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditLegendModalOpen(false)}
                  className="px-3 py-1.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 text-white"
                >
                  Salvar Legenda
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Gerenciar Todas as Legendas */}
      {isLegendModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-2xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-sky-600 text-white flex items-center justify-center">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-black text-base text-slate-900 dark:text-white">
                    Catálogo de Legendas da Escala ({legends.length})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Legendas e contadores de serviço para a confecção da escala
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsLegendModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto border border-slate-100 dark:border-slate-800 rounded-2xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-bold border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="p-3 w-16 text-center">Badge</th>
                    <th className="p-3">Código</th>
                    <th className="p-3">Descrição da Situação</th>
                    <th className="p-3 text-center">Conta Sv?</th>
                    <th className="p-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {legends.map(l => (
                    <tr key={l.codigo} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="p-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded text-xs font-black ${l.cor_badge}`}>
                          {l.codigo}
                        </span>
                      </td>
                      <td className="p-3 font-extrabold text-slate-900 dark:text-white">{l.codigo}</td>
                      <td className="p-3 text-slate-700 dark:text-slate-300">{l.descricao}</td>
                      <td className="p-3 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          l.conta_como_servico ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}>
                          {l.conta_como_servico ? 'SIM' : 'NÃO'}
                        </span>
                      </td>
                      <td className="p-3 text-right space-x-1">
                        <button
                          onClick={() => {
                            setEditingLegendCode(l.codigo);
                            setLegendFormData({
                              codigo: l.codigo,
                              descricao: l.descricao,
                              conta_como_servico: l.conta_como_servico,
                              cor_badge: l.cor_badge
                            });
                            setIsEditLegendModalOpen(true);
                          }}
                          className="p-1 text-slate-400 hover:text-slate-700"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteLegend(l.codigo)}
                          className="p-1 text-rose-500 hover:text-rose-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsLegendModalOpen(false)}
                className="px-4 py-1.5 text-xs font-bold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300"
              >
                Fechar
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Modal de Confirmação para Apagar Escala */}
      {isDeleteScheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            
            <div className="flex items-start space-x-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 border border-rose-200 dark:border-rose-900/60 shadow-sm">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Apagar Escala de {monthNames[mes - 1]} / {ano}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Tem certeza de que deseja apagar a escala deste mês? Todos os plantões cadastrados serão removidos. Ao criar uma nova escala, todos os militares iniciarão <span className="font-bold text-slate-800 dark:text-slate-200">&quot;Sem equipe&quot;</span> e em <span className="font-bold text-slate-800 dark:text-slate-200">Folga (F)</span>.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2.5 pt-3 border-t border-slate-100 dark:border-slate-800/80">
              <button
                type="button"
                onClick={() => setIsDeleteScheduleModalOpen(false)}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteSchedule}
                className="inline-flex items-center space-x-1.5 px-4 py-2 text-xs font-black rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20 transition-all cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Sim, Apagar Escala</span>
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
    </AuthGuard>
  );
}
