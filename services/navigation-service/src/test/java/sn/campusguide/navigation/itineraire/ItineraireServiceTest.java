package sn.campusguide.navigation.itineraire;

import org.junit.jupiter.api.Test;
import sn.campusguide.navigation.campus.Campus;
import sn.campusguide.navigation.itineraire.Itineraire.Etape;
import sn.campusguide.navigation.itineraire.Itineraire.TypeEtape;

import java.util.LinkedHashMap;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ItineraireServiceTest {

    /**
     * entree (0,0) ── carrefour (0,300) ── biblio (400,300)
     *      └──────── detour (1000,0) ───────┘
     * ile : nœud isolé, sans allée
     */
    private static Campus campus() {
        var n = new LinkedHashMap<String, Campus.Noeud>();
        n.put("entree", new Campus.Noeud(List.of(0, 0), "Entrée"));
        n.put("carrefour", new Campus.Noeud(List.of(0, 300), "Carrefour central"));
        n.put("detour", new Campus.Noeud(List.of(1000, 0), null));
        n.put("biblio", new Campus.Noeud(List.of(400, 300), null));
        n.put("ile", new Campus.Noeud(List.of(50, 50), null));
        return new Campus(new Campus.Carte(0.5, 4.5),
                List.of(new Campus.Depart("entree", "Entrée principale", "entree")),
                List.of(new Campus.Lieu("biblio", "Bibliothèque", "biblio"),
                        new Campus.Lieu("ile", "Île", "ile"),
                        new Campus.Lieu("ici", "Accueil", "entree")),
                n,
                List.of(Campus.Arete.simple("entree", "carrefour"), Campus.Arete.simple("carrefour", "biblio"),
                        Campus.Arete.simple("entree", "detour"), Campus.Arete.simple("detour", "biblio")));
    }

    @Test
    void prendLeCheminLePlusCourtEtCalculeDistanceEtDuree() {
        var it = ItineraireService.calculer(campus(), "entree", "biblio");
        assertThat(it.trouve()).isTrue();
        assertThat(it.points()).containsExactly(new int[]{0, 0}, new int[]{0, 300}, new int[]{400, 300});
        assertThat(it.distanceMetres()).isEqualTo(350);          // 700 px × 0,5 m/px
        assertThat(it.dureeMinutes()).isEqualTo(5);              // 350 m à 75 m/min = 4,67 → 5
        assertThat(it.etapes()).containsExactly(
                new Etape(TypeEtape.DEPART, "Entrée principale"),
                new Etape(TypeEtape.PASSAGE, "Carrefour central"),
                new Etape(TypeEtape.ARRIVEE, "Bibliothèque"));
    }

    @Test
    void signaleUnLieuInatteignable() {
        var it = ItineraireService.calculer(campus(), "entree", "ile");
        assertThat(it.trouve()).isFalse();
        assertThat(it.points()).isEmpty();
    }

    @Test
    void departEtArriveeIdentiques() {
        var it = ItineraireService.calculer(campus(), "entree", "ici");
        assertThat(it.dureeMinutes()).isEqualTo(1);
        assertThat(it.etapes()).containsExactly(new Etape(TypeEtape.DEJA_SUR_PLACE, "Accueil"));
    }

    @Test
    void refuseUnDepartInconnu() {
        assertThatThrownBy(() -> ItineraireService.calculer(campus(), "parking", "biblio"))
                .isInstanceOf(IntrouvableException.class);
    }
}
