package sn.campusguide.navigation.campus;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.RestClient;
import sn.campusguide.navigation.itineraire.IntrouvableException;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Lit un site complet (un campus) auprès de campus-service, et le garde en cache.
 * campus-service demande un rechargement à chaque publication ({@link #oublier}) ;
 * la durée de cache borne le retard si cet appel s'est perdu.
 */
@Component
public class CampusClient {

    private record EnCache(Campus campus, Instant lu) {}

    private final RestClient http;
    private final Duration dureeCache;
    private final Clock horloge;
    private final Map<String, EnCache> cache = new ConcurrentHashMap<>();

    @Autowired
    public CampusClient(RestClient.Builder builder, @Value("${navigation.campus-url}") String campusUrl,
                        @Value("${navigation.cache:60s}") Duration dureeCache) {
        this(builder.baseUrl(campusUrl).build(), dureeCache, Clock.systemUTC());
    }

    CampusClient(RestClient http, Duration dureeCache, Clock horloge) {
        this.http = http;
        this.dureeCache = dureeCache;
        this.horloge = horloge;
    }

    public Campus campus(String siteId) {
        var maintenant = horloge.instant();
        var c = cache.get(siteId);
        if (c != null && c.lu().plus(dureeCache).isAfter(maintenant)) return c.campus();
        var campus = lire(siteId);
        cache.put(siteId, new EnCache(campus, maintenant));
        return campus;
    }

    /** Le site a été republié : la prochaine demande relira campus-service. */
    public void oublier(String siteId) {
        cache.remove(siteId);
    }

    private Campus lire(String siteId) {
        return http.get().uri("/api/sites/{siteId}/export", siteId).retrieve()
                .onStatus(s -> s.value() == HttpStatus.NOT_FOUND.value(), (req, rep) -> {
                    throw new IntrouvableException("Site inconnu : " + siteId);
                })
                .body(Campus.class);
    }
}
