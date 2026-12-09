package sn.campusguide.campus.persistance;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

/** Destination proposée à l'utilisateur. */
@Entity
@Table(name = "lieu")
@IdClass(CleSite.class)
public class LieuEntity {

    @Id
    private String siteId;
    @Id
    private String id;
    private String nom;
    private String categorie;
    private String noeud;
    private String photo;
    private String description;
    private String horaires;
    private int ordre;

    protected LieuEntity() {}

    public LieuEntity(String siteId, String id, String nom, String categorie, String noeud, String photo, String description,
                      String horaires, int ordre) {
        this.siteId = siteId;
        this.id = id;
        this.nom = nom;
        this.categorie = categorie;
        this.noeud = noeud;
        this.photo = photo;
        this.description = description;
        this.horaires = horaires;
        this.ordre = ordre;
    }

    public String getSiteId() { return siteId; }
    public String getId() { return id; }
    public String getNom() { return nom; }
    public String getCategorie() { return categorie; }
    public String getNoeud() { return noeud; }
    public String getPhoto() { return photo; }
    public String getDescription() { return description; }
    public String getHoraires() { return horaires; }
    public int getOrdre() { return ordre; }
}
