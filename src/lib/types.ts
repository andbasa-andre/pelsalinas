export type UserRole = 'administrador' | 'operacional' | 'adm_alertas';

export interface UserProfile {
  id: string;
  numero_pm: string;
  nome_completo: string;
  nome_guerra: string;
  graduacao: string;
  whatsapp?: string;
  password_hash?: string;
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
