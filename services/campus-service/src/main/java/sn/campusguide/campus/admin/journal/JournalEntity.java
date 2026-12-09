package sn.campusguide.campus.admin.journal;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/** Une ligne du journal des modifications : qui, quoi, quand. */
@Entity
@Table(name = "journal")
public class JournalEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Instant quand;
    private String utilisateur;
    private String siteId;
    private String action;
    private String detail;

    protected JournalEntity() {}

    public JournalEntity(String utilisateur, String siteId, String action, String detail) {
        this.quand = Instant.now();
        this.utilisateur = utilisateur;
        this.siteId = siteId;
        this.action = action;
        this.detail = detail;
    }

    public Long getId() { return id; }
    public Instant getQuand() { return quand; }
    public String getUtilisateur() { return utilisateur; }
    public String getSiteId() { return siteId; }
    public String getAction() { return action; }
    public String getDetail() { return detail; }
}
