package br.edu.ifto.aqui.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

public final class AdminDtos {
    private AdminDtos() {}

    public record Eu(Long id, String nome, String email, String perfil, List<HorarioDtos.Curso> cursos,
                     List<SetorDtos.Ref> setores) {}

    public record NovaSinalizacao(@NotBlank @Size(max = 40) String entidade, Long registroId,
                                  @NotBlank @Size(min = 5, max = 1000) String mensagem,
                                  @Size(max = 160) String contato) {}

    public record SinalizacaoDto(Long id, String entidade, Long registroId, String referencia, SetorDtos.Ref setor,
                                 String mensagem, String contato, String status, OffsetDateTime criadoEm) {}

    public record AlterarStatus(@NotBlank String status) {}

    public record AuditoriaDto(Long id, String usuario, String entidade, Long registroId, String operacao,
                               String valorAnterior, String valorNovo, OffsetDateTime dataHora) {}

    public record VersaoDto(Long id, int numero, LocalDate vigenciaInicio, LocalDate vigenciaFim, boolean ativa,
                            long aulas, Long importacaoId, String arquivo, OffsetDateTime criadoEm) {}

    public record ImportacaoResumoDto(Long id, String curso, String usuario, String arquivo, String status,
                                      int registros, OffsetDateTime data) {}

    public record TermoContagem(String termo, long total) {}

    public record Estatisticas(long pesquisas, long pesquisasSemResultado, List<TermoContagem> termosMaisBuscados,
                               List<TermoContagem> buscasSemResultado, List<TermoContagem> procedimentosMaisAcessados,
                               long sinalizacoesAbertas) {}
}
