package sn.campusguide.campus.application;

import java.util.List;

/** Le campus.json fourni contient des erreurs ; {@link #problemes()} les liste toutes. */
public class CampusInvalideException extends RuntimeException {

    private final List<String> problemes;

    public CampusInvalideException(List<String> problemes) {
        super("campus.json contient des erreurs : " + String.join(" ; ", problemes));
        this.problemes = List.copyOf(problemes);
    }

    public List<String> problemes() {
        return problemes;
    }
}
