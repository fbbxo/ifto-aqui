package br.edu.ifto.aqui.repositorio;

import br.edu.ifto.aqui.dominio.Auditoria;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface AuditoriaRepository extends JpaRepository<Auditoria, Long> {
    @Query("select a from Auditoria a left join fetch a.usuario order by a.id desc")
    List<Auditoria> findRecentes(Pageable pageable);
}
