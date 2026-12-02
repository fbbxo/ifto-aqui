package br.edu.ifto.aqui.servico;

import br.edu.ifto.aqui.comum.NaoEncontradoException;
import br.edu.ifto.aqui.dominio.Setor;
import br.edu.ifto.aqui.dominio.Sinalizacao;
import br.edu.ifto.aqui.dominio.Usuario;
import br.edu.ifto.aqui.dto.AdminDtos.*;
import br.edu.ifto.aqui.repositorio.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class SinalizacaoService {
    private static final Set<String> STATUS = Set.of("ABERTA", "EM_ANALISE", "RESOLVIDA", "DESCARTADA");
    private final SinalizacaoRepository repo;
    private final ProcedimentoRepository procedimentos;
    private final SetorRepository setores;
    private final LocalRepository locais;
    private final Mapeador map;
    private final AuditoriaService auditoria;

    public SinalizacaoService(SinalizacaoRepository repo, ProcedimentoRepository procedimentos, SetorRepository setores,
                              LocalRepository locais, Mapeador map, AuditoriaService auditoria) {
        this.repo = repo; this.procedimentos = procedimentos; this.setores = setores; this.locais = locais;
        this.map = map; this.auditoria = auditoria;
    }

    /** RF58/RF59 - a ocorrência é direcionada ao setor responsável pelo conteúdo. */
    @Transactional
    public SinalizacaoDto criar(NovaSinalizacao n) {
        var s = new Sinalizacao();
        s.setEntidade(n.entidade().toUpperCase());
        s.setRegistroId(n.registroId());
        s.setMensagem(n.mensagem().trim());
        s.setContato(n.contato() == null || n.contato().isBlank() ? null : n.contato().trim());
        s.setSetor(setorResponsavel(s.getEntidade(), n.registroId()));
        return dto(repo.save(s));
    }

    private Setor setorResponsavel(String entidade, Long id) {
        if (id == null) return null;
        return switch (entidade) {
            case "PROCEDIMENTO" -> procedimentos.findById(id).flatMap(p -> p.getVersoes().stream()
                    .filter(v -> v.isPublicado()).findFirst())
                    .map(v -> v.getSetorConteudo() != null ? v.getSetorConteudo() : v.getSetorResponsavel()).orElse(null);
            case "SETOR" -> setores.findById(id).orElse(null);
            case "LOCAL" -> locais.findById(id).flatMap(l -> setores.findByLocalIdIn(List.of(l.getId())).stream().findFirst()).orElse(null);
            default -> null;
        };
    }

    @Transactional(readOnly = true)
    public List<SinalizacaoDto> listar(Usuario u) {
        return repo.findAllByOrderByIdDesc().stream()
                .filter(s -> u.isAdmin() || "GESTOR_CONTEUDO".equals(u.getPerfil().getNome()) || s.getSetor() == null
                        || u.getSetores().stream().anyMatch(x -> x.getId().equals(s.getSetor().getId())))
                .map(this::dto).toList();
    }

    @Transactional
    public SinalizacaoDto alterarStatus(Long id, String status, Usuario u) {
        if (!STATUS.contains(status)) throw new IllegalArgumentException("Status inválido.");
        var s = repo.findById(id).orElseThrow(() -> new NaoEncontradoException("Sinalização não encontrada."));
        String antes = s.getStatus();
        s.setStatus(status);
        auditoria.registrar(u, "SINALIZACAO", id, "ALTERAR", Map.of("status", antes), Map.of("status", status));
        return dto(s);
    }

    private SinalizacaoDto dto(Sinalizacao s) {
        String ref = null;
        if (s.getRegistroId() != null) {
            ref = switch (s.getEntidade()) {
                case "PROCEDIMENTO" -> procedimentos.findById(s.getRegistroId()).map(p -> p.getNome()).orElse(null);
                case "SETOR" -> setores.findById(s.getRegistroId()).map(Setor::getNome).orElse(null);
                case "LOCAL" -> locais.findById(s.getRegistroId()).map(l -> l.getNome()).orElse(null);
                default -> null;
            };
        }
        return new SinalizacaoDto(s.getId(), s.getEntidade(), s.getRegistroId(), ref, map.setorRef(s.getSetor()),
                s.getMensagem(), s.getContato(), s.getStatus(), s.getCriadoEm());
    }
}
