package sn.campusguide.campus.admin.fichiers;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import sn.campusguide.campus.admin.Acces;
import sn.campusguide.campus.admin.AdminActif;
import sn.campusguide.campus.admin.utilisateurs.CompteConnecte;

import java.io.IOException;

/** Téléversement d'une image dans l'outil d'administration. */
@RestController
@AdminActif
public class FichierController {

    public record Televerse(String chemin) {}

    private final FichierService service;

    public FichierController(FichierService service) {
        this.service = service;
    }

    @PostMapping("/api/admin/sites/{siteId}/fichiers")
    @ResponseStatus(HttpStatus.CREATED)
    public Televerse televerser(@PathVariable String siteId, @RequestParam("fichier") MultipartFile fichier,
                                @AuthenticationPrincipal CompteConnecte moi) throws IOException {
        Acces.verifier(moi, siteId);
        return new Televerse(service.televerser(siteId, fichier.getOriginalFilename(), fichier.getBytes(), moi.identifiant()));
    }
}
