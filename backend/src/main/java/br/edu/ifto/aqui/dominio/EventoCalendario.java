package br.edu.ifto.aqui.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(name = "evento_calendario")
@Getter @Setter
public class EventoCalendario {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "campus_id")
    private Long campusId;
    private String titulo;
    private String descricao;
    @Column(name = "data_inicio")
    private LocalDate dataInicio;
    @Column(name = "data_fim")
    private LocalDate dataFim;
    @Column(name = "ano_letivo")
    private Short anoLetivo;
    @Column(name = "nivel_ensino")
    private String nivelEnsino;
}
