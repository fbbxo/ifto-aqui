package br.edu.ifto.aqui.repositorio;

import br.edu.ifto.aqui.dominio.NoRota;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface NoRotaRepository extends JpaRepository<NoRota, Long> {
    @Query("select n from NoRota n left join fetch n.local")
    List<NoRota> findAllComLocal();
}
