package sn.campusguide.campus.admin.securite;

import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import sn.campusguide.campus.admin.utilisateurs.CompteConnecte;

import java.util.List;

/** Requête authentifiée par jeton : le principal est le {@link CompteConnecte} (rôle ROLE_ADMIN ou ROLE_EDITEUR). */
public class AuthentificationCompte extends AbstractAuthenticationToken {

    private final CompteConnecte compte;
    private final transient Jwt jeton;

    public AuthentificationCompte(CompteConnecte compte, Jwt jeton) {
        super(List.of(new SimpleGrantedAuthority("ROLE_" + compte.role().name())));
        this.compte = compte;
        this.jeton = jeton;
        setAuthenticated(true);
    }

    @Override
    public CompteConnecte getPrincipal() { return compte; }

    @Override
    public Jwt getCredentials() { return jeton; }

    @Override
    public String getName() { return compte.identifiant(); }
}
