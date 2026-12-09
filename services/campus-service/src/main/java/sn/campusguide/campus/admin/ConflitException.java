package sn.campusguide.campus.admin;

/** Le brouillon a changé depuis sa lecture (autre onglet, autre éditeur), ou l'élément existe déjà : 409. */
public class ConflitException extends RuntimeException {
    public ConflitException(String message) {
        super(message);
    }
}
