package br.edu.ifto.aqui.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "turma")
@Getter @Setter
public class Turma {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "curso_id")
    private Curso curso;
    private String nome;
    private Short ano;
    private Short semestre;
    private String periodo;
    private String turno;
    private boolean ativo;
}
