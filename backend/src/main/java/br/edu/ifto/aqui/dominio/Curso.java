package br.edu.ifto.aqui.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.BatchSize;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "curso")
@Getter @Setter
public class Curso {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "campus_id")
    private Long campusId;
    private String nome;
    private String sigla;
    @Column(name = "nivel_ensino")
    private String nivelEnsino;
    private String modalidade;
    private boolean ativo;

    @OneToMany(mappedBy = "curso")
    @OrderBy("nome")
    @BatchSize(size = 50)
    private List<Turma> turmas = new ArrayList<>();
}
