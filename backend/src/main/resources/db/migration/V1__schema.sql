-- =====================================================================
-- IFTO Aqui (Resolve IFTO) - Esquema do banco de dados (PostgreSQL 16)
-- Baseado no Documento de Requisitos de Software (DRS) - Extensão III
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- unaccent() não é IMMUTABLE; este wrapper permite uso em índices.
CREATE OR REPLACE FUNCTION f_norm(txt text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT AS
$$ SELECT lower(public.unaccent('public.unaccent'::regdictionary, txt)) $$;

-- ---------------------------------------------------------------------
-- Campus (RNF12 - permitir inclusão futura de novos campi)
-- ---------------------------------------------------------------------
CREATE TABLE campus (
    id          BIGSERIAL PRIMARY KEY,
    nome        VARCHAR(120) NOT NULL,
    cidade      VARCHAR(80)  NOT NULL,
    ativo       BOOLEAN      NOT NULL DEFAULT TRUE
);

-- ---------------------------------------------------------------------
-- Usuários, perfis e permissões (RF52-RF55, RN21, RN22)
-- ---------------------------------------------------------------------
CREATE TABLE perfil (
    id          BIGSERIAL PRIMARY KEY,
    nome        VARCHAR(40)  NOT NULL UNIQUE,
    descricao   VARCHAR(255)
);

CREATE TABLE usuario (
    id          BIGSERIAL PRIMARY KEY,
    nome        VARCHAR(120) NOT NULL,
    email       VARCHAR(160) NOT NULL UNIQUE,
    senha_hash  VARCHAR(100),
    identificador_institucional VARCHAR(60),
    ativo       BOOLEAN      NOT NULL DEFAULT TRUE,
    criado_em   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    perfil_id   BIGINT       NOT NULL REFERENCES perfil(id)
);

-- ---------------------------------------------------------------------
-- Locais do mapa e malha de rotas (RF39-RF48, RN23-RN25)
-- Coordenadas em metros num plano local do campus (x = leste, y = norte).
-- Pode evoluir para PostGIS (geometry) sem mudar o modelo conceitual.
-- ---------------------------------------------------------------------
CREATE TABLE local (
    id          BIGSERIAL PRIMARY KEY,
    campus_id   BIGINT       NOT NULL REFERENCES campus(id),
    codigo      VARCHAR(40)  NOT NULL UNIQUE,        -- ex.: BLOCO_08_LAB_12
    nome        VARCHAR(120) NOT NULL,
    tipo        VARCHAR(30)  NOT NULL CHECK (tipo IN
                ('BLOCO','SALA','LABORATORIO','SETOR','BIBLIOTECA','AUDITORIO','BANHEIRO',
                 'CONVIVENCIA','ESTACIONAMENTO','ESPORTE','ENTRADA','ALIMENTACAO','SERVICO','OUTRO')),
    bloco       VARCHAR(20),
    andar       SMALLINT     NOT NULL DEFAULT 0,
    sala        VARCHAR(20),
    descricao   VARCHAR(500),
    x           NUMERIC(8,2) NOT NULL,
    y           NUMERIC(8,2) NOT NULL,
    geometria   JSONB,                                -- polígono [[x,y],...] para blocos
    acessivel   BOOLEAN      NOT NULL DEFAULT TRUE,
    ativo       BOOLEAN      NOT NULL DEFAULT TRUE,
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_local_tipo ON local(tipo);
CREATE INDEX idx_local_nome_trgm ON local USING gin (f_norm(nome) gin_trgm_ops);

-- Nomes/códigos alternativos para o mesmo espaço (RN25)
CREATE TABLE local_alias (
    id          BIGSERIAL PRIMARY KEY,
    local_id    BIGINT      NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    termo       VARCHAR(80) NOT NULL
);
CREATE INDEX idx_local_alias_local ON local_alias(local_id);

CREATE TABLE no_rota (
    id          BIGSERIAL PRIMARY KEY,
    codigo      VARCHAR(40)  NOT NULL UNIQUE,
    local_id    BIGINT       REFERENCES local(id) ON DELETE SET NULL,
    nome        VARCHAR(120),
    tipo        VARCHAR(20)  NOT NULL DEFAULT 'CAMINHO' CHECK (tipo IN
                ('ENTRADA','CAMINHO','CRUZAMENTO','PORTA','ESCADA','RAMPA','ELEVADOR','DESTINO')),
    x           NUMERIC(8,2) NOT NULL,
    y           NUMERIC(8,2) NOT NULL,
    andar       SMALLINT     NOT NULL DEFAULT 0
);
CREATE INDEX idx_no_rota_local ON no_rota(local_id);

CREATE TABLE trecho_rota (
    id          BIGSERIAL PRIMARY KEY,
    origem_id   BIGINT       NOT NULL REFERENCES no_rota(id) ON DELETE CASCADE,
    destino_id  BIGINT       NOT NULL REFERENCES no_rota(id) ON DELETE CASCADE,
    distancia   NUMERIC(8,2),                          -- metros (NULL = calcula pela geometria)
    acessivel   BOOLEAN      NOT NULL DEFAULT TRUE,
    tipo        VARCHAR(20)  NOT NULL DEFAULT 'CALCADA' CHECK (tipo IN
                ('CALCADA','CORREDOR','ESCADA','RAMPA','ELEVADOR','GRAMADO')),
    bidirecional BOOLEAN     NOT NULL DEFAULT TRUE,
    CHECK (origem_id <> destino_id)
);

-- ---------------------------------------------------------------------
-- Setores e serviços (RF15-RF20)
-- ---------------------------------------------------------------------
CREATE TABLE setor (
    id          BIGSERIAL PRIMARY KEY,
    campus_id   BIGINT       NOT NULL REFERENCES campus(id),
    nome        VARCHAR(160) NOT NULL,
    sigla       VARCHAR(30)  NOT NULL,
    descricao   TEXT,
    email       VARCHAR(160),
    telefone    VARCHAR(40),
    pagina      VARCHAR(255),
    local_id    BIGINT       REFERENCES local(id),
    ativo       BOOLEAN      NOT NULL DEFAULT TRUE,
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (campus_id, sigla)
);

CREATE TABLE horario_atendimento (
    id          BIGSERIAL PRIMARY KEY,
    setor_id    BIGINT   NOT NULL REFERENCES setor(id) ON DELETE CASCADE,
    dia_semana  SMALLINT NOT NULL CHECK (dia_semana BETWEEN 1 AND 7),  -- ISO: 1 = segunda
    inicio      TIME     NOT NULL,
    fim         TIME     NOT NULL,
    CHECK (fim > inicio)
);

CREATE TABLE servidor_setor (
    id          BIGSERIAL PRIMARY KEY,
    setor_id    BIGINT       NOT NULL REFERENCES setor(id) ON DELETE CASCADE,
    nome        VARCHAR(120) NOT NULL,
    funcao      VARCHAR(120),
    email       VARCHAR(160),
    ativo       BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE servico_setor (
    id          BIGSERIAL PRIMARY KEY,
    setor_id    BIGINT       NOT NULL REFERENCES setor(id) ON DELETE CASCADE,
    nome        VARCHAR(160) NOT NULL,
    descricao   VARCHAR(500)
);

-- Permissão de edição por setor para RESPONSAVEL_SETOR (RN22)
CREATE TABLE usuario_setor (
    usuario_id  BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    setor_id    BIGINT NOT NULL REFERENCES setor(id)   ON DELETE CASCADE,
    PRIMARY KEY (usuario_id, setor_id)
);

-- ---------------------------------------------------------------------
-- Cursos, turmas, professores e componentes (RF21-RF23)
-- ---------------------------------------------------------------------
CREATE TABLE curso (
    id          BIGSERIAL PRIMARY KEY,
    campus_id   BIGINT       NOT NULL REFERENCES campus(id),
    nome        VARCHAR(160) NOT NULL,
    sigla       VARCHAR(20)  NOT NULL,
    nivel_ensino VARCHAR(20) NOT NULL CHECK (nivel_ensino IN ('TECNICO','GRADUACAO','POS_GRADUACAO')),
    modalidade  VARCHAR(40)  NOT NULL,                 -- Integrado, Subsequente, Tecnólogo, Bacharelado...
    ativo       BOOLEAN      NOT NULL DEFAULT TRUE,
    UNIQUE (campus_id, sigla)
);

CREATE TABLE usuario_curso (
    usuario_id  BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    curso_id    BIGINT NOT NULL REFERENCES curso(id)   ON DELETE CASCADE,
    PRIMARY KEY (usuario_id, curso_id)
);

CREATE TABLE turma (
    id          BIGSERIAL PRIMARY KEY,
    curso_id    BIGINT      NOT NULL REFERENCES curso(id),   -- RN09
    nome        VARCHAR(60) NOT NULL,
    ano         SMALLINT    NOT NULL,
    semestre    SMALLINT    CHECK (semestre IN (1,2)),
    periodo     VARCHAR(30),                                 -- série / período / módulo
    turno       VARCHAR(20) NOT NULL CHECK (turno IN ('MATUTINO','VESPERTINO','NOTURNO','INTEGRAL')),
    ativo       BOOLEAN     NOT NULL DEFAULT TRUE,
    UNIQUE (curso_id, nome, ano)
);

CREATE TABLE professor (
    id          BIGSERIAL PRIMARY KEY,
    nome        VARCHAR(120) NOT NULL,
    email       VARCHAR(160),
    ativo       BOOLEAN      NOT NULL DEFAULT TRUE
);
CREATE UNIQUE INDEX uq_professor_nome ON professor (f_norm(nome));

CREATE TABLE componente_curricular (
    id          BIGSERIAL PRIMARY KEY,
    codigo      VARCHAR(30)  NOT NULL,
    nome        VARCHAR(160) NOT NULL,
    curso_id    BIGINT       NOT NULL REFERENCES curso(id),
    UNIQUE (curso_id, codigo)
);

-- ---------------------------------------------------------------------
-- Importação e versionamento de horários (RF30-RF38, RN16-RN18)
-- ---------------------------------------------------------------------
CREATE TABLE importacao_horario (
    id          BIGSERIAL PRIMARY KEY,
    curso_id    BIGINT       NOT NULL REFERENCES curso(id),
    usuario_id  BIGINT       NOT NULL REFERENCES usuario(id),
    arquivo     VARCHAR(255) NOT NULL,
    conteudo    BYTEA,                                   -- arquivo original (RF37)
    data_importacao TIMESTAMPTZ NOT NULL DEFAULT now(),
    status      VARCHAR(20)  NOT NULL CHECK (status IN ('PREVIA','PUBLICADA','DESCARTADA','REJEITADA')),
    quantidade_registros INT NOT NULL DEFAULT 0,
    resumo      JSONB,                                    -- contagens da prévia
    registros   JSONB                                     -- linhas normalizadas
);

CREATE TABLE versao_horario (
    id          BIGSERIAL PRIMARY KEY,
    curso_id    BIGINT      NOT NULL REFERENCES curso(id),
    importacao_id BIGINT    REFERENCES importacao_horario(id),
    numero      INT         NOT NULL,
    vigencia_inicio DATE    NOT NULL,
    vigencia_fim DATE,
    ativa       BOOLEAN     NOT NULL DEFAULT FALSE,
    criado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (curso_id, numero)
);
-- Apenas uma versão ativa por curso
CREATE UNIQUE INDEX uq_versao_horario_ativa ON versao_horario(curso_id) WHERE ativa;

CREATE TABLE horario_aula (
    id          BIGSERIAL PRIMARY KEY,
    versao_horario_id BIGINT NOT NULL REFERENCES versao_horario(id) ON DELETE CASCADE,
    turma_id    BIGINT   NOT NULL REFERENCES turma(id),                   -- RN10
    componente_id BIGINT NOT NULL REFERENCES componente_curricular(id),   -- RN11
    professor_id BIGINT  NOT NULL REFERENCES professor(id),
    local_id    BIGINT   NOT NULL REFERENCES local(id),
    dia_semana  SMALLINT NOT NULL CHECK (dia_semana BETWEEN 1 AND 7),
    horario_inicio TIME  NOT NULL,                                         -- RN12
    horario_fim TIME     NOT NULL,
    CHECK (horario_fim > horario_inicio)
);
CREATE INDEX idx_horario_turma ON horario_aula(turma_id, dia_semana, horario_inicio);
CREATE INDEX idx_horario_versao ON horario_aula(versao_horario_id);

-- ---------------------------------------------------------------------
-- Calendário acadêmico (RF49-RF51)
-- ---------------------------------------------------------------------
CREATE TABLE evento_calendario (
    id          BIGSERIAL PRIMARY KEY,
    campus_id   BIGINT       NOT NULL REFERENCES campus(id),
    titulo      VARCHAR(200) NOT NULL,
    descricao   VARCHAR(500),
    data_inicio DATE         NOT NULL,
    data_fim    DATE         NOT NULL,
    ano_letivo  SMALLINT     NOT NULL,
    nivel_ensino VARCHAR(20) CHECK (nivel_ensino IN ('TECNICO','GRADUACAO','POS_GRADUACAO')), -- NULL = todos
    CHECK (data_fim >= data_inicio)
);

-- ---------------------------------------------------------------------
-- Procedimentos - "Como Resolvo?" (RF01-RF14, RN01-RN08)
-- ---------------------------------------------------------------------
CREATE TABLE procedimento (
    id          BIGSERIAL PRIMARY KEY,
    slug        VARCHAR(120) NOT NULL UNIQUE,
    nome        VARCHAR(160) NOT NULL,
    descricao_resumida VARCHAR(400) NOT NULL,
    categoria   VARCHAR(60)  NOT NULL,
    icone       VARCHAR(40),
    acessos     INT          NOT NULL DEFAULT 0,            -- RF39
    ativo       BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE palavra_chave (
    id          BIGSERIAL PRIMARY KEY,
    procedimento_id BIGINT      NOT NULL REFERENCES procedimento(id) ON DELETE CASCADE,
    termo       VARCHAR(160) NOT NULL
);
CREATE INDEX idx_palavra_chave_trgm ON palavra_chave USING gin (f_norm(termo) gin_trgm_ops);

CREATE TABLE procedimento_versao (
    id          BIGSERIAL PRIMARY KEY,
    procedimento_id BIGINT   NOT NULL REFERENCES procedimento(id) ON DELETE CASCADE,
    numero      INT          NOT NULL DEFAULT 1,
    nivel_ensino VARCHAR(20) CHECK (nivel_ensino IN ('TECNICO','GRADUACAO','POS_GRADUACAO')), -- NULL = todos
    curso_id    BIGINT       REFERENCES curso(id),                                            -- NULL = todos
    descricao   TEXT         NOT NULL,
    quem_pode_solicitar TEXT NOT NULL,
    quando_solicitar TEXT    NOT NULL,
    onde_solicitar TEXT      NOT NULL,
    setor_responsavel_id BIGINT NOT NULL REFERENCES setor(id),          -- RN02 / RF11
    setor_conteudo_id BIGINT REFERENCES setor(id),                      -- responsável pela informação
    link_formulario VARCHAR(255),
    link_sistema VARCHAR(255),
    vigencia_inicio DATE     NOT NULL,
    vigencia_fim DATE,
    publicado   BOOLEAN      NOT NULL DEFAULT FALSE,
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    revisado_em DATE,
    UNIQUE (procedimento_id, numero)
);
-- RN03: uma única versão publicada por procedimento + nível + curso (vigência aberta)
CREATE UNIQUE INDEX uq_proc_versao_ativa
    ON procedimento_versao (procedimento_id, COALESCE(nivel_ensino,'*'), COALESCE(curso_id,0))
    WHERE publicado AND vigencia_fim IS NULL;

CREATE TABLE etapa_procedimento (
    id          BIGSERIAL PRIMARY KEY,
    procedimento_versao_id BIGINT NOT NULL REFERENCES procedimento_versao(id) ON DELETE CASCADE,
    ordem       SMALLINT NOT NULL,
    descricao   TEXT     NOT NULL,
    setor_id    BIGINT   REFERENCES setor(id),                         -- RN08
    UNIQUE (procedimento_versao_id, ordem)
);

CREATE TABLE documento_necessario (
    id          BIGSERIAL PRIMARY KEY,
    procedimento_versao_id BIGINT NOT NULL REFERENCES procedimento_versao(id) ON DELETE CASCADE,
    nome        VARCHAR(200) NOT NULL,
    descricao   VARCHAR(400),
    obrigatorio BOOLEAN NOT NULL DEFAULT TRUE,
    link_modelo VARCHAR(255)
);

CREATE TABLE fundamentacao (
    id          BIGSERIAL PRIMARY KEY,
    procedimento_versao_id BIGINT NOT NULL REFERENCES procedimento_versao(id) ON DELETE CASCADE,
    documento   VARCHAR(200) NOT NULL,                                  -- RN05
    artigo      VARCHAR(40),
    paragrafo   VARCHAR(40),
    inciso      VARCHAR(40),
    descricao   VARCHAR(400),
    url         VARCHAR(255)
);

-- Procedimento x eventos do calendário (RF50, RN04)
CREATE TABLE procedimento_evento (
    procedimento_versao_id BIGINT NOT NULL REFERENCES procedimento_versao(id) ON DELETE CASCADE,
    evento_id   BIGINT NOT NULL REFERENCES evento_calendario(id) ON DELETE CASCADE,
    PRIMARY KEY (procedimento_versao_id, evento_id)
);

-- ---------------------------------------------------------------------
-- Colaboração do estudante (RF58-RF59)
-- ---------------------------------------------------------------------
CREATE TABLE sinalizacao (
    id          BIGSERIAL PRIMARY KEY,
    entidade    VARCHAR(40)  NOT NULL,             -- PROCEDIMENTO, SETOR, LOCAL, HORARIO, BUSCA
    registro_id BIGINT,
    setor_id    BIGINT       REFERENCES setor(id),  -- setor que deve tratar
    mensagem    VARCHAR(1000) NOT NULL,
    contato     VARCHAR(160),
    status      VARCHAR(20)  NOT NULL DEFAULT 'ABERTA' CHECK (status IN ('ABERTA','EM_ANALISE','RESOLVIDA','DESCARTADA')),
    criado_em   TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Estatísticas de pesquisa (RF39 do documento de projeto)
CREATE TABLE pesquisa_log (
    id          BIGSERIAL PRIMARY KEY,
    termo       VARCHAR(200) NOT NULL,
    resultados  INT          NOT NULL,
    criado_em   TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- Auditoria (RF56-RF57, RN19)
-- ---------------------------------------------------------------------
CREATE TABLE auditoria (
    id          BIGSERIAL PRIMARY KEY,
    usuario_id  BIGINT      REFERENCES usuario(id),
    entidade    VARCHAR(60) NOT NULL,
    registro_id BIGINT,
    operacao    VARCHAR(20) NOT NULL CHECK (operacao IN ('CRIAR','ALTERAR','EXCLUIR','IMPORTAR','PUBLICAR','RESTAURAR','LOGIN')),
    valor_anterior JSONB,
    valor_novo  JSONB,
    data_hora   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_auditoria_entidade ON auditoria(entidade, registro_id);
CREATE INDEX idx_auditoria_data ON auditoria(data_hora DESC);
