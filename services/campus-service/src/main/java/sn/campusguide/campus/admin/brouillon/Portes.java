package sn.campusguide.campus.admin.brouillon;

import sn.campusguide.campus.admin.DonneeInvalideException;
import sn.campusguide.campus.admin.IntrouvableException;
import sn.campusguide.campus.document.CampusDocument;

import java.util.List;
import java.util.Map;

/**
 * La « porte » d'un lieu ou d'un départ : le nœud du graphe des allées où commence ou finit l'itinéraire.
 *
 * <p>Rattacher une position = la projeter sur l'allée la plus proche et couper cette allée à cet endroit.
 * Les deux morceaux sont alignés : les distances, donc les itinéraires existants, ne changent pas.
 *
 * <p>Seuls les nœuds créés ici (préfixe {@value #PREFIXE}) sont retirés quand plus rien ne les utilise ;
 * les nœuds d'origine d'un site (EPT, UAM…) ne sont jamais déplacés ni supprimés par ce mécanisme.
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
        var proche = Graphe.alleeLaPlusProche(p, x, y);
        if (proche == null) return Graphe.creerNoeud(p, nomPorte, x, y);
        return surAllee(p, proche, nomPorte);
    }

    /** Le nœud au point projeté sur une allée : une extrémité toute proche, sinon un nouveau nœud qui coupe l'allée. */
    static String surAllee(PlanEditable p, Graphe.Projection proche, String nom) {
        var arete = p.aretes.get(proche.indice());
        int px = (int) Math.round(proche.x());
        int py = (int) Math.round(proche.y());
        if (Graphe.distance(p.xy(arete.de()), px, py) < ACCROCHE_EXTREMITE) return arete.de();
        if (Graphe.distance(p.xy(arete.a()), px, py) < ACCROCHE_EXTREMITE) return arete.a();
        var porte = Graphe.creerNoeud(p, nom, px, py);
        Graphe.couper(p, proche.indice(), porte);
        return porte;
    }

    /**
     * Retire une porte que plus rien n'utilise, si elle a été créée par l'outil :
     * nœud isolé supprimé ; nœud de passage de–porte–a refusionné en de–a (mêmes attributs, sens cohérent).
     */
    static void liberer(PlanEditable p, String noeud) {
        if (noeud == null || !noeud.startsWith(PREFIXE) || !p.noeuds.containsKey(noeud) || p.estReference(noeud)) return;
        var touchees = p.aretes.stream().filter(a -> a.touche(noeud)).toList();
        if (touchees.isEmpty()) {
            p.noeuds.remove(noeud);
            return;
        }
        if (touchees.size() != 2) return;   // carrefour d'allées tracées : on n'y touche pas
        var e1 = touchees.get(0);
        var e2 = touchees.get(1);
        var autre1 = e1.autre(noeud);
        var autre2 = e2.autre(noeud);
        if (autre1.equals(autre2) || !e1.memesAttributs(e2)) return;
        // Sens conservé : de–porte puis porte–a redevient de–a
        boolean enChaine = e1.a().equals(noeud) && e2.de().equals(noeud);
        boolean enChaineInverse = e2.a().equals(noeud) && e1.de().equals(noeud);
        if (e1.sensUnique() && !enChaine && !enChaineInverse) return;
        var fusion = enChaineInverse ? e1.entre(autre2, autre1) : e1.entre(autre1, autre2);

        int place = Graphe.indice(p, e1);
        p.aretes.remove(Graphe.indice(p, e1));
        p.aretes.remove(Graphe.indice(p, e2));
        if (!Graphe.existe(p, autre1, autre2)) p.aretes.add(Math.min(place, p.aretes.size()), fusion);
        p.noeuds.remove(noeud);
    }

    /**
     * Après une suppression dans le graphe : chaque lieu ou départ dont la porte a disparu, ou n'est plus reliée à aucune
     * allée alors que le site en a, est rattaché automatiquement (règle de la phase 1), même si sa porte était manuelle.
     *
     * @param positionsAvant positions des nœuds avant la suppression (pour situer une porte disparue)
     * @return les noms des lieux et départs rattachés à nouveau (pour informer le gestionnaire)
     */
    static List<String> reparer(PlanEditable p, Map<String, int[]> positionsAvant) {
        var repares = new java.util.ArrayList<String>();
        for (int i = 0; i < p.lieux.size(); i++) {
            var l = p.lieux.get(i);
            if (!aReparer(p, l.noeud())) continue;
            var xy = position(l.xy(), positionsAvant.get(l.noeud()));
            if (xy == null) continue;
            var ancien = l.noeud();
            p.lieux.set(i, l.avecPorte(null, false));
            var n = rattacher(p, PREFIXE + "lieu-" + l.id(), xy[0], xy[1]);
            p.lieux.set(i, l.avecPorte(n, false));
            if (ancien != null && !ancien.equals(n)) Graphe.retirerSiOrphelin(p, ancien);
            repares.add(l.nom());
        }
        for (int i = 0; i < p.departs.size(); i++) {
            var d = p.departs.get(i);
            if (!aReparer(p, d.noeud())) continue;
            var xy = position(d.xy(), positionsAvant.get(d.noeud()));
            if (xy == null) continue;
            var ancien = d.noeud();
            p.departs.set(i, d.avecPorte(null, false));
            var n = rattacher(p, PREFIXE + "depart-" + d.id(), xy[0], xy[1]);
            p.departs.set(i, d.avecPorte(n, false));
            if (ancien != null && !ancien.equals(n)) Graphe.retirerSiOrphelin(p, ancien);
            repares.add(d.nom());
        }
        return repares;
    }

    /**
     * Porte d'un lieu ou d'un départ choisie à la main : un nœud existant, ou un point d'une allée (coupée à cet endroit).
     * Elle est marquée « manuelle » et n'est plus recalculée quand le marqueur bouge. {@code auto} : retour au
     * rattachement automatique à l'allée la plus proche du marqueur.
     */
    static void choisir(PlanEditable p, String cible, String id, String noeud, List<String> arete, List<Integer> xy, boolean auto) {
        boolean lieu = "lieu".equals(cible);
        if (!lieu && !"depart".equals(cible)) throw new DonneeInvalideException("Porte : « lieu » ou « depart » attendu.");
        int i = lieu ? indiceDe(p.lieux.stream().map(CampusDocument.Lieu::id).toList(), id, "Lieu")
                     : indiceDe(p.departs.stream().map(CampusDocument.Depart::id).toList(), id, "Départ");
        var ancien = lieu ? p.lieux.get(i).noeud() : p.departs.get(i).noeud();
        String nouveau;
        boolean manuelle;
        if (auto) {
            var pos = lieu ? p.lieux.get(i).xy() : p.departs.get(i).xy();
            int[] xyPorte = pos != null ? new int[]{pos.get(0), pos.get(1)} : (ancien != null && p.noeuds.containsKey(ancien) ? p.xy(ancien) : null);
            if (xyPorte == null) throw new DonneeInvalideException("Position inconnue : déplacez d'abord le marqueur.");
            // L'ancienne porte est libérée d'abord : la nouvelle peut reprendre son nom (porte-lieu-<id>)
            if (lieu) p.lieux.set(i, p.lieux.get(i).avecPorte(null, false));
            else p.departs.set(i, p.departs.get(i).avecPorte(null, false));
            liberer(p, ancien);
            nouveau = rattacher(p, PREFIXE + cible + "-" + id, xyPorte[0], xyPorte[1]);
            manuelle = false;
        } else if (noeud != null) {
            if (!p.noeuds.containsKey(noeud)) throw new IntrouvableException("Point inconnu : " + noeud);
            nouveau = noeud;
            manuelle = true;
        } else if (arete != null && arete.size() == 2 && xy != null && xy.size() == 2) {
            int k = -1;
            for (int j = 0; j < p.aretes.size() && k < 0; j++) if (p.aretes.get(j).relie(arete.get(0), arete.get(1))) k = j;
            if (k < 0) throw new IntrouvableException("Allée inconnue : " + arete.get(0) + " – " + arete.get(1));
            var e = p.aretes.get(k);
            nouveau = surAllee(p, Graphe.projeter(p.xy(e.de()), p.xy(e.a()), xy.get(0), xy.get(1), k), PREFIXE + cible + "-" + id);
            manuelle = true;
        } else {
            throw new DonneeInvalideException("Porte : choisissez un point ou une allée.");
        }
        if (lieu) p.lieux.set(i, p.lieux.get(i).avecPorte(nouveau, manuelle));
        else p.departs.set(i, p.departs.get(i).avecPorte(nouveau, manuelle));
        if (ancien != null && !ancien.equals(nouveau)) liberer(p, ancien);
    }

    private static int indiceDe(List<String> ids, String id, String quoi) {
        int i = ids.indexOf(id);
        if (i < 0) throw new IntrouvableException(quoi + " inconnu : " + id);
        return i;
    }

    private static boolean aReparer(PlanEditable p, String noeud) {
        if (noeud == null || !p.noeuds.containsKey(noeud)) return true;
        return !p.aretes.isEmpty() && !Graphe.aDesAllees(p, noeud);
    }

    private static int[] position(List<Integer> xy, int[] noeudAvant) {
        return xy != null ? new int[]{xy.get(0), xy.get(1)} : noeudAvant;
    }
}
