package br.edu.ifto.aqui.repositorio;

import br.edu.ifto.aqui.dominio.Turma;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TurmaRepository extends JpaRepository<Turma, Long> {
    List<Turma> findByCursoId(Long cursoId);
}
