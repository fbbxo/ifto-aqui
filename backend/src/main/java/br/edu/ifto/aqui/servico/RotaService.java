package br.edu.ifto.aqui.servico;

import br.edu.ifto.aqui.comum.NaoEncontradoException;
import br.edu.ifto.aqui.comum.RegraNegocioException;
import br.edu.ifto.aqui.dominio.Local;
import br.edu.ifto.aqui.dominio.NoRota;
import br.edu.ifto.aqui.dominio.TrechoRota;
import br.edu.ifto.aqui.dto.MapaDtos.*;
import br.edu.ifto.aqui.repositorio.LocalRepository;
import br.edu.ifto.aqui.repositorio.NoRotaRepository;
import br.edu.ifto.aqui.repositorio.TrechoRotaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * Cálculo de rotas no grafo de navegação do campus (RF43-RF47) com Dijkstra.
 * Nós: entradas, cruzamentos, portas, escadas, elevadores e salas. Arestas: trechos caminháveis.
 */
@Service
public class RotaService {
    private static final double VELOCIDADE_M_POR_MIN = 72; // ~1,2 m/s
    private static final List<String> PRIORIDADE = List.of("DESTINO", "PORTA", "ENTRADA", "CRUZAMENTO", "CAMINHO");

    private final NoRotaRepository nos;
    private final TrechoRotaRepository trechos;
    private final LocalRepository locais;
    private final Mapeador map;

    public RotaService(NoRotaRepository nos, TrechoRotaRepository trechos, LocalRepository locais, Mapeador map) {
        this.nos = nos; this.trechos = trechos; this.locais = locais; this.map = map;
    }

    private record Aresta(NoRota para, double custo, TrechoRota trecho) {}

