package br.edu.ifto.aqui.config;

import br.edu.ifto.aqui.repositorio.UsuarioRepository;
import br.edu.ifto.aqui.servico.TokenEstudanteService;
import org.springframework.core.annotation.Order;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

/**
 * Consultas públicas sem autenticação (RN20); funções administrativas exigem
 * autenticação (RN21) e perfil (RNF06). Nesta primeira versão usa HTTP Basic sobre HTTPS;
 * pode evoluir para JWT / SSO institucional (SUAP) sem mudar os controllers.
 */
@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    /** Conta do estudante: login com Google gera um token próprio (Bearer), sem senha. */
    @Bean
    @Order(1)
    SecurityFilterChain estudanteChain(HttpSecurity http, TokenEstudanteService tokens) throws Exception {
        http
            .securityMatcher("/api/estudante/**")
            .csrf(c -> c.disable())
            .cors(Customizer.withDefaults())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers(HttpMethod.POST, "/api/estudante/login").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/estudante/config").permitAll()
                .anyRequest().authenticated())
            .oauth2ResourceServer(o -> o
                .jwt(j -> j.decoder(tokens.decoder()))
                .authenticationEntryPoint((req, res, ex) -> naoAutenticado(res, "Sua sessão expirou. Entre novamente com o Google.")));
        return http.build();
    }

    private static void naoAutenticado(HttpServletResponse res, String detalhe) throws java.io.IOException {
        res.setStatus(401);
        res.setContentType("application/problem+json;charset=UTF-8");
        res.getWriter().write("{\"title\":\"Não autenticado\",\"status\":401,\"detail\":\"" + detalhe + "\"}");
    }

    @Bean
    @Order(2)
    SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .csrf(c -> c.disable())
            .cors(Customizer.withDefaults())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers("/api/admin/**").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/**").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/sinalizacoes").permitAll()
                .requestMatchers("/swagger-ui/**", "/v3/api-docs/**", "/swagger-ui.html").permitAll()
                .anyRequest().denyAll())
            // Sem o cabeçalho WWW-Authenticate o navegador não abre o pop-up nativo de login
            .httpBasic(b -> b.authenticationEntryPoint((req, res, ex) -> naoAutenticado(res, "E-mail ou senha inválidos.")));
        return http.build();
    }

    @Bean
    UserDetailsService userDetailsService(UsuarioRepository usuarios) {
        return email -> usuarios.findByEmailIgnoreCase(email)
                .filter(u -> u.isAtivo() && u.getSenhaHash() != null)
                .map(u -> User.withUsername(u.getEmail())
                        .password(u.getSenhaHash())
                        .roles(u.getPerfil().getNome())
                        .build())
                .orElseThrow(() -> new UsernameNotFoundException(email));
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource(@Value("${app.cors.origens}") List<String> origens) {
        var cfg = new CorsConfiguration();
        cfg.setAllowedOriginPatterns(origens);
        cfg.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cfg.setAllowedHeaders(List.of("*"));
        cfg.setAllowCredentials(true);
        var src = new UrlBasedCorsConfigurationSource();
        src.registerCorsConfiguration("/api/**", cfg);
        return src;
    }
}
