package sn.campusguide.campus.application;

import org.junit.jupiter.api.Test;
import sn.campusguide.campus.document.CampusDocument;

import static org.assertj.core.api.Assertions.assertThat;

class SiteServiceTest {

    private static CampusDocument avecNom(String nom) {
        return new CampusDocument(new CampusDocument.Ecole(nom, null, null, null), null, null, null, null, null);
    }

    @Test
    void deduitUnIdentifiantDuNomDeLEcole() {
        assertThat(SiteService.identifiantPropose(avecNom("EPT"))).isEqualTo("ept");
        assertThat(SiteService.identifiantPropose(avecNom("Université Amadou Mahtar Mbow"))).isEqualTo("universite-amadou-mahtar-mbow");
    }

    @Test
    void pasDIdentifiantSansNom() {
        assertThat(SiteService.identifiantPropose(avecNom(null))).isNull();
        assertThat(SiteService.identifiantPropose(avecNom("—"))).isNull();
    }

    @Test
    void formatDesIdentifiants() {
        assertThat(SiteService.FORMAT_ID.matcher("uam").matches()).isTrue();
        assertThat(SiteService.FORMAT_ID.matcher("ucad-2").matches()).isTrue();
        assertThat(SiteService.FORMAT_ID.matcher("UAM").matches()).isFalse();
        assertThat(SiteService.FORMAT_ID.matcher("../x").matches()).isFalse();
    }
}
