package br.edu.ifto.aqui.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "fundamentacao")
@Getter @Setter
public class Fundamentacao {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "procedimento_versao_id")
    private ProcedimentoVersao versao;
    private String documento;
    private String artigo;
    private String paragrafo;
    private String inciso;
    private String descricao;
    private String url;
}
