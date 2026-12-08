import { EscalaMilitar, ScheduleLegend, UserProfile, MonthlySchedule, ScheduleItem, OperationNature } from './types';

export const TEAM_ABBREVIATION_MAP: Record<string, string> = {
  'SOF ALFA 1': 'SA1',
  'SOF ALFA 2': 'SA2',
  'SOF BRAVO 1': 'SB1',
  'SOF BRAVO 2': 'SB2',
  'ALFA 1': 'EA1',
  'ALFA 2': 'EA2',
  'BRAVO 1': 'EB1',
  'BRAVO 2': 'EB2',
  'CHARLIE 1': 'EC1',
  'CHARLIE 2': 'EC2',
  'PATRULHA RURAL 1': 'PR1',
  'PATRULHA RURAL 2': 'PR2',
  'PATRULHA RURAL DIA': 'PRD',
  'RPPM': 'RPM',
  'PATRULHA ESCOLAR': 'RPE',
  'MP 1': 'MP1',
  'MP 2': 'MP2',
  'ADM': 'ADM',
  'CPU': 'CPU',
  'REDS 1': 'REDS 1',
  'REDS 2': 'REDS 2'
};

export const DEFAULT_TEAMS: string[] = [
  'SA1',
  'SA2',
  'SB1',
  'SB2',
  'EA1',
  'EA2',
  'EB1',
  'EB2',
  'EC1',
  'EC2',
  'PR1',
  'PR2',
  'PRD',
  'RPM',
  'RPE',
  'MP1',
  'MP2',
  'REDS 1',
  'REDS 2',
  'ADM',
  'CPU'
];

export const DEFAULT_LEGENDS: ScheduleLegend[] = [
  { codigo: 'F', descricao: 'Folga', conta_como_servico: false, cor_badge: 'bg-[#00E676] text-black font-extrabold border border-emerald-500' },
  { codigo: 'DE', descricao: 'Descanso de Recomposição de Carga Horária', conta_como_servico: false, cor_badge: 'bg-[#b2f2bb] text-emerald-950 font-bold border border-emerald-300' },
  { codigo: 'PE', descricao: 'Permuta de serviço', conta_como_servico: false, cor_badge: 'bg-[#b2f2bb] text-emerald-950 font-bold border border-emerald-300' },
  { codigo: 'BH', descricao: 'Folga em virtude de Banco de Horas', conta_como_servico: false, cor_badge: 'bg-[#b2f2bb] text-emerald-950 font-bold border border-emerald-300' },
  { codigo: 'E', descricao: 'Empenho Extraordinário (Decorrente de OS/Ordem Cmt) (Sv)', conta_como_servico: true, cor_badge: 'bg-black text-white font-extrabold border border-gray-700' },
  { codigo: 'F.A', descricao: 'Férias anuais / Férias Prêmio', conta_como_servico: false, cor_badge: 'bg-[#0d47a1] text-white font-bold' },
  { codigo: 'FPR', descricao: 'Feriado, Ponto Facultativo, Recesso', conta_como_servico: false, cor_badge: 'bg-[#1976d2] text-white font-bold' },
  { codigo: 'L.M', descricao: 'Licença Médica', conta_como_servico: false, cor_badge: 'bg-[#1976d2] text-white font-bold' },
  { codigo: 'LI', descricao: 'Licença paternidade, Licença luto, Viagem de turma', conta_como_servico: false, cor_badge: 'bg-[#1976d2] text-white font-bold' },
  { codigo: 'T.R', descricao: 'Trânsito Regulamentar', conta_como_servico: false, cor_badge: 'bg-[#0d47a1] text-white font-bold' },
  { codigo: 'TPM', descricao: 'Treinamento Policial Militar (Sv)', conta_como_servico: true, cor_badge: 'bg-[#0d47a1] text-white font-bold' },
  { codigo: 'S', descricao: 'Serviço Operacional Normal (Sv)', conta_como_servico: true, cor_badge: 'bg-slate-200 text-slate-900 font-extrabold border border-slate-300 dark:bg-slate-700 dark:text-slate-100 dark:border-slate-600' }
];

