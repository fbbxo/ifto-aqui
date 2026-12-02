package br.edu.ifto.aqui.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.OffsetDateTime;

/** Indicação do estudante de informação incorreta/desatualizada (RF58, RF59). */
@Entity
@Table(name = "sinalizacao")
@Getter @Setter
public class Sinalizacao {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String entidade;
    @Column(name = "registro_id")
    private Long registroId;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "setor_id")
    private Setor setor;
    private String mensagem;
    private String contato;
    private String status = "ABERTA";
    @Column(name = "criado_em", insertable = false, updatable = false)
    private OffsetDateTime criadoEm;
}
