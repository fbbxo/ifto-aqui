-- Turma noturna de TSI (dados ILUSTRATIVOS), para demonstrar estudantes que cursam
-- disciplinas em turnos diferentes (matutino + noturno) dentro do mesmo curso.
INSERT INTO turma (curso_id, nome, ano, semestre, periodo, turno)
VALUES ((SELECT id FROM curso WHERE sigla = 'TSI'), '6º Período', 2026, 2, '6º período', 'NOTURNO');

INSERT INTO componente_curricular (codigo, nome, curso_id) VALUES
('TSI-TCC', 'Trabalho de Conclusão de Curso', (SELECT id FROM curso WHERE sigla = 'TSI')),
('TSI-EMP', 'Empreendedorismo e Inovação', (SELECT id FROM curso WHERE sigla = 'TSI')),
('TSI-NUV', 'Computação em Nuvem', (SELECT id FROM curso WHERE sigla = 'TSI'));

INSERT INTO horario_aula (versao_horario_id, turma_id, componente_id, professor_id, local_id, dia_semana, horario_inicio, horario_fim)
SELECT v.id,
       (SELECT t.id FROM turma t JOIN curso c ON c.id = t.curso_id WHERE c.sigla = 'TSI' AND t.nome = '6º Período'),
       (SELECT id FROM componente_curricular WHERE codigo = x.comp),
       (SELECT id FROM professor WHERE nome = x.prof),
       (SELECT id FROM local WHERE codigo = x.sala),
       x.dia, x.ini::time, x.fim::time
  FROM versao_horario v
  JOIN curso c ON c.id = v.curso_id AND c.sigla = 'TSI' AND v.ativa
 CROSS JOIN (VALUES
   ('TSI-TCC', 'Gislaine Guimarães', 'B05_SALA_501', 1, '19:00', '20:40'),
   ('TSI-NUV', 'Marcelo Rezende',    'B08_LAB_12',   1, '20:50', '22:30'),
   ('TSI-EMP', 'Daniela Cruz',       'B05_SALA_501', 2, '19:00', '20:40'),
   ('TSI-MOB', 'Tatiane Lopes',      'B08_LAB_12',   2, '20:50', '22:30'),
   ('TSI-NUV', 'Marcelo Rezende',    'B08_LAB_12',   3, '19:00', '20:40'),
   ('TSI-SEG', 'Mariana Costa',      'B08_LAB_14',   3, '20:50', '22:30'),
   ('TSI-TCC', 'Gislaine Guimarães', 'B05_SALA_501', 4, '19:00', '20:40'),
   ('TSI-EMP', 'Daniela Cruz',       'B05_SALA_501', 4, '20:50', '22:30')
 ) AS x(comp, prof, sala, dia, ini, fim);
