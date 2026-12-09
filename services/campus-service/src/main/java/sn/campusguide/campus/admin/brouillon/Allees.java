package sn.campusguide.campus.admin.brouillon;

import sn.campusguide.campus.admin.DonneeInvalideException;
import sn.campusguide.campus.admin.IntrouvableException;
import sn.campusguide.campus.document.CampusDocument;
import sn.campusguide.campus.document.CampusDocument.Arete;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Dessin du graphe des allées : tracer un chemin, déplacer, nommer, fusionner ou supprimer des nœuds, supprimer des allées.
 *
 * <p>Un tracé est une suite de points cliqués. Chaque point s'accroche à un nœud existant (à moins de la tolérance),
 * sinon à une allée existante (coupée à cet endroit), sinon devient un nouveau nœud. Là où un segment du tracé croise
 * une allée existante, les deux sont coupés et reliés par un nouveau nœud de croisement.
 */
final class Allees {

    private Allees() {}

    static void tracer(PlanEditable p, List<int[]> points, double tolerance) {
        if (points.size() < 2) throw new DonneeInvalideException("Un tracé compte au moins deux points.");
        String precedent = null;
        for (var pt : points) {
            var n = accrocher(p, pt[0], pt[1], tolerance);
            if (precedent != null && !n.equals(precedent)) relier(p, precedent, n, tolerance);
            precedent = n;
        }
    }

    /** Distance (pixels du plan) en deçà de laquelle un point est considéré posé sur une allée. */
    static final double SUR_ALLEE = 3;

    static void deplacerNoeud(PlanEditable p, String noeud, int x, int y) {
        var n = noeud(p, noeud);
        p.noeuds.put(noeud, new CampusDocument.Noeud(List.of(x, y), n.nom()));
    }

    /**
     * Déplace un point et l'accroche là où il est lâché : sur un autre point (à moins de la tolérance), les deux sont
     * fusionnés (le point visé reste) ; sinon sur une allée qui ne le touche pas, l'allée est coupée en ce point.
     */
    static void deplacerEtAccrocher(PlanEditable p, String noeud, int x, int y, double tolerance) {
        deplacerNoeud(p, noeud, x, y);
        String autre = null;
        double dmin = Double.MAX_VALUE;
        for (var id : p.noeuds.keySet()) {
            if (id.equals(noeud)) continue;
            double d = Graphe.distance(p.xy(id), x, y);
            if (d < dmin) { dmin = d; autre = id; }
        }
        if (autre != null && dmin <= tolerance) {
            fusionnerNoeuds(p, autre, noeud);
            return;
        }
        var allee = alleeProcheSansToucher(p, noeud, x, y);
        if (allee != null && allee.distance() <= tolerance) {
            int px = (int) Math.round(allee.x()), py = (int) Math.round(allee.y());
            deplacerNoeud(p, noeud, px, py);
            insererDans(p, allee.indice(), noeud);
        }
    }

    /**
     * Relie les points posés sur une allée (à moins de {@value #SUR_ALLEE} px) sans en être une extrémité : l'allée est
     * coupée en ce point, qui ne bouge pas. {@code noeuds} null : tous les points concernés.
     *
     * @return les points reliés
     */
    static List<String> relierPointsSurAllees(PlanEditable p, List<String> noeuds) {
        var relies = new ArrayList<String>();
        for (var id : List.copyOf(p.noeuds.keySet())) {
            if (noeuds != null && !noeuds.contains(id)) continue;
            var xy = p.xy(id);
            var allee = alleeProcheSansToucher(p, id, xy[0], xy[1]);
            if (allee == null || allee.distance() > SUR_ALLEE) continue;
            insererDans(p, allee.indice(), id);
            relies.add(id);
        }
        return relies;
    }

    /** Les points posés sur une allée sans y être reliés : point -> allée (de, a). Ordre des points du fichier. */
    static java.util.Map<String, Arete> pointsSurAllees(PlanEditable p) {
        var r = new java.util.LinkedHashMap<String, Arete>();
        for (var id : p.noeuds.keySet()) {
            var xy = p.xy(id);
            var allee = alleeProcheSansToucher(p, id, xy[0], xy[1]);
            if (allee != null && allee.distance() <= SUR_ALLEE) r.put(id, p.aretes.get(allee.indice()));
        }
        return r;
    }