export const INITIAL_MILITARES: EscalaMilitar[] = [
  { id: 'mil-1', ordem: 1, graduacao: 'TEN', nome_guerra: 'BRITO', numero_pm: '139.093-9', equipe_padrao: '', ativo: true },
  { id: 'mil-2', ordem: 2, graduacao: 'CB', nome_guerra: 'ANDRÉ', numero_pm: '170.377-6', equipe_padrao: '', ativo: true },
  { id: 'mil-3', ordem: 3, graduacao: 'SGT', nome_guerra: 'VILELLA', numero_pm: '145.794-4', equipe_padrao: '', ativo: true },
  { id: 'mil-4', ordem: 4, graduacao: 'SD', nome_guerra: 'ELLEN THALITA', numero_pm: '178.264-8', equipe_padrao: '', ativo: true },
  { id: 'mil-5', ordem: 5, graduacao: 'CB', nome_guerra: 'RAMOS', numero_pm: '173.594-3', equipe_padrao: '', ativo: true },
  { id: 'mil-6', ordem: 6, graduacao: 'SGT', nome_guerra: 'CLÉSIO', numero_pm: '134.313-6', equipe_padrao: '', ativo: true },
  { id: 'mil-7', ordem: 7, graduacao: 'SGT', nome_guerra: 'UANDES', numero_pm: '147.326-3', equipe_padrao: '', ativo: true },
  { id: 'mil-8', ordem: 8, graduacao: 'SGT', nome_guerra: 'CLEBER', numero_pm: '154.704-1', equipe_padrao: '', ativo: true },
  { id: 'mil-9', ordem: 9, graduacao: 'SGT', nome_guerra: 'HEVERTON', numero_pm: '140.067-0', equipe_padrao: '', ativo: true },
  { id: 'mil-10', ordem: 10, graduacao: 'CB', nome_guerra: 'BISPO', numero_pm: '174.086-9', equipe_padrao: '', ativo: true },
  { id: 'mil-11', ordem: 11, graduacao: 'SGT', nome_guerra: 'NAILSON', numero_pm: '143.837-3', equipe_padrao: '', ativo: true },
  { id: 'mil-12', ordem: 12, graduacao: 'CB', nome_guerra: 'MULLER', numero_pm: '174.226-1', equipe_padrao: '', ativo: true },
  { id: 'mil-13', ordem: 13, graduacao: 'SGT', nome_guerra: 'PEREIRA', numero_pm: '145.708-4', equipe_padrao: '', ativo: true },
  { id: 'mil-14', ordem: 14, graduacao: 'CB', nome_guerra: 'MACIEL', numero_pm: '175.348-2', equipe_padrao: '', ativo: true },
  { id: 'mil-15', ordem: 15, graduacao: 'SGT', nome_guerra: 'ELDER', numero_pm: '157.768-3', equipe_padrao: '', ativo: true },
  { id: 'mil-16', ordem: 16, graduacao: 'SD', nome_guerra: 'LUCAS', numero_pm: '179.095-5', equipe_padrao: '', ativo: true },
  { id: 'mil-17', ordem: 17, graduacao: 'SD', nome_guerra: 'MARTINS', numero_pm: '177.635-0', equipe_padrao: '', ativo: true },
  { id: 'mil-18', ordem: 18, graduacao: 'CB', nome_guerra: 'SANTOS', numero_pm: '175.390-4', equipe_padrao: '', ativo: true },
  { id: 'mil-19', ordem: 19, graduacao: 'SGT', nome_guerra: 'NERIS', numero_pm: '145.362-0', equipe_padrao: '', ativo: true },
  { id: 'mil-20', ordem: 20, graduacao: 'CB', nome_guerra: 'BRUNO', numero_pm: '161.522-8', equipe_padrao: '', ativo: true },
  { id: 'mil-21', ordem: 21, graduacao: 'CB', nome_guerra: 'FRANTHESCO', numero_pm: '158.659-3', equipe_padrao: '', ativo: true },
  { id: 'mil-22', ordem: 22, graduacao: 'SGT', nome_guerra: 'PEDROSA', numero_pm: '156.332-9', equipe_padrao: '', ativo: true },
  { id: 'mil-23', ordem: 23, graduacao: 'ST', nome_guerra: 'JESUS', numero_pm: '074.516-6', equipe_padrao: '', ativo: true },
  { id: 'mil-24', ordem: 24, graduacao: 'SD', nome_guerra: 'RAÍSSA', numero_pm: '177.661-6', equipe_padrao: '', ativo: true },
  { id: 'mil-25', ordem: 25, graduacao: 'SGT', nome_guerra: 'MACHADO', numero_pm: '130.438-5', equipe_padrao: '', ativo: true },
  { id: 'mil-26', ordem: 26, graduacao: 'CB', nome_guerra: 'PABLO', numero_pm: '173.827-7', equipe_padrao: '', ativo: true },
  { id: 'mil-27', ordem: 27, graduacao: 'SGT', nome_guerra: 'ANDRE SANTOS', numero_pm: '157.842-6', equipe_padrao: '', ativo: true },
  { id: 'mil-28', ordem: 28, graduacao: 'SGT', nome_guerra: 'ALVES', numero_pm: '168.625-2', equipe_padrao: '', ativo: true },
  { id: 'mil-29', ordem: 29, graduacao: 'SGT', nome_guerra: 'JULIO', numero_pm: '152.171-5', equipe_padrao: '', ativo: true },
  { id: 'mil-30', ordem: 30, graduacao: 'CB', nome_guerra: 'BARBOSA', numero_pm: '158.736-9', equipe_padrao: '', ativo: true },
  { id: 'mil-31', ordem: 31, graduacao: 'CB', nome_guerra: 'DAMASCENO', numero_pm: '161.502-0', equipe_padrao: '', ativo: true },
  { id: 'mil-32', ordem: 32, graduacao: 'SGT', nome_guerra: 'SHAKIN', numero_pm: '156.629-8', equipe_padrao: '', ativo: true },
  { id: 'mil-33', ordem: 33, graduacao: 'SGT', nome_guerra: 'OLIVEIRA', numero_pm: '141.421-8', equipe_padrao: '', ativo: true },
  { id: 'mil-34', ordem: 34, graduacao: 'CB', nome_guerra: 'OLIVEIRA', numero_pm: '170.084-8', equipe_padrao: '', ativo: true },
  { id: 'mil-35', ordem: 35, graduacao: 'CB', nome_guerra: 'ASSUNÇÃO', numero_pm: '159.197-3', equipe_padrao: '', ativo: true },
  { id: 'mil-36', ordem: 36, graduacao: 'SGT', nome_guerra: 'RAFAEL', numero_pm: '150.131-1', equipe_padrao: '', ativo: true },
  { id: 'mil-37', ordem: 37, graduacao: 'SD', nome_guerra: 'CALDEIRA', numero_pm: '181.691-7', equipe_padrao: '', ativo: true },
  { id: 'mil-38', ordem: 38, graduacao: 'SGT', nome_guerra: 'VANDERLAN', numero_pm: '121.737-1', equipe_padrao: '', ativo: true },
  { id: 'mil-39', ordem: 39, graduacao: 'SGT', nome_guerra: 'CLEUSA', numero_pm: '139.061-6', equipe_padrao: '', ativo: true },
  { id: 'mil-40', ordem: 40, graduacao: 'SGT', nome_guerra: 'CARDOSO', numero_pm: '111.737-3', equipe_padrao: '', ativo: true },
  { id: 'mil-41', ordem: 41, graduacao: 'CB', nome_guerra: 'WILLIAN', numero_pm: '171.875-8', equipe_padrao: '', ativo: true },
  { id: 'mil-42', ordem: 42, graduacao: 'SGT', nome_guerra: 'GUILHERME', numero_pm: '149.164-6', equipe_padrao: '', ativo: true },
  { id: 'mil-43', ordem: 43, graduacao: 'CB', nome_guerra: 'ALMEIDA', numero_pm: '159.288-0', equipe_padrao: '', ativo: true }
];

