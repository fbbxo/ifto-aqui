package br.edu.ifto.aqui.repositorio;

import br.edu.ifto.aqui.dominio.Curso;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CursoRepository extends JpaRepository<Curso, Long> {
    List<Curso> findByAtivoTrueOrderByNivelEnsinoDescNome();
}
