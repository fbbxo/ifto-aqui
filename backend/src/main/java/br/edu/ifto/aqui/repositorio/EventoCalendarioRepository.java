package br.edu.ifto.aqui.repositorio;

import br.edu.ifto.aqui.dominio.EventoCalendario;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface EventoCalendarioRepository extends JpaRepository<EventoCalendario, Long> {
    List<EventoCalendario> findByDataFimGreaterThanEqualAndDataInicioLessThanEqualOrderByDataInicio(LocalDate de, LocalDate ate);
}
