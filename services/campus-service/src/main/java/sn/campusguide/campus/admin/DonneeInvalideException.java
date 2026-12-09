package sn.campusguide.campus.admin;

/** Saisie refusée (champ obligatoire vide, valeur hors limites…) : 400, avec un message lisible par le gestionnaire. */
public class DonneeInvalideException extends RuntimeException {
    public DonneeInvalideException(String message) {
        super(message);
    }
}
