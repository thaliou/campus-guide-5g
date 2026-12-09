package sn.campusguide.navigation.itineraire;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.PriorityQueue;

/** Algorithme de Dijkstra sur le graphe des allées. Les distances sont en pixels du plan. */
public final class PlusCourtChemin {

    public record Chemin(List<String> noeuds, double pixels) {}

    private record Voisin(String noeud, double distance) {}

    private record Candidat(String noeud, double distance) {}

    private PlusCourtChemin() {}

    /**
     * @param positions [x, y] de chaque nœud
     * @param aretes    allées praticables dans les deux sens
     * @return le chemin le plus court, ou vide si l'arrivée n'est pas atteignable
     */
    public static Optional<Chemin> calculer(Map<String, int[]> positions, List<List<String>> aretes, String depart, String arrivee) {
        if (!positions.containsKey(depart) || !positions.containsKey(arrivee)) return Optional.empty();

        // Liste d'adjacence ; poids = distance euclidienne
        Map<String, List<Voisin>> graphe = new HashMap<>();
        positions.keySet().forEach(n -> graphe.put(n, new ArrayList<>()));
        for (var a : aretes) {
            int[] p = positions.get(a.get(0)), q = positions.get(a.get(1));
            double d = Math.hypot(q[0] - p[0], q[1] - p[1]);
            graphe.get(a.get(0)).add(new Voisin(a.get(1), d));
            graphe.get(a.get(1)).add(new Voisin(a.get(0), d));
        }

        Map<String, Double> dist = new HashMap<>();
        Map<String, String> precedent = new HashMap<>();
        var file = new PriorityQueue<Candidat>(Comparator.comparingDouble(Candidat::distance));
        dist.put(depart, 0.0);
        file.add(new Candidat(depart, 0));
        while (!file.isEmpty()) {
            var u = file.poll();
            if (u.distance() > dist.get(u.noeud())) continue;   // entrée périmée
            if (u.noeud().equals(arrivee)) break;
            for (var v : graphe.get(u.noeud())) {
                double nd = u.distance() + v.distance();
                if (nd < dist.getOrDefault(v.noeud(), Double.POSITIVE_INFINITY)) {
                    dist.put(v.noeud(), nd);
                    precedent.put(v.noeud(), u.noeud());
                    file.add(new Candidat(v.noeud(), nd));
                }
            }
        }
        if (!dist.containsKey(arrivee)) return Optional.empty();

        // On remonte les prédécesseurs depuis l'arrivée
        var chemin = new LinkedList<String>();
        for (String n = arrivee; n != null; n = precedent.get(n)) chemin.addFirst(n);
        return Optional.of(new Chemin(List.copyOf(chemin), dist.get(arrivee)));
    }
}
