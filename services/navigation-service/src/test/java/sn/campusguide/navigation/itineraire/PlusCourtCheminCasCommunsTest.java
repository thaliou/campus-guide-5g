package sn.campusguide.navigation.itineraire;

import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;
import sn.campusguide.navigation.campus.Campus;
import tools.jackson.databind.json.JsonMapper;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Les cas communs du plus court chemin (tests/itineraires/cas.json, à la racine du projet).
 * Le guide hors ligne joue les mêmes cas avec son calcul TypeScript (frontend/src/shared/donnees/itineraire.test.ts).
 */
class PlusCourtCheminCasCommunsTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @TestFactory
    Stream<DynamicTest> casCommuns() {
        var racine = JSON.readTree(Path.of("../../tests/itineraires/cas.json").toFile());
        var positions = new HashMap<String, int[]>();
        for (var e : racine.get("noeuds").properties())
            positions.put(e.getKey(), new int[]{e.getValue().get("xy").get(0).asInt(), e.getValue().get("xy").get(1).asInt()});

        var tests = new ArrayList<DynamicTest>();
        for (var cas : racine.get("cas")) {
            var aretes = List.of(JSON.treeToValue(cas.get("aretes"), Campus.Arete[].class));
            for (var q : cas.get("requetes")) {
                boolean sansEscaliers = q.path("sansEscaliers").asBoolean(false);
                var nom = "%s — %s → %s%s".formatted(cas.get("nom").asString(), q.get("de").asString(), q.get("a").asString(),
                        sansEscaliers ? " (accessible)" : "");
                tests.add(DynamicTest.dynamicTest(nom, () -> {
                    var r = PlusCourtChemin.calculer(positions, aretes, q.get("de").asString(), q.get("a").asString(), sansEscaliers);
                    if (q.get("chemin").isNull()) {
                        assertThat(r).isEmpty();
                        return;
                    }
                    var attendu = new ArrayList<String>();
                    q.get("chemin").forEach(n -> attendu.add(n.asString()));
                    assertThat(r).isPresent();
                    assertThat(r.get().noeuds()).containsExactlyElementsOf(attendu);
                    assertThat(r.get().pixels()).isEqualTo(q.get("pixels").asDouble());
                }));
            }
        }
        return tests.stream();
    }
}
