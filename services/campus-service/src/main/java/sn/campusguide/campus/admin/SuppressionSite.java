package sn.campusguide.campus.admin;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.campusguide.campus.admin.brouillon.BrouillonService;
import sn.campusguide.campus.admin.journal.Journal;
import sn.campusguide.campus.admin.publication.PublicationService.SitePublie;
import sn.campusguide.campus.application.ImportInitial;
import sn.campusguide.campus.application.SiteService;

/**
 * Supprime un site entier : contenu publié, brouillon, versions, images, attributions aux éditeurs.
 * Le journal garde la trace de ce qui a été fait (il n'est jamais effacé).
 */
@Service
public class SuppressionSite {

    private final SiteService sites;
    private final BrouillonService brouillons;
    private final ImportInitial importInitial;
    private final JdbcTemplate jdbc;
    private final Journal journal;
    private final ApplicationEventPublisher evenements;

    public SuppressionSite(SiteService sites, BrouillonService brouillons, ImportInitial importInitial, JdbcTemplate jdbc,
                           Journal journal, ApplicationEventPublisher evenements) {
        this.sites = sites;
        this.brouillons = brouillons;
        this.importInitial = importInitial;
        this.jdbc = jdbc;
        this.journal = journal;
        this.evenements = evenements;
    }

    @Transactional
    public void supprimer(String siteId, String auteur) {
        if (!brouillons.existe(siteId) && !sites.existe(siteId)) throw new IntrouvableException("Site inconnu : " + siteId);
        if (importInitial.sitesDeDepart().contains(siteId))
            throw new DonneeInvalideException("« " + siteId + " » est un site de départ du projet (seed) : il serait réimporté "
                    + "au prochain démarrage. Retirez d'abord seed/" + siteId + ".json du projet.");

        // Seule autorisation d'effacer des versions publiées : la suppression du site, annoncée dans cette transaction
        jdbc.queryForObject("select set_config('campus.suppression_site', ?, true)", String.class, siteId);
        jdbc.update("delete from site_version where site_id = ?", siteId);
        jdbc.update("delete from site_brouillon where site_id = ?", siteId);
        jdbc.update("delete from fichier where site_id = ?", siteId);
        jdbc.update("delete from utilisateur_site where site_id = ?", siteId);
        sites.supprimer(siteId);
        journal.ecrire(auteur, siteId, "SITE_SUPPRIME", siteId);
        evenements.publishEvent(new SitePublie(siteId));   // navigation-service oublie le site
    }
}
