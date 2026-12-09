package sn.campusguide.campus.admin.brouillon;

import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import sn.campusguide.campus.admin.Acces;
import sn.campusguide.campus.admin.AdminActif;
import sn.campusguide.campus.admin.brouillon.BrouillonService.Brouillon;
import sn.campusguide.campus.admin.brouillon.BrouillonService.SaisieAllees;
import sn.campusguide.campus.admin.brouillon.BrouillonService.SaisieDepart;
import sn.campusguide.campus.admin.brouillon.BrouillonService.SaisieEchelle;
import sn.campusguide.campus.admin.brouillon.BrouillonService.SaisieInfos;
import sn.campusguide.campus.admin.brouillon.BrouillonService.SaisieLieu;
import sn.campusguide.campus.admin.brouillon.BrouillonService.SaisiePlan;
import sn.campusguide.campus.admin.utilisateurs.CompteConnecte;
import sn.campusguide.campus.document.CampusDocument;

/**
 * Modification du brouillon d'un site. Chaque écriture précise la révision lue ({@code ?revision=}) et renvoie
 * le brouillon à jour avec sa nouvelle révision.
 */
@RestController
@RequestMapping("/api/admin/sites/{siteId}/brouillon")
@AdminActif
public class BrouillonController {

    private final BrouillonService service;

    public BrouillonController(BrouillonService service) {
        this.service = service;
    }

    @GetMapping
    public Brouillon lire(@PathVariable String siteId, @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        return service.lire(siteId);
    }

    /** Le brouillon au format campus.json, en téléchargement. */
    @GetMapping("/export")
    public ResponseEntity<CampusDocument> exporter(@PathVariable String siteId, @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + siteId + "-campus.json\"")
                .body(service.lire(siteId).document());
    }

    /** Remplace le brouillon par un campus.json. */
    @PutMapping
    public Brouillon importer(@PathVariable String siteId, @RequestParam int revision, @RequestBody CampusDocument doc,
                              @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        return service.importer(siteId, revision, doc, moi.identifiant());
    }

    @PutMapping("/infos")
    public Brouillon infos(@PathVariable String siteId, @RequestParam int revision, @RequestBody SaisieInfos s,
                           @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        return service.modifierInfos(siteId, revision, s, moi.identifiant());
    }

    @PutMapping("/plan")
    public Brouillon plan(@PathVariable String siteId, @RequestParam int revision, @RequestBody SaisiePlan s,
                          @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        return service.modifierPlan(siteId, revision, s, moi.identifiant());
    }

    @PutMapping("/echelle")
    public Brouillon echelle(@PathVariable String siteId, @RequestParam int revision, @RequestBody SaisieEchelle s,
                             @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        return service.reglerEchelle(siteId, revision, s, moi.identifiant());
    }

    @PostMapping("/lieux")
    public Brouillon ajouterLieu(@PathVariable String siteId, @RequestParam int revision, @RequestBody SaisieLieu s,
                                 @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        return service.ajouterLieu(siteId, revision, s, moi.identifiant());
    }

    @PutMapping("/lieux/{lieuId}")
    public Brouillon modifierLieu(@PathVariable String siteId, @PathVariable String lieuId, @RequestParam int revision,
                                  @RequestBody SaisieLieu s, @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        return service.modifierLieu(siteId, revision, lieuId, s, moi.identifiant());
    }

    @DeleteMapping("/lieux/{lieuId}")
    public Brouillon supprimerLieu(@PathVariable String siteId, @PathVariable String lieuId, @RequestParam int revision,
                                   @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        return service.supprimerLieu(siteId, revision, lieuId, moi.identifiant());
    }

    /** Modifications du graphe des allées (tracés, points, suppressions), appliquées ensemble. */
    @PostMapping("/allees")
    public BrouillonService.ResultatAllees allees(@PathVariable String siteId, @RequestParam int revision, @RequestBody SaisieAllees s,
                            @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        return service.modifierAllees(siteId, revision, s, moi.identifiant());
    }

    @PostMapping("/departs")
    public Brouillon ajouterDepart(@PathVariable String siteId, @RequestParam int revision, @RequestBody SaisieDepart s,
                                   @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        return service.ajouterDepart(siteId, revision, s, moi.identifiant());
    }

    @PutMapping("/departs/{departId}")
    public Brouillon modifierDepart(@PathVariable String siteId, @PathVariable String departId, @RequestParam int revision,
                                    @RequestBody SaisieDepart s, @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        return service.modifierDepart(siteId, revision, departId, s, moi.identifiant());
    }

    @DeleteMapping("/departs/{departId}")
    public Brouillon supprimerDepart(@PathVariable String siteId, @PathVariable String departId, @RequestParam int revision,
                                     @AuthenticationPrincipal CompteConnecte moi) {
        Acces.verifier(moi, siteId);
        return service.supprimerDepart(siteId, revision, departId, moi.identifiant());
    }
}