    /** L'allée la plus proche de (x, y) parmi celles qui ne touchent pas {@code noeud} (ni n'y mènent déjà), ou null. */
    private static Graphe.Projection alleeProcheSansToucher(PlanEditable p, String noeud, double x, double y) {
        Graphe.Projection meilleure = null;
        for (int i = 0; i < p.aretes.size(); i++) {
            var e = p.aretes.get(i);
            if (e.touche(noeud)) continue;
            var pr = Graphe.projeter(p.xy(e.de()), p.xy(e.a()), x, y, i);
            // Projection sur une extrémité : le point est près d'un autre point, pas « sur » l'allée
            if (Graphe.distance(p.xy(e.de()), pr.x(), pr.y()) < Portes.ACCROCHE_EXTREMITE
                    || Graphe.distance(p.xy(e.a()), pr.x(), pr.y()) < Portes.ACCROCHE_EXTREMITE) continue;
            if (meilleure == null || pr.distance() < meilleure.distance()) meilleure = pr;
        }
        return meilleure;
    }

    /** Coupe l'allée i avec un point existant : de–a devient de–noeud puis noeud–a (sans créer de doublon). */
    private static void insererDans(PlanEditable p, int i, String noeud) {
        var e = p.aretes.get(i);
        p.aretes.remove(i);
        int k = i;
        if (!Graphe.existe(p, e.de(), noeud)) p.aretes.add(k++, e.entre(e.de(), noeud));
        if (!Graphe.existe(p, noeud, e.a())) p.aretes.add(k, e.entre(noeud, e.a()));
    }

    /** Nom de repère (« Carrefour des sports »), cité dans les étapes de l'itinéraire ; null pour l'effacer. */
    static void nommerNoeud(PlanEditable p, String noeud, String nom) {
        var n = noeud(p, noeud);
        p.noeuds.put(noeud, new CampusDocument.Noeud(n.xy(), nom));
    }

    /**
     * Supprime un nœud et ses allées. Les voisins devenus orphelins disparaissent ; les lieux et départs qui en dépendaient
     * sont rattachés automatiquement à l'allée la plus proche.
     *
     * @return les lieux et départs rattachés à nouveau
     */
    static List<String> supprimerNoeud(PlanEditable p, String noeud) {
        noeud(p, noeud);
        var avant = positions(p);
        var voisins = p.aretes.stream().filter(x -> x.touche(noeud)).map(x -> x.autre(noeud)).toList();
        p.aretes.removeIf(x -> x.touche(noeud));
        p.noeuds.remove(noeud);
        var repares = Portes.reparer(p, avant);
        voisins.forEach(v -> Graphe.retirerSiOrphelin(p, v));
        return repares;
    }

    /** Supprime des allées ; leurs extrémités disparaissent si plus rien ne les utilise. */
    static List<String> supprimerAllees(PlanEditable p, List<List<String>> aretes) {
        if (aretes == null || aretes.isEmpty()) throw new DonneeInvalideException("Aucune allée à supprimer.");
        var avant = positions(p);
        var extremites = new ArrayList<String>();
        for (var e : aretes) {
            var u = e.get(0);
            var v = e.get(1);
            if (!p.aretes.removeIf(x -> x.relie(u, v))) throw new IntrouvableException("Allée inconnue : " + u + " – " + v);
            extremites.add(u);
            extremites.add(v);
        }
        var repares = Portes.reparer(p, avant);
        extremites.forEach(n -> Graphe.retirerSiOrphelin(p, n));
        return repares;
    }

    /**
     * Fusionne deux nœuds : les allées et les portes de {@code absorbe} passent à {@code garde}, qui garde sa position.
     * Les allées en double et les boucles disparaissent.
     */
    static void fusionnerNoeuds(PlanEditable p, String garde, String absorbe) {
        var g = noeud(p, garde);
        var a = noeud(p, absorbe);
        if (garde.equals(absorbe)) throw new DonneeInvalideException("Choisissez deux points différents.");
        var resultat = new ArrayList<Arete>();
        for (var x : p.aretes) {
            var y = x.entre(x.de().equals(absorbe) ? garde : x.de(), x.a().equals(absorbe) ? garde : x.a());
            if (y.de().equals(y.a())) continue;
            if (resultat.stream().anyMatch(r -> r.relie(y.de(), y.a()))) continue;
            resultat.add(y);
        }
        p.aretes.clear();
        p.aretes.addAll(resultat);
        p.lieux.replaceAll(l -> absorbe.equals(l.noeud()) ? l.avecPorte(garde, l.aPorteManuelle()) : l);
        p.departs.replaceAll(d -> absorbe.equals(d.noeud()) ? d.avecPorte(garde, d.aPorteManuelle()) : d);
        p.noeuds.remove(absorbe);
        if (g.nom() == null && a.nom() != null) p.noeuds.put(garde, new CampusDocument.Noeud(g.xy(), a.nom()));
    }

