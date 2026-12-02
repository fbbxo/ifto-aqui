package br.edu.ifto.aqui.servico;

import br.edu.ifto.aqui.comum.NaoEncontradoException;
import br.edu.ifto.aqui.comum.Relogio;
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
import java.util.List;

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
        var lista = aulas.findAtivasDaTurma(turmaId);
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
}
