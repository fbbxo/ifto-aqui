package br.edu.ifto.aqui.repositorio;

import br.edu.ifto.aqui.dominio.Procedimento;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface ProcedimentoRepository extends JpaRepository<Procedimento, Long> {
    Optional<Procedimento> findBySlugAndAtivoTrue(String slug);
    List<Procedimento> findByAtivoTrueOrderByNome();
    List<Procedimento> findTop6ByAtivoTrueOrderByAcessosDescNomeAsc();

    @Modifying
    @Query("update Procedimento p set p.acessos = p.acessos + 1 where p.id = ?1")
    void registrarAcesso(Long id);
}