    /**
     * Modifie ensemble les attributs de plusieurs allées. Un attribut null reste tel quel ; un libellé vide est effacé.
     * {@code inverser} retourne le sens (de ↔ a), utile pour un sens unique. Un escalier n'est jamais accessible en fauteuil.
     */
    static void modifierAllees(PlanEditable p, List<List<String>> aretes, Boolean escalier, Boolean accessibleFauteuil,
                               Boolean sensUnique, String libelle, boolean inverser) {
        if (aretes == null || aretes.isEmpty()) throw new DonneeInvalideException("Aucune allée sélectionnée.");
        if (libelle != null && libelle.strip().length() > 120) throw new DonneeInvalideException("Le libellé ne doit pas dépasser 120 caractères.");
        for (var e : aretes) {
            int i = -1;
            for (int k = 0; k < p.aretes.size() && i < 0; k++) if (p.aretes.get(k).relie(e.get(0), e.get(1))) i = k;
            if (i < 0) throw new IntrouvableException("Allée inconnue : " + e.get(0) + " – " + e.get(1));
            var x = p.aretes.get(i);
            var esc = escalier != null ? escalier : x.escalier();
            // Retirer l'escalier rend l'allée accessible, sauf indication contraire
            var fauteuil = accessibleFauteuil != null ? accessibleFauteuil : (x.escalier() && !esc || x.accessibleFauteuil());
            p.aretes.set(i, new Arete(inverser ? x.a() : x.de(), inverser ? x.de() : x.a(), esc, fauteuil,
                    sensUnique != null ? sensUnique : x.sensUnique(), libelle != null ? libelle.strip() : x.libelle()));
        }
    }

    /**
     * Rétablit un état complet du graphe (annuler / rétablir dans l'éditeur) : nœuds, allées, et portes des lieux et
     * départs. Les fiches et positions des lieux et départs ne changent pas. Une porte absente de l'état, ou dont le nœud
     * n'existe plus, est rattachée automatiquement.
     *
     * @return les lieux et départs rattachés à nouveau
     */
    static List<String> restaurer(PlanEditable p, OperationsAllees.EtatGraphe g) {
        if (g == null || g.noeuds() == null || g.aretes() == null) throw new DonneeInvalideException("État du graphe incomplet.");
        for (var e : g.noeuds().entrySet()) {
            var xy = e.getValue() == null ? null : e.getValue().xy();
            if (xy == null || xy.size() != 2 || xy.stream().anyMatch(java.util.Objects::isNull))
                throw new DonneeInvalideException("État du graphe : point « " + e.getKey() + " » sans position.");
        }
        for (var a : g.aretes())
            if (a == null || !g.noeuds().containsKey(a.de()) || !g.noeuds().containsKey(a.a()))
                throw new DonneeInvalideException("État du graphe : allée vers un point inconnu.");
        var avant = positions(p);
        p.noeuds.clear();
        p.noeuds.putAll(g.noeuds());
        p.aretes.clear();
        p.aretes.addAll(g.aretes());
        var portes = g.portes();
        p.lieux.replaceAll(l -> {
            var e = portes == null || portes.lieux() == null ? null : portes.lieux().get(l.id());
            return e != null && e.noeud() != null && p.noeuds.containsKey(e.noeud()) ? l.avecPorte(e.noeud(), Boolean.TRUE.equals(e.porteManuelle())) : l;
        });
        p.departs.replaceAll(d -> {
            var e = portes == null || portes.departs() == null ? null : portes.departs().get(d.id());
            return e != null && e.noeud() != null && p.noeuds.containsKey(e.noeud()) ? d.avecPorte(e.noeud(), Boolean.TRUE.equals(e.porteManuelle())) : d;
        });
        return Portes.reparer(p, avant);
    }

