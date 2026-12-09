package sn.campusguide.campus.admin.brouillon;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

import java.time.Instant;

/** Le brouillon d'un site : un campus.json complet (texte JSON) que l'outil modifie avant publication. */
@Entity
@Table(name = "site_brouillon")
public class BrouillonEntity {

    @Id
    private String siteId;
    private String document;
    /** Verrou optimiste : deux modifications partant de la même révision ne peuvent pas réussir toutes les deux. */
    @Version
    private int revision;
    private Instant modifieLe;
    private String modifiePar;

    protected BrouillonEntity() {}

    public BrouillonEntity(String siteId, String document, String modifiePar) {
        this.siteId = siteId;
        this.document = document;
        this.modifieLe = Instant.now();
        this.modifiePar = modifiePar;
    }

    public String getSiteId() { return siteId; }
    public String getDocument() { return document; }
    public int getRevision() { return revision; }
    public Instant getModifieLe() { return modifieLe; }
    public String getModifiePar() { return modifiePar; }

    public void modifier(String document, String par) {
        this.document = document;
        this.modifieLe = Instant.now();
        this.modifiePar = par;
    }
}
