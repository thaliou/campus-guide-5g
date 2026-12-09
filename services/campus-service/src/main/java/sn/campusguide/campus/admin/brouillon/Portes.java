package sn.campusguide.campus.admin.brouillon;

import sn.campusguide.campus.document.CampusDocument;

import java.util.List;

/**
 * La « porte » d'un lieu ou d'un départ : le nœud du graphe des allées où commence ou finit l'itinéraire.
 *
 * <p>Rattacher une position = la projeter sur l'allée (arête) la plus proche et couper cette arête en deux à cet endroit.
 * Les deux morceaux sont alignés : les distances, donc les itinéraires existants, ne changent pas.
 *
 * <p>Seuls les nœuds créés ici (préfixe {@value #PREFIXE}) sont retirés quand plus rien ne les utilise ;
 * les nœuds d'origine d'un site (EPT, UAM…) ne sont jamais déplacés ni supprimés.
 */
final class Portes {

    static final String PREFIXE = "porte-";

    /** En deçà de cette distance (pixels) d'une extrémité d'arête, on réutilise l'extrémité au lieu de couper. */
    static final double ACCROCHE_EXTREMITE = 2.0;

    private Portes() {}

    /**
     * Donne le nœud porte pour une position {@code (x, y)} et le crée si besoin.
     * Sans aucune arête dans le site, la porte est un nœud isolé posé sur le marqueur.
     *
     * @param nomPorte identifiant voulu pour un nouveau nœud (ex. porte-lieu-biblio), suffixé s'il est déjà pris
     */
    static String rattacher(PlanEditable p, String nomPorte, int x, int y) {
        Projection meilleure = null;
        for (int i = 0; i < p.aretes.size(); i++) {
            var a = p.aretes.get(i);
            var pr = projeter(p.xy(a.get(0)), p.xy(a.get(1)), x, y, i);
            if (meilleure == null || pr.distance < meilleure.distance) meilleure = pr;
        }
        if (meilleure == null) return creerNoeud(p, nomPorte, x, y);

        var arete = p.aretes.get(meilleure.indice);
        var a = arete.get(0);
        var b = arete.get(1);
        int px = (int) Math.round(meilleure.x);
        int py = (int) Math.round(meilleure.y);
        if (distance(p.xy(a), px, py) < ACCROCHE_EXTREMITE) return a;
        if (distance(p.xy(b), px, py) < ACCROCHE_EXTREMITE) return b;

        // a–b devient a–porte puis porte–b, à la même place dans la liste (ordre du fichier conservé)
        var porte = creerNoeud(p, nomPorte, px, py);
        p.aretes.set(meilleure.indice, List.of(a, porte));
        p.aretes.add(meilleure.indice + 1, List.of(porte, b));
        return porte;
    }

    /**
     * Retire une porte que plus rien n'utilise, si elle a été créée par l'outil :
     * nœud isolé supprimé ; nœud de passage a–porte–b refusionné en a–b. Les autres nœuds sont laissés tels quels.
     */
    static void liberer(PlanEditable p, String noeud) {
        if (noeud == null || !noeud.startsWith(PREFIXE) || !p.noeuds.containsKey(noeud) || p.estReference(noeud)) return;
        var touchees = p.aretes.stream().filter(a -> a.contains(noeud)).toList();
        if (touchees.isEmpty()) {
            p.noeuds.remove(noeud);
            return;
        }
        if (touchees.size() != 2) return;   // allée dessinée à la main depuis (phase 2) : on n'y touche pas
        var autre1 = autre(touchees.get(0), noeud);
        var autre2 = autre(touchees.get(1), noeud);
        if (autre1.equals(autre2) || autre1.equals(noeud) || autre2.equals(noeud)) return;

        int place = p.aretes.indexOf(touchees.get(0));
        p.aretes.removeAll(touchees);
        boolean existeDeja = p.aretes.stream().anyMatch(a -> a.contains(autre1) && a.contains(autre2));
        if (!existeDeja) p.aretes.add(Math.min(place, p.aretes.size()), List.of(autre1, autre2));
        p.noeuds.remove(noeud);
    }

    private static String creerNoeud(PlanEditable p, String nom, int x, int y) {
        var id = nom;
        for (int i = 2; p.noeuds.containsKey(id); i++) id = nom + "-" + i;
        p.noeuds.put(id, new CampusDocument.Noeud(List.of(x, y), null));
        return id;
    }

    private static String autre(List<String> arete, String noeud) {
        return arete.get(0).equals(noeud) ? arete.get(1) : arete.get(0);
    }

    record Projection(int indice, double x, double y, double distance) {}

    /** Projection orthogonale de (x, y) sur le segment [a, b], bornée aux extrémités. */
    static Projection projeter(int[] a, int[] b, int x, int y, int indice) {
        double dx = b[0] - a[0], dy = b[1] - a[1];
        double l2 = dx * dx + dy * dy;
        double t = l2 == 0 ? 0 : Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
        double px = a[0] + t * dx, py = a[1] + t * dy;
        return new Projection(indice, px, py, Math.hypot(px - x, py - y));
    }

    private static double distance(int[] a, int x, int y) {
        return Math.hypot(a[0] - x, a[1] - y);
    }
}