    /** Le nœud où s'accroche un point : nœud proche, sinon point d'une allée proche (coupée), sinon nouveau nœud. */
    static String accrocher(PlanEditable p, int x, int y, double tolerance) {
        String procheNoeud = null;
        double dmin = Double.MAX_VALUE;
        for (var e : p.noeuds.entrySet()) {
            double d = Graphe.distance(p.xy(e.getKey()), x, y);
            if (d < dmin) { dmin = d; procheNoeud = e.getKey(); }
        }
        if (procheNoeud != null && dmin <= tolerance) return procheNoeud;

        var allee = Graphe.alleeLaPlusProche(p, x, y);
        if (allee != null && allee.distance() <= tolerance) {
            var arete = p.aretes.get(allee.indice());
            int px = (int) Math.round(allee.x()), py = (int) Math.round(allee.y());
            for (var bout : List.of(arete.de(), arete.a()))
                if (Graphe.distance(p.xy(bout), px, py) < Portes.ACCROCHE_EXTREMITE) return bout;
            var n = Graphe.creerNoeudTrace(p, px, py);
            Graphe.couper(p, allee.indice(), n);
            return n;
        }
        return Graphe.creerNoeudTrace(p, x, y);
    }

    private record Croisement(Arete arete, double t, int x, int y) {}

    /** Relie u à v en coupant chaque allée croisée en chemin. */
    private static void relier(PlanEditable p, String u, String v, double tolerance) {
        var pu = p.xy(u);
        var pv = p.xy(v);
        var croisements = new ArrayList<Croisement>();
        for (var arete : p.aretes) {
            if (arete.touche(u) || arete.touche(v)) continue;
            var c = intersection(pu, pv, p.xy(arete.de()), p.xy(arete.a()));
            if (c != null) croisements.add(new Croisement(arete, c[0], (int) Math.round(c[1]), (int) Math.round(c[2])));
        }
        croisements.sort(Comparator.comparingDouble(Croisement::t));

        var chemin = new ArrayList<String>(List.of(u));
        for (var c : croisements) {
            int i = Graphe.indice(p, c.arete());
            if (i < 0) continue;
            String n = null;
            // Croisement tout près d'une extrémité de l'allée croisée : on passe par cette extrémité
            for (var bout : List.of(c.arete().de(), c.arete().a()))
                if (n == null && Graphe.distance(p.xy(bout), c.x(), c.y()) <= tolerance) n = bout;
            if (n == null) {
                n = Graphe.creerNoeudTrace(p, c.x(), c.y());
                Graphe.couper(p, i, n);
            }
            if (!n.equals(chemin.getLast())) chemin.add(n);
        }
        if (!v.equals(chemin.getLast())) chemin.add(v);

        for (int k = 1; k < chemin.size(); k++) {
            var x = chemin.get(k - 1);
            var y = chemin.get(k);
            if (!x.equals(y) && !Graphe.existe(p, x, y)) p.aretes.add(Arete.simple(x, y));
        }
    }

    /**
     * Point où le segment [p1, p2] croise le segment [p3, p4] strictement à l'intérieur des deux : {t, x, y}
     * avec t la position sur [p1, p2] (0 à 1). Null s'ils ne se croisent pas (ou sont parallèles).
     */
    static double[] intersection(int[] p1, int[] p2, int[] p3, int[] p4) {
        double rx = p2[0] - p1[0], ry = p2[1] - p1[1];
        double sx = p4[0] - p3[0], sy = p4[1] - p3[1];
        double d = rx * sy - ry * sx;
        if (Math.abs(d) < 1e-9) return null;
        double qx = p3[0] - p1[0], qy = p3[1] - p1[1];
        double t = (qx * sy - qy * sx) / d;
        double s = (qx * ry - qy * rx) / d;
        final double e = 1e-6;
        if (t <= e || t >= 1 - e || s <= e || s >= 1 - e) return null;
        return new double[]{t, p1[0] + t * rx, p1[1] + t * ry};
    }

    private static Map<String, int[]> positions(PlanEditable p) {
        var m = new HashMap<String, int[]>();
        p.noeuds.keySet().forEach(id -> m.put(id, p.xy(id)));
        return m;
    }

    private static CampusDocument.Noeud noeud(PlanEditable p, String id) {
        var n = id == null ? null : p.noeuds.get(id);
        if (n == null) throw new IntrouvableException("Point inconnu : " + id);
        return n;
    }
}
