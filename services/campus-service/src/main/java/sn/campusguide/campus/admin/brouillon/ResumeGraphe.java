package sn.campusguide.campus.admin.brouillon;

import sn.campusguide.campus.document.CampusDocument;
import sn.campusguide.campus.document.CampusDocument.Arete;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Ce qu'un lot a changé dans le graphe, pour le journal : « 12 allées ajoutées, 3 points déplacés ». */
final class ResumeGraphe {

    private ResumeGraphe() {}

    static String decrire(CampusDocument avant, CampusDocument apres) {
        var parties = new ArrayList<String>();
        var na = avant.noeuds();
        var np = apres.noeuds();
        compter(parties, np.keySet().stream().filter(k -> !na.containsKey(k)).count(), "point ajouté", "points ajoutés");
        compter(parties, na.keySet().stream().filter(k -> !np.containsKey(k)).count(), "point supprimé", "points supprimés");
        compter(parties, np.keySet().stream().filter(k -> na.containsKey(k) && !na.get(k).xy().equals(np.get(k).xy())).count(),
                "point déplacé", "points déplacés");
        compter(parties, np.keySet().stream().filter(k -> na.containsKey(k) && !java.util.Objects.equals(na.get(k).nom(), np.get(k).nom())).count(),
                "point renommé", "points renommés");

        var ea = parAllee(avant.aretes());
        var ep = parAllee(apres.aretes());
        compter(parties, ep.keySet().stream().filter(k -> !ea.containsKey(k)).count(), "allée ajoutée", "allées ajoutées");
        compter(parties, ea.keySet().stream().filter(k -> !ep.containsKey(k)).count(), "allée supprimée", "allées supprimées");
        compter(parties, ep.keySet().stream().filter(k -> ea.containsKey(k) && !ea.get(k).equals(ep.get(k))).count(),
                "allée modifiée", "allées modifiées");

        compter(parties, portesChangees(avant, apres), "porte modifiée", "portes modifiées");
        return parties.isEmpty() ? "aucun changement" : String.join(", ", parties);
    }

    /** Allées indexées par leur paire d'extrémités (sans ordre) ; valeur = sens et attributs. */
    private static Map<Set<String>, Arete> parAllee(List<Arete> aretes) {
        var m = new HashMap<Set<String>, Arete>();
        for (var a : aretes) m.put(new HashSet<>(List.of(a.de(), a.a())), a);
        return m;
    }

    private static long portesChangees(CampusDocument avant, CampusDocument apres) {
        var portes = new HashMap<String, String>();
        avant.lieux().forEach(l -> portes.put("l:" + l.id(), l.noeud() + "|" + l.aPorteManuelle()));
        avant.departs().forEach(d -> portes.put("d:" + d.id(), d.noeud() + "|" + d.aPorteManuelle()));
        long n = apres.lieux().stream().filter(l -> portes.containsKey("l:" + l.id()) && !portes.get("l:" + l.id()).equals(l.noeud() + "|" + l.aPorteManuelle())).count();
        n += apres.departs().stream().filter(d -> portes.containsKey("d:" + d.id()) && !portes.get("d:" + d.id()).equals(d.noeud() + "|" + d.aPorteManuelle())).count();
        return n;
    }

    private static void compter(List<String> parties, long n, String un, String plusieurs) {
        if (n > 0) parties.add(n + " " + (n > 1 ? plusieurs : un));
    }
}
