package sn.campusguide.navigation.campus;

import java.util.List;
import java.util.Map;

/**
 * Ce que le service d'itinéraire lit du format campus.json (exporté par campus-service).
 * Volontairement réduit aux champs utiles : campus-service peut en ajouter sans casser ce service.
 */
public record Campus(Carte carte, List<Depart> departs, List<Lieu> lieux, Map<String, Noeud> noeuds, List<List<String>> aretes) {

    public record Carte(double metresParPixel, Double vitesseMarcheKmh) {}

    public record Depart(String id, String nom, String noeud) {}

    public record Lieu(String id, String nom, String noeud) {}

    public record Noeud(List<Integer> xy, String nom) {}
}
