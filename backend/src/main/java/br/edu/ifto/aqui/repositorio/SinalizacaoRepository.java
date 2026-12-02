package br.edu.ifto.aqui.repositorio;

import br.edu.ifto.aqui.dominio.Sinalizacao;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SinalizacaoRepository extends JpaRepository<Sinalizacao, Long> {
    List<Sinalizacao> findAllByOrderByIdDesc();
}
