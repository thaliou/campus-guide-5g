package sn.campusguide.campus.document;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.function.Predicate;

/** Liste tous les problèmes d'un campus.json au lieu de s'arrêter au premier. */
public final class ValidateurCampus {

    private ValidateurCampus() {}

    public static List<String> problemes(CampusDocument d) {
        List<String> pb = new ArrayList<>();
        if (d == null) return List.of("le fichier ne contient pas un objet JSON");
        var c = d.carte();
        if (c == null || estVide(c.image()) || !positif(c.largeur()) || !positif(c.hauteur()) || !positif(c.metresParPixel()))
            pb.add("\"carte\" doit contenir image, largeur, hauteur et metresParPixel");
        if (d.departs() == null || d.departs().isEmpty()) pb.add("\"departs\" doit être une liste non vide");
        if (d.lieux() == null || d.lieux().isEmpty()) pb.add("\"lieux\" doit être une liste non vide");
        if (d.noeuds() == null) pb.add("\"noeuds\" doit être un objet");
        if (d.aretes() == null) pb.add("\"aretes\" doit être une liste");
        if (!pb.isEmpty()) return pb;

        d.noeuds().forEach((id, n) -> {
            if (n == null || n.xy() == null || n.xy().size() != 2 || n.xy().stream().anyMatch(Objects::isNull))
                pb.add("nœud \"%s\" : \"xy\" doit être [x, y]".formatted(id));
        });
        var noeuds = d.noeuds().keySet();
        Predicate<String> existe = id -> id != null && noeuds.contains(id);
        for (var x : d.departs()) {
            if (estVide(x.id()) || estVide(x.nom())) pb.add("départ sans \"id\" ou sans \"nom\"");
            if (!existe.test(x.noeud())) pb.add("départ \"%s\" : nœud \"%s\" inconnu".formatted(x.id(), x.noeud()));
        }
        for (var x : d.lieux()) {
            if (estVide(x.id()) || estVide(x.nom())) pb.add("lieu sans \"id\" ou sans \"nom\"");
            if (!existe.test(x.noeud())) pb.add("lieu \"%s\" : nœud \"%s\" inconnu".formatted(x.id(), x.noeud()));
        }
        doublons(d.departs().stream().map(CampusDocument.Depart::id).toList(), "départ", pb);
        doublons(d.lieux().stream().map(CampusDocument.Lieu::id).toList(), "lieu", pb);
        for (int i = 0; i < d.aretes().size(); i++) {
            var a = d.aretes().get(i);
            if (a == null || !existe.test(a.de()) || !existe.test(a.a()))
                pb.add("arête n°%d %s : nœud inconnu".formatted(i + 1, a == null ? null : "[%s, %s]".formatted(a.de(), a.a())));
            else if (a.libelle() != null && a.libelle().length() > 120)
                pb.add("arête n°%d : libellé trop long (120 caractères au plus)".formatted(i + 1));
        }
        return pb;
    }

    private static void doublons(List<String> ids, String quoi, List<String> pb) {
        var vus = new HashSet<String>();
        for (var id : ids) if (id != null && !vus.add(id)) pb.add("%s \"%s\" en double".formatted(quoi, id));
    }

    private static boolean estVide(String s) { return s == null || s.isBlank(); }

    private static boolean positif(Number n) { return n != null && n.doubleValue() > 0; }
}
