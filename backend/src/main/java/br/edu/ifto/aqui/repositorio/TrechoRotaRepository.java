package br.edu.ifto.aqui.repositorio;

import br.edu.ifto.aqui.dominio.TrechoRota;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface TrechoRotaRepository extends JpaRepository<TrechoRota, Long> {
    @Query("select t from TrechoRota t join fetch t.origem join fetch t.destino")
    List<TrechoRota> findAllComNos();
}
