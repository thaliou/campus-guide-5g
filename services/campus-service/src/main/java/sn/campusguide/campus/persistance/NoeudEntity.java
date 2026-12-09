package sn.campusguide.campus.persistance;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

/** Point du graphe des allées (porte, carrefour, départ), en pixels du plan. */
@Entity
@Table(name = "noeud")
@IdClass(CleSite.class)
public class NoeudEntity {

    @Id
    private String siteId;
    @Id
    private String id;
    private int x;
    private int y;
    private String nom;
    private int ordre;

    protected NoeudEntity() {}

    public NoeudEntity(String siteId, String id, int x, int y, String nom, int ordre) {
        this.siteId = siteId;
        this.id = id;
        this.x = x;
        this.y = y;
        this.nom = nom;
        this.ordre = ordre;
    }

    public String getSiteId() { return siteId; }
    public String getId() { return id; }
    public int getX() { return x; }
    public int getY() { return y; }
    public String getNom() { return nom; }
    public int getOrdre() { return ordre; }
}
