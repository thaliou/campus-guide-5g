package sn.campusguide.campus.admin.securite;

import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import sn.campusguide.campus.admin.AdminActif;
import sn.campusguide.campus.admin.AdminProperties;
import sn.campusguide.campus.admin.utilisateurs.CompteConnecte;

import java.time.Duration;
import java.time.Instant;

/** Jetons de connexion à l'outil d'administration (JWT signé HS256). */
@Service
@AdminActif
public class JetonService {

    public record Jeton(String valeur, Instant expireLe) {}

    private final JwtEncoder encodeur;
    private final Duration duree;

    public JetonService(JwtEncoder encodeur, AdminProperties config) {
        this.encodeur = encodeur;
        this.duree = config.dureeJeton() != null ? config.dureeJeton() : Duration.ofHours(8);
    }

    public Jeton emettre(CompteConnecte compte) {
        var maintenant = Instant.now();
        var expire = maintenant.plus(duree);
        var revendications = JwtClaimsSet.builder()
                .issuer("campus-service")
                .subject(Long.toString(compte.id()))
                .claim("identifiant", compte.identifiant())
                .issuedAt(maintenant)
                .expiresAt(expire)
                .build();
        var entete = JwsHeader.with(MacAlgorithm.HS256).build();
        return new Jeton(encodeur.encode(JwtEncoderParameters.from(entete, revendications)).getTokenValue(), expire);
    }
}