    @Transactional(readOnly = true)
    public Rota calcular(String origemCodigo, String destinoCodigo, boolean acessivel) {
        Local origem = locais.findByCodigo(origemCodigo).orElseThrow(() -> new NaoEncontradoException("Origem não encontrada."));
        Local destino = locais.findByCodigo(destinoCodigo).orElseThrow(() -> new NaoEncontradoException("Destino não encontrado."));

        List<NoRota> todos = nos.findAllComLocal();
        Map<Long, List<Aresta>> grafo = new HashMap<>();
        for (TrechoRota t : trechos.findAllComNos()) {
            if (acessivel && !t.isAcessivel()) continue;
            double custo = t.getDistancia() != null ? t.getDistancia().doubleValue() : dist(t.getOrigem(), t.getDestino());
            // penaliza levemente gramado para preferir calçadas quando a diferença for pequena
            if ("GRAMADO".equals(t.getTipo())) custo *= 1.15;
            grafo.computeIfAbsent(t.getOrigem().getId(), k -> new ArrayList<>()).add(new Aresta(t.getDestino(), custo, t));
            if (t.isBidirecional())
                grafo.computeIfAbsent(t.getDestino().getId(), k -> new ArrayList<>()).add(new Aresta(t.getOrigem(), custo, t));
        }

        NoRota a = noDoLocal(origem, todos), b = noDoLocal(destino, todos);
        Map<Long, Double> d = new HashMap<>();
        Map<Long, Aresta> anterior = new HashMap<>();
        Map<Long, NoRota> porId = new HashMap<>();
        todos.forEach(n -> porId.put(n.getId(), n));
        PriorityQueue<long[]> fila = new PriorityQueue<>(Comparator.comparingDouble(x -> Double.longBitsToDouble(x[1])));
        d.put(a.getId(), 0.0);
        fila.add(new long[]{a.getId(), Double.doubleToLongBits(0)});
        Map<Long, NoRota> origemDaAresta = new HashMap<>();
        while (!fila.isEmpty()) {
            long[] cur = fila.poll();
            long u = cur[0];
            double du = Double.longBitsToDouble(cur[1]);
            if (du > d.getOrDefault(u, Double.MAX_VALUE)) continue;
            if (u == b.getId()) break;
            for (Aresta ar : grafo.getOrDefault(u, List.of())) {
                double nd = du + ar.custo();
                long v = ar.para().getId();
                if (nd < d.getOrDefault(v, Double.MAX_VALUE)) {
                    d.put(v, nd);
                    anterior.put(v, ar);
                    origemDaAresta.put(v, porId.get(u));
                    fila.add(new long[]{v, Double.doubleToLongBits(nd)});
                }
            }
        }
        if (!d.containsKey(b.getId()))
            throw new RegraNegocioException(acessivel
                    ? "Não há rota acessível cadastrada entre esses locais."
                    : "Não foi possível calcular uma rota entre esses locais.");

        // reconstrói caminho
        LinkedList<NoRota> caminho = new LinkedList<>();
        LinkedList<TrechoRota> usados = new LinkedList<>();
        long cur = b.getId();
        caminho.addFirst(porId.get(cur));
        while (cur != a.getId()) {
            usados.addFirst(anterior.get(cur).trecho());
            NoRota prev = origemDaAresta.get(cur);
            caminho.addFirst(prev);
            cur = prev.getId();
        }

        double total = 0;
        boolean naoAcessivel = false;
        List<Passo> passos = new ArrayList<>();
        passos.add(new Passo("Saia de " + origem.getNome(), "INICIO", 0));
        double acumulado = 0;
        String ultimoNome = null;
        for (int i = 0; i < usados.size(); i++) {
            TrechoRota t = usados.get(i);
            NoRota de = caminho.get(i), para = caminho.get(i + 1);
            double m = t.getDistancia() != null ? t.getDistancia().doubleValue() : dist(de, para);
            total += m; acumulado += m;
            if (!t.isAcessivel()) naoAcessivel = true;
            String desc = null, tipo = t.getTipo();
            switch (t.getTipo()) {
                case "ESCADA" -> desc = (para.getAndar() > de.getAndar() ? "Suba a escada até o " : "Desça a escada até o ")
                        + pavimento(para.getAndar());
                case "ELEVADOR" -> desc = "Use o elevador até o " + pavimento(para.getAndar());
                case "GRAMADO" -> desc = "Atravesse pelo gramado (atalho)";
                default -> {
                    boolean ultimo = i == usados.size() - 1;
                    if (!ultimo && para.getNome() != null && !para.getNome().equals(ultimoNome) && !"DESTINO".equals(para.getTipo())) {
                        desc = ("PORTA".equals(para.getTipo()) ? "Entre por: " : "Siga até ") + para.getNome().replace("Entrada – ", "");
                        tipo = "PORTA".equals(para.getTipo()) ? "PORTA" : "CAMINHO";
                    }
                }
            }
            if (desc != null) {
                passos.add(new Passo(desc, tipo, Math.round(acumulado)));
                acumulado = 0;
                ultimoNome = para.getNome();
            }
        }
        passos.add(new Passo("Chegue a " + destino.getNome(), "FIM", Math.round(acumulado)));

        List<Ponto> pontos = caminho.stream()
                .map(n -> new Ponto(n.getX().doubleValue(), n.getY().doubleValue(), n.getAndar())).toList();
        int minutos = (int) Math.max(1, Math.ceil(total / VELOCIDADE_M_POR_MIN));
        return new Rota(map.localRef(origem), map.localRef(destino), acessivel, Math.round(total), minutos,
                pontos, passos, naoAcessivel);
    }

    private static String pavimento(int andar) { return andar == 0 ? "térreo" : andar + "º pavimento"; }

    private NoRota noDoLocal(Local l, List<NoRota> todos) {
        return todos.stream()
                .filter(n -> n.getLocal() != null && n.getLocal().getId().equals(l.getId()))
                .min(Comparator.comparingInt(n -> PRIORIDADE.indexOf(n.getTipo()) < 0 ? 99 : PRIORIDADE.indexOf(n.getTipo())))
                // sem nó associado: usa o nó mais próximo das coordenadas do local
                .orElseGet(() -> todos.stream().min(Comparator.comparingDouble(n ->
                        Math.hypot(n.getX().doubleValue() - l.getX().doubleValue(), n.getY().doubleValue() - l.getY().doubleValue())))
                        .orElseThrow(() -> new RegraNegocioException("Malha de rotas não cadastrada.")));
    }

    private static double dist(NoRota a, NoRota b) {
        return Math.hypot(a.getX().doubleValue() - b.getX().doubleValue(), a.getY().doubleValue() - b.getY().doubleValue());
    }
}
