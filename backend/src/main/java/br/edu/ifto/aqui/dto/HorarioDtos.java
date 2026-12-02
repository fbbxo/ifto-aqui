package br.edu.ifto.aqui.dto;

import java.util.List;

public final class HorarioDtos {
    private HorarioDtos() {}

    public record TurmaRef(Long id, String nome, String periodo, String turno) {}

    public record Curso(Long id, String nome, String sigla, String nivelEnsino, String modalidade,
                        List<TurmaRef> turmas) {}

    public record Aula(Long id, int diaSemana, String inicio, String fim, String componente, String componenteCodigo,
                       String professor, MapaDtos.LocalRef local, String turma, Long turmaId, String curso) {}

    public record ProximaAula(Aula aula, String situacao, Integer minutosParaInicio, Integer minutosParaFim,
                              boolean hoje) {}

    public record GradeTurma(TurmaRef turma, Curso curso, Integer versao, List<Aula> aulas) {}

    /** Disciplina escolhida pelo estudante: componente curricular cursado em uma turma. */
    public record DisciplinaPessoal(Long turmaId, String componenteCodigo, String componente, String turma,
                                    String curso, String turno, int aulasPorSemana, int minutosPorSemana,
                                    boolean encontrada) {}

    /** Duas aulas da grade pessoal no mesmo horário. */
    public record Choque(Long aulaA, Long aulaB, int diaSemana, String descricao) {}

    /** Grade montada pelo próprio estudante, com disciplinas de turmas, períodos e turnos diferentes. */
    public record GradePessoal(Long cursoId, String curso, List<Aula> aulas, List<DisciplinaPessoal> disciplinas, ProximaAula proxima,
                               List<Choque> choques, int minutosPorSemana) {}
}
