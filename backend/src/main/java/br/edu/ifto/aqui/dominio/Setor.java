package br.edu.ifto.aqui.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.BatchSize;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "setor")
@Getter @Setter
public class Setor {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "campus_id")
    private Long campusId;
    private String nome;
    private String sigla;
    private String descricao;
    private String email;
    private String telefone;
    private String pagina;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "local_id")
    private Local local;
    private boolean ativo;
    @Column(name = "atualizado_em")
    private OffsetDateTime atualizadoEm;

    @OneToMany(mappedBy = "setor", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("diaSemana, inicio")
    @BatchSize(size = 50)
    private List<HorarioAtendimento> horarios = new ArrayList<>();

    @OneToMany(mappedBy = "setor", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("nome")
    @BatchSize(size = 50)
    private List<ServidorSetor> servidores = new ArrayList<>();

    @OneToMany(mappedBy = "setor", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id")
    @BatchSize(size = 50)
    private List<ServicoSetor> servicos = new ArrayList<>();
}
