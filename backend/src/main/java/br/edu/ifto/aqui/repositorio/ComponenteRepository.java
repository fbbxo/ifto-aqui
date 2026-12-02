package br.edu.ifto.aqui.repositorio;

import br.edu.ifto.aqui.dominio.ComponenteCurricular;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ComponenteRepository extends JpaRepository<ComponenteCurricular, Long> {
    List<ComponenteCurricular> findByCursoId(Long cursoId);
}
