package sn.campusguide.campus.admin.brouillon;

import sn.campusguide.campus.document.CampusDocument;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Copie modifiable d'un campus.json, le temps d'une modification du brouillon.
 * Les listes et la table des nœuds gardent l'ordre du fichier.
 */
final class PlanEditable {

    CampusDocument.Ecole ecole;
    CampusDocument.Carte carte;
    final List<CampusDocument.Depart> departs;
    final List<CampusDocument.Lieu> lieux;
    final Map<String, CampusDocument.Noeud> noeuds;
    final List<List<String>> aretes;

    PlanEditable(CampusDocument d) {
        ecole = d.ecole();
        carte = d.carte();
        departs = new ArrayList<>(d.departs() != null ? d.departs() : List.of());
        lieux = new ArrayList<>(d.lieux() != null ? d.lieux() : List.of());
        noeuds = new LinkedHashMap<>(d.noeuds() != null ? d.noeuds() : Map.of());
        aretes = new ArrayList<>();
        if (d.aretes() != null) d.aretes().forEach(a -> aretes.add(List.copyOf(a)));
    }

    CampusDocument document() {
        return new CampusDocument(ecole, carte, List.copyOf(departs), List.copyOf(lieux),
                new LinkedHashMap<>(noeuds), List.copyOf(aretes));
    }

    /** Un lieu ou un départ pointe encore sur ce nœud. */
    boolean estReference(String noeud) {
        return lieux.stream().anyMatch(l -> noeud.equals(l.noeud())) || departs.stream().anyMatch(d -> noeud.equals(d.noeud()));
    }

    int[] xy(String noeud) {
        var n = noeuds.get(noeud);
        return new int[]{n.xy().get(0), n.xy().get(1)};
    }
}
