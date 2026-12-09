package sn.campusguide.campus.admin.securite;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import sn.campusguide.campus.admin.AdminActif;
import sn.campusguide.campus.admin.AdminProperties;
import sn.campusguide.campus.admin.utilisateurs.Role;
import sn.campusguide.campus.admin.utilisateurs.UtilisateurService;
import sn.campusguide.campus.admin.utilisateurs.UtilisateurService.Saisie;

import java.util.Set;

/**
 * Au premier démarrage (aucun compte), crée le compte ADMIN décrit par CAMPUS_ADMIN_IDENTIFIANT et
 * CAMPUS_ADMIN_MOT_DE_PASSE. Ensuite, les comptes se gèrent dans l'outil ; ces variables sont ignorées.
 */
@Component
@AdminActif
public class PremierAdmin implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(PremierAdmin.class);

    private final UtilisateurService utilisateurs;
    private final AdminProperties config;

    public PremierAdmin(UtilisateurService utilisateurs, AdminProperties config) {
        this.utilisateurs = utilisateurs;
        this.config = config;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!utilisateurs.aucunCompte()) return;
        var identifiant = config.identifiantInitial();
        if (identifiant == null || identifiant.isBlank() || config.motDePasseInitial() == null || config.motDePasseInitial().isBlank()) {
            log.warn("Aucun compte d'administration : définissez CAMPUS_ADMIN_IDENTIFIANT et CAMPUS_ADMIN_MOT_DE_PASSE puis redémarrez.");
            return;
        }
        utilisateurs.creer(new Saisie(identifiant, "Administrateur", config.motDePasseInitial(), Role.ADMIN, true, Set.of()), "systeme");
        log.info("Compte administrateur initial « {} » créé.", identifiant);
    }
}
