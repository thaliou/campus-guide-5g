package sn.campusguide.campus.document;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ValidateurCampusTest {

    private static CampusDocument valide() {
        return new CampusDocument(
                new CampusDocument.Ecole("EPT", null, null, null),
                new CampusDocument.Carte("img/plan.svg", 1000, 700, 0.5, 4.5, null),
                List.of(new CampusDocument.Depart("entree", "Entrée", "a")),
                List.of(new CampusDocument.Lieu("biblio", "Bibliothèque", "Cours", "b", null, null)),
                Map.of("a", new CampusDocument.Noeud(List.of(0, 0), null), "b", new CampusDocument.Noeud(List.of(3, 4), null)),
                List.of(CampusDocument.Arete.simple("a", "b")));
    }

    @Test
    void accepteUnCampusCorrect() {
        assertThat(ValidateurCampus.problemes(valide())).isEmpty();
    }

    @Test
    void signaleTousLesNoeudsInconnus() {
        var d = valide();
        var faux = new CampusDocument(d.ecole(), d.carte(),
                List.of(new CampusDocument.Depart("entree", "Entrée", "zzz")), d.lieux(), d.noeuds(),
                List.of(CampusDocument.Arete.simple("a", "yyy")));
        assertThat(ValidateurCampus.problemes(faux))
                .containsExactly("départ \"entree\" : nœud \"zzz\" inconnu", "arête n°1 [a, yyy] : nœud inconnu");
    }

    @Test
    void leFichierDeDepartEstValide() throws Exception {
        try (var in = getClass().getResourceAsStream("/seed/ept.json")) {
            var doc = JsonMapper.builder().build().readValue(in, CampusDocument.class);
            assertThat(ValidateurCampus.problemes(doc)).isEmpty();
            assertThat(doc.lieux()).hasSize(16);
        }
    }
}
