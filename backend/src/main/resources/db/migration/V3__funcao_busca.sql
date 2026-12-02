-- Busca de procedimentos em linguagem cotidiana (RF01, RF02, RF03)
-- Combina similaridade de trigramas (tolerante a erros de digitação) sobre nome
-- e palavras-chave com ranking de texto completo em português (stemming).
CREATE OR REPLACE FUNCTION buscar_procedimentos(texto text, limite int DEFAULT 10)
RETURNS TABLE (procedimento_id bigint, score real)
LANGUAGE sql STABLE AS
$$
WITH q AS (
    SELECT f_norm(texto) AS t,
           to_tsquery('portuguese', COALESCE(
               (SELECT string_agg(w, ' | ')
                  FROM unnest(regexp_split_to_array(f_norm(texto), '[^a-z0-9]+')) AS w
                 WHERE length(w) > 2), 'xxxx')) AS ts
)
SELECT p.id, s.score::real
  FROM procedimento p
 CROSS JOIN q
 CROSS JOIN LATERAL (
     SELECT GREATEST(
              word_similarity(q.t, f_norm(p.nome)),
              COALESCE((SELECT max(GREATEST(similarity(q.t, f_norm(k.termo)),
                                            word_similarity(f_norm(k.termo), q.t) * 0.9))
                          FROM palavra_chave k WHERE k.procedimento_id = p.id), 0)
            )
            + 0.5 * ts_rank(
                to_tsvector('portuguese', f_norm(p.nome || ' ' || p.descricao_resumida || ' ' ||
                    COALESCE((SELECT string_agg(termo, ' ') FROM palavra_chave k WHERE k.procedimento_id = p.id), ''))),
                q.ts) AS score
 ) s
 WHERE p.ativo AND s.score > 0.34
 ORDER BY s.score DESC
 LIMIT limite
$$;

-- Busca de locais por nome, código ou nome alternativo (RF41, RN25)
CREATE OR REPLACE FUNCTION buscar_locais(texto text, limite int DEFAULT 10)
RETURNS TABLE (local_id bigint, score real)
LANGUAGE sql STABLE AS
$$
SELECT l.id, GREATEST(
         word_similarity(f_norm(texto), f_norm(l.nome)),
         similarity(f_norm(texto), f_norm(l.codigo)),
         COALESCE((SELECT max(word_similarity(f_norm(texto), f_norm(a.termo))) FROM local_alias a WHERE a.local_id = l.id), 0),
         CASE WHEN f_norm(l.nome) LIKE '%' || f_norm(texto) || '%' THEN 1 ELSE 0 END
       )::real AS score
  FROM local l
 WHERE l.ativo
   AND GREATEST(
         word_similarity(f_norm(texto), f_norm(l.nome)),
         COALESCE((SELECT max(word_similarity(f_norm(texto), f_norm(a.termo))) FROM local_alias a WHERE a.local_id = l.id), 0),
         CASE WHEN f_norm(l.nome) LIKE '%' || f_norm(texto) || '%' THEN 1 ELSE 0 END) > 0.45
 ORDER BY score DESC, l.nome
 LIMIT limite
$$;
