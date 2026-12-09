package br.edu.ifto.aqui.servico;

import br.edu.ifto.aqui.comum.NaoAutenticadoException;
import br.edu.ifto.aqui.comum.RegraNegocioException;
import br.edu.ifto.aqui.dominio.Estudante;
import br.edu.ifto.aqui.dto.EstudanteDtos.*;
import br.edu.ifto.aqui.repositorio.EstudanteRepository;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;

/** Conta do estudante: login com Google e as configurações dele (preferências, Minha grade e favoritos). */
@Service
public class EstudanteService {
    private final GoogleTokenVerifier google;
    private final TokenEstudanteService tokens;
    private final EstudanteRepository estudantes;
    private final JdbcClient jdbc;

    public EstudanteService(GoogleTokenVerifier google, TokenEstudanteService tokens, EstudanteRepository estudantes, JdbcClient jdbc) {
        this.google = google; this.tokens = tokens; this.estudantes = estudantes; this.jdbc = jdbc;
    }

    @Transactional
    public Sessao login(String credencial) {
        var id = google.verificar(credencial);
        Estudante e = estudantes.findByGoogleSub(id.sub()).orElseGet(Estudante::new);
        e.setGoogleSub(id.sub());
        e.setEmail(id.email());
        e.setNome(id.nome().length() > 160 ? id.nome().substring(0, 160) : id.nome());
        e.setFotoUrl(id.foto() != null && id.foto().startsWith("https://") && id.foto().length() <= 500 ? id.foto() : null);
        e.setUltimoAcesso(OffsetDateTime.now());
        estudantes.saveAndFlush(e);
        Dados d = dados(e.getId());
        boolean vazio = d.grade().disciplinas().isEmpty() && d.favoritos().isEmpty() && d.preferencias().cursoId() == null;
        return new Sessao(tokens.emitir(e), perfil(e), d, vazio);
    }

    @Transactional(readOnly = true)
    public Sessao sessao(Long id) {
        Estudante e = buscar(id);
        Dados d = dados(id);
        boolean vazio = d.grade().disciplinas().isEmpty() && d.favoritos().isEmpty() && d.preferencias().cursoId() == null;
        return new Sessao(null, perfil(e), d, vazio);
    }

    @Transactional(readOnly = true)
    public Dados dados(Long id) {
        Preferencias p = jdbc.sql("SELECT curso_id, turma_id, rota_acessivel, origem_padrao FROM estudante_preferencias WHERE estudante_id = ?")
                .param(id).query((rs, i) -> new Preferencias((Long) rs.getObject(1), (Long) rs.getObject(2), rs.getBoolean(3), rs.getString(4)))
                .optional().orElse(new Preferencias(null, null, false, "ENTRADA_PRINCIPAL"));
        List<Disciplina> disc = jdbc.sql("""
                SELECT d.turma_id, d.componente_codigo, d.componente, t.nome, t.curso_id
                  FROM estudante_disciplina d JOIN turma t ON t.id = d.turma_id
                 WHERE d.estudante_id = ? ORDER BY t.nome, d.componente""")
                .param(id).query((rs, i) -> new Disciplina(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4))).list();
        Long cursoGrade = jdbc.sql("SELECT t.curso_id FROM estudante_disciplina d JOIN turma t ON t.id = d.turma_id WHERE d.estudante_id = ? LIMIT 1")
                .param(id).query(Long.class).optional().orElse(null);
        List<Favorito> favs = jdbc.sql("SELECT tipo, chave, titulo, subtitulo, link FROM estudante_favorito WHERE estudante_id = ? ORDER BY ordem")
                .param(id).query((rs, i) -> new Favorito(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5))).list();
        return new Dados(p, new Grade(cursoGrade, disc), favs);
    }

    /** Substitui tudo o que o estudante configurou pelo que o app enviou. */
    @Transactional
    public Dados salvar(Long id, Dados d) {
        buscar(id);
        Preferencias p = d.preferencias();
        if (p.cursoId() != null && !existe("curso", p.cursoId())) throw new RegraNegocioException("Curso não encontrado.");
        if (p.turmaId() != null) {
            Long cursoDaTurma = cursoDaTurma(p.turmaId());
            if (cursoDaTurma == null || !cursoDaTurma.equals(p.cursoId())) throw new RegraNegocioException("A turma não pertence ao curso escolhido.");
        }
        // Minha grade: disciplinas de um único curso (o do estudante)
        Set<Long> cursosDaGrade = new HashSet<>();
        for (var x : d.grade().disciplinas()) {
            Long c = cursoDaTurma(x.turmaId());
            if (c == null) throw new RegraNegocioException("Turma não encontrada na sua grade.");
            cursosDaGrade.add(c);
        }
        if (cursosDaGrade.size() > 1) throw new RegraNegocioException("A grade pessoal só pode ter disciplinas de um curso.");

        jdbc.sql("""
                INSERT INTO estudante_preferencias (estudante_id, curso_id, turma_id, rota_acessivel, origem_padrao, atualizado_em)
                VALUES (:e, :c, :t, :r, :o, now())
                ON CONFLICT (estudante_id) DO UPDATE SET curso_id = :c, turma_id = :t, rota_acessivel = :r, origem_padrao = :o, atualizado_em = now()""")
                .param("e", id).param("c", p.cursoId()).param("t", p.turmaId()).param("r", p.rotaAcessivel())
                .param("o", p.origemPadrao() == null || p.origemPadrao().isBlank() ? "ENTRADA_PRINCIPAL" : p.origemPadrao()).update();

        jdbc.sql("DELETE FROM estudante_disciplina WHERE estudante_id = ?").param(id).update();
        Set<String> vistas = new HashSet<>();
        for (var x : d.grade().disciplinas()) {
            if (!vistas.add(x.turmaId() + ":" + x.codigo())) continue;
            jdbc.sql("INSERT INTO estudante_disciplina (estudante_id, turma_id, componente_codigo, componente) VALUES (?, ?, ?, ?)")
                    .params(id, x.turmaId(), x.codigo(), x.componente()).update();
        }

        jdbc.sql("DELETE FROM estudante_favorito WHERE estudante_id = ?").param(id).update();
        Set<String> favVistos = new HashSet<>();
        int ordem = 0;
        for (var f : d.favoritos()) {
            if (!favVistos.add(f.tipo() + ":" + f.chave())) continue;
            jdbc.sql("INSERT INTO estudante_favorito (estudante_id, tipo, chave, titulo, subtitulo, link, ordem) VALUES (?, ?, ?, ?, ?, ?, ?)")
                    .params(id, f.tipo(), f.chave(), f.titulo(), f.subtitulo(), f.link(), ordem++).update();
        }
        return dados(id);
    }

    /** LGPD: apaga a conta e todos os dados do estudante. */
    @Transactional
    public void excluir(Long id) {
        estudantes.deleteById(buscar(id).getId());
    }

    private Estudante buscar(Long id) {
        return estudantes.findById(id).orElseThrow(() -> new NaoAutenticadoException("Sua sessão expirou. Entre novamente."));
    }

    private Perfil perfil(Estudante e) { return new Perfil(e.getId(), e.getNome(), e.getEmail(), e.getFotoUrl()); }

    private boolean existe(String tabela, Long id) {
        return jdbc.sql("SELECT count(*) FROM " + tabela + " WHERE id = ?").param(id).query(Long.class).single() > 0;
    }

    private Long cursoDaTurma(Long turmaId) {
        return jdbc.sql("SELECT curso_id FROM turma WHERE id = ?").param(turmaId).query(Long.class).optional().orElse(null);
    }
}
