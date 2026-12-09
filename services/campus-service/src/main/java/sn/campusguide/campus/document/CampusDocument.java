package sn.campusguide.campus.document;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonValue;
import tools.jackson.databind.JsonNode;

import java.util.LinkedHashMap;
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
        List<Arete> aretes) {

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
    public record Depart(String id, String nom, String noeud, List<Integer> xy, Boolean porteManuelle) {
        public Depart(String id, String nom, String noeud) { this(id, nom, noeud, null, null); }

        public Depart(String id, String nom, String noeud, List<Integer> xy) { this(id, nom, noeud, xy, null); }

        /** {@code porteManuelle} : porte choisie à la main, jamais recalculée automatiquement (outil d'administration). */
        public Depart {
            if (!Boolean.TRUE.equals(porteManuelle)) porteManuelle = null;
        }

        public boolean aPorteManuelle() { return Boolean.TRUE.equals(porteManuelle); }

        public Depart avecPorte(String n, boolean manuelle) { return new Depart(id, nom, n, xy, manuelle); }
    }

    /** {@code horaires} : texte libre affiché sur la fiche. {@code xy}, {@code porteManuelle} : comme pour {@link Depart}. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Lieu(String id, String nom, String categorie, String noeud, String photo, String description,
                       String horaires, List<Integer> xy, Boolean porteManuelle) {
        public Lieu(String id, String nom, String categorie, String noeud, String photo, String description) {
            this(id, nom, categorie, noeud, photo, description, null, null, null);
        }

        public Lieu(String id, String nom, String categorie, String noeud, String photo, String description,
                    String horaires, List<Integer> xy) {
            this(id, nom, categorie, noeud, photo, description, horaires, xy, null);
        }

        public Lieu {
            if (!Boolean.TRUE.equals(porteManuelle)) porteManuelle = null;
        }

        public boolean aPorteManuelle() { return Boolean.TRUE.equals(porteManuelle); }

        public Lieu avecPorte(String n, boolean manuelle) {
            return new Lieu(id, nom, categorie, n, photo, description, horaires, xy, manuelle);
        }
    }

    /**
     * Une allée entre deux nœuds. Dans le fichier : {@code ["a", "b"]} (allée simple, praticable dans les deux sens), ou
     * {@code {"de": "a", "a": "b", "escalier": true, "accessibleFauteuil": false, "sensUnique": true, "libelle": "…"}}
     * (champs facultatifs). Une allée sans attribut est toujours réécrite sous la forme {@code ["a", "b"]}.
     *
     * @param escalier           marches : jamais accessible en fauteuil
     * @param accessibleFauteuil praticable en fauteuil roulant ou avec une poussette (vrai par défaut, faux si escalier)
     * @param sensUnique         ne se parcourt que de {@code de} vers {@code a}
     * @param libelle            nom facultatif (« Allée principale »)
     */
    public record Arete(String de, String a, boolean escalier, boolean accessibleFauteuil, boolean sensUnique, String libelle) {

        public Arete {
            if (escalier) accessibleFauteuil = false;
            if (libelle != null && libelle.isBlank()) libelle = null;
        }

        /** Allée simple, sans attribut. */
        public static Arete simple(String de, String a) {
            return new Arete(de, a, false, true, false, null);
        }

        public boolean sansAttribut() {
            return !escalier && accessibleFauteuil && !sensUnique && libelle == null;
        }

        /** La même allée (mêmes attributs) entre d'autres nœuds. */
        public Arete entre(String u, String v) {
            return new Arete(u, v, escalier, accessibleFauteuil, sensUnique, libelle);
        }

        /** Mêmes attributs, quelles que soient les extrémités. */
        public boolean memesAttributs(Arete o) {
            return escalier == o.escalier && accessibleFauteuil == o.accessibleFauteuil && sensUnique == o.sensUnique
                    && java.util.Objects.equals(libelle, o.libelle);
        }

        public boolean touche(String n) { return n.equals(de) || n.equals(a); }

        public boolean relie(String u, String v) { return (u.equals(de) && v.equals(a)) || (u.equals(a) && v.equals(de)); }

        public String autre(String n) { return n.equals(de) ? a : de; }

        /** Lecture des deux formats. Une forme inconnue donne une allée sans extrémités, signalée par le validateur. */
        @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
        static Arete lire(JsonNode n) {
            if (n == null) return null;
            if (n.isArray()) {
                if (n.size() != 2 || !n.get(0).isString() || !n.get(1).isString()) return new Arete(null, null, false, true, false, null);
                return simple(n.get(0).asString(), n.get(1).asString());
            }
            if (n.isObject()) {
                return new Arete(texte(n, "de"), texte(n, "a"), n.path("escalier").asBoolean(false),
                        n.path("accessibleFauteuil").asBoolean(true), n.path("sensUnique").asBoolean(false), texte(n, "libelle"));
            }
            return new Arete(null, null, false, true, false, null);
        }

        private static String texte(JsonNode n, String champ) {
            var v = n.get(champ);
            return v != null && v.isString() ? v.asString() : null;
        }

        /** Écriture : ["a", "b"] sans attribut (comme avant), sinon l'objet avec les seuls champs utiles. */
        @JsonValue
        Object json() {
            if (sansAttribut()) return java.util.Arrays.asList(de, a);
            var m = new LinkedHashMap<String, Object>();
            m.put("de", de);
            m.put("a", a);
            if (escalier) m.put("escalier", true);
            if (!accessibleFauteuil && !escalier) m.put("accessibleFauteuil", false);
            if (sensUnique) m.put("sensUnique", true);
            if (libelle != null) m.put("libelle", libelle);
            return m;
        }
    }

    /** {@code xy} = [x, y] en pixels du plan, origine en haut à gauche. {@code nom} seulement pour les repères utiles. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Noeud(List<Integer> xy, String nom) {}
}
