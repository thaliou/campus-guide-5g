package sn.campusguide.campus.admin.publication;

import sn.campusguide.campus.document.CampusDocument;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Contrôles avant publication, sur le graphe des allées (mêmes règles que navigation-service : une allée en sens
 * unique ne se parcourt que de « de » vers « a ») :
 * <ul>
 *   <li>bloquant : chaque lieu doit être accessible depuis chaque départ ;</li>
 *   <li>avertissement : un lieu accessible, mais seulement par un escalier ou une allée non accessible en fauteuil.</li>
 * </ul>
 */
public final class Accessibilite {

    private Accessibilite() {}

    /** Un message par lieu inaccessible, ex. « Bloc F : inaccessible depuis Entrée sud, CPGE ». Vide si tout va bien. */
    public static List<String> problemes(CampusDocument d) {
        return manquants(d, false, Set.of(), "inaccessible depuis");
    }

    /**
     * Un message par lieu qu'on ne peut pas atteindre sans escaliers (fauteuil, poussette) depuis un départ, alors qu'il
     * est accessible autrement. Non bloquant : le guide propose alors le trajet le plus court et le signale.
     */
    public static List<String> avertissements(CampusDocument d) {
        var deja = new HashSet<String>();
        for (var dep : d.departs()) {
            var atteints = atteignables(voisins(d, false), dep.noeud());
            for (var l : d.lieux()) if (!atteints.contains(l.noeud())) deja.add(dep.id() + "|" + l.id());
        }
        return manquants(d, true, deja, "inaccessible sans escaliers depuis");
    }

    /** Lieux non atteints depuis chaque départ (en ignorant les paires déjà signalées), regroupés par lieu. */
    private static List<String> manquants(CampusDocument d, boolean sansEscaliers, Set<String> ignorer, String libelle) {
        var graphe = voisins(d, sansEscaliers);
        var parLieu = new LinkedHashMap<String, List<String>>();   // lieu -> départs (ordre du fichier)
        for (var dep : d.departs()) {
            var atteints = atteignables(graphe, dep.noeud());
            for (var l : d.lieux())
                if (!atteints.contains(l.noeud()) && !ignorer.contains(dep.id() + "|" + l.id()))
                    parLieu.computeIfAbsent(l.nom(), k -> new ArrayList<>()).add(dep.nom());
        }
        return parLieu.entrySet().stream()
                .map(e -> "%s : %s %s".formatted(e.getKey(), libelle, String.join(", ", e.getValue())))
                .toList();
    }

    private static Map<String, List<String>> voisins(CampusDocument d, boolean sansEscaliers) {
        var voisins = new HashMap<String, List<String>>();
        for (var a : d.aretes()) {
            if (sansEscaliers && !a.accessibleFauteuil()) continue;
            voisins.computeIfAbsent(a.de(), k -> new ArrayList<>()).add(a.a());
            if (!a.sensUnique()) voisins.computeIfAbsent(a.a(), k -> new ArrayList<>()).add(a.de());
        }
        return voisins;
    }

    private static Set<String> atteignables(Map<String, List<String>> voisins, String depart) {
        var vus = new HashSet<String>();
        var file = new ArrayDeque<String>();
        vus.add(depart);
        file.add(depart);
        while (!file.isEmpty())
            for (var v : voisins.getOrDefault(file.poll(), List.of()))
                if (vus.add(v)) file.add(v);
        return vus;
    }
}
