package br.edu.ifto.aqui.repositorio;

import br.edu.ifto.aqui.dominio.Local;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LocalRepository extends JpaRepository<Local, Long> {
    Optional<Local> findByCodigo(String codigo);
    List<Local> findByAtivoTrueOrderByNome();
}
