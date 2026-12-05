package br.edu.ifto.aqui.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.BatchSize;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;

/** Versão de um procedimento por nível de ensino/curso e vigência (RF13, RF14, RN01, RN03). */
@Entity
@Table(name = "procedimento_versao")
@Getter @Setter
public class ProcedimentoVersao {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "procedimento_id")
    private Procedimento procedimento;
    private Integer numero;
    @Column(name = "nivel_ensino")
    private String nivelEnsino;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "curso_id")
    private Curso curso;
    private String descricao;
    @Column(name = "quem_pode_solicitar")
    private String quemPodeSolicitar;
    @Column(name = "quando_solicitar")
    private String quandoSolicitar;
    @Column(name = "onde_solicitar")
    private String ondeSolicitar;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "setor_responsavel_id")
    private Setor setorResponsavel;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "setor_conteudo_id")
    private Setor setorConteudo;
    @Column(name = "link_formulario")
    private String linkFormulario;
    @Column(name = "link_sistema")
    private String linkSistema;
    @Column(name = "vigencia_inicio")
    private LocalDate vigenciaInicio;
    @Column(name = "vigencia_fim")
    private LocalDate vigenciaFim;
    private boolean publicado;
    @Column(name = "atualizado_em")
    private OffsetDateTime atualizadoEm;
    @Column(name = "revisado_em")
    private LocalDate revisadoEm;
    @Column(name = "quem_analisa")
    private String quemAnalisa;
    @Column(name = "o_que_acontece_depois")
    private String oQueAconteceDepois;
    @Column(name = "prazo_resposta")
    private String prazoResposta;
    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.JSON)
    private List<String> observacoes;

    @OneToMany(mappedBy = "versao", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("ordem")
    @BatchSize(size = 50)
    private List<EtapaProcedimento> etapas = new ArrayList<>();

    @OneToMany(mappedBy = "versao", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id")
    @BatchSize(size = 50)
    private List<DocumentoNecessario> documentos = new ArrayList<>();

    @OneToMany(mappedBy = "versao", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id")
    @BatchSize(size = 50)
    private List<Fundamentacao> fundamentacoes = new ArrayList<>();

    @ManyToMany
    @JoinTable(name = "procedimento_evento",
            joinColumns = @JoinColumn(name = "procedimento_versao_id"),
            inverseJoinColumns = @JoinColumn(name = "evento_id"))
    @OrderBy("dataInicio")
    @BatchSize(size = 50)
    private List<EventoCalendario> eventos = new ArrayList<>();
}
