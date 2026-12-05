package br.edu.ifto.aqui.servico;

import br.edu.ifto.aqui.comum.NaoEncontradoException;
import br.edu.ifto.aqui.comum.Relogio;
import br.edu.ifto.aqui.dominio.EventoCalendario;
import br.edu.ifto.aqui.dominio.Procedimento;
import br.edu.ifto.aqui.dominio.ProcedimentoVersao;
import br.edu.ifto.aqui.dto.ProcedimentoDtos.*;
import br.edu.ifto.aqui.repositorio.ProcedimentoRepository;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ProcedimentoService {
    private final ProcedimentoRepository repo;
    private final JdbcClient jdbc;
    private final Mapeador map;
    private final Relogio relogio;

    public ProcedimentoService(ProcedimentoRepository repo, JdbcClient jdbc, Mapeador map, Relogio relogio) {
        this.repo = repo; this.jdbc = jdbc; this.map = map; this.relogio = relogio;
    }

    /** RF01/RF02 - pesquisa em linguagem cotidiana (função SQL buscar_procedimentos). */
    @Transactional
    public ResultadoBusca buscar(String termo) {
        String t = termo == null ? "" : termo.trim();
        if (t.length() > 200) t = t.substring(0, 200);
        if (t.length() < 2) return new ResultadoBusca(t, List.of(), categorias(), populares());

        record Hit(Long id, Float score) {}
        List<Hit> hits = jdbc.sql("SELECT procedimento_id, score FROM buscar_procedimentos(:q, 10)")
                .param("q", t)
                .query((rs, i) -> new Hit(rs.getLong(1), rs.getFloat(2))).list();
        Map<Long, Procedimento> porId = repo.findAllById(hits.stream().map(Hit::id).toList()).stream()
                .collect(Collectors.toMap(Procedimento::getId, Function.identity()));
        List<Resumo> resultados = hits.stream()
                .sorted(Comparator.comparing(Hit::score).reversed())
                .filter(h -> porId.containsKey(h.id()))
                .map(h -> map.procedimentoResumo(porId.get(h.id()), Math.round(h.score() * 100) / 100f))
                .toList();

        jdbc.sql("INSERT INTO pesquisa_log (termo, resultados) VALUES (:t, :r)")
                .param("t", t.toLowerCase()).param("r", resultados.size()).update();

        // UC01 - fluxo alternativo: nenhum resultado -> sugere categorias
        return new ResultadoBusca(t, resultados, resultados.isEmpty() ? categorias() : List.of(),
                resultados.isEmpty() ? populares() : List.of());
    }

    @Transactional(readOnly = true)
    public List<Resumo> listar(String categoria) {
        return repo.findByAtivoTrueOrderByNome().stream()
                .filter(p -> categoria == null || categoria.isBlank() || p.getCategoria().equalsIgnoreCase(categoria))
                .map(p -> map.procedimentoResumo(p, null)).toList();
    }

    @Transactional(readOnly = true)
    public List<Categoria> categorias() {
        return repo.findByAtivoTrueOrderByNome().stream()
                .collect(Collectors.groupingBy(Procedimento::getCategoria, TreeMap::new, Collectors.counting()))
                .entrySet().stream().map(e -> new Categoria(e.getKey(), e.getValue())).toList();
    }

    @Transactional(readOnly = true)
    public List<Resumo> populares() {
        return repo.findTop6ByAtivoTrueOrderByAcessosDescNomeAsc().stream()
                .map(p -> map.procedimentoResumo(p, null)).toList();
    }

    /** RF04-RF14 - detalhe do procedimento, escolhendo a versão vigente para o nível de ensino. */
    @Transactional
    public Detalhe detalhe(String slug, String nivel) {
        Procedimento p = repo.findBySlugAndAtivoTrue(slug)
                .orElseThrow(() -> new NaoEncontradoException("Procedimento não encontrado: " + slug));
        LocalDate hoje = relogio.hoje();
        List<ProcedimentoVersao> vigentes = p.getVersoes().stream()
                .filter(ProcedimentoVersao::isPublicado)
                .filter(v -> !v.getVigenciaInicio().isAfter(hoje)
                        && (v.getVigenciaFim() == null || !v.getVigenciaFim().isBefore(hoje)))
                .toList();
        if (vigentes.isEmpty()) throw new NaoEncontradoException("Não há versão vigente deste procedimento.");

        ProcedimentoVersao v = vigentes.stream()
                .filter(x -> nivel != null && nivel.equalsIgnoreCase(x.getNivelEnsino())).findFirst()
                .or(() -> vigentes.stream().filter(x -> x.getNivelEnsino() == null).findFirst())
                .orElse(vigentes.get(0));

        repo.registrarAcesso(p.getId());

        List<String> niveis = vigentes.stream()
                .map(x -> x.getNivelEnsino() == null ? "TODOS" : x.getNivelEnsino()).distinct().toList();

        return new Detalhe(p.getId(), p.getSlug(), p.getNome(), p.getDescricaoResumida(), p.getCategoria(),
                p.getIcone(), List.copyOf(p.getPalavrasChave()),
                v.getId(), v.getNumero(), v.getNivelEnsino(), niveis,
                v.getDescricao(), v.getQuemPodeSolicitar(), v.getQuandoSolicitar(), v.getOndeSolicitar(),
                prazo(v.getEventos(), hoje),
                v.getDocumentos().stream().map(d -> new Documento(d.getNome(), d.getDescricao(), d.isObrigatorio(), d.getLinkModelo())).toList(),
                v.getEtapas().stream().map(e -> new Etapa(e.getOrdem(), e.getDescricao(), map.setorRef(e.getSetor()))).toList(),
                map.setorResumo(v.getSetorResponsavel()), map.setorRef(v.getSetorConteudo()),
                v.getFundamentacoes().stream().map(f -> new Fundamento(f.getDocumento(), f.getArtigo(), f.getParagrafo(),
                        f.getInciso(), f.getDescricao(), f.getUrl())).toList(),
                v.getLinkFormulario(), v.getLinkSistema(), v.getVigenciaInicio(), v.getVigenciaFim(),
                v.getAtualizadoEm(), v.getRevisadoEm(), v.getQuemAnalisa(), v.getOQueAconteceDepois(),
                v.getPrazoResposta(), v.getObservacoes() == null ? List.of() : v.getObservacoes());
    }

    /** RF51 - situação do prazo: ABERTO, PROXIMO ou ENCERRADO. */
    static Prazo prazo(List<EventoCalendario> eventos, LocalDate hoje) {
        if (eventos == null || eventos.isEmpty()) return null;
        for (var e : eventos)
            if (!hoje.isBefore(e.getDataInicio()) && !hoje.isAfter(e.getDataFim()))
                return new Prazo("ABERTO", e.getTitulo(), e.getDataInicio(), e.getDataFim(),
                        ChronoUnit.DAYS.between(hoje, e.getDataFim()));
        var futuro = eventos.stream().filter(e -> e.getDataInicio().isAfter(hoje))
                .min(Comparator.comparing(EventoCalendario::getDataInicio));
        if (futuro.isPresent()) {
            var e = futuro.get();
            return new Prazo("PROXIMO", e.getTitulo(), e.getDataInicio(), e.getDataFim(),
                    ChronoUnit.DAYS.between(hoje, e.getDataInicio()));
        }
        var ultimo = eventos.stream().max(Comparator.comparing(EventoCalendario::getDataFim)).get();
        return new Prazo("ENCERRADO", ultimo.getTitulo(), ultimo.getDataInicio(), ultimo.getDataFim(), null);
    }
}