export const INITIAL_USERS: UserProfile[] = [
  {
    id: 'usr-admin-1',
    numero_pm: '157.842-6',
    nome_completo: 'ANDRÉ SANTOS',
    nome_guerra: 'ANDRÉ SANTOS',
    graduacao: 'SGT',
    whatsapp: '38999990001',
    password_hash: '7cb1c62677cd3642ab6aa497aa90977bd1fdddccf0e344dae3d41b9e11885aa0',
    primeiro_acesso: true,
    modulos_permitidos: ['escala', 'operacoes', 'cartao_programa', 'sof', 'acessos'],
    nome_guerra: 'Sgt André Santos',
    graduacao: '3º Sgt',
    whatsapp: '38999990001',
    role: 'administrador',
    equipe_padrao: '',
    ativo: true,
    created_at: new Date().toISOString()
  },
  {
    id: 'usr-oper-1',
    numero_pm: '170.377-6',
    nome_completo: 'André Pereira Lima',
    nome_guerra: 'Cb André',
    graduacao: 'Cb',
    whatsapp: '38999990002',
    role: 'operacional',
    equipe_padrao: '',
    ativo: true,
    created_at: new Date().toISOString()
  },
  {
    id: 'usr-alertas-1',
    numero_pm: '143.837-3',
    nome_completo: 'Nailson Francisco de Souza',
    nome_guerra: 'Sgt Nailson',
    graduacao: '2º Sgt',
    whatsapp: '38999990003',
    role: 'adm_alertas',
    equipe_padrao: '',
    ativo: true,
    created_at: new Date().toISOString()
  }
];

