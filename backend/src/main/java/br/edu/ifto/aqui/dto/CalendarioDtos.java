package br.edu.ifto.aqui.dto;

import java.time.LocalDate;
import java.util.List;

public final class CalendarioDtos {
    private CalendarioDtos() {}

    public record Evento(Long id, String titulo, String descricao, LocalDate inicio, LocalDate fim,
                         String nivelEnsino, String status, Long diasParaInicio, Long diasParaFim,
                         List<ProcedimentoDtos.Resumo> procedimentos) {}
}
