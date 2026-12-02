package br.edu.ifto.aqui.servico;

import br.edu.ifto.aqui.comum.NaoEncontradoException;
import br.edu.ifto.aqui.comum.RegraNegocioException;
import br.edu.ifto.aqui.dominio.HorarioAtendimento;
import br.edu.ifto.aqui.dominio.Procedimento;
import br.edu.ifto.aqui.dominio.Setor;
import br.edu.ifto.aqui.dominio.Usuario;
import br.edu.ifto.aqui.dto.SetorDtos.*;
import br.edu.ifto.aqui.repositorio.ProcedimentoRepository;
import br.edu.ifto.aqui.repositorio.SetorRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class SetorService {
    private final SetorRepository repo;
    private final ProcedimentoRepository procedimentos;
    private final Mapeador map;
    private final AuditoriaService auditoria;

    public SetorService(SetorRepository repo, ProcedimentoRepository procedimentos, Mapeador map, AuditoriaService auditoria) {
        this.repo = repo; this.procedimentos = procedimentos; this.map = map; this.auditoria = auditoria;
    }

    @Transactional(readOnly = true)
    public List<Resumo> listar() {
        return repo.findByAtivoTrueOrderByNome().stream().map(map::setorResumo).toList();
    }

    @Transactional(readOnly = true)
    public Detalhe detalhe(String sigla) {
        Setor s = buscar(sigla);
        var sit = map.situacao(s);
        // RN06 - um setor pode ser responsável por vários procedimentos (inclusive em etapas)
        var procs = procedimentos.findByAtivoTrueOrderByNome().stream()
                .filter(p -> envolve(p, s.getId()))
                .map(p -> map.procedimentoResumo(p, null)).toList();
        return new Detalhe(s.getId(), s.getSigla(), s.getNome(), s.getDescricao(), s.getEmail(), s.getTelefone(),
                s.getPagina(), map.localRef(s.getLocal()), sit.aberto(), sit.texto(), map.horarios(s),
                s.getServidores().stream().filter(x -> x.isAtivo()).map(x -> new Servidor(x.getNome(), x.getFuncao(), x.getEmail())).toList(),
                s.getServicos().stream().map(x -> new Servico(x.getNome(), x.getDescricao())).toList(),
                procs, s.getAtualizadoEm());
    }

    private static boolean envolve(Procedimento p, Long setorId) {
        return p.getVersoes().stream().filter(v -> v.isPublicado()).anyMatch(v ->
                v.getSetorResponsavel().getId().equals(setorId)
                        || v.getEtapas().stream().anyMatch(e -> e.getSetor() != null && e.getSetor().getId().equals(setorId)));
    }

    /** HU12 / UC12 - responsável atualiza contatos e horários do próprio setor (RN22). */
    @Transactional
    public Detalhe atualizar(String sigla, Atualizacao dados, Usuario usuario) {
        Setor s = buscar(sigla);
        boolean permitido = usuario.isAdmin() || usuario.getSetores().stream().anyMatch(x -> x.getId().equals(s.getId()));
        if (!permitido) throw new AccessDeniedException("Você não possui permissão para editar o setor " + s.getSigla() + ".");

        Map<String, Object> antes = snapshot(s);
        if (dados.descricao() != null) s.setDescricao(dados.descricao().trim());
        if (dados.email() != null) s.setEmail(dados.email().trim());
        if (dados.telefone() != null) s.setTelefone(dados.telefone().trim());
        if (dados.pagina() != null) s.setPagina(dados.pagina().trim());
        if (dados.horarios() != null) {
            for (var h : dados.horarios()) {
                if (h.diaSemana() < 1 || h.diaSemana() > 7 || h.inicio() == null || h.fim() == null || !h.fim().isAfter(h.inicio()))
                    throw new RegraNegocioException("Horário de atendimento inválido.");
            }
            s.getHorarios().clear();
            for (var h : dados.horarios()) {
                var ha = new HorarioAtendimento();
                ha.setSetor(s); ha.setDiaSemana((short) h.diaSemana()); ha.setInicio(h.inicio()); ha.setFim(h.fim());
                s.getHorarios().add(ha);
            }
        }
        s.setAtualizadoEm(OffsetDateTime.now());
        repo.saveAndFlush(s);
        auditoria.registrar(usuario, "SETOR", s.getId(), "ALTERAR", antes, snapshot(s));
        return detalhe(sigla);
    }

    private Map<String, Object> snapshot(Setor s) {
        var m = new LinkedHashMap<String, Object>();
        m.put("descricao", s.getDescricao());
        m.put("email", s.getEmail());
        m.put("telefone", s.getTelefone());
        m.put("pagina", s.getPagina());
        m.put("horarios", s.getHorarios().stream().map(h -> h.getDiaSemana() + " " + h.getInicio() + "-" + h.getFim()).toList());
        return m;
    }

    private Setor buscar(String sigla) {
        return repo.findBySiglaIgnoreCase(sigla).orElseThrow(() -> new NaoEncontradoException("Setor não encontrado: " + sigla));
    }
}
