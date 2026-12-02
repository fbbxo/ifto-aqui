package br.edu.ifto.aqui.repositorio;

import br.edu.ifto.aqui.dominio.ImportacaoHorario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface ImportacaoHorarioRepository extends JpaRepository<ImportacaoHorario, Long> {
    @Query("select i from ImportacaoHorario i left join fetch i.curso join fetch i.usuario order by i.id desc")
    List<ImportacaoHorario> findRecentes();
}
