-- =====================================================================
-- Conta do estudante (login com Google, e-mail @estudante.ifto.edu.br)
-- Guarda somente o necessário (LGPD): identificação do Google, nome, e-mail
-- e as configurações que o próprio estudante fez no app.
-- =====================================================================
CREATE TABLE estudante (
    id              BIGSERIAL PRIMARY KEY,
    google_sub      VARCHAR(64)  NOT NULL UNIQUE,     -- identificador estável da conta Google
    email           VARCHAR(160) NOT NULL UNIQUE,
    nome            VARCHAR(160) NOT NULL,
    foto_url        VARCHAR(500),
    criado_em       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    ultimo_acesso   TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Preferências (uma linha por estudante)
CREATE TABLE estudante_preferencias (
    estudante_id    BIGINT PRIMARY KEY REFERENCES estudante(id) ON DELETE CASCADE,
    curso_id        BIGINT REFERENCES curso(id) ON DELETE SET NULL,
    turma_id        BIGINT REFERENCES turma(id) ON DELETE SET NULL,
    rota_acessivel  BOOLEAN     NOT NULL DEFAULT FALSE,
    origem_padrao   VARCHAR(40) NOT NULL DEFAULT 'ENTRADA_PRINCIPAL',
    atualizado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Minha grade: disciplinas (turma + componente) que o estudante cursa, de um único curso
CREATE TABLE estudante_disciplina (
    estudante_id      BIGINT      NOT NULL REFERENCES estudante(id) ON DELETE CASCADE,
    turma_id          BIGINT      NOT NULL REFERENCES turma(id) ON DELETE CASCADE,
    componente_codigo VARCHAR(30) NOT NULL,
    componente        VARCHAR(160) NOT NULL,
    PRIMARY KEY (estudante_id, turma_id, componente_codigo)
);

-- Favoritos (procedimentos, locais, setores)
CREATE TABLE estudante_favorito (
    estudante_id    BIGINT       NOT NULL REFERENCES estudante(id) ON DELETE CASCADE,
    tipo            VARCHAR(20)  NOT NULL CHECK (tipo IN ('procedimento','local','setor','aula')),
    chave           VARCHAR(120) NOT NULL,
    titulo          VARCHAR(200) NOT NULL,
    subtitulo       VARCHAR(300),
    link            VARCHAR(300) NOT NULL CHECK (link LIKE '/%'),
    ordem           INT          NOT NULL DEFAULT 0,
    PRIMARY KEY (estudante_id, tipo, chave)
);
