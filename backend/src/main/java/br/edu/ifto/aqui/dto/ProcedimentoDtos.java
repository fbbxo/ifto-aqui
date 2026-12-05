package br.edu.ifto.aqui.dto;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

public final class ProcedimentoDtos {
    private ProcedimentoDtos() {}

    public record Resumo(Long id, String slug, String nome, String descricaoResumida, String categoria,
                         String icone, List<String> niveis, Float relevancia) {}

    public record ResultadoBusca(String termo, List<Resumo> resultados, List<Categoria> categoriasSugeridas,
                                 List<Resumo> populares) {}

    public record Categoria(String nome, long total) {}

    public record Prazo(String status, String titulo, LocalDate inicio, LocalDate fim, Long diasRestantes) {}

    public record Etapa(int ordem, String descricao, SetorDtos.Ref setor) {}

    public record Documento(String nome, String descricao, boolean obrigatorio, String linkModelo) {}

    public record Fundamento(String documento, String artigo, String paragrafo, String inciso,
                             String descricao, String url) {}

    public record Detalhe(Long id, String slug, String nome, String descricaoResumida, String categoria, String icone,
                          List<String> palavrasChave,
                          Long versaoId, int versao, String nivelEnsino, List<String> niveisDisponiveis,
                          String descricao, String quemPodeSolicitar, String quandoSolicitar, String ondeSolicitar,
                          Prazo prazo, List<Documento> documentos, List<Etapa> etapas,
                          SetorDtos.Resumo setorResponsavel, SetorDtos.Ref responsavelConteudo,
                          List<Fundamento> fundamentacao, String linkFormulario, String linkSistema,
                          LocalDate vigenciaInicio, LocalDate vigenciaFim,
                          OffsetDateTime atualizadoEm, LocalDate revisadoEm,
                          String quemAnalisa, String oQueAconteceDepois, String prazoResposta,
                          List<String> observacoes) {}
}
