package sn.campusguide.campus.admin.securite;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import sn.campusguide.campus.admin.AdminActif;
import sn.campusguide.campus.admin.DonneeInvalideException;
import sn.campusguide.campus.admin.journal.Journal;
import sn.campusguide.campus.admin.utilisateurs.CompteConnecte;
import sn.campusguide.campus.admin.utilisateurs.UtilisateurService;

import java.time.Instant;

/** Connexion à l'outil d'administration : échange identifiant + mot de passe contre un jeton. */
@RestController
@RequestMapping("/api/admin")
@AdminActif
public class ConnexionController {

    public record Identifiants(String identifiant, String motDePasse) {}

    public record Connexion(String jeton, Instant expireLe, CompteConnecte compte) {}

    private final UtilisateurService utilisateurs;
    private final JetonService jetons;
    private final LimiteurConnexion limiteur;
    private final Journal journal;

    public ConnexionController(UtilisateurService utilisateurs, JetonService jetons, LimiteurConnexion limiteur, Journal journal) {
        this.utilisateurs = utilisateurs;
        this.jetons = jetons;
        this.limiteur = limiteur;
        this.journal = journal;
    }

    @PostMapping("/connexion")
    public Connexion connexion(@RequestBody Identifiants i, HttpServletRequest requete) {
        // Saisie incomplète : erreur de formulaire (400), qui ne compte pas comme un essai de mot de passe
        if (i.identifiant() == null || i.identifiant().isBlank() || i.motDePasse() == null || i.motDePasse().isEmpty())
            throw new DonneeInvalideException("Saisissez l'identifiant et le mot de passe.");
        var ip = AdresseClient.de(requete);
        var attente = limiteur.attente(ip, i.identifiant());
        if (!attente.isZero()) throw new TropDeTentativesException(attente);

        var compte = utilisateurs.authentifier(i.identifiant(), i.motDePasse());
        if (compte.isEmpty()) {
            limiteur.echec(ip, i.identifiant());
            journal.ecrire(abreger(i.identifiant()), null, "CONNEXION_REFUSEE", "depuis " + ip);
            throw new ConnexionRefuseeException();
        }
        limiteur.succes(ip, i.identifiant());
        journal.ecrire(compte.get().identifiant(), null, "CONNEXION", "depuis " + ip);
        var jeton = jetons.emettre(compte.get());
        return new Connexion(jeton.valeur(), jeton.expireLe(), compte.get());
    }

    /** Le compte connecté (rôle, sites attribués) : l'interface s'en sert pour afficher ou masquer les actions. */
    @GetMapping("/moi")
    public CompteConnecte moi(@AuthenticationPrincipal CompteConnecte compte) {
        return compte;
    }

    private static String abreger(String identifiant) {
        if (identifiant == null) return null;
        return identifiant.length() > 60 ? identifiant.substring(0, 60) : identifiant;
    }
}
