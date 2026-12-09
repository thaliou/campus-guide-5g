package sn.campusguide.navigation.campus;

import com.fasterxml.jackson.annotation.JsonCreator;
import tools.jackson.databind.JsonNode;

import java.util.List;
import java.util.Map;

/**
 * Ce que le service d'itinéraire lit du format campus.json (exporté par campus-service).
 * Volontairement réduit aux champs utiles : campus-service peut en ajouter sans casser ce service.
 */
public record Campus(Carte carte, List<Depart> departs, List<Lieu> lieux, Map<String, Noeud> noeuds, List<Arete> aretes) {

    public record Carte(double metresParPixel, Double vitesseMarcheKmh) {}

    public record Depart(String id, String nom, String noeud) {}

    public record Lieu(String id, String nom, String noeud) {}

    public record Noeud(List<Integer> xy, String nom) {}

    /**
     * Une allée : {@code ["a", "b"]} (praticable par tous, dans les deux sens) ou
     * {@code {"de": "a", "a": "b", "escalier": …, "accessibleFauteuil": …, "sensUnique": …}} (champs facultatifs).
     *
     * @param accessibleFauteuil praticable en fauteuil ou avec une poussette (faux pour un escalier)
     * @param sensUnique         ne se parcourt que de {@code de} vers {@code a}
     */
    public record Arete(String de, String a, boolean accessibleFauteuil, boolean sensUnique) {

        public static Arete simple(String de, String a) {
            return new Arete(de, a, true, false);
        }

        @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
        static Arete lire(JsonNode n) {
            if (n.isArray()) return simple(n.get(0).asString(), n.get(1).asString());
            boolean escalier = n.path("escalier").asBoolean(false);
            return new Arete(n.get("de").asString(), n.get("a").asString(),
                    !escalier && n.path("accessibleFauteuil").asBoolean(true), n.path("sensUnique").asBoolean(false));
        }
    }
}
