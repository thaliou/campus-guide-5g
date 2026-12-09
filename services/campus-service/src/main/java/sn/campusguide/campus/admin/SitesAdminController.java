package sn.campusguide.campus.admin;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import sn.campusguide.campus.admin.brouillon.BrouillonService;
import sn.campusguide.campus.admin.brouillon.BrouillonService.Brouillon;
import sn.campusguide.campus.admin.journal.Journal;
import sn.campusguide.campus.admin.publication.PublicationService;
import sn.campusguide.campus.admin.publication.VersionResume;
import sn.campusguide.campus.admin.utilisateurs.CompteConnecte;
import sn.campusguide.campus.application.SiteService;
import sn.campusguide.campus.document.CampusDocument;
import sn.campusguide.campus.document.ValidateurCampus;

import java.time.Instant;
import java.util.List;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Les sites vus par l'outil : chacun a un brouillon, et une version publiée s'il a déjà été publié. */
@RestController
@RequestMapping("/api/admin")
@AdminActif
public class SitesAdminController {

    public record SiteAdmin(String id, String nom, Integer versionPubliee, Instant publieLe, boolean aPublier,
                            Instant modifieLe, String modifiePar) {}

    public record NouveauSite(String id, String nom) {}

    private final BrouillonService brouillons;
    private final PublicationService publication;
    private final SuppressionSite suppression;
    private final Journal journal;

    public SitesAdminController(BrouillonService brouillons, PublicationService publication, SuppressionSite suppression, Journal journal) {
        this.brouillons = brouillons;
        this.publication = publication;
        this.suppression = suppression;
        this.journal = journal;
    }

    /** Les sites que le compte peut gérer : tous pour un ADMIN, ceux qui lui sont attribués pour un EDITEUR. */
    @GetMapping("/sites")
    public List<SiteAdmin> sites(@AuthenticationPrincipal CompteConnecte moi) {
        var publiees = publication.dernieres().stream().collect(Collectors.toMap(VersionResume::siteId, Function.identity()));
        return brouillons.tous().stream()
                .filter(b -> moi.peutGerer(b.siteId()))
                .map(b -> {
                    var v = publiees.get(b.siteId());
                    var nom = b.document().ecole() != null && b.document().ecole().nom() != null ? b.document().ecole().nom() : b.siteId();
                    return new SiteAdmin(b.siteId(), nom, v != null ? v.numero() : null, v != null ? v.publieLe() : null,
                            publication.aPublier(b.siteId(), b.document()), b.modifieLe(), b.modifiePar());
                })
                .toList();
    }

    @PostMapping("/sites")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    public Brouillon creer(@RequestBody NouveauSite s, @AuthenticationPrincipal CompteConnecte moi) {
        return brouillons.creer(s.id(), s.nom(), moi.identifiant());
    }

    /**
     * Nouveau site à partir d'un campus.json (dossier de carte existant). Il arrive en brouillon :
     * les visiteurs ne le voient qu'après « Publier ».
     */
    @PostMapping("/sites/import")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    public Brouillon importer(@RequestParam(required = false) String id, @RequestBody CampusDocument doc,
                              @AuthenticationPrincipal CompteConnecte moi) {
        var pb = ValidateurCampus.problemes(doc);
        if (!pb.isEmpty()) throw new DonneeInvalideException("campus.json invalide : " + String.join(" ; ", pb));
        var siteId = id != null && !id.isBlank() ? id : SiteService.identifiantPropose(doc);
        var nom = doc.ecole() != null && doc.ecole().nom() != null ? doc.ecole().nom() : siteId;
        var b = brouillons.creer(siteId, nom, moi.identifiant());
        brouillons.reinitialiser(siteId, doc, moi.identifiant());
        journal.ecrire(moi.identifiant(), siteId, "BROUILLON_IMPORTE", "campus.json importé à la création");
        return brouillons.lire(b.siteId());
    }

    /** Supprime un site entier (contenu publié, brouillon, versions, images). Le journal en garde la trace. */
    @DeleteMapping("/sites/{siteId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    public void supprimer(@PathVariable String siteId, @AuthenticationPrincipal CompteConnecte moi) {
        suppression.supprimer(siteId, moi.identifiant());
    }

    @GetMapping("/journal")
    public List<Journal.Ligne> journal(@RequestParam(required = false) String site, @AuthenticationPrincipal CompteConnecte moi) {
        if (site != null) {
            Acces.verifier(moi, site);
            return journal.lire(List.of(site));
        }
        return journal.lire(moi.estAdmin() ? null : moi.sites());
    }
}
