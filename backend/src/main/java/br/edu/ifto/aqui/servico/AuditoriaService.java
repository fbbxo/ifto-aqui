package br.edu.ifto.aqui.servico;

import br.edu.ifto.aqui.dominio.Auditoria;
import br.edu.ifto.aqui.dominio.Usuario;
import br.edu.ifto.aqui.repositorio.AuditoriaRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** RF56 / RN19 - toda alteração administrativa gera registro de auditoria. */
@Service
public class AuditoriaService {
    private final AuditoriaRepository repo;
    private final ObjectMapper json;

    public AuditoriaService(AuditoriaRepository repo, ObjectMapper json) {
        this.repo = repo; this.json = json;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrar(Usuario usuario, String entidade, Long registroId, String operacao, Object antes, Object depois) {
        var a = new Auditoria();
        a.setUsuario(usuario);
        a.setEntidade(entidade);
        a.setRegistroId(registroId);
        a.setOperacao(operacao);
        a.setValorAnterior(toJson(antes));
        a.setValorNovo(toJson(depois));
        repo.save(a);
    }

    private String toJson(Object o) {
        if (o == null) return null;
        try { return json.writeValueAsString(o); }
        catch (JsonProcessingException e) { throw new IllegalStateException(e); }
    }
}
