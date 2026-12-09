package br.edu.ifto.aqui.servico;

import br.edu.ifto.aqui.comum.RegraNegocioException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Component;

import java.util.Locale;
import java.util.Set;

/**
 * Confere o token de identidade (ID token) do "Entrar com Google": assinatura pelas chaves públicas do Google,
 * emissor, destinatário (o Client ID deste app), validade, e-mail verificado e domínio institucional.
 */
@Component
public class GoogleTokenVerifier {
    private static final Set<String> EMISSORES = Set.of("accounts.google.com", "https://accounts.google.com");

    public record Identidade(String sub, String email, String nome, String foto) {}

    private final String clientId;
    private final String dominio;
    private final JwtDecoder decoder;

    public GoogleTokenVerifier(@Value("${app.google.client-id:}") String clientId,
                               @Value("${app.google.jwks-uri}") String jwksUri,
                               @Value("${app.estudante.dominio}") String dominio) {
        this.clientId = clientId == null ? "" : clientId.trim();
        this.dominio = dominio.toLowerCase(Locale.ROOT);
        NimbusJwtDecoder d = NimbusJwtDecoder.withJwkSetUri(jwksUri).build();
        d.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefault(),
                jwt -> EMISSORES.contains(String.valueOf(jwt.getClaims().get("iss")))
                        ? OAuth2TokenValidatorResult.success()
                        : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Emissor inválido", null)),
                jwt -> jwt.getAudience() != null && jwt.getAudience().contains(this.clientId)
                        ? OAuth2TokenValidatorResult.success()
                        : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Token de outro aplicativo", null))));
        this.decoder = d;
    }

    public boolean configurado() { return !clientId.isEmpty(); }

    public String dominio() { return dominio; }

    public Identidade verificar(String credencial) {
        if (!configurado()) throw new RegraNegocioException("O login com Google ainda não foi configurado neste servidor.");
        Jwt jwt;
        try {
            jwt = decoder.decode(credencial);
        } catch (JwtException e) {
            throw new AccessDeniedException("Não foi possível confirmar seu login com o Google. Tente novamente.");
        }
        String email = String.valueOf(jwt.getClaims().getOrDefault("email", "")).toLowerCase(Locale.ROOT);
        Object verificado = jwt.getClaims().get("email_verified");
        Object hd = jwt.getClaims().get("hd");
        boolean emailOk = Boolean.TRUE.equals(verificado) || "true".equals(String.valueOf(verificado));
        // conta do Google Workspace do domínio institucional: e-mail no domínio e "hd" (domínio hospedado) igual
        if (!emailOk || !email.endsWith("@" + dominio) || !dominio.equalsIgnoreCase(String.valueOf(hd)))
            throw new AccessDeniedException("Use seu e-mail institucional @" + dominio + " para entrar.");
        String nome = String.valueOf(jwt.getClaims().getOrDefault("name", email));
        Object foto = jwt.getClaims().get("picture");
        return new Identidade(jwt.getSubject(), email, nome, foto == null ? null : String.valueOf(foto));
    }
}
