package br.edu.ifto.aqui.repositorio;

import br.edu.ifto.aqui.dominio.Professor;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProfessorRepository extends JpaRepository<Professor, Long> {
}
