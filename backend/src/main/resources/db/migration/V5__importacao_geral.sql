-- Importação geral de horários (todos os cursos em um arquivo), feita pelo administrador.
-- curso_id NULL identifica uma importação geral; cada curso afetado recebe sua própria versão.
ALTER TABLE importacao_horario ALTER COLUMN curso_id DROP NOT NULL;
