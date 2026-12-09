package sn.campusguide.campus.persistance;

import java.io.Serializable;
import java.util.Objects;

/** Clé des nœuds, départs et lieux : leur identifiant n'est unique qu'à l'intérieur d'un site. */
public class CleSite implements Serializable {

    private String siteId;
    private String id;

    protected CleSite() {}

    public CleSite(String siteId, String id) {
        this.siteId = siteId;
        this.id = id;
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof CleSite c && Objects.equals(siteId, c.siteId) && Objects.equals(id, c.id);
    }

    @Override
    public int hashCode() {
        return Objects.hash(siteId, id);
    }
}
