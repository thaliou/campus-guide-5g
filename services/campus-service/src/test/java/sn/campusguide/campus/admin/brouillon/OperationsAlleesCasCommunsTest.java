package sn.campusguide.campus.admin.brouillon;

import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;
import sn.campusguide.campus.document.CampusDocument;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Les cas communs du moteur de graphe (tests/graphe/cas.json, à la racine du projet), joués côté serveur.
 * L'éditeur joue les mêmes cas avec son moteur TypeScript (frontend/src/features/admin/graphe/moteur.test.ts).
 */
class OperationsAlleesCasCommunsTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @TestFactory
    Stream<DynamicTest> casCommuns() {
        var racine = JSON.readTree(Path.of("../../tests/graphe/cas.json").toFile());
        var tests = new ArrayList<DynamicTest>();
        for (var cas : racine.get("cas")) tests.add(DynamicTest.dynamicTest(cas.get("nom").asString(), () -> jouer(cas)));
        return tests.stream();
    }

    private static void jouer(JsonNode cas) {
        var p = new PlanEditable(JSON.treeToValue(cas.get("graphe"), CampusDocument.class));
        var operations = List.of(JSON.treeToValue(cas.get("operations"), OperationsAllees.Operation[].class));

        if (cas.has("erreur")) {
            assertThatThrownBy(() -> OperationsAllees.appliquer(p, operations)).hasMessageContaining(cas.get("erreur").asString());
            return;
        }
        var repares = OperationsAllees.appliquer(p, operations);
        var attendu = cas.get("attendu");
        var doc = p.document();
        JsonNode noeuds = JSON.valueToTree(doc.noeuds());
        JsonNode aretes = JSON.valueToTree(doc.aretes());
        assertThat(noeuds).as("noeuds").isEqualTo(attendu.get("noeuds"));
        assertThat(aretes).as("aretes").isEqualTo(attendu.get("aretes"));
        if (attendu.has("lieux"))
            for (var e : attendu.get("lieux").properties()) {
                var l = doc.lieux().stream().filter(x -> x.id().equals(e.getKey())).findFirst().orElseThrow();
                assertThat(l.noeud()).as("porte du lieu " + l.id()).isEqualTo(e.getValue().get("noeud").asString());
                assertThat(l.aPorteManuelle()).as("porte manuelle du lieu " + l.id()).isEqualTo(e.getValue().get("porteManuelle").asBoolean());
            }
        if (attendu.has("departs"))
            for (var e : attendu.get("departs").properties()) {
                var d = doc.departs().stream().filter(x -> x.id().equals(e.getKey())).findFirst().orElseThrow();
                assertThat(d.noeud()).as("porte du départ " + d.id()).isEqualTo(e.getValue().get("noeud").asString());
                assertThat(d.aPorteManuelle()).as("porte manuelle du départ " + d.id()).isEqualTo(e.getValue().get("porteManuelle").asBoolean());
            }
        var portes = new ArrayList<String>();
        if (attendu.has("portesRecalculees")) attendu.get("portesRecalculees").forEach(n -> portes.add(n.asString()));
        assertThat(repares).as("portes recalculées").containsExactlyElementsOf(portes);
    }
}
