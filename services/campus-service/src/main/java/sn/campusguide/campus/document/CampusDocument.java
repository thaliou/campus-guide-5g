package sn.campusguide.campus.document;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;
import java.util.Map;

/**
 * Le format campus.json : un site complet (un campus), utilisé pour l'import, l'export et la version statique hors ligne.
 * Les noms de champs sont ceux du fichier : ne pas les renommer sans migrer les fichiers existants.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record CampusDocument(
        Ecole ecole,
        Carte carte,
        List<Depart> departs,
        List<Lieu> lieux,
        Map<String, Noeud> noeuds,     // ordre conservé (LinkedHashMap à la lecture comme à l'écriture)
        List<List<String>> aretes) {

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Ecole(String nom, String titreAccueil, String sousTitre, String photo) {}

    /** {@code source} : attribution du fond de plan (ex. « © OpenStreetMap contributors (ODbL) »), à afficher sur la carte. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Carte(String image, Integer largeur, Integer hauteur, Double metresParPixel, Double vitesseMarcheKmh, String source) {}

    /**
     * {@code xy} (facultatif) : position du marqueur posé dans l'outil d'administration, en pixels du plan.
     * Sans lui, le départ est dessiné sur son nœud.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Depart(String id, String nom, String noeud, List<Integer> xy) {
        public Depart(String id, String nom, String noeud) { this(id, nom, noeud, null); }
    }

    /** {@code horaires} : texte libre affiché sur la fiche. {@code xy} : comme pour {@link Depart}. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Lieu(String id, String nom, String categorie, String noeud, String photo, String description,
                       String horaires, List<Integer> xy) {
        public Lieu(String id, String nom, String categorie, String noeud, String photo, String description) {
            this(id, nom, categorie, noeud, photo, description, null, null);
        }
    }

    /** {@code xy} = [x, y] en pixels du plan, origine en haut à gauche. {@code nom} seulement pour les repères utiles. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Noeud(List<Integer> xy, String nom) {}
}
