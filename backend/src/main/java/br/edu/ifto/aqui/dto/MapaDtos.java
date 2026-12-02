package br.edu.ifto.aqui.dto;

import java.util.List;

public final class MapaDtos {
    private MapaDtos() {}

    public record LocalRef(Long id, String codigo, String nome, String tipo, String bloco, int andar, String sala) {}

    public record Local(Long id, String codigo, String nome, String tipo, String bloco, int andar, String sala,
                        String descricao, double x, double y, List<List<Double>> geometria, boolean acessivel,
                        List<String> aliases) {}

    public record Caminho(double x1, double y1, double x2, double y2, String tipo, boolean acessivel) {}

    public record Mapa(double largura, double altura, List<Local> locais, List<Caminho> caminhos) {}

    public record AulaNoLocal(String componente, String local, String turma, String curso, String professor, int diaSemana,
                              String inicio, String fim) {}

    public record LocalDetalhe(Local local, List<SetorDtos.Resumo> setores, List<AulaNoLocal> aulasHoje,
                               String blocoNome) {}

    public record Ponto(double x, double y, int andar) {}

    public record Passo(String descricao, String tipo, double distancia) {}

    public record Rota(LocalRef origem, LocalRef destino, boolean acessivel, double distancia, int tempoMinutos,
                       List<Ponto> pontos, List<Passo> passos, boolean possuiTrechoNaoAcessivel) {}
}
