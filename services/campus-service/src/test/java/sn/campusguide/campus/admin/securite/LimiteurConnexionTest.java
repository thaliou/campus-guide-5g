package sn.campusguide.campus.admin.securite;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;

class LimiteurConnexionTest {

    private Instant maintenant = Instant.parse("2026-12-08T10:00:00Z");

    private final LimiteurConnexion limiteur = new LimiteurConnexion(new Clock() {
        @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId z) { return this; }
        @Override public Instant instant() { return maintenant; }
    });

    private void echecs(String ip, String identifiant, int n) {
        for (int i = 0; i < n; i++) limiteur.echec(ip, identifiant);
    }

    @Test
    void bloqueLeCoupleIpIdentifiantApresCinqEchecs() {
        echecs("6.6.6.6", "admin", 4);
        assertThat(limiteur.attente("6.6.6.6", "admin")).isZero();
        limiteur.echec("6.6.6.6", "admin");
        assertThat(limiteur.attente("6.6.6.6", "admin")).isEqualTo(Duration.ofMinutes(15));
    }

    @Test
    void unAttaquantNeBloquePasLAdministrateurDepuisUneAutreAdresse() {
        echecs("6.6.6.6", "admin", 50);
        assertThat(limiteur.attente("6.6.6.6", "admin")).isPositive();
        assertThat(limiteur.attente("10.0.0.5", "admin")).isZero();
    }

    @Test
    void plafondParAdresseTousIdentifiantsConfondus() {
        for (int i = 0; i < 20; i++) limiteur.echec("6.6.6.6", "compte" + i);   // 1 échec par compte : sous le seuil par couple
        assertThat(limiteur.attente("6.6.6.6", "nouveau-compte")).isPositive();
        assertThat(limiteur.attente("10.0.0.5", "nouveau-compte")).isZero();
    }

    @Test
    void lesEchecsSortentDeLaFenetre() {
        echecs("6.6.6.6", "admin", 5);
        maintenant = maintenant.plus(Duration.ofMinutes(15));
        assertThat(limiteur.attente("6.6.6.6", "admin")).isZero();
    }

    @Test
    void unSuccesEffaceLesEchecsDuCouple() {
        echecs("10.0.0.5", "admin", 4);
        limiteur.succes("10.0.0.5", "admin");
        echecs("10.0.0.5", "admin", 4);
        assertThat(limiteur.attente("10.0.0.5", "admin")).isZero();
    }

    @Test
    void lIdentifiantNEstPasSensibleALaCasse() {
        echecs("6.6.6.6", "Admin", 5);
        assertThat(limiteur.attente("6.6.6.6", " admin ")).isPositive();
    }
}
