package br.edu.ifto.aqui.web;

import br.edu.ifto.aqui.dto.EstudanteDtos.*;
import br.edu.ifto.aqui.servico.EstudanteService;
import br.edu.ifto.aqui.servico.GoogleTokenVerifier;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/** Conta do estudante (login com Google, e-mail institucional) e sincronização das configurações. */
@RestController
@RequestMapping("/api/estudante")
@Tag(name = "Estudante")
public class EstudanteController {
    private final EstudanteService servico;
    private final GoogleTokenVerifier google;

    public EstudanteController(EstudanteService servico, GoogleTokenVerifier google) {
        this.servico = servico; this.google = google;
    }

    @Operation(summary = "Se o login com Google está configurado e qual domínio é aceito")
    @GetMapping("/config")
    public Map<String, Object> config() {
        return Map.of("loginGoogle", google.configurado(), "dominio", google.dominio());
    }

    @Operation(summary = "Entrar com o token do Google (somente e-mail institucional)")
    @PostMapping("/login")
    public Sessao login(@Valid @RequestBody Login body) { return servico.login(body.credencial()); }

    @GetMapping("/me")
    public Sessao eu(@AuthenticationPrincipal Jwt jwt) { return servico.sessao(id(jwt)); }

    @PutMapping("/dados")
    public Dados salvar(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Dados body) { return servico.salvar(id(jwt), body); }

    @DeleteMapping("/conta")
    public ResponseEntity<Void> excluir(@AuthenticationPrincipal Jwt jwt) {
        servico.excluir(id(jwt));
        return ResponseEntity.noContent().build();
    }

    private static Long id(Jwt jwt) { return Long.valueOf(jwt.getSubject()); }
}
