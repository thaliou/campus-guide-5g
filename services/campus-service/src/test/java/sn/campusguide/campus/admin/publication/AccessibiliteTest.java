package sn.campusguide.campus.admin.publication;

import org.junit.jupiter.api.Test;
import sn.campusguide.campus.document.CampusDocument;

import java.util.LinkedHashMap;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class AccessibiliteTest {

    private static CampusDocument campus(List<List<String>> aretes) {
        var n = new LinkedHashMap<String, CampusDocument.Noeud>();
        for (var id : List.of("a", "b", "c", "ile")) n.put(id, new CampusDocument.Noeud(List.of(0, 0), null));
        return new CampusDocument(null, null,
                List.of(new CampusDocument.Depart("sud", "Entrée sud", "a"), new CampusDocument.Depart("nord", "Entrée nord", "c")),
                List.of(new CampusDocument.Lieu("biblio", "Bibliothèque", null, "b", null, null),
                        new CampusDocument.Lieu("labo", "Laboratoire", null, "ile", null, null)),
                n, aretes.stream().map(a -> CampusDocument.Arete.simple(a.get(0), a.get(1))).toList());
    }

    @Test
    void rienASignalerQuandToutEstAccessible() {
        var d = campus(List.of(List.of("a", "b"), List.of("b", "c"), List.of("c", "ile")));
        assertThat(Accessibilite.problemes(d)).isEmpty();
    }

    @Test
    void listeChaqueLieuInaccessibleAvecSesDeparts() {
        var d = campus(List.of(List.of("a", "b"), List.of("b", "c")));
        assertThat(Accessibilite.problemes(d)).containsExactly("Laboratoire : inaccessible depuis Entrée sud, Entrée nord");
    }

    @Test
    void lesAlleesSePratiquentDansLesDeuxSens() {
        var d = campus(List.of(List.of("b", "a"), List.of("c", "b"), List.of("ile", "c")));
        assertThat(Accessibilite.problemes(d)).isEmpty();
    }
}
