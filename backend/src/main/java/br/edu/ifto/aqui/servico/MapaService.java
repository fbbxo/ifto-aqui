package br.edu.ifto.aqui.servico;

import br.edu.ifto.aqui.comum.NaoEncontradoException;
import br.edu.ifto.aqui.comum.Relogio;
import br.edu.ifto.aqui.dto.MapaDtos.*;
import br.edu.ifto.aqui.repositorio.HorarioAulaRepository;
import br.edu.ifto.aqui.repositorio.LocalRepository;
import br.edu.ifto.aqui.repositorio.SetorRepository;
import br.edu.ifto.aqui.repositorio.TrechoRotaRepository;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
public class MapaService {
    /** Extensão do plano do campus, em metros. */
    public static final double LARGURA = 600, ALTURA = 450;
    private static final Set<String> INTERNOS = Set.of("CORREDOR", "ESCADA", "ELEVADOR");

    private final LocalRepository locais;
    private final TrechoRotaRepository trechos;
    private final SetorRepository setores;
    private final HorarioAulaRepository aulas;
    private final JdbcClient jdbc;
    private final Mapeador map;
    private final Relogio relogio;

    public MapaService(LocalRepository locais, TrechoRotaRepository trechos, SetorRepository setores,
                       HorarioAulaRepository aulas, JdbcClient jdbc, Mapeador map, Relogio relogio) {
        this.locais = locais; this.trechos = trechos; this.setores = setores; this.aulas = aulas;
        this.jdbc = jdbc; this.map = map; this.relogio = relogio;
    }

    /** RF39 - dados para desenhar o mapa interativo. */
    @Transactional(readOnly = true)
    public Mapa mapa() {
        var ls = locais.findByAtivoTrueOrderByNome().stream().map(map::local).toList();
        var cs = trechos.findAllComNos().stream()
                .filter(t -> !INTERNOS.contains(t.getTipo()))
                .map(t -> new Caminho(t.getOrigem().getX().doubleValue(), t.getOrigem().getY().doubleValue(),
                        t.getDestino().getX().doubleValue(), t.getDestino().getY().doubleValue(), t.getTipo(), t.isAcessivel()))
                .toList();
        return new Mapa(LARGURA, ALTURA, ls, cs);
    }

    /** RF41 - busca por nome, código ou nome alternativo (RN25). */
    @Transactional(readOnly = true)
    public List<Local> buscar(String q, String tipo) {
        List<br.edu.ifto.aqui.dominio.Local> base;
        if (q == null || q.isBlank()) {
            base = locais.findByAtivoTrueOrderByNome();
        } else {
            List<Long> ids = jdbc.sql("SELECT local_id FROM buscar_locais(:q, 20)").param("q", q.trim())
                    .query(Long.class).list();
            var porId = new HashMap<Long, br.edu.ifto.aqui.dominio.Local>();
            locais.findAllById(ids).forEach(l -> porId.put(l.getId(), l));
            base = ids.stream().map(porId::get).filter(Objects::nonNull).toList();
        }
        return base.stream()
                .filter(l -> tipo == null || tipo.isBlank() || Arrays.asList(tipo.split(",")).contains(l.getTipo()))
                .map(map::local).toList();
    }

    /** RF42 - detalhes do local selecionado. */
    @Transactional(readOnly = true)
    public LocalDetalhe detalhe(String codigo) {
        var l = locais.findByCodigo(codigo).orElseThrow(() -> new NaoEncontradoException("Local não encontrado: " + codigo));
        var ids = new ArrayList<Long>();
        ids.add(l.getId());
        String blocoNome = null;
        if ("BLOCO".equals(l.getTipo()) || l.getGeometria() != null) {
            // setores e salas contidos no bloco
            locais.findByAtivoTrueOrderByNome().stream()
                    .filter(x -> l.getBloco() != null && l.getBloco().equals(x.getBloco()) && !x.getId().equals(l.getId()))
                    .forEach(x -> ids.add(x.getId()));
        } else if (l.getBloco() != null) {
            blocoNome = locais.findByCodigo("BLOCO_" + l.getBloco()).map(x -> x.getNome()).orElse("Bloco " + l.getBloco());
        }
        var sets = setores.findByLocalIdIn(ids).stream().map(map::setorResumo).toList();
        int hoje = relogio.hoje().getDayOfWeek().getValue();
        var aulasHoje = aulas.findAtivasNosLocais(ids).stream()
                .filter(a -> a.getDiaSemana() == hoje)
                .map(a -> new AulaNoLocal(a.getComponente().getNome(), a.getLocal().getNome(), a.getTurma().getNome(), a.getTurma().getCurso().getSigla(),
                        a.getProfessor().getNome(), a.getDiaSemana(), Mapeador.hm(a.getInicio()), Mapeador.hm(a.getFim())))
                .toList();
        return new LocalDetalhe(map.local(l), sets, aulasHoje, blocoNome);
    }
}
