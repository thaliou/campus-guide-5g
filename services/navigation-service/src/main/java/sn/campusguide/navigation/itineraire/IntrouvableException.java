package sn.campusguide.navigation.itineraire;

/** Site, départ ou lieu inconnu. */
public class IntrouvableException extends RuntimeException {
    public IntrouvableException(String message) {
        super(message);
    }
}
