package br.edu.ifto.aqui.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.OffsetDateTime;

/** Conta do estudante, criada no primeiro login com Google (e-mail institucional). */
@Entity
@Table(name = "estudante")
@Getter @Setter
public class Estudante {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "google_sub")
    private String googleSub;
    private String email;
    private String nome;
    @Column(name = "foto_url")
    private String fotoUrl;
    @Column(name = "criado_em", insertable = false, updatable = false)
    private OffsetDateTime criadoEm;
    @Column(name = "ultimo_acesso")
    private OffsetDateTime ultimoAcesso;
}
