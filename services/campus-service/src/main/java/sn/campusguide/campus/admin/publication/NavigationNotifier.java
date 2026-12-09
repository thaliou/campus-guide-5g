package sn.campusguide.campus.admin.publication;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.client.RestClient;
import sn.campusguide.campus.admin.AdminProperties;
import sn.campusguide.campus.admin.publication.PublicationService.SitePublie;

import java.time.Duration;

/**
 * Après chaque publication validée, demande à navigation-service de recharger le graphe du site
 * (POST /interne/sites/{id}/recharger, sur le réseau Docker interne, jamais exposé par la gateway).
 * En cas d'échec, navigation-service recharge de toute façon au bout de sa durée de cache.
 */
@Component
public class NavigationNotifier {

    private static final Logger log = LoggerFactory.getLogger(NavigationNotifier.class);

    private final RestClient http;
    private final boolean actif;

    public NavigationNotifier(AdminProperties config) {
        this.actif = config.navigationUrl() != null && !config.navigationUrl().isBlank();
        var delais = new SimpleClientHttpRequestFactory();
        delais.setConnectTimeout(Duration.ofSeconds(2));
        delais.setReadTimeout(Duration.ofSeconds(3));
        this.http = actif ? RestClient.builder().baseUrl(config.navigationUrl()).requestFactory(delais).build() : null;
    }

    @TransactionalEventListener
    public void sitePublie(SitePublie e) {
        if (!actif) return;
        try {
            http.post().uri("/interne/sites/{siteId}/recharger", e.siteId()).retrieve().toBodilessEntity();
        } catch (RuntimeException ex) {
            log.warn("navigation-service n'a pas pu être prévenu de la publication de « {} » ({}) : il rechargera à l'expiration de son cache.",
                    e.siteId(), ex.getMessage());
        }
    }
}
