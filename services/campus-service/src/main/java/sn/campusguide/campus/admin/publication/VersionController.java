package sn.campusguide.campus.admin.publication;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import sn.campusguide.campus.admin.Acces;
import sn.campusguide.campus.admin.AdminActif;
import sn.campusguide.campus.admin.brouillon.BrouillonService;
import sn.campusguide.campus.admin.utilisateurs.CompteConnecte;
import sn.campusguide.campus.document.CampusDocument;

import java.util.List;

/** Publication du brouillon, historique des versions, restauration. */
@RestController
@RequestMapping("/api/admin/sites/{siteId}")
@AdminActif
public class VersionController {

    public record Publication(String commentaire) {}

    /**
     * Ce que l'écran « Publier » affiche : {@code problemes} empêchent de publier ; {@code avertissements} sont à vérifier
     * mais n'empêchent pas la publication.
     */
    public record EtatPublication(boolean aPublier, List<String> problemes, List<String> avertissements,
                                  List<String> pointsARelier, List<VersionResume> versions) {}

    private final PublicationService service;
    private final BrouillonService brouillons;

    public VersionController(PublicationService service, BrouillonService brouillons) {
        this.service = service;
        this.brouillons = brouillons;
    }

    @GetMapping("/versions")
    public EtatPublication etat(@PathVariable String siteId, @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        var doc = brouillons.lire(siteId).document();
        var problemes = PublicationService.problemes(doc);
        var avertissements = new java.util.ArrayList<String>();
        // Un point posé sur une allée sans y être relié : souvent la cause d'un lieu inaccessible (signalé même alors)
        var surAllees = BrouillonService.pointsSurAllees(doc);
        surAllees.forEach((n, e) -> {
            var nom = doc.noeuds().get(n).nom();
            avertissements.add("Point posé sur une allée sans y être relié : %s, sur l'allée %s".formatted(nom != null ? nom + " (" + n + ")" : n, e));
        });
        if (problemes.isEmpty()) avertissements.addAll(Accessibilite.avertissements(doc));
        return new EtatPublication(service.aPublier(siteId, doc), problemes, avertissements, List.copyOf(surAllees.keySet()),
                service.historique(siteId));
    }

    @GetMapping("/versions/{numero}")
    public CampusDocument version(@PathVariable String siteId, @PathVariable int numero, @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        return service.document(siteId, numero);
    }

    @PostMapping("/publier")
    public VersionResume publier(@PathVariable String siteId, @RequestParam int revision, @RequestBody(required = false) Publication p,
                                 @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        return service.publier(siteId, revision, p != null ? p.commentaire() : null, moi.identifiant());
    }

    @PostMapping("/versions/{numero}/restaurer")
    public VersionResume restaurer(@PathVariable String siteId, @PathVariable int numero, @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        return service.restaurer(siteId, numero, moi.identifiant());
    }
}
