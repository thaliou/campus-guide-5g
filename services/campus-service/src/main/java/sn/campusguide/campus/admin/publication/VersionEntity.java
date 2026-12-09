package sn.campusguide.campus.admin.publication;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import org.hibernate.annotations.Immutable;

import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;

/** Une version publiée d'un site : numérotée, figée (un trigger SQL interdit aussi toute modification). */
@Entity
@Table(name = "site_version")
@IdClass(VersionEntity.Cle.class)
@Immutable
public class VersionEntity {

    /** Clé : (site, numéro). */
    public static class Cle implements Serializable {
        private String siteId;
        private int numero;

        protected Cle() {}

        public Cle(String siteId, int numero) {
            this.siteId = siteId;
            this.numero = numero;
        }

        @Override
        public boolean equals(Object o) {
            return o instanceof Cle c && Objects.equals(siteId, c.siteId) && numero == c.numero;
        }

        @Override
        public int hashCode() {
            return Objects.hash(siteId, numero);
        }
    }

    @Id
    private String siteId;
    @Id
    private int numero;
    private String document;
    private String commentaire;
    private Instant publieLe;
    private String publiePar;

    protected VersionEntity() {}

    public VersionEntity(String siteId, int numero, String document, String commentaire, String publiePar) {
        this.siteId = siteId;
        this.numero = numero;
        this.document = document;
        this.commentaire = commentaire;
        this.publieLe = Instant.now();
        this.publiePar = publiePar;
    }

    public String getSiteId() { return siteId; }
    public int getNumero() { return numero; }
    public String getDocument() { return document; }
    public String getCommentaire() { return commentaire; }
    public Instant getPublieLe() { return publieLe; }
    public String getPubliePar() { return publiePar; }
}
