package sn.campusguide.navigation.itineraire;

import java.util.List;

/**
 * Résultat d'un calcul d'itinéraire.
 * {@code trouve = false} : aucun chemin (graphe incomplet) ; les autres champs sont alors vides.
 */
public record Itineraire(
        Repere depart,
        Repere lieu,
        boolean trouve,
        List<int[]> points,          // [x, y] en pixels du plan, du départ à l'arrivée
        long distanceMetres,
        long dureeMinutes,
        List<Etape> etapes) {

    public record Repere(String id, String nom) {}

    public enum TypeEtape { DEPART, PASSAGE, ARRIVEE, DEJA_SUR_PLACE }

    public record Etape(TypeEtape type, String nom) {}
}
