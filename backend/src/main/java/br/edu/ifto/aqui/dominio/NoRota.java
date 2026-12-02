package br.edu.ifto.aqui.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

/** Nó da malha de navegação do campus (entradas, cruzamentos, portas, escadas...). */
@Entity
@Table(name = "no_rota")
@Getter @Setter
public class NoRota {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String codigo;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "local_id")
    private Local local;
    private String nome;
    private String tipo;
    private BigDecimal x;
    private BigDecimal y;
    private Short andar;
}
