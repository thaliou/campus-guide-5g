package sn.campusguide.campus.admin;

import java.util.List;

/** Le brouillon ne peut pas être publié ; {@link #problemes()} dit pourquoi, en clair. */
public class PublicationImpossibleException extends RuntimeException {

    private final List<String> problemes;

    public PublicationImpossibleException(List<String> problemes) {
        super("Publication impossible : " + String.join(" ; ", problemes));
        this.problemes = List.copyOf(problemes);
    }

    public List<String> problemes() {
        return problemes;
    }
}
