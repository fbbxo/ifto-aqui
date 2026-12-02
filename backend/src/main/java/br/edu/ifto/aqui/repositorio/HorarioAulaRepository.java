package br.edu.ifto.aqui.repositorio;

import br.edu.ifto.aqui.dominio.HorarioAula;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface HorarioAulaRepository extends JpaRepository<HorarioAula, Long> {

    String FETCH = "select a from HorarioAula a join fetch a.turma t join fetch t.curso join fetch a.componente "
            + "join fetch a.professor join fetch a.local join fetch a.versao v ";

    @Query(FETCH + "where t.id = ?1 and v.ativa = true order by a.diaSemana, a.inicio")
    List<HorarioAula> findAtivasDaTurma(Long turmaId);

    @Query(FETCH + "where v.id = ?1 order by t.nome, a.diaSemana, a.inicio")
    List<HorarioAula> findByVersao(Long versaoId);

    /** Aulas vigentes de todos os cursos (para detectar conflitos de professor/sala entre cursos). */
    @Query(FETCH + "where v.ativa = true and v.curso.id <> ?1")
    List<HorarioAula> findAtivasDeOutrosCursos(Long cursoId);

    @Query(FETCH + "where a.local.id in ?1 and v.ativa = true order by a.diaSemana, a.inicio")
    List<HorarioAula> findAtivasNosLocais(List<Long> localIds);

    @Query(FETCH + "where t.id in ?1 and v.ativa = true order by a.diaSemana, a.inicio")
    List<HorarioAula> findAtivasDasTurmas(java.util.Collection<Long> turmaIds);

    long countByVersaoId(Long versaoId);
}
