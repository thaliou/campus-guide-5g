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
 * Contrôle avant publication : chaque lieu doit être accessible depuis chaque départ par les allées.
 * Même règle que le contrôle de navigation-service (allées praticables dans les deux sens).
 */
public final class Accessibilite {

    private Accessibilite() {}

    /** Un message par lieu inaccessible, ex. « Bloc F : inaccessible depuis Entrée sud, CPGE ». Vide si tout va bien. */
    public static List<String> problemes(CampusDocument d) {
        var voisins = new HashMap<String, List<String>>();
        for (var a : d.aretes()) {
            voisins.computeIfAbsent(a.get(0), k -> new ArrayList<>()).add(a.get(1));
            voisins.computeIfAbsent(a.get(1), k -> new ArrayList<>()).add(a.get(0));
        }
        // lieu -> départs depuis lesquels il est inaccessible (ordre du fichier)
        var manquants = new LinkedHashMap<String, List<String>>();
        for (var dep : d.departs()) {
            var atteints = atteignables(voisins, dep.noeud());
            for (var l : d.lieux())
                if (!atteints.contains(l.noeud())) manquants.computeIfAbsent(l.nom(), k -> new ArrayList<>()).add(dep.nom());
        }
        return manquants.entrySet().stream()
                .map(e -> "%s : inaccessible depuis %s".formatted(e.getKey(), String.join(", ", e.getValue())))
                .toList();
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
