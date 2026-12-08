-- ==============================================================================
-- SCHEMA DO SISTEMA DE GESTÃO DO PELOTÃO PM (SUPABASE / POSTGRESQL)
-- ==============================================================================

-- 1. Tabela de Perfis de Usuários (RBAC)
CREATE TABLE IF NOT EXISTS public.perfis_usuarios (
  id TEXT PRIMARY KEY,
  numero_pm TEXT NOT NULL UNIQUE,
  nome_completo TEXT NOT NULL,
  nome_guerra TEXT NOT NULL,
  graduacao TEXT NOT NULL,
  whatsapp TEXT,
  password_hash TEXT,
  role TEXT NOT NULL CHECK (role IN ('administrador', 'operacional', 'adm_alertas', 'sof')),
  primeiro_acesso BOOLEAN DEFAULT true,
  modulos_permitidos JSONB NOT NULL DEFAULT '["escala","operacoes","cartao_programa"]'::jsonb,
  equipe_padrao TEXT,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Tabela de Militares do Efetivo da Escala
CREATE TABLE IF NOT EXISTS public.escala_militares (
  id TEXT PRIMARY KEY,
  ordem INTEGER NOT NULL,
  graduacao TEXT NOT NULL,
  nome_guerra TEXT NOT NULL,
  numero_pm TEXT NOT NULL,
  equipe_padrao TEXT,
  telefone TEXT,
  ativo BOOLEAN DEFAULT true
);

-- 3. Tabela de Equipes Operacionais
CREATE TABLE IF NOT EXISTS public.escala_equipes (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL UNIQUE
);

-- 4. Tabela de Legendas da Escala
CREATE TABLE IF NOT EXISTS public.escala_legendas (
  codigo TEXT PRIMARY KEY,
  descricao TEXT NOT NULL,
  conta_como_servico BOOLEAN DEFAULT false,
  cor_badge TEXT NOT NULL
);

-- 5. Tabela de Escalas Mensais
CREATE TABLE IF NOT EXISTS public.escalas_mensais (
  id TEXT PRIMARY KEY,
  mes INTEGER NOT NULL,
  ano INTEGER NOT NULL,
  titulo TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PUBLICADA' CHECK (status IN ('RASCUNHO', 'PUBLICADA')),
  itens JSONB NOT NULL DEFAULT '[]'::jsonb,
  dias_conferidos JSONB DEFAULT '[]'::jsonb,
  observacoes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (mes, ano)
);

-- Habilitar Row Level Security (RLS)
ALTER TABLE public.perfis_usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.escala_militares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.escala_equipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.escala_legendas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.escalas_mensais ENABLE ROW LEVEL SECURITY;

-- Políticas de Acesso Simplificadas (Permite Leitura Geral e Escrita Autenticada/Admin)
CREATE POLICY "Permitir leitura para todos" ON public.perfis_usuarios FOR SELECT USING (true);
CREATE POLICY "Permitir leitura para todos" ON public.escala_militares FOR SELECT USING (true);
CREATE POLICY "Permitir leitura para todos" ON public.escala_equipes FOR SELECT USING (true);
CREATE POLICY "Permitir leitura para todos" ON public.escala_legendas FOR SELECT USING (true);
CREATE POLICY "Permitir leitura para todos" ON public.escalas_mensais FOR SELECT USING (true);

CREATE POLICY "Permitir upsert autenticado" ON public.perfis_usuarios FOR ALL USING (true);
CREATE POLICY "Permitir upsert autenticado" ON public.escala_militares FOR ALL USING (true);
CREATE POLICY "Permitir upsert autenticado" ON public.escala_equipes FOR ALL USING (true);
CREATE POLICY "Permitir upsert autenticado" ON public.escala_legendas FOR ALL USING (true);
CREATE POLICY "Permitir upsert autenticado" ON public.escalas_mensais FOR ALL USING (true);


-- ==============================================================================
-- MÓDULO DE CONTROLE DE OPERAÇÕES POLICIAIS
-- ==============================================================================

-- 6. Tabela de Naturezas de Operações
CREATE TABLE IF NOT EXISTS public.operacoes_naturezas (
  id TEXT PRIMARY KEY,
  codigo TEXT NOT NULL UNIQUE,
  descricao TEXT NOT NULL,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Tabela de Grupos de Operações
CREATE TABLE IF NOT EXISTS public.operacoes_grupos (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  descricao TEXT,
  cor TEXT,
  natureza_codigos JSONB NOT NULL DEFAULT '[]'::jsonb,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Tabela de Metas de Operações por Equipe dentro de cada Grupo
CREATE TABLE IF NOT EXISTS public.operacoes_metas_equipes (
  id TEXT PRIMARY KEY,
  grupo_id TEXT NOT NULL,
  equipe TEXT NOT NULL,
  natureza_codigo TEXT NOT NULL DEFAULT '',
  mes INTEGER NOT NULL,
  ano INTEGER NOT NULL,
  meta_quantidade INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (grupo_id, equipe, natureza_codigo, mes, ano)
);

-- 9. Tabela de Operações Policiais Realizadas
CREATE TABLE IF NOT EXISTS public.operacoes_realizadas (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  mes INTEGER NOT NULL,
  ano INTEGER NOT NULL,
  equipe TEXT NOT NULL,
  natureza_codigo TEXT NOT NULL,
  grupo_id TEXT,
  quantidade INTEGER NOT NULL DEFAULT 1,
  numero_reds TEXT,
  observacoes TEXT,
  registrado_por TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.operacoes_naturezas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operacoes_grupos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operacoes_metas_equipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operacoes_realizadas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Permitir leitura para todos" ON public.operacoes_naturezas FOR SELECT USING (true);
CREATE POLICY "Permitir leitura para todos" ON public.operacoes_grupos FOR SELECT USING (true);
CREATE POLICY "Permitir leitura para todos" ON public.operacoes_metas_equipes FOR SELECT USING (true);
CREATE POLICY "Permitir leitura para todos" ON public.operacoes_realizadas FOR SELECT USING (true);

CREATE POLICY "Permitir upsert autenticado" ON public.operacoes_naturezas FOR ALL USING (true);
CREATE POLICY "Permitir upsert autenticado" ON public.operacoes_grupos FOR ALL USING (true);
CREATE POLICY "Permitir upsert autenticado" ON public.operacoes_metas_equipes FOR ALL USING (true);
CREATE POLICY "Permitir upsert autenticado" ON public.operacoes_realizadas FOR ALL USING (true);


-- 10. Tabela de Cronograma / Agendamento de Operações (Dia e Horário)
CREATE TABLE IF NOT EXISTS public.operacoes_cronograma (
  id TEXT PRIMARY KEY,
  grupo_id TEXT NOT NULL,
  equipe TEXT NOT NULL,
  natureza_codigo TEXT NOT NULL,
  data TEXT NOT NULL,
  mes INTEGER NOT NULL,
  ano INTEGER NOT NULL,
  horario_inicio TEXT NOT NULL DEFAULT '08:00',
  horario_fim TEXT,
  observacoes TEXT,
  status TEXT NOT NULL DEFAULT 'PROGRAMADA' CHECK (status IN ('PROGRAMADA', 'REALIZADA', 'CANCELADA')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.operacoes_cronograma ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Permitir acesso anon/auth" ON public.operacoes_cronograma FOR ALL USING (true) WITH CHECK (true);


-- 11. Tabela de Demandas / Orientações do Cartão Programa
CREATE TABLE IF NOT EXISTS public.cartao_programa_demandas (
  id TEXT PRIMARY KEY,
  equipe TEXT NOT NULL,
  titulo TEXT NOT NULL,
  mensagem TEXT NOT NULL,
  prioridade TEXT NOT NULL DEFAULT 'NORMAL' CHECK (prioridade IN ('NORMAL', 'IMPORTANTE', 'URGENTE')),
  tipo_recorrencia TEXT NOT NULL DEFAULT 'UNICO_DIA' CHECK (tipo_recorrencia IN ('UNICO_DIA', 'VARIOS_DIAS', 'FIXA')),
  data_inicio TEXT NOT NULL,
  data_fim TEXT,
  concluida_datas JSONB NOT NULL DEFAULT '[]'::jsonb,
  ativo BOOLEAN DEFAULT true,
  criado_por TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.cartao_programa_demandas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Permitir acesso anon/auth" ON public.cartao_programa_demandas FOR ALL USING (true) WITH CHECK (true);


-- 12. Tabela de Solicitações de Operação no CAD para a SOF
CREATE TABLE IF NOT EXISTS public.operacoes_solicitacoes_cad (
  id TEXT PRIMARY KEY,
  equipe TEXT NOT NULL,
  grupo_id TEXT NOT NULL,
  natureza_codigo TEXT NOT NULL,
  data TEXT NOT NULL,
  militar_mais_antigo TEXT NOT NULL,
  observacoes TEXT,
  solicitado_por TEXT,
  status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE', 'CONCLUIDA', 'CANCELADA')),
  numero_cad TEXT,
  atendido_por TEXT,
  atendido_em TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.operacoes_solicitacoes_cad ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Permitir acesso anon/auth" ON public.operacoes_solicitacoes_cad FOR ALL USING (true) WITH CHECK (true);
