package sn.campusguide.campus.admin.publication;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.campusguide.campus.admin.ConflitException;
import sn.campusguide.campus.admin.DonneeInvalideException;
import sn.campusguide.campus.admin.IntrouvableException;
import sn.campusguide.campus.admin.PublicationImpossibleException;
import sn.campusguide.campus.admin.brouillon.BrouillonService;
import sn.campusguide.campus.admin.brouillon.Documents;
import sn.campusguide.campus.admin.journal.Journal;
import sn.campusguide.campus.application.SiteService;
import sn.campusguide.campus.document.CampusDocument;
import sn.campusguide.campus.document.ValidateurCampus;

import java.util.ArrayList;
import java.util.List;

/**
 * Publier = rendre le brouillon visible des visiteurs : il remplace le contenu publié (tables lues par le guide et
 * navigation-service) et devient une version numérotée, figée. Restaurer = republier une ancienne version.
 */
@Service
public class PublicationService {

    /** Événement publié après validation de la transaction : navigation-service doit recharger le graphe du site. */
    public record SitePublie(String siteId) {}

    private final SiteService sites;
    private final BrouillonService brouillons;
    private final VersionRepository versions;
    private final Documents documents;
    private final Journal journal;
    private final ApplicationEventPublisher evenements;

    public PublicationService(SiteService sites, BrouillonService brouillons, VersionRepository versions, Documents documents,
                              Journal journal, ApplicationEventPublisher evenements) {
        this.sites = sites;
        this.brouillons = brouillons;
        this.versions = versions;
        this.documents = documents;
        this.journal = journal;
        this.evenements = evenements;
    }

    /** Problèmes qui empêchent de publier ce document (vide = publiable). */
    public static List<String> problemes(CampusDocument doc) {
        var pb = new ArrayList<>(ValidateurCampus.problemes(doc));
        if (pb.isEmpty()) pb.addAll(Accessibilite.problemes(doc));
        return pb;
    }

    /** Publie le brouillon à la révision lue par l'éditeur (pas une version modifiée entre-temps par quelqu'un d'autre). */
    @Transactional
    public VersionResume publier(String siteId, int revision, String commentaire, String auteur) {
        var b = brouillons.lire(siteId);
        if (b.revision() != revision)
            throw new ConflitException("Le brouillon a été modifié entre-temps. Rechargez la page avant de publier.");
        var pb = problemes(b.document());
        if (!pb.isEmpty()) throw new PublicationImpossibleException(pb);
        return enregistrer(siteId, b.document(), texte(commentaire), auteur, "PUBLICATION");
    }

    /** Republie l'ancienne version n (qui devient la version la plus récente) et remet le brouillon dessus. */
    @Transactional
    public VersionResume restaurer(String siteId, int numero, String auteur) {
        var doc = document(siteId, numero);
        var pb = problemes(doc);
        if (!pb.isEmpty()) throw new PublicationImpossibleException(pb);
        var v = enregistrer(siteId, doc, "Restauration de la version " + numero, auteur, "RESTAURATION");
        brouillons.reinitialiser(siteId, doc, auteur);
        return v;
    }

    /**
     * Le contenu publié a été remplacé hors de l'outil (ancienne API avec X-Admin-Token) : on en fait une version
     * et le brouillon repart de là, pour que l'historique reste complet.
     */
    @Transactional
    public void enregistrerVersionExterne(String siteId, String commentaire) {
        var doc = sites.exporter(siteId);
        versions.save(new VersionEntity(siteId, prochainNumero(siteId), documents.texte(doc), commentaire, "api"));
        brouillons.reinitialiser(siteId, doc, "api");
        journal.ecrire("api", siteId, "PUBLICATION", commentaire);
        evenements.publishEvent(new SitePublie(siteId));
    }

    /** Sites publiés avant l'outil (EPT, UAM…) : leur contenu actuel devient la version 1, et leur brouillon. */
    @Transactional
    public void initialiser(String siteId) {
        if (versions.existsBySiteId(siteId)) return;
        var doc = sites.exporter(siteId);
        versions.save(new VersionEntity(siteId, 1, documents.texte(doc), "Version initiale", "systeme"));
        brouillons.initialiserSiAbsent(siteId, doc);
    }

    @Transactional(readOnly = true)
    public List<VersionResume> historique(String siteId) {
        return versions.historique(siteId);
    }

    @Transactional(readOnly = true)
    public List<VersionResume> dernieres() {
        return versions.dernieres();
    }

    @Transactional(readOnly = true)
    public CampusDocument document(String siteId, int numero) {
        return versions.findById(new VersionEntity.Cle(siteId, numero)).map(v -> documents.lire(v.getDocument()))
                .orElseThrow(() -> new IntrouvableException("Version inconnue : " + numero));
    }

    /** Le brouillon diffère-t-il de la dernière version publiée ? (même sérialisation : comparaison du texte) */
    @Transactional(readOnly = true)
    public boolean aPublier(String siteId, CampusDocument brouillon) {
        return versions.findFirstBySiteIdOrderByNumeroDesc(siteId).map(v -> !v.getDocument().equals(documents.texte(brouillon))).orElse(true);
    }

    private VersionResume enregistrer(String siteId, CampusDocument doc, String commentaire, String auteur, String action) {
        sites.remplacer(siteId, doc);   // tout ou rien : en cas d'erreur, rien n'est publié
        var v = versions.save(new VersionEntity(siteId, prochainNumero(siteId), documents.texte(doc), commentaire, auteur));
        journal.ecrire(auteur, siteId, action, "version " + v.getNumero() + (commentaire != null ? " : " + commentaire : ""));
        evenements.publishEvent(new SitePublie(siteId));
        return new VersionResume(siteId, v.getNumero(), v.getCommentaire(), v.getPublieLe(), v.getPubliePar());
    }

    private int prochainNumero(String siteId) {
        return versions.findFirstBySiteIdOrderByNumeroDesc(siteId).map(v -> v.getNumero() + 1).orElse(1);
    }

    private static String texte(String commentaire) {
        if (commentaire == null || commentaire.isBlank()) return null;
        if (commentaire.length() > 300) throw new DonneeInvalideException("Le commentaire ne doit pas dépasser 300 caractères.");
        return commentaire.strip();
    }
}
