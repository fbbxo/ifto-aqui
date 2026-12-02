package br.edu.ifto.aqui.repositorio;

import br.edu.ifto.aqui.dominio.Setor;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SetorRepository extends JpaRepository<Setor, Long> {
    Optional<Setor> findBySiglaIgnoreCase(String sigla);
    List<Setor> findByAtivoTrueOrderByNome();
    List<Setor> findByLocalIdIn(List<Long> localIds);
}
