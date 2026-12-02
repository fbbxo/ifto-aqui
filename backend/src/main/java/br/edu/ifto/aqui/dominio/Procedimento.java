package br.edu.ifto.aqui.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.BatchSize;

import java.util.ArrayList;
import java.util.List;

/** Procedimento acadêmico/administrativo do módulo "Como Resolvo?". */
@Entity
@Table(name = "procedimento")
@Getter @Setter
public class Procedimento {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String slug;
    private String nome;
    @Column(name = "descricao_resumida")
    private String descricaoResumida;
    private String categoria;
    private String icone;
    private int acessos;
    private boolean ativo;

    @ElementCollection
    @CollectionTable(name = "palavra_chave", joinColumns = @JoinColumn(name = "procedimento_id"))
    @Column(name = "termo")
    @BatchSize(size = 50)
    private List<String> palavrasChave = new ArrayList<>();

    @OneToMany(mappedBy = "procedimento")
    @OrderBy("numero")
    @BatchSize(size = 50)
    private List<ProcedimentoVersao> versoes = new ArrayList<>();
}