export function generateInitialSchedule(mes: number = 9, ano: number = 2026): MonthlySchedule {
  const daysInMonth = new Date(ano, mes, 0).getDate();
  const items: ScheduleItem[] = [];

  const monthNames = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  INITIAL_MILITARES.forEach((mil) => {
    for (let d = 1; d <= daysInMonth; d++) {
      items.push({
        id: `item-${mil.id}-${d}`,
        escala_id: `sch-${mes}-${ano}`,
        equipe: '',
        militar_id: mil.id,
        militar_nome: `${mil.graduacao} ${mil.nome_guerra}`,
        militar_numero_pm: mil.numero_pm,
        dia_mes: d,
        legenda_codigo: 'F',
        conferido: false
      });
    }
  });

  return {
    id: `sch-${mes}-${ano}`,
    mes,
    ano,
    titulo: `Escala Mensal — ${monthNames[mes - 1]} / ${ano}`,
    status: 'PUBLICADA',
    itens: items,
    dias_conferidos: [],
    created_at: new Date().toISOString()
  };
}


export const INITIAL_OPERATION_NATURES: OperationNature[] = [
  { id: 'nat-Y15010', codigo: 'Y15010', descricao: 'AÇÃO / OPERAÇÃO EM ZONA RURAL', ativo: true },
  { id: 'nat-Y15001', codigo: 'Y15001', descricao: 'PATRULHA ESCOLAR / PATRULHA DE PREVENÇÃO ÀS DROGAS', ativo: true },
  { id: 'nat-Y07012', codigo: 'Y07012', descricao: 'OPERAÇÃO DE PREVENÇÃO A VIOLÊNCIA DOMÉSTICA', ativo: true },
  { id: 'nat-Y07001', codigo: 'Y07001', descricao: 'BATIDA POLICIAL', ativo: true },
  { id: 'nat-Y07002', codigo: 'Y07002', descricao: 'OPERAÇÃO PRESENÇA', ativo: true },
  { id: 'nat-Y07003', codigo: 'Y07003', descricao: 'OPERAÇÃO DE INCURSÃO EM ZONA QUENTE DE CRIMINALIDADE', ativo: true },
  { id: 'nat-Y04009', codigo: 'Y04009', descricao: 'OPERAÇÃO TRÂNSITO SEGURO', ativo: true },
  { id: 'nat-Y10001', codigo: 'Y10001', descricao: 'CUMPRIMENTO DE BUSCA E APREENSÃO DE OBJETOS, PESSOAS E/OU ANIMAIS', ativo: true },
  { id: 'nat-A21007', codigo: 'A21007', descricao: 'VISITAS COMUNITARIAS', ativo: true },
  { id: 'nat-A19000', codigo: 'A19000', descricao: 'REUNIÃO COMUNITÁRIA OU COM ENTIDADES DIVERSAS', ativo: true },
  { id: 'nat-A19001', codigo: 'A19001', descricao: 'REUNIÃO COM CONSEP', ativo: true },
  { id: 'nat-A19004', codigo: 'A19004', descricao: 'REUNIÃO COM ASSOCIAÇÃO DE MORADORES', ativo: true },
  { id: 'nat-A19099', codigo: 'A19099', descricao: 'REUNIÃO COM OUTROS TIPOS DE ENTIDADES', ativo: true },
  { id: 'nat-A19006', codigo: 'A19006', descricao: 'REUNIÃO COM OS CADASTRADOS NA REDE DE VIZINHOS PROTEGIDOS', ativo: true },
  { id: 'nat-A19007', codigo: 'A19007', descricao: 'REUNIÃO COM OS CADASTRADOS NA REDE DE COMERCIANTES PROTEGIDOS', ativo: true },
  { id: 'nat-A19008', codigo: 'A19008', descricao: 'REUNIÃO COM OS CADASTRADOS NA REDE DE BANCOS PROTEGIDOS', ativo: true },
  { id: 'nat-A19009', codigo: 'A19009', descricao: 'REUNIÃO COM OS CADASTRADOS NA REDE PROPRIEDADES RURAIS PROTEGIDAS', ativo: true },
  { id: 'nat-A19010', codigo: 'A19010', descricao: 'REUNIÃO COM OS CADASTRADOS NA REDE DE INDÚSTRIAS PROTEGIDAS', ativo: true },
  { id: 'nat-A19011', codigo: 'A19011', descricao: 'REUNIÃO COM OUTRAS REDES DE PROTEÇÃO', ativo: true },
];
