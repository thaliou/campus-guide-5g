package sn.campusguide.campus.admin.fichiers;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import sn.campusguide.campus.persistance.CleSite;

import java.time.Instant;

/** Une image téléversée (plan, photo). Son identifiant est l'empreinte SHA-256 de son contenu. */
@Entity
@Table(name = "fichier")
@IdClass(CleSite.class)
public class FichierEntity {

    @Id
    private String siteId;
    @Id
    private String id;
    private String type;
    private int taille;
    private byte[] contenu;
    private Instant creeLe;
    private String creePar;

    protected FichierEntity() {}

    public FichierEntity(String siteId, String id, String type, byte[] contenu, String creePar) {
        this.siteId = siteId;
        this.id = id;
        this.type = type;
        this.taille = contenu.length;
        this.contenu = contenu;
        this.creeLe = Instant.now();
        this.creePar = creePar;
    }

    public String getSiteId() { return siteId; }
    public String getId() { return id; }
    public String getType() { return type; }
    public int getTaille() { return taille; }
    public byte[] getContenu() { return contenu; }
}
