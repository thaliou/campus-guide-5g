package sn.campusguide.campus.admin.securite;

/** Identifiant ou mot de passe incorrect, ou compte désactivé : 401, même message dans tous les cas. */
public class ConnexionRefuseeException extends RuntimeException {
    public ConnexionRefuseeException() {
        super("Identifiant ou mot de passe incorrect.");
    }
}
