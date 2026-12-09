package sn.campusguide.campus.persistance;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import sn.campusguide.campus.document.CampusDocument;

/** Allée entre deux nœuds ; par défaut praticable par tous et dans les deux sens (voir CampusDocument.Arete). */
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
    private boolean escalier;
    private boolean accessibleFauteuil = true;
    private boolean sensUnique;
    private String libelle;

    protected AreteEntity() {}

    public AreteEntity(String siteId, String noeudA, String noeudB, int ordre) {
        this.siteId = siteId;
        this.noeudA = noeudA;
        this.noeudB = noeudB;
        this.ordre = ordre;
    }

    public AreteEntity(String siteId, CampusDocument.Arete a, int ordre) {
        this(siteId, a.de(), a.a(), ordre);
        this.escalier = a.escalier();
        this.accessibleFauteuil = a.accessibleFauteuil();
        this.sensUnique = a.sensUnique();
        this.libelle = a.libelle();
    }

    public CampusDocument.Arete versDocument() {
        return new CampusDocument.Arete(noeudA, noeudB, escalier, accessibleFauteuil, sensUnique, libelle);
    }

    public String getNoeudA() { return noeudA; }
    public String getNoeudB() { return noeudB; }
    public int getOrdre() { return ordre; }
}
