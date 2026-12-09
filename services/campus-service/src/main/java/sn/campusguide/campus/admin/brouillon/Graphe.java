package sn.campusguide.campus.admin.brouillon;

import sn.campusguide.campus.document.CampusDocument;
import sn.campusguide.campus.document.CampusDocument.Arete;

import java.util.List;

/**
 * Briques du graphe des allées, communes aux portes et au tracé. Couper une allée garde ses attributs et son sens.
 * Même algorithme que le moteur de l'éditeur (frontend/src/features/admin/graphe/moteur.ts) : mêmes résultats,
 * mêmes identifiants de nœuds (cas communs : tests/graphe/cas.json).
 */
final class Graphe {

    private Graphe() {}

    static boolean existe(PlanEditable p, String u, String v) {
        return p.aretes.stream().anyMatch(x -> x.relie(u, v));
    }

    /** Position dans la liste de cette allée précise (deux allées peuvent être égales sans être la même). */
    static int indice(PlanEditable p, Arete arete) {
        for (int i = 0; i < p.aretes.size(); i++) if (p.aretes.get(i) == arete) return i;
        return -1;
    }

    /** Nouveau nœud nommé {@code nom}, suffixé (-2, -3…) si le nom est pris. */
    static String creerNoeud(PlanEditable p, String nom, int x, int y) {
        var id = nom;
        for (int i = 2; p.noeuds.containsKey(id); i++) id = nom + "-" + i;
        p.noeuds.put(id, new CampusDocument.Noeud(List.of(x, y), null));
        return id;
    }

    /** Nouveau nœud de tracé : n-1, n-2… (premier numéro libre). */
    static String creerNoeudTrace(PlanEditable p, int x, int y) {
        int i = 1;
        while (p.noeuds.containsKey("n-" + i)) i++;
        p.noeuds.put("n-" + i, new CampusDocument.Noeud(List.of(x, y), null));
        return "n-" + i;
    }

    /** Coupe l'allée {@code i} en {@code noeud} : de–a devient de–noeud puis noeud–a, à la même place dans la liste. */
    static void couper(PlanEditable p, int i, String noeud) {
        var arete = p.aretes.get(i);
        p.aretes.set(i, arete.entre(arete.de(), noeud));
        p.aretes.add(i + 1, arete.entre(noeud, arete.a()));
    }

    static boolean aDesAllees(PlanEditable p, String noeud) {
        return p.aretes.stream().anyMatch(x -> x.touche(noeud));
    }

    /** Supprime un nœud qui n'a plus d'allée et que rien ne référence. */
    static void retirerSiOrphelin(PlanEditable p, String noeud) {
        if (p.noeuds.containsKey(noeud) && !p.estReference(noeud) && !aDesAllees(p, noeud)) p.noeuds.remove(noeud);
    }

    record Projection(int indice, double x, double y, double distance) {}

    /** Projection orthogonale de (x, y) sur le segment [a, b], bornée aux extrémités. */
    static Projection projeter(int[] a, int[] b, double x, double y, int indice) {
        double dx = b[0] - a[0], dy = b[1] - a[1];
        double l2 = dx * dx + dy * dy;
        double t = l2 == 0 ? 0 : Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
        double px = a[0] + t * dx, py = a[1] + t * dy;
        return new Projection(indice, px, py, Math.hypot(px - x, py - y));
    }

    /** L'allée la plus proche de (x, y) (la première en cas d'égalité), ou null s'il n'y en a aucune. */
    static Projection alleeLaPlusProche(PlanEditable p, double x, double y) {
        Projection meilleure = null;
        for (int i = 0; i < p.aretes.size(); i++) {
            var arete = p.aretes.get(i);
            var pr = projeter(p.xy(arete.de()), p.xy(arete.a()), x, y, i);
            if (meilleure == null || pr.distance() < meilleure.distance()) meilleure = pr;
        }
        return meilleure;
    }

    static double distance(int[] a, double x, double y) {
        return Math.hypot(a[0] - x, a[1] - y);
    }
}
