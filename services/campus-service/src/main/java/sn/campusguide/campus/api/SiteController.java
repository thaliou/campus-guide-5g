package sn.campusguide.campus.api;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import sn.campusguide.campus.admin.publication.PublicationService;
import sn.campusguide.campus.application.SiteService;
import sn.campusguide.campus.application.SiteService.SiteResume;
import sn.campusguide.campus.document.CampusDocument;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

/** Un site = un campus entier (EPT, UAM…). Ses lieux sont les destinations proposées. */
@RestController
@RequestMapping("/api/sites")
public class SiteController {

    private final SiteService service;
    private final PublicationService publication;
    private final String jetonAdmin;

    public SiteController(SiteService service, PublicationService publication, @Value("${campus.admin-token:}") String jetonAdmin) {
        this.service = service;
        this.publication = publication;
        this.jetonAdmin = jetonAdmin;
    }

    @GetMapping
    public List<SiteResume> lister() {
        return service.lister();
    }

    /** École, plan, départs et lieux du site : ce dont l'interface a besoin pour s'afficher. */
    @GetMapping("/{siteId}")
    public CampusDocument apercu(@PathVariable String siteId) {
        return service.apercu(siteId);
    }

    /** Le site complet au format campus.json, en téléchargement (pour générer la version statique hors ligne). */
    @GetMapping("/{siteId}/export")
    public ResponseEntity<CampusDocument> exporter(@PathVariable String siteId) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + siteId + "-campus.json\"")
                .body(service.exporter(siteId));
    }

    /**
     * Crée un site à partir d'un campus.json. Identifiant : {@code ?id=uam}, sinon déduit de ecole.nom.
     * Exige l'en-tête X-Admin-Token. Préférer l'outil d'administration (/admin), qui passe par un brouillon.
     */
    @PostMapping("/import")
    public ResponseEntity<SiteResume> importer(@RequestHeader(name = "X-Admin-Token", required = false) String jeton,
                                               @RequestParam(required = false) String id,
                                               @RequestBody CampusDocument doc) {
        verifierJeton(jeton);
        var siteId = id != null ? id : SiteService.identifiantPropose(doc);
        if (siteId == null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Indiquez l'identifiant du site : POST /api/sites/import?id=uam");
        verifierFormat(siteId);
        service.creer(siteId, doc);
        publication.enregistrerVersionExterne(siteId, "Import par l'API (X-Admin-Token)");
        var resume = service.lister().stream().filter(s -> s.id().equals(siteId)).findFirst().orElseThrow();
        return ResponseEntity.created(URI.create("/api/sites/" + siteId)).body(resume);
    }

    /** Remplace tout le contenu d'un site (ou le crée). Exige l'en-tête X-Admin-Token. */
    @PutMapping("/{siteId}")
    public ResponseEntity<Void> remplacer(@RequestHeader(name = "X-Admin-Token", required = false) String jeton,
                                          @PathVariable String siteId, @RequestBody CampusDocument doc) {
        verifierJeton(jeton);
        verifierFormat(siteId);
        var existait = service.existe(siteId);
        service.remplacer(siteId, doc);
        publication.enregistrerVersionExterne(siteId, "Remplacement par l'API (X-Admin-Token)");
        return existait ? ResponseEntity.noContent().build() : ResponseEntity.created(URI.create("/api/sites/" + siteId)).build();
    }

    private void verifierJeton(String jeton) {
        if (jetonAdmin.isBlank())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Import désactivé : définissez CAMPUS_ADMIN_TOKEN.");
        if (jeton == null || !MessageDigest.isEqual(jeton.getBytes(StandardCharsets.UTF_8), jetonAdmin.getBytes(StandardCharsets.UTF_8)))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "En-tête X-Admin-Token absent ou incorrect.");
    }

    private static void verifierFormat(String siteId) {
        if (!SiteService.FORMAT_ID.matcher(siteId).matches())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Identifiant de site invalide : « " + siteId + " » (minuscules, chiffres et tirets, ex. uam).");
    }
}
