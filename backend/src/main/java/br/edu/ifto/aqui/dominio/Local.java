package br.edu.ifto.aqui.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;

/** Qualquer ponto do campus: bloco, sala, laboratório, setor etc. (RN23) */
@Entity
@Table(name = "local")
@Getter @Setter
public class Local {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "campus_id")
    private Long campusId;
    private String codigo;
    private String nome;
    private String tipo;
    private String bloco;
    private Short andar;
    private String sala;
    private String descricao;
    private BigDecimal x;
    private BigDecimal y;
    @JdbcTypeCode(SqlTypes.JSON)
    private List<List<Double>> geometria;
    private boolean acessivel;
    private boolean ativo;
    @Column(name = "atualizado_em")
    private OffsetDateTime atualizadoEm;

    @ElementCollection
    @CollectionTable(name = "local_alias", joinColumns = @JoinColumn(name = "local_id"))
    @Column(name = "termo")
    @BatchSize(size = 50)
    private List<String> aliases = new ArrayList<>();
}
