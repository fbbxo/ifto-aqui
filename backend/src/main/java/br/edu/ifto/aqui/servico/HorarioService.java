package br.edu.ifto.aqui.servico;

import br.edu.ifto.aqui.comum.NaoEncontradoException;
import br.edu.ifto.aqui.comum.Relogio;
import br.edu.ifto.aqui.comum.RegraNegocioException;
import br.edu.ifto.aqui.dominio.HorarioAula;
import br.edu.ifto.aqui.dominio.Turma;
import br.edu.ifto.aqui.dto.HorarioDtos;
import br.edu.ifto.aqui.dto.HorarioDtos.*;
import br.edu.ifto.aqui.repositorio.CursoRepository;
import br.edu.ifto.aqui.repositorio.HorarioAulaRepository;
import br.edu.ifto.aqui.repositorio.TurmaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class HorarioService {
    private final CursoRepository cursos;
    private final TurmaRepository turmas;
    private final HorarioAulaRepository aulas;
    private final Mapeador map;
    private final Relogio relogio;

    public HorarioService(CursoRepository cursos, TurmaRepository turmas, HorarioAulaRepository aulas, Mapeador map, Relogio relogio) {
        this.cursos = cursos; this.turmas = turmas; this.aulas = aulas; this.map = map; this.relogio = relogio;
    }

    @Transactional(readOnly = true)
    public List<HorarioDtos.Curso> cursos() {
        return cursos.findByAtivoTrueOrderByNivelEnsinoDescNome().stream().map(this::curso).toList();
    }

    HorarioDtos.Curso curso(br.edu.ifto.aqui.dominio.Curso c) {
        return new HorarioDtos.Curso(c.getId(), c.getNome(), c.getSigla(), c.getNivelEnsino(), c.getModalidade(),
                c.getTurmas().stream().filter(Turma::isAtivo).map(this::turmaRef).toList());
    }

    TurmaRef turmaRef(Turma t) { return new TurmaRef(t.getId(), t.getNome(), t.getPeriodo(), t.getTurno()); }

    /** UC04 / RF24-RF27 - horário vigente da turma organizado por dia. */
    @Transactional(readOnly = true)
    public GradeTurma grade(Long turmaId) {
        Turma t = turmas.findById(turmaId).orElseThrow(() -> new NaoEncontradoException("Turma não encontrada."));
        var lista = aulas.findAtivasDaTurma(turmaId);
        Integer versao = lista.isEmpty() ? null : lista.get(0).getVersao().getNumero();
        return new GradeTurma(turmaRef(t), curso(t.getCurso()), versao, lista.stream().map(this::aula).toList());
    }

    public Aula aula(HorarioAula a) {
        return new Aula(a.getId(), a.getDiaSemana(), Mapeador.hm(a.getInicio()), Mapeador.hm(a.getFim()),
                a.getComponente().getNome(), a.getComponente().getCodigo(), a.getProfessor().getNome(),
                map.localRef(a.getLocal()), a.getTurma().getNome(), a.getTurma().getId(), a.getTurma().getCurso().getSigla());
    }

    /** RF28/RF29 - próxima aula considerando dia, horário atual e grade vigente. */
    @Transactional(readOnly = true)
    public ProximaAula proxima(Long turmaId) {
        return proxima(aulas.findAtivasDaTurma(turmaId));
    }

    /** Próxima aula em uma lista já ordenada por dia e horário. */
    ProximaAula proxima(List<HorarioAula> lista) {
        if (lista.isEmpty()) return null;
        LocalDateTime agora = relogio.agora();
        int dia = agora.getDayOfWeek().getValue();
        var hora = agora.toLocalTime();
        for (var a : lista) {
            if (a.getDiaSemana() == dia && !hora.isBefore(a.getInicio()) && hora.isBefore(a.getFim()))
                return new ProximaAula(aula(a), "EM_ANDAMENTO", 0,
                        (int) Duration.between(hora, a.getFim()).toMinutes(), true);
        }
        for (var a : lista) {
            if (a.getDiaSemana() == dia && hora.isBefore(a.getInicio()))
                return new ProximaAula(aula(a), "HOJE", (int) Duration.between(hora, a.getInicio()).toMinutes(), null, true);
        }
        for (int i = 1; i <= 7; i++) {
            int d = (dia - 1 + i) % 7 + 1;
            for (var a : lista)
                if (a.getDiaSemana() == d) return new ProximaAula(aula(a), i == 1 ? "AMANHA" : "PROXIMOS_DIAS", null, null, false);
        }
        return null;
    }

    /**
     * Grade pessoal: o estudante escolhe disciplinas (turma + componente) de qualquer curso, período ou turno.
     * As escolhas são guardadas pelo próprio estudante e resolvidas aqui contra a versão vigente do horário,
     * então continuam válidas quando a coordenação publica uma nova versão.
     */
    @Transactional(readOnly = true)
    public GradePessoal gradePessoal(List<String> itens) {
        record Item(Long turmaId, String codigo) {}
        List<Item> escolhidos = new ArrayList<>();
        for (String it : itens) {
            int i = it.indexOf(':');
            if (i <= 0 || i == it.length() - 1) throw new IllegalArgumentException("Disciplina inválida: " + it);
            try {
                escolhidos.add(new Item(Long.parseLong(it.substring(0, i).trim()), it.substring(i + 1).trim()));
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException("Disciplina inválida: " + it);
            }
        }
        escolhidos = escolhidos.stream().distinct().limit(40).toList();
        if (escolhidos.isEmpty()) return new GradePessoal(null, null, List.of(), List.of(), null, List.of(), 0);

        Set<String> chaves = escolhidos.stream().map(e -> e.turmaId() + ":" + e.codigo()).collect(Collectors.toSet());
        var todas = aulas.findAtivasDasTurmas(escolhidos.stream().map(Item::turmaId).collect(Collectors.toSet()));
        List<HorarioAula> minhas = todas.stream()
                .filter(a -> chaves.contains(a.getTurma().getId() + ":" + a.getComponente().getCodigo()))
                .sorted(Comparator.comparing(HorarioAula::getDiaSemana).thenComparing(HorarioAula::getInicio))
                .toList();

        Map<Long, Turma> turmasPorId = new HashMap<>();
        turmas.findAllById(escolhidos.stream().map(Item::turmaId).toList()).forEach(t -> turmasPorId.put(t.getId(), t));
        // A grade pessoal pertence a um único curso; outros cursos só podem ser consultados.
        var cursosDaGrade = turmasPorId.values().stream().map(t -> t.getCurso()).collect(Collectors.toMap(c -> c.getId(), c -> c, (a, b) -> a));
        if (cursosDaGrade.size() > 1)
            throw new RegraNegocioException("A grade pessoal só pode ter disciplinas de um curso.");
        var cursoDaGrade = cursosDaGrade.values().stream().findFirst().orElse(null);
        List<DisciplinaPessoal> disciplinas = escolhidos.stream().map(e -> {
            var dela = minhas.stream().filter(a -> a.getTurma().getId().equals(e.turmaId())
                    && a.getComponente().getCodigo().equals(e.codigo())).toList();
            Turma t = turmasPorId.get(e.turmaId());
            int min = dela.stream().mapToInt(a -> (int) Duration.between(a.getInicio(), a.getFim()).toMinutes()).sum();
            return new DisciplinaPessoal(e.turmaId(), e.codigo(),
                    dela.isEmpty() ? e.codigo() : dela.get(0).getComponente().getNome(),
                    t != null ? t.getNome() : null, t != null ? t.getCurso().getSigla() : null,
                    t != null ? t.getTurno() : null, dela.size(), min, !dela.isEmpty());
        }).toList();

        // choques de horário entre disciplinas escolhidas
        List<Choque> choques = new ArrayList<>();
        for (int i = 0; i < minhas.size(); i++)
            for (int j = i + 1; j < minhas.size(); j++) {
                var a = minhas.get(i); var b = minhas.get(j);
                if (a.getDiaSemana().equals(b.getDiaSemana()) && a.getInicio().isBefore(b.getFim()) && b.getInicio().isBefore(a.getFim()))
                    choques.add(new Choque(a.getId(), b.getId(), a.getDiaSemana(),
                            a.getComponente().getNome() + " (" + a.getTurma().getNome() + ") e " + b.getComponente().getNome()
                                    + " (" + b.getTurma().getNome() + ") no mesmo horário"));
            }

        int total = disciplinas.stream().mapToInt(DisciplinaPessoal::minutosPorSemana).sum();
        return new GradePessoal(cursoDaGrade != null ? cursoDaGrade.getId() : null,
                cursoDaGrade != null ? cursoDaGrade.getNome() : null, minhas.stream().map(this::aula).toList(), disciplinas, proxima(minhas), choques, total);
    }
}
