package sn.campusguide.campus.admin.brouillon;

import sn.campusguide.campus.admin.DonneeInvalideException;

import sn.campusguide.campus.document.CampusDocument;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Applique une liste de modifications du graphe des allées, dans l'ordre. Le service en fait une transaction
 * (tout ou rien) ; les cas communs (tests/graphe/cas.json) l'appliquent directement, comme le moteur de l'éditeur.
 */
public final class OperationsAllees {

    /** Distance d'accrochage par défaut, en pixels du plan. */
    static final double TOLERANCE_PAR_DEFAUT = 10;

    /**
     * Une modification du graphe des allées :
     * <ul>
     *   <li>{@code tracer} : points, tolerance (pixels du plan : l'éditeur y convertit 10 pixels d'écran)</li>
     *   <li>{@code deplacer-noeud} : noeud, xy</li>
     *   <li>{@code nommer-noeud} : noeud, nom (repère cité dans les étapes ; vide pour l'effacer)</li>
     *   <li>{@code supprimer-noeud} : noeud</li>
     *   <li>{@code supprimer-aretes} : aretes ([[a, b], …])</li>
     *   <li>{@code fusionner-noeuds} : garde, absorbe</li>
     *   <li>{@code modifier-aretes} : aretes, et les attributs à changer (escalier, accessibleFauteuil, sensUnique,
     *       libelle ; absent = inchangé, libellé vide = effacé), inverser (retourne le sens)</li>
     *   <li>{@code porte} : cible (lieu ou depart), id, et noeud, ou arete + xy (point de l'allée), ou auto</li>
     *   <li>{@code restaurer-graphe} : graphe (nœuds, allées, portes) — annuler / rétablir dans l'éditeur</li>
     *   <li>{@code deplacer-noeud} avec {@code tolerance} : le point lâché s'accroche (fusion avec un point, découpe d'une allée)</li>
     *   <li>{@code relier-points} : noeuds (facultatif) — relie les points posés sur une allée sans y être reliés</li>
     * </ul>
     */
    public record Operation(String type, List<List<Integer>> points, Double tolerance, String noeud, List<Integer> xy, String nom,
                            String garde, String absorbe, List<List<String>> aretes,
                            Boolean escalier, Boolean accessibleFauteuil, Boolean sensUnique, String libelle, Boolean inverser,
                            String cible, String id, List<String> arete, Boolean auto, EtatGraphe graphe, List<String> noeuds) {}

    /** Une porte dans un état du graphe : son nœud, et si elle a été choisie à la main. */
    public record EtatPorte(String noeud, Boolean porteManuelle) {}

    /** Les portes des lieux et des départs, par identifiant. */
    public record EtatPortes(Map<String, EtatPorte> lieux, Map<String, EtatPorte> departs) {}

    /** Un état complet du graphe : ce que l'éditeur rétablit quand on annule ou refait une modification. */
    public record EtatGraphe(Map<String, CampusDocument.Noeud> noeuds, List<CampusDocument.Arete> aretes, EtatPortes portes) {}

    private OperationsAllees() {}

    /** @return les noms des lieux et départs dont la porte a été recalculée (porte supprimée ou isolée) */
    static List<String> appliquer(PlanEditable p, List<Operation> operations) {
        if (p.carte == null || p.carte.largeur() == null) throw new DonneeInvalideException("Importez d'abord le plan du site.");
        var repares = new ArrayList<String>();
        for (var op : operations) {
            if (op == null || op.type() == null) throw new DonneeInvalideException("Opération sans type.");
            switch (op.type()) {
                case "tracer" -> {
                    if (op.points() == null) throw new DonneeInvalideException("Tracé sans points.");
                    double tol = op.tolerance() == null ? TOLERANCE_PAR_DEFAUT : Math.max(0.5, Math.min(200, op.tolerance()));
                    Allees.tracer(p, op.points().stream().map(xy -> dansLePlan(p, xy)).toList(), tol);
                }
                case "deplacer-noeud" -> {
                    var xy = dansLePlan(p, op.xy());
                    if (op.tolerance() == null) Allees.deplacerNoeud(p, op.noeud(), xy[0], xy[1]);
                    else Allees.deplacerEtAccrocher(p, op.noeud(), xy[0], xy[1], Math.max(0.5, Math.min(200, op.tolerance())));
                }
                case "relier-points" -> Allees.relierPointsSurAllees(p, op.noeuds());
                case "nommer-noeud" -> Allees.nommerNoeud(p, op.noeud(), nom(op.nom()));
                case "supprimer-noeud" -> repares.addAll(Allees.supprimerNoeud(p, op.noeud()));
                case "supprimer-aretes" -> repares.addAll(Allees.supprimerAllees(p, paires(op.aretes())));
                case "fusionner-noeuds" -> Allees.fusionnerNoeuds(p, op.garde(), op.absorbe());
                case "modifier-aretes" -> Allees.modifierAllees(p, paires(op.aretes()), op.escalier(), op.accessibleFauteuil(),
                        op.sensUnique(), op.libelle(), Boolean.TRUE.equals(op.inverser()));
                case "restaurer-graphe" -> repares.addAll(Allees.restaurer(p, op.graphe()));
                case "porte" -> Portes.choisir(p, op.cible(), op.id(), op.noeud(), op.arete(),
                        op.xy() != null ? List.of(dansLePlan(p, op.xy())[0], dansLePlan(p, op.xy())[1]) : null, Boolean.TRUE.equals(op.auto()));
                default -> throw new DonneeInvalideException("Opération inconnue : " + op.type());
            }
        }
        return repares.stream().distinct().toList();
    }

    /** Position vérifiée dans les limites du plan. */
    static int[] dansLePlan(PlanEditable p, List<Integer> xy) {
        if (xy == null || xy.size() != 2 || xy.stream().anyMatch(Objects::isNull))
            throw new DonneeInvalideException("Position : coordonnées [x, y] attendues.");
        int x = xy.get(0), y = xy.get(1);
        if (x < 0 || y < 0 || x > p.carte.largeur() || y > p.carte.hauteur())
            throw new DonneeInvalideException("Position hors du plan : cliquez à l'intérieur de l'image.");
        return new int[]{x, y};
    }

    private static List<List<String>> paires(List<List<String>> aretes) {
        if (aretes == null) return null;
        for (var e : aretes)
            if (e == null || e.size() != 2 || e.get(0) == null || e.get(1) == null)
                throw new DonneeInvalideException("Allée attendue sous la forme [a, b].");
        return aretes;
    }

    private static String nom(String nom) {
        if (nom == null || nom.isBlank()) return null;
        if (nom.length() > 120) throw new DonneeInvalideException("Le nom du point ne doit pas dépasser 120 caractères.");
        return nom.strip();
    }
}
