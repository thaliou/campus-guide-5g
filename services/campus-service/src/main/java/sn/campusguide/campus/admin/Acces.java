package sn.campusguide.campus.admin;

import org.springframework.security.access.AccessDeniedException;
import sn.campusguide.campus.admin.utilisateurs.CompteConnecte;

/** Un EDITEUR ne touche qu'aux sites qui lui sont attribués : 403 sinon. */
public final class Acces {

    private Acces() {}

    public static void verifier(CompteConnecte compte, String siteId) {
        if (compte == null || !compte.peutGerer(siteId))
            throw new AccessDeniedException("Ce site ne vous est pas attribué.");
    }
}
