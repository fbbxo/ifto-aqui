package br.edu.ifto.aqui.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

/** Aresta da malha de navegação. */
@Entity
@Table(name = "trecho_rota")
@Getter @Setter
public class TrechoRota {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "origem_id")
    private NoRota origem;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "destino_id")
    private NoRota destino;
    private BigDecimal distancia;
    private boolean acessivel;
    private String tipo;
    private boolean bidirecional;
}
