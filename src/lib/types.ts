export type UserRole = 'administrador' | 'operacional' | 'adm_alertas' | 'sof';

export type SystemModuleKey = 'escala' | 'operacoes' | 'cartao_programa' | 'sof' | 'acessos';

export interface UserProfile {
  id: string;
  numero_pm: string;
  nome_completo: string;
  nome_guerra: string;
  graduacao: string;
  whatsapp?: string;
  password_hash?: string;
  primeiro_acesso?: boolean;
  modulos_permitidos?: SystemModuleKey[];
  role: UserRole;
  equipe_padrao?: string;
  ativo: boolean;
  created_at: string;
}

export interface EscalaMilitar {
  id: string;
  ordem: number;
  graduacao: string;
  nome_guerra: string;
  numero_pm: string;
  equipe_padrao?: string;
  telefone?: string;
  ativo: boolean;
}

export interface ScheduleLegend {
  codigo: string;
  descricao: string;
  conta_como_servico: boolean;
  cor_badge: string; // CSS classes or hex
}

export interface ScheduleItem {
  id: string;
  escala_id: string;
  equipe: string;
  militar_id: string;
  militar_nome?: string;
  militar_numero_pm?: string;
  dia_mes: number;
  legenda_codigo: string;
  conferido?: boolean;
}

export interface MonthlySchedule {
  id: string;
  mes: number;
  ano: number;
  titulo: string;
  status: 'RASCUNHO' | 'PUBLICADA';
  itens: ScheduleItem[];
  dias_conferidos?: number[];
  observacoes?: string;
  created_at: string;
  updated_at?: string;
}

export interface DutyGuarnicaoMember {
  id: string;
  militar_nome: string;
  militar_numero_pm: string;
  graduacao: string;
  equipe: string;
  legenda_codigo: string;
  legenda_descricao?: string;
  isCurrentUser: boolean;
}

export interface OfficerDailyDutySummary {
  militar: EscalaMilitar | UserProfile;
  data: string; // YYYY-MM-DD
  dia: number;
  mes: number;
  ano: number;
  diaSemana: string;
  equipe: string;
  legenda_codigo: string;
  legenda_descricao: string;
  de_servico_hoje: boolean;
  total_servicos_mes: number;
  servico_numero_no_mes: number;
  servicos_restantes_mes: number;
  guarnicao_hoje: DutyGuarnicaoMember[];
  proximos_servicos: {
    dia: number;
    diaSemana: string;
    equipe: string;
    legenda_codigo: string;
  }[];
}


// ==========================================
// MÓDULO DE CONTROLE DE OPERAÇÕES POLICIAIS
// ==========================================

export interface OperationNature {
  id: string;
  codigo: string;
  descricao: string;
  ativo: boolean;
  created_at?: string;
}

export interface OperationGroup {
  id: string;
  nome: string;
  descricao?: string;
  cor?: string;
  natureza_codigos: string[];
  ativo: boolean;
  created_at: string;
}

export interface OperationGroupTeamGoal {
  id: string;
  grupo_id: string;
  equipe: string;
  natureza_codigo?: string;
  mes: number;
  ano: number;
  meta_quantidade: number;
  updated_at?: string;
}

export interface OperationRecord {
  id: string;
  data: string; // YYYY-MM-DD
  mes: number;
  ano: number;
  equipe: string;
  natureza_codigo: string;
  grupo_id?: string;
  quantidade: number;
  numero_reds?: string;
  observacoes?: string;
  registrado_por?: string;
  created_at: string;
}


export type OperationScheduleStatus = 'PROGRAMADA' | 'REALIZADA' | 'CANCELADA';

export interface OperationScheduleItem {
  id: string;
  grupo_id: string;
  equipe: string;
  natureza_codigo: string;
  data: string; // YYYY-MM-DD
  mes: number;
  ano: number;
  horario_inicio: string; // HH:MM
  horario_fim?: string; // HH:MM
  observacoes?: string;
  status: OperationScheduleStatus;
  created_at: string;
}


// ==========================================
// MÓDULO CARTÃO PROGRAMA (ORDEM DE SERVIÇO)
// ==========================================

export type DemandPriority = 'NORMAL' | 'IMPORTANTE' | 'URGENTE';
export type DemandRecurrence = 'UNICO_DIA' | 'VARIOS_DIAS' | 'FIXA';

export interface ProgramCardDemand {
  id: string;
  equipe: string; // Nome da equipe ou 'TODAS'
  titulo: string;
  mensagem: string;
  prioridade: DemandPriority;
  tipo_recorrencia: DemandRecurrence;
  data_inicio: string; // YYYY-MM-DD
  data_fim?: string; // YYYY-MM-DD (para VARIOS_DIAS)
  concluida_datas: string[]; // Datas (YYYY-MM-DD) em que foi marcada como cumprida/ciente
  ativo: boolean;
  criado_por?: string;
  created_at: string;
}


export type CadRequestStatus = 'PENDENTE' | 'CONCLUIDA' | 'CANCELADA';

export interface CadOperationRequest {
  id: string;
  equipe: string;
  grupo_id: string;
  natureza_codigo: string;
  data: string; // YYYY-MM-DD
  militar_mais_antigo: string;
  observacoes?: string;
  solicitado_por?: string;
  status: CadRequestStatus;
  numero_cad?: string;
  atendido_por?: string;
  atendido_em?: string;
  created_at: string;
}
