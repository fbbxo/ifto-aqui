package br.edu.ifto.aqui.dto;

import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;

public final class SetorDtos {
    private SetorDtos() {}

    public record Ref(Long id, String sigla, String nome) {}

    public record Horario(int diaSemana, LocalTime inicio, LocalTime fim) {}

    public record Servidor(String nome, String funcao, String email) {}

    public record Servico(String nome, String descricao) {}

    public record Resumo(Long id, String sigla, String nome, String descricao, String email, String telefone,
                         MapaDtos.LocalRef local, boolean atendendoAgora, String situacaoAtendimento,
                         List<Horario> horarios) {}

    public record Detalhe(Long id, String sigla, String nome, String descricao, String email, String telefone,
                          String pagina, MapaDtos.LocalRef local, boolean atendendoAgora, String situacaoAtendimento,
                          List<Horario> horarios, List<Servidor> servidores, List<Servico> servicos,
                          List<ProcedimentoDtos.Resumo> procedimentos, OffsetDateTime atualizadoEm) {}

    public record Atualizacao(String descricao, String email, String telefone, String pagina,
                              List<Horario> horarios) {}
}
