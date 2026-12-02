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
}
