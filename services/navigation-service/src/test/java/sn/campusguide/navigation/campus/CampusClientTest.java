package sn.campusguide.navigation.campus;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.ExpectedCount;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class CampusClientTest {

    private static final String UAM = """
            {"carte": {"metresParPixel": 0.5}, "departs": [], "lieux": [], "noeuds": {}, "aretes": []}""";

    private MockRestServiceServer campusService;
    private RestClient http;
    private Instant maintenant;

    @BeforeEach
    void preparer() {
        var builder = RestClient.builder().baseUrl("http://campus");
        campusService = MockRestServiceServer.bindTo(builder).build();
        http = builder.build();
        maintenant = Instant.parse("2026-12-08T10:00:00Z");
    }

    private CampusClient client() {
        var horloge = new Clock() {
            @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
            @Override public Clock withZone(java.time.ZoneId z) { return this; }
            @Override public Instant instant() { return maintenant; }
        };
        return new CampusClient(http, Duration.ofSeconds(60), horloge);
    }

    @Test
    void garderLeSiteEnCachePendantLaDureeConfiguree() {
        campusService.expect(ExpectedCount.once(), requestTo("http://campus/api/sites/uam/export"))
                .andRespond(withSuccess(UAM, MediaType.APPLICATION_JSON));
        var client = client();

        client.campus("uam");
        maintenant = maintenant.plusSeconds(59);
        client.campus("uam");

        campusService.verify();
    }

    @Test
    void relireApresExpirationDuCache() {
        campusService.expect(ExpectedCount.twice(), requestTo("http://campus/api/sites/uam/export"))
                .andRespond(withSuccess(UAM, MediaType.APPLICATION_JSON));
        var client = client();

        client.campus("uam");
        maintenant = maintenant.plusSeconds(61);
        client.campus("uam");

        campusService.verify();
    }

    @Test
    void relireAussitotApresUnePublication() {
        campusService.expect(ExpectedCount.twice(), requestTo("http://campus/api/sites/uam/export"))
                .andRespond(withSuccess(UAM, MediaType.APPLICATION_JSON));
        var client = client();

        client.campus("uam");
        client.oublier("uam");   // POST /interne/sites/uam/recharger
        assertThat(client.campus("uam").carte().metresParPixel()).isEqualTo(0.5);

        campusService.verify();
    }
}
