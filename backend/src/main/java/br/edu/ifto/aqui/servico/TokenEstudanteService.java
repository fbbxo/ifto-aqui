package br.edu.ifto.aqui.servico;

import br.edu.ifto.aqui.dominio.Estudante;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;

/** Token da sessão do estudante no IFTO Aqui (JWT HS256), emitido após o login com Google. */
@Component
public class TokenEstudanteService {
    private static final Logger log = LoggerFactory.getLogger(TokenEstudanteService.class);
    public static final String EMISSOR = "ifto-aqui";
    private static final Duration VALIDADE = Duration.ofDays(30);

    private final JwtEncoder encoder;
    private final JwtDecoder decoder;

    public TokenEstudanteService(@Value("${app.jwt.segredo:}") String segredo) {
        byte[] chave;
        if (segredo == null || segredo.getBytes(StandardCharsets.UTF_8).length < 32) {
            chave = new byte[32];
            new SecureRandom().nextBytes(chave);
            log.warn("APP_JWT_SEGREDO não definido (ou com menos de 32 caracteres): usando um segredo temporário. "
                    + "Os estudantes precisarão entrar de novo sempre que a API reiniciar.");
        } else {
            chave = segredo.getBytes(StandardCharsets.UTF_8);
        }
        SecretKey key = new SecretKeySpec(chave, "HmacSHA256");
        this.encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        NimbusJwtDecoder d = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        d.setJwtValidator(JwtValidators.createDefaultWithIssuer(EMISSOR));
        this.decoder = d;
    }

    public String emitir(Estudante e) {
        Instant agora = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder().issuer(EMISSOR).subject(String.valueOf(e.getId()))
                .issuedAt(agora).expiresAt(agora.plus(VALIDADE)).claim("tipo", "estudante").build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
    }

    public JwtDecoder decoder() { return decoder; }
}
