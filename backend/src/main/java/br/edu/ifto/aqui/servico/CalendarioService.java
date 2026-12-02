package br.edu.ifto.aqui.servico;

import br.edu.ifto.aqui.comum.Relogio;
import br.edu.ifto.aqui.dominio.EventoCalendario;
import br.edu.ifto.aqui.dto.CalendarioDtos.Evento;
import br.edu.ifto.aqui.dto.ProcedimentoDtos;
import br.edu.ifto.aqui.repositorio.EventoCalendarioRepository;
import br.edu.ifto.aqui.repositorio.ProcedimentoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class CalendarioService {
    private final EventoCalendarioRepository eventos;
    private final ProcedimentoRepository procedimentos;
    private final Mapeador map;
    private final Relogio relogio;

    public CalendarioService(EventoCalendarioRepository eventos, ProcedimentoRepository procedimentos, Mapeador map, Relogio relogio) {
        this.eventos = eventos; this.procedimentos = procedimentos; this.map = map; this.relogio = relogio;
    }

    /** RF49-RF51 - eventos no intervalo, com situação e procedimentos vinculados. */
    @Transactional(readOnly = true)
    public List<Evento> listar(LocalDate de, LocalDate ate) {
        LocalDate hoje = relogio.hoje();
        LocalDate ini = de != null ? de : hoje.minusDays(30);
        LocalDate fim = ate != null ? ate : hoje.plusDays(120);
        Map<Long, List<ProcedimentoDtos.Resumo>> vinculos = new HashMap<>();
        procedimentos.findByAtivoTrueOrderByNome().forEach(p -> p.getVersoes().stream()
                .filter(v -> v.isPublicado())
                .flatMap(v -> v.getEventos().stream())
                .map(EventoCalendario::getId).distinct()
                .forEach(id -> vinculos.computeIfAbsent(id, k -> new ArrayList<>()).add(map.procedimentoResumo(p, null))));
        return eventos.findByDataFimGreaterThanEqualAndDataInicioLessThanEqualOrderByDataInicio(ini, fim).stream()
                .map(e -> {
                    String status = hoje.isBefore(e.getDataInicio()) ? "PROXIMO" : hoje.isAfter(e.getDataFim()) ? "ENCERRADO" : "ABERTO";
                    return new Evento(e.getId(), e.getTitulo(), e.getDescricao(), e.getDataInicio(), e.getDataFim(),
                            e.getNivelEnsino(), status, ChronoUnit.DAYS.between(hoje, e.getDataInicio()),
                            ChronoUnit.DAYS.between(hoje, e.getDataFim()), vinculos.getOrDefault(e.getId(), List.of()));
                }).toList();
    }

    /** Avisos: prazos abertos e eventos dos próximos 45 dias. */
    @Transactional(readOnly = true)
    public List<Evento> avisos() {
        LocalDate hoje = relogio.hoje();
        return listar(hoje, hoje.plusDays(45)).stream().filter(e -> !"ENCERRADO".equals(e.status()))
                .sorted(Comparator.comparing((Evento e) -> !"ABERTO".equals(e.status())).thenComparing(Evento::fim))
                .toList();
    }
}
