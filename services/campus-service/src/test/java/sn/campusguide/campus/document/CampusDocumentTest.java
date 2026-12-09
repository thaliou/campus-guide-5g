package sn.campusguide.campus.document;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;

/** Les deux formats d'allée de campus.json : l'ancien [a, b] reste lu et écrit à l'identique. */
class CampusDocumentTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private static CampusDocument.Arete lire(String json) {
        return JSON.readValue(json, CampusDocument.Arete.class);
    }

    @Test
    void lAncienFormatEstLuEtReecritALIdentique() {
        var a = lire("[\"a\", \"b\"]");
        assertThat(a).isEqualTo(CampusDocument.Arete.simple("a", "b"));
        assertThat(a.sansAttribut()).isTrue();
        assertThat(JSON.writeValueAsString(a)).isEqualTo("[\"a\",\"b\"]");
    }

    @Test
    void leFormatObjetPorteLesAttributs() {
        var a = lire("{\"de\": \"a\", \"a\": \"b\", \"sensUnique\": true, \"libelle\": \"Allée principale\"}");
        assertThat(a).isEqualTo(new CampusDocument.Arete("a", "b", false, true, true, "Allée principale"));
        assertThat(JSON.writeValueAsString(a)).isEqualTo("{\"de\":\"a\",\"a\":\"b\",\"sensUnique\":true,\"libelle\":\"Allée principale\"}");
    }

    @Test
    void unEscalierNEstJamaisAccessibleEnFauteuil() {
        var a = lire("{\"de\": \"a\", \"a\": \"b\", \"escalier\": true, \"accessibleFauteuil\": true}");
        assertThat(a.accessibleFauteuil()).isFalse();
        assertThat(JSON.writeValueAsString(a)).isEqualTo("{\"de\":\"a\",\"a\":\"b\",\"escalier\":true}");
        assertThat(JSON.writeValueAsString(lire("{\"de\": \"a\", \"a\": \"b\", \"accessibleFauteuil\": false}")))
                .isEqualTo("{\"de\":\"a\",\"a\":\"b\",\"accessibleFauteuil\":false}");
    }

    @Test
    void unObjetSansAttributRedevientUnePaire() {
        assertThat(JSON.writeValueAsString(lire("{\"de\": \"a\", \"a\": \"b\", \"libelle\": \"  \"}"))).isEqualTo("[\"a\",\"b\"]");
    }

    @Test
    void uneFormeInconnueEstSignaleeParLeValidateur() {
        var doc = JSON.readValue("""
                {"carte": {"image": "p.svg", "largeur": 10, "hauteur": 10, "metresParPixel": 1},
                 "departs": [{"id": "d", "nom": "D", "noeud": "a"}], "lieux": [{"id": "l", "nom": "L", "noeud": "a"}],
                 "noeuds": {"a": {"xy": [0, 0]}}, "aretes": [["a"], ["a", "b", "c"], 3]}""", CampusDocument.class);
        assertThat(ValidateurCampus.problemes(doc)).containsExactly(
                "arête n°1 [null, null] : nœud inconnu", "arête n°2 [null, null] : nœud inconnu", "arête n°3 [null, null] : nœud inconnu");
    }
}
