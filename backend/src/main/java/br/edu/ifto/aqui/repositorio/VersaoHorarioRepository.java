package br.edu.ifto.aqui.repositorio;

import br.edu.ifto.aqui.dominio.VersaoHorario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface VersaoHorarioRepository extends JpaRepository<VersaoHorario, Long> {
    Optional<VersaoHorario> findByCursoIdAndAtivaTrue(Long cursoId);
    List<VersaoHorario> findByCursoIdOrderByNumeroDesc(Long cursoId);
    @Query("select coalesce(max(v.numero), 0) from VersaoHorario v where v.curso.id = ?1")
    int maxNumero(Long cursoId);
}
