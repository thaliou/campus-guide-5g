package sn.campusguide.campus.persistance;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Allée praticable dans les deux sens entre deux nœuds. */
@Entity
@Table(name = "arete")
public class AreteEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String siteId;
    @Column(name = "noeud_a")
    private String noeudA;
    @Column(name = "noeud_b")
    private String noeudB;
    private int ordre;

    protected AreteEntity() {}

    public AreteEntity(String siteId, String noeudA, String noeudB, int ordre) {
        this.siteId = siteId;
        this.noeudA = noeudA;
        this.noeudB = noeudB;
        this.ordre = ordre;
    }

    public String getNoeudA() { return noeudA; }
    public String getNoeudB() { return noeudB; }
    public int getOrdre() { return ordre; }
}
