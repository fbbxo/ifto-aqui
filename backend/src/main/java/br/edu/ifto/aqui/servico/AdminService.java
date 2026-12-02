package br.edu.ifto.aqui.servico;

import br.edu.ifto.aqui.dominio.Usuario;
import br.edu.ifto.aqui.dto.AdminDtos.*;
import br.edu.ifto.aqui.repositorio.AuditoriaRepository;
import br.edu.ifto.aqui.repositorio.SinalizacaoRepository;
import br.edu.ifto.aqui.repositorio.UsuarioRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;

@Service
public class AdminService {
    private final UsuarioRepository usuarios;
    private final AuditoriaRepository auditorias;
    private final SinalizacaoRepository sinalizacoes;
    private final HorarioService horarios;
    private final Mapeador map;
    private final JdbcClient jdbc;

    public AdminService(UsuarioRepository usuarios, AuditoriaRepository auditorias, SinalizacaoRepository sinalizacoes,
                        HorarioService horarios, Mapeador map, JdbcClient jdbc) {
        this.usuarios = usuarios; this.auditorias = auditorias; this.sinalizacoes = sinalizacoes;
        this.horarios = horarios; this.map = map; this.jdbc = jdbc;
    }

    /** Usuário autenticado na requisição atual. */
    @Transactional(readOnly = true)
    public Usuario usuarioAtual() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null) throw new AccessDeniedException("Não autenticado.");
        return usuarios.findByEmailIgnoreCase(auth.getName()).orElseThrow(() -> new AccessDeniedException("Usuário inválido."));
    }

    @Transactional(readOnly = true)
    public Eu eu() {
        var u = usuarioAtual();
        return new Eu(u.getId(), u.getNome(), u.getEmail(), u.getPerfil().getNome(),
                u.getCursos().stream().sorted(Comparator.comparing(c -> c.getNome())).map(horarios::curso).toList(),
                u.getSetores().stream().map(map::setorRef).toList());
    }

    /** RF57 - consulta do histórico de alterações. */
    @Transactional(readOnly = true)
    public List<AuditoriaDto> auditoria(int limite) {
        var u = usuarioAtual();
        if (!u.isAdmin()) throw new AccessDeniedException("Somente administradores podem consultar a auditoria completa.");
        return auditorias.findRecentes(PageRequest.of(0, Math.min(limite, 500))).stream()
                .map(a -> new AuditoriaDto(a.getId(), a.getUsuario() != null ? a.getUsuario().getNome() : "Sistema",
                        a.getEntidade(), a.getRegistroId(), a.getOperacao(), a.getValorAnterior(), a.getValorNovo(), a.getDataHora()))
                .toList();
    }

    /** RF39 (doc. de projeto) - estatísticas de pesquisa e procedimentos mais consultados. */
    @Transactional(readOnly = true)
    public Estatisticas estatisticas() {
        long total = jdbc.sql("SELECT count(*) FROM pesquisa_log").query(Long.class).single();
        long semRes = jdbc.sql("SELECT count(*) FROM pesquisa_log WHERE resultados = 0").query(Long.class).single();
        var termos = jdbc.sql("SELECT termo, count(*) FROM pesquisa_log GROUP BY termo ORDER BY 2 DESC, 1 LIMIT 10")
                .query((rs, i) -> new TermoContagem(rs.getString(1), rs.getLong(2))).list();
        var vazios = jdbc.sql("SELECT termo, count(*) FROM pesquisa_log WHERE resultados = 0 GROUP BY termo ORDER BY 2 DESC, 1 LIMIT 10")
                .query((rs, i) -> new TermoContagem(rs.getString(1), rs.getLong(2))).list();
        var procs = jdbc.sql("SELECT nome, acessos FROM procedimento WHERE acessos > 0 ORDER BY acessos DESC, nome LIMIT 10")
                .query((rs, i) -> new TermoContagem(rs.getString(1), rs.getLong(2))).list();
        long abertas = sinalizacoes.findAll().stream().filter(s -> "ABERTA".equals(s.getStatus())).count();
        return new Estatisticas(total, semRes, termos, vazios, procs, abertas);
    }
}
