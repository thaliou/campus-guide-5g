package sn.campusguide.campus.admin.fichiers;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;

/**
 * Lecture publique (le guide affiche ces images), présente même quand l'outil d'administration est désactivé.
 * Le contenu ne change jamais pour un nom donné (empreinte) : cache d'un an. Les SVG sont servis sans droit
 * d'exécuter de script, pour qu'un plan piégé ne puisse rien faire s'il est ouvert directement.
 */
@RestController
public class FichierLectureController {

    private final FichierService service;

    FichierLectureController(FichierService service) {
        this.service = service;
    }

    @GetMapping("/api/sites/{siteId}/fichiers/{nom}")
    ResponseEntity<byte[]> lire(@PathVariable String siteId, @PathVariable String nom) {
        var f = service.lire(siteId, nom);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(f.type()))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox")
                .body(f.contenu());
    }
}
