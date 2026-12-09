package sn.campusguide.campus.admin.brouillon;

import org.junit.jupiter.api.Test;
import sn.campusguide.campus.document.CampusDocument;

import java.util.LinkedHashMap;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PortesTest {

    /**
     * a (0,0) ─────────── b (100,0)
     *                       │
     *                     c (100,100)
     */
    /** Les allées sous la forme [de, a], pour les comparer simplement. */
    private static List<List<String>> paires(PlanEditable p) {
        return p.aretes.stream().map(a -> List.of(a.de(), a.a())).toList();
    }

    private static PlanEditable plan() {
        var n = new LinkedHashMap<String, CampusDocument.Noeud>();
        n.put("a", new CampusDocument.Noeud(List.of(0, 0), "Entrée"));
        n.put("b", new CampusDocument.Noeud(List.of(100, 0), null));
        n.put("c", new CampusDocument.Noeud(List.of(100, 100), null));
        return new PlanEditable(new CampusDocument(null, null,
                List.of(new CampusDocument.Depart("entree", "Entrée", "a")), List.of(), n,
                List.of(CampusDocument.Arete.simple("a", "b"), CampusDocument.Arete.simple("b", "c"))));
    }

    @Test
    void coupeLAlleeLaPlusProcheALaProjectionDuLieu() {
        var p = plan();
        var porte = Portes.rattacher(p, "porte-lieu-biblio", 40, 25);   // au-dessous de a–b, à 25 px

        assertThat(porte).isEqualTo("porte-lieu-biblio");
        assertThat(p.noeuds.get(porte).xy()).containsExactly(40, 0);
        // a–b remplacée, à la même place, par a–porte puis porte–b
        assertThat(paires(p)).containsExactly(List.of("a", "porte-lieu-biblio"), List.of("porte-lieu-biblio", "b"), List.of("b", "c"));
    }

    @Test
    void laDecoupeNeChangePasLaLongueurDuChemin() {
        var p = plan();
        Portes.rattacher(p, "porte-lieu-x", 30, 10);
        double total = p.aretes.stream().mapToDouble(a -> {
            var u = p.xy(a.de());
            var v = p.xy(a.a());
            return Math.hypot(u[0] - v[0], u[1] - v[1]);
        }).sum();
        assertThat(total).isEqualTo(200.0);
    }

    @Test
    void reutiliseUneExtremiteTouteProche() {
        var p = plan();
        assertThat(Portes.rattacher(p, "porte-lieu-x", 101, -30)).isEqualTo("b");   // projection à 1 px de b
        assertThat(p.noeuds).doesNotContainKey("porte-lieu-x");
        assertThat(paires(p)).hasSize(2);
    }

    @Test
    void choisitLAlleeLaPlusProche() {
        var p = plan();
        var porte = Portes.rattacher(p, "porte-lieu-x", 130, 60);   // 30 px de b–c, loin de a–b
        assertThat(p.noeuds.get(porte).xy()).containsExactly(100, 60);
        assertThat(paires(p)).contains(List.of("b", porte), List.of(porte, "c"));
    }

    @Test
    void sansAucuneAlleeLaPorteEstUnNoeudIsoleSurLeMarqueur() {
        var p = new PlanEditable(new CampusDocument(null, null, List.of(), List.of(), new LinkedHashMap<>(), List.of()));
        var porte = Portes.rattacher(p, "porte-lieu-x", 12, 34);
        assertThat(p.noeuds.get(porte).xy()).containsExactly(12, 34);
        assertThat(paires(p)).isEmpty();
    }

    @Test
    void unNomDejaPrisEstSuffixe() {
        var p = plan();
        p.noeuds.put("porte-lieu-x", new CampusDocument.Noeud(List.of(500, 500), null));
        assertThat(Portes.rattacher(p, "porte-lieu-x", 50, 5)).isEqualTo("porte-lieu-x-2");
    }

    @Test
    void libererRefusionneLAlleeCoupee() {
        var p = plan();
        Portes.rattacher(p, "porte-lieu-x", 40, 25);
        Portes.liberer(p, "porte-lieu-x");
        assertThat(p.noeuds).doesNotContainKey("porte-lieu-x");
        assertThat(paires(p)).containsExactly(List.of("a", "b"), List.of("b", "c"));
    }

    @Test
    void neLibereJamaisUnNoeudDOrigineNiUnePorteEncoreUtilisee() {
        var p = plan();
        Portes.liberer(p, "b");   // nœud d'origine (pas de préfixe porte-)
        assertThat(p.noeuds).containsKey("b");

        Portes.rattacher(p, "porte-lieu-x", 40, 25);
        p.lieux.add(new CampusDocument.Lieu("x", "X", null, "porte-lieu-x", null, null));
        Portes.liberer(p, "porte-lieu-x");
        assertThat(p.noeuds).containsKey("porte-lieu-x");
    }

    @Test
    void libererUnePorteIsoleeLaSupprime() {
        var p = new PlanEditable(new CampusDocument(null, null, List.of(), List.of(), new LinkedHashMap<>(), List.of()));
        Portes.rattacher(p, "porte-lieu-x", 1, 2);
        Portes.liberer(p, "porte-lieu-x");
        assertThat(p.noeuds).isEmpty();
    }
}
