package sn.campusguide.campus.admin.securite;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.web.SecurityFilterChain;
import sn.campusguide.campus.admin.AdminActif;
import sn.campusguide.campus.admin.AdminProperties;
import sn.campusguide.campus.admin.utilisateurs.UtilisateurService;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;

/**
 * Le guide public (/api/sites/**) reste ouvert et en lecture seule. L'outil d'administration (/api/admin/**)
 * exige un jeton JWT obtenu par POST /api/admin/connexion. Profil 5g : l'outil n'existe pas (404).
 */
@Configuration
@EnableMethodSecurity
public class SecuriteConfig {

    private static final Logger log = LoggerFactory.getLogger(SecuriteConfig.class);

    /** Taille minimale de la clé HS256 : 256 bits. */
    static final int LONGUEUR_MIN_SECRET = 32;

    @Bean
    PasswordEncoder hachage() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    @AdminActif
    SecurityFilterChain securiteAvecAdmin(HttpSecurity http, JwtDecoder decodeur, UtilisateurService utilisateurs) throws Exception {
        sansEtat(http)
                .authorizeHttpRequests(a -> a
                        .requestMatchers(HttpMethod.POST, "/api/admin/connexion").permitAll()
                        .requestMatchers("/api/admin/**").authenticated()
                        .anyRequest().permitAll())
                .oauth2ResourceServer(o -> o.jwt(j -> j.decoder(decodeur).jwtAuthenticationConverter(jwt -> {
                    // Compte relu à chaque requête : désactivé ou supprimé = refusé, même avec un jeton encore valide
                    var compte = utilisateurs.compteActif(Long.parseLong(jwt.getSubject()))
                            .orElseThrow(() -> new DisabledException("Compte désactivé ou supprimé."));
                    return new AuthentificationCompte(compte, jwt);
                })));
        return http.build();
    }

    @Bean
    @ConditionalOnProperty(prefix = "campus.admin", name = "actif", havingValue = "false")
    SecurityFilterChain securiteSansAdmin(HttpSecurity http) throws Exception {
        return sansEtat(http).authorizeHttpRequests(a -> a.anyRequest().permitAll()).build();
    }

    /**
     * Clé de signature des jetons. Absente : clé aléatoire à chaque démarrage (le guide fonctionne, l'outil aussi,
     * mais il faut se reconnecter après chaque redémarrage). Trop courte : erreur de configuration, démarrage refusé.
     */
    @Bean
    @AdminActif
    SecretKey cleJetons(AdminProperties config) {
        var secret = config.jwtSecret();
        if (secret == null || secret.isBlank()) {
            log.warn("CAMPUS_JWT_SECRET non défini : clé de jetons aléatoire, les sessions de l'outil d'administration "
                    + "seront perdues à chaque redémarrage. Définissez-la dans .env (voir .env.example).");
            var cle = new byte[LONGUEUR_MIN_SECRET];
            new SecureRandom().nextBytes(cle);
            return new SecretKeySpec(cle, "HmacSHA256");
        }
        if (secret.getBytes(StandardCharsets.UTF_8).length < LONGUEUR_MIN_SECRET)
            throw new IllegalStateException("CAMPUS_JWT_SECRET doit contenir au moins " + LONGUEUR_MIN_SECRET + " caractères.");
        return new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }

    @Bean
    @AdminActif
    JwtEncoder encodeurJetons(SecretKey cle) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(cle));
    }

    @Bean
    @AdminActif
    JwtDecoder decodeurJetons(SecretKey cle) {
        return NimbusJwtDecoder.withSecretKey(cle).macAlgorithm(MacAlgorithm.HS256).build();
    }

    private static HttpSecurity sansEtat(HttpSecurity http) throws Exception {
        // API sans session ni cookie : pas de CSRF possible, le jeton voyage dans l'en-tête Authorization
        return http.csrf(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
    }
}
