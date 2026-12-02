package br.edu.ifto.aqui.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.OffsetDateTime;

/** Registro de alterações administrativas (RF56, RN19). */
@Entity
@Table(name = "auditoria")
@Getter @Setter
public class Auditoria {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id")
    private Usuario usuario;
    private String entidade;
    @Column(name = "registro_id")
    private Long registroId;
    private String operacao;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "valor_anterior")
    private String valorAnterior;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "valor_novo")
    private String valorNovo;
    @Column(name = "data_hora", insertable = false, updatable = false)
    private OffsetDateTime dataHora;
}
