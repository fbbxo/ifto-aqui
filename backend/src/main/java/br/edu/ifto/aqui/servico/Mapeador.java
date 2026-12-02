package br.edu.ifto.aqui.servico;

import br.edu.ifto.aqui.comum.Relogio;
import br.edu.ifto.aqui.dominio.*;
import br.edu.ifto.aqui.dto.MapaDtos;
import br.edu.ifto.aqui.dto.ProcedimentoDtos;
import br.edu.ifto.aqui.dto.SetorDtos;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;

/** Conversões entidade -> DTO compartilhadas entre os serviços. */
@Component
public class Mapeador {
    private static final String[] DIAS = {"", "seg", "ter", "qua", "qui", "sex", "sáb", "dom"};
    private static final DateTimeFormatter HM = DateTimeFormatter.ofPattern("HH:mm");
    private final Relogio relogio;

    public Mapeador(Relogio relogio) { this.relogio = relogio; }

    public MapaDtos.LocalRef localRef(Local l) {
        if (l == null) return null;
        return new MapaDtos.LocalRef(l.getId(), l.getCodigo(), l.getNome(), l.getTipo(), l.getBloco(),
                l.getAndar() == null ? 0 : l.getAndar(), l.getSala());
    }

    public MapaDtos.Local local(Local l) {
        return new MapaDtos.Local(l.getId(), l.getCodigo(), l.getNome(), l.getTipo(), l.getBloco(),
                l.getAndar() == null ? 0 : l.getAndar(), l.getSala(), l.getDescricao(),
                l.getX().doubleValue(), l.getY().doubleValue(), l.getGeometria(), l.isAcessivel(),
                List.copyOf(l.getAliases()));
    }

    public SetorDtos.Ref setorRef(Setor s) {
        return s == null ? null : new SetorDtos.Ref(s.getId(), s.getSigla(), s.getNome());
    }

    public List<SetorDtos.Horario> horarios(Setor s) {
        return s.getHorarios().stream()
                .map(h -> new SetorDtos.Horario(h.getDiaSemana(), h.getInicio(), h.getFim())).toList();
    }

    public SetorDtos.Resumo setorResumo(Setor s) {
        var sit = situacao(s);
        return new SetorDtos.Resumo(s.getId(), s.getSigla(), s.getNome(), s.getDescricao(), s.getEmail(),
                s.getTelefone(), localRef(s.getLocal()), sit.aberto, sit.texto, horarios(s));
    }

    public ProcedimentoDtos.Resumo procedimentoResumo(Procedimento p, Float relevancia) {
        var niveis = p.getVersoes().stream().filter(ProcedimentoVersao::isPublicado)
                .map(v -> v.getNivelEnsino() == null ? "TODOS" : v.getNivelEnsino())
                .distinct().sorted().toList();
        return new ProcedimentoDtos.Resumo(p.getId(), p.getSlug(), p.getNome(), p.getDescricaoResumida(),
                p.getCategoria(), p.getIcone(), niveis, relevancia);
    }

    record Situacao(boolean aberto, String texto) {}

    /** "A Secretaria está atendendo agora?" */
    Situacao situacao(Setor s) {
        LocalDateTime agora = relogio.agora();
        int dia = agora.getDayOfWeek().getValue();
        var hora = agora.toLocalTime();
        var hoje = s.getHorarios().stream().filter(h -> h.getDiaSemana() == dia)
                .sorted(Comparator.comparing(HorarioAtendimento::getInicio)).toList();
        for (var h : hoje) {
            if (!hora.isBefore(h.getInicio()) && hora.isBefore(h.getFim()))
                return new Situacao(true, "Aberto agora · fecha às " + HM.format(h.getFim()));
        }
        for (var h : hoje) {
            if (hora.isBefore(h.getInicio()))
                return new Situacao(false, "Fechado · abre hoje às " + HM.format(h.getInicio()));
        }
        for (int i = 1; i <= 7; i++) {
            int d = (dia - 1 + i) % 7 + 1;
            var prox = s.getHorarios().stream().filter(h -> h.getDiaSemana() == d)
                    .min(Comparator.comparing(HorarioAtendimento::getInicio));
            if (prox.isPresent())
                return new Situacao(false, "Fechado · abre " + (i == 1 ? "amanhã" : DIAS[d]) + " às "
                        + HM.format(prox.get().getInicio()));
        }
        return new Situacao(false, "Sem horário cadastrado");
    }

    public static String hm(java.time.LocalTime t) { return t == null ? null : HM.format(t); }

    public static boolean igual(Object a, Object b) { return Objects.equals(a, b); }
}
