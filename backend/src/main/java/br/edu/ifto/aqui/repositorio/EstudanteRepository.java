package br.edu.ifto.aqui.repositorio;

import br.edu.ifto.aqui.dominio.Estudante;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface EstudanteRepository extends JpaRepository<Estudante, Long> {
    Optional<Estudante> findByGoogleSub(String googleSub);
}
