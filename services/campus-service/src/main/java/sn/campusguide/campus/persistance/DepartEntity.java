package sn.campusguide.campus.persistance;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

/** Point de départ, repéré par un QR code (?depart=id). */
@Entity
@Table(name = "depart")
@IdClass(CleSite.class)
public class DepartEntity {

    @Id
    private String siteId;
    @Id
    private String id;
    private String nom;
    private String noeud;
    private int ordre;

    protected DepartEntity() {}

    public DepartEntity(String siteId, String id, String nom, String noeud, int ordre) {
        this.siteId = siteId;
        this.id = id;
        this.nom = nom;
        this.noeud = noeud;
        this.ordre = ordre;
    }

    public String getSiteId() { return siteId; }
    public String getId() { return id; }
    public String getNom() { return nom; }
    public String getNoeud() { return noeud; }
    public int getOrdre() { return ordre; }
}
