package br.edu.ifto.aqui.dto;

import java.util.List;

public final class ImportacaoDtos {
    private ImportacaoDtos() {}

    /** Linha normalizada da planilha. */
    public record Linha(int linha, String turma, Integer diaSemana, String inicio, String fim, String componente,
                        String professor, String local, Long turmaId, Long componenteId, Long professorId,
                        Long localId, String localNome) {}

    public record Problema(int linha, String nivel, String tipo, String mensagem) {}

    public record Diferenca(String tipo, String turma, int diaSemana, String inicio, String antes, String depois,
                            List<String> campos) {}

    public record Resumo(int total, int semAlteracao, int novos, int modificados, int removidos,
                         int horariosAlterados, int salasAlteradas, int professoresAlterados,
                         int novosComponentes, int novosProfessores, int erros, int alertas, int conflitos) {}

    public record Previa(Long importacaoId, Long cursoId, String curso, String arquivo, String status,
                         boolean podePublicar, Resumo resumo, List<Problema> problemas,
                         List<Diferenca> diferencas, List<Linha> linhas) {}
}
