package sn.campusguide.campus.admin.utilisateurs;

import java.util.Set;

/** L'utilisateur à l'origine d'une requête, relu en base à chaque requête (un compte désactivé est refusé aussitôt). */
public record CompteConnecte(long id, String identifiant, String nom, Role role, Set<String> sites) {

    public boolean estAdmin() {
        return role == Role.ADMIN;
    }

    /** ADMIN : tous les sites ; EDITEUR : ceux qui lui sont attribués. */
    public boolean peutGerer(String siteId) {
        return estAdmin() || sites.contains(siteId);
    }

    static CompteConnecte de(UtilisateurEntity u) {
        return new CompteConnecte(u.getId(), u.getIdentifiant(), u.getNom(), u.getRole(), Set.copyOf(u.getSites()));
    }
}
