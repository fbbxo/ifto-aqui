package br.edu.ifto.aqui.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class EstudanteDtos {
    private EstudanteDtos() {}

    public record Login(@NotBlank @Size(max = 4096) String credencial) {}

    public record Perfil(Long id, String nome, String email, String foto) {}

    public record Preferencias(Long cursoId, Long turmaId, boolean rotaAcessivel,
                               @Size(max = 40) @Pattern(regexp = "[A-Za-z0-9_]*") String origemPadrao) {}

    public record Disciplina(@NotNull Long turmaId, @NotBlank @Size(max = 30) String codigo,
                             @NotBlank @Size(max = 160) String componente, @Size(max = 60) String turma) {}

    public record Grade(Long cursoId, @NotNull @Size(max = 40) List<@Valid Disciplina> disciplinas) {}

    public record Favorito(@NotBlank @Pattern(regexp = "procedimento|local|setor|aula") String tipo,
                           @NotBlank @Size(max = 120) String chave, @NotBlank @Size(max = 200) String titulo,
                           @Size(max = 300) String subtitulo,
                           @NotBlank @Size(max = 300) @Pattern(regexp = "/[^\\s]*") String link) {}

    /** Tudo o que o estudante configurou no app; enviado e recebido inteiro. */
    public record Dados(@NotNull @Valid Preferencias preferencias, @NotNull @Valid Grade grade,
                        @NotNull @Size(max = 200) List<@Valid Favorito> favoritos) {}

    public record Sessao(String token, Perfil estudante, Dados dados, boolean dadosVazios) {}
}
