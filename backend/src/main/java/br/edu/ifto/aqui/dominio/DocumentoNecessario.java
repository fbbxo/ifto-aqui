package br.edu.ifto.aqui.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "documento_necessario")
@Getter @Setter
public class DocumentoNecessario {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "procedimento_versao_id")
    private ProcedimentoVersao versao;
    private String nome;
    private String descricao;
    private boolean obrigatorio;
    @Column(name = "link_modelo")
    private String linkModelo;
}
