package sn.campusguide.campus.admin.utilisateurs;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import sn.campusguide.campus.admin.AdminActif;
import sn.campusguide.campus.admin.utilisateurs.UtilisateurService.Saisie;
import sn.campusguide.campus.admin.utilisateurs.UtilisateurService.Utilisateur;

import java.util.List;

/** Gestion des comptes : réservée aux ADMIN. */
@RestController
@RequestMapping("/api/admin/utilisateurs")
@PreAuthorize("hasRole('ADMIN')")
@AdminActif
public class UtilisateurController {

    private final UtilisateurService service;

    public UtilisateurController(UtilisateurService service) {
        this.service = service;
    }

    @GetMapping
    public List<Utilisateur> lister() {
        return service.lister();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Utilisateur creer(@RequestBody Saisie s, @AuthenticationPrincipal CompteConnecte moi) {
        return service.creer(s, moi.identifiant());
    }

    @PutMapping("/{id}")
    public Utilisateur modifier(@PathVariable long id, @RequestBody Saisie s, @AuthenticationPrincipal CompteConnecte moi) {
        return service.modifier(id, s, moi);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void supprimer(@PathVariable long id, @AuthenticationPrincipal CompteConnecte moi) {
        service.supprimer(id, moi);
    }
}
