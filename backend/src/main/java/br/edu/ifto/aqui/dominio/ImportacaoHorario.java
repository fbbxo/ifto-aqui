package br.edu.ifto.aqui.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.OffsetDateTime;

/** Registro de cada planilha enviada (RF37). */
@Entity
@Table(name = "importacao_horario")
@Getter @Setter
public class ImportacaoHorario {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "curso_id")
    private Curso curso;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id")
    private Usuario usuario;
    private String arquivo;
    @Basic(fetch = FetchType.LAZY)
    private byte[] conteudo;
    @Column(name = "data_importacao", insertable = false, updatable = false)
    private OffsetDateTime dataImportacao;
    private String status;
    @Column(name = "quantidade_registros")
    private Integer quantidadeRegistros;
    @JdbcTypeCode(SqlTypes.JSON)
    private String resumo;
    @JdbcTypeCode(SqlTypes.JSON)
    private String registros;
}
