package sn.campusguide.campus.admin;

/** Lieu, départ, version, compte ou fichier inconnu : 404. */
public class IntrouvableException extends RuntimeException {
    public IntrouvableException(String message) {
        super(message);
    }
}
