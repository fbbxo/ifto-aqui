package br.edu.ifto.aqui.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.OffsetDateTime;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "usuario")
@Getter @Setter
public class Usuario {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String nome;
    private String email;
    @Column(name = "senha_hash")
    private String senhaHash;
    private boolean ativo;
    @Column(name = "criado_em", insertable = false, updatable = false)
    private OffsetDateTime criadoEm;
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "perfil_id")
    private Perfil perfil;

    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(name = "usuario_curso", joinColumns = @JoinColumn(name = "usuario_id"),
            inverseJoinColumns = @JoinColumn(name = "curso_id"))
    private Set<Curso> cursos = new HashSet<>();

    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(name = "usuario_setor", joinColumns = @JoinColumn(name = "usuario_id"),
            inverseJoinColumns = @JoinColumn(name = "setor_id"))
    private Set<Setor> setores = new HashSet<>();

    public boolean isAdmin() {
        return perfil != null && "ADMINISTRADOR".equals(perfil.getNome());
    }
}
