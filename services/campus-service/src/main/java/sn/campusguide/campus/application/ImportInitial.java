package sn.campusguide.campus.application;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.support.ResourcePatternResolver;
import org.springframework.stereotype.Component;
import sn.campusguide.campus.admin.publication.PublicationService;
import sn.campusguide.campus.document.CampusDocument;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Set;
import java.util.TreeSet;

/**
 * Au démarrage, importe chaque site de départ absent de la base : un fichier {@code <site>.json}
 * au format campus.json ({@code campus.seeds}, par défaut seed/*.json, par exemple seed/ept.json).
 * Un site déjà présent n'est jamais écrasé.
 *
 * <p>Ensuite, chaque site publié qui n'a pas encore d'historique (EPT, UAM, ou un site importé avant l'outil
 * d'administration) reçoit sa version 1 et son brouillon : il s'ouvre ainsi dans l'outil.
 */
@Component
@Order(1)
public class ImportInitial implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(ImportInitial.class);

    private final SiteService service;
    private final PublicationService publication;
    private final ObjectMapper json;
    private final ResourcePatternResolver ressources;
    private final String seeds;

    public ImportInitial(SiteService service, PublicationService publication, ObjectMapper json, ResourcePatternResolver ressources,
                         @Value("${campus.seeds}") String seeds) {
        this.service = service;
        this.publication = publication;
        this.json = json;
        this.ressources = ressources;
        this.seeds = seeds;
    }

    /** Identifiants des sites de départ (seed/*.json) : réimportés au démarrage s'ils manquent. */
    public Set<String> sitesDeDepart() {
        try {
            var ids = new TreeSet<String>();
            for (var r : ressources.getResources(seeds)) ids.add(r.getFilename().replaceFirst("\\.json$", ""));
            return ids;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        for (var r : ressources.getResources(seeds)) {
            var siteId = r.getFilename().replaceFirst("\\.json$", "");
            if (service.existe(siteId)) continue;
            try (var in = r.getInputStream()) {
                service.creer(siteId, json.readValue(in, CampusDocument.class));
            }
            log.info("Site « {} » importé depuis {}", siteId, r);
        }
        service.lister().forEach(s -> publication.initialiser(s.id()));
    }
}
