package sn.campusguide.campus.admin.brouillon;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.campusguide.campus.admin.ConflitException;
import sn.campusguide.campus.admin.DonneeInvalideException;
import sn.campusguide.campus.admin.IntrouvableException;
import sn.campusguide.campus.admin.journal.Journal;
import sn.campusguide.campus.application.SiteService;
import sn.campusguide.campus.document.CampusDocument;
import sn.campusguide.campus.document.ValidateurCampus;
import sn.campusguide.campus.persistance.SiteRepository;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.regex.Pattern;

/**
 * Le brouillon d'un site, modifié par l'outil d'administration. Le guide ne le voit pas : il ne lit que la version publiée.
 * Chaque modification part d'une révision connue (sinon 409) et laisse une ligne au journal.
 */
@Service
public class BrouillonService {

    /** Chemin d'une image : relatif au dossier du site (img/plan.svg, fichiers/<sha>.png), sans remontée ni schéma. */
    private static final Pattern FORMAT_CHEMIN = Pattern.compile("(?!.*\\.\\.)[A-Za-z0-9][A-Za-z0-9._/-]{0,299}");

    public record Brouillon(String siteId, int revision, CampusDocument document, Instant modifieLe, String modifiePar) {}

    public record SaisieInfos(String nom, String titreAccueil, String sousTitre, String photo) {}

    public record SaisiePlan(String image, Integer largeur, Integer hauteur) {}

    public record SaisieEchelle(List<Integer> a, List<Integer> b, Double metres) {}

    public record SaisieLieu(String nom, String categorie, String description, String horaires, String photo, List<Integer> xy) {}

    public record SaisieDepart(String nom, List<Integer> xy) {}

    /** Des modifications du graphe des allées, appliquées ensemble (tout ou rien). */
    public record SaisieAllees(List<OperationsAllees.Operation> operations) {}

    /** Le brouillon après le lot, et les lieux et départs dont la porte a dû être recalculée. */
    public record ResultatAllees(Brouillon brouillon, List<String> portesRecalculees) {}

    private final BrouillonRepository brouillons;
    private final SiteRepository sitesPublies;
    private final Documents documents;
    private final Journal journal;

    public BrouillonService(BrouillonRepository brouillons, SiteRepository sitesPublies, Documents documents, Journal journal) {
        this.brouillons = brouillons;
        this.sitesPublies = sitesPublies;
        this.documents = documents;
        this.journal = journal;
    }

    @Transactional(readOnly = true)
    public List<Brouillon> tous() {
        return brouillons.findAllByOrderBySiteId().stream().map(this::vue).toList();
    }

    @Transactional(readOnly = true)
    public Brouillon lire(String siteId) {
        return vue(entite(siteId));
    }

    public boolean existe(String siteId) {
        return brouillons.existsById(siteId);
    }

    /** Nouveau site, vide : il n'apparaît dans le guide qu'à sa première publication. */
    @Transactional
    public Brouillon creer(String siteId, String nom, String auteur) {
        if (siteId == null || !SiteService.FORMAT_ID.matcher(siteId).matches())
            throw new DonneeInvalideException("Identifiant de site invalide : minuscules, chiffres et tirets (ex. hopital-fann). Il apparaîtra dans les QR codes.");
        if (brouillons.existsById(siteId) || sitesPublies.existsById(siteId))
            throw new ConflitException("Le site « " + siteId + " » existe déjà.");
        var doc = new CampusDocument(new CampusDocument.Ecole(texte(nom, "Le nom du site", 120, true), null, null, null),
                null, List.of(), List.of(), Map.of(), List.of());
        var e = brouillons.saveAndFlush(new BrouillonEntity(siteId, documents.texte(doc), auteur));
        journal.ecrire(auteur, siteId, "SITE_CREE", doc.ecole().nom());
        return vue(e);
    }

    /** Crée le brouillon d'un site déjà publié qui n'en a pas (démarrage, import par l'ancienne API). */
    @Transactional
    public void initialiserSiAbsent(String siteId, CampusDocument doc) {
        if (!brouillons.existsById(siteId)) brouillons.save(new BrouillonEntity(siteId, documents.texte(doc), "systeme"));
    }

    /** Remplace tout le brouillon (restauration d'une version, import). Sans contrôle de révision. */
    @Transactional
    public void reinitialiser(String siteId, CampusDocument doc, String auteur) {
        var e = brouillons.findById(siteId).orElse(null);
        if (e == null) brouillons.save(new BrouillonEntity(siteId, documents.texte(doc), auteur));
        else e.modifier(documents.texte(doc), auteur);
    }

    /** Remplace le brouillon par un campus.json fourni (import dans un site existant). */
    @Transactional
    public Brouillon importer(String siteId, int revision, CampusDocument doc, String auteur) {
        var pb = ValidateurCampus.problemes(doc);
        if (!pb.isEmpty()) throw new DonneeInvalideException("campus.json invalide : " + String.join(" ; ", pb));
        return modifier(siteId, revision, auteur, "BROUILLON_IMPORTE", "campus.json importé", p -> {
            var n = new PlanEditable(doc);
            p.ecole = n.ecole;
            p.carte = n.carte;
            p.departs.clear(); p.departs.addAll(n.departs);
            p.lieux.clear(); p.lieux.addAll(n.lieux);
            p.noeuds.clear(); p.noeuds.putAll(n.noeuds);
            p.aretes.clear(); p.aretes.addAll(n.aretes);
        });
    }

    @Transactional
    public Brouillon modifierInfos(String siteId, int revision, SaisieInfos s, String auteur) {
        var ecole = new CampusDocument.Ecole(texte(s.nom(), "Le nom du site", 120, true), texte(s.titreAccueil(), "Le titre d'accueil", 200, false),
                texte(s.sousTitre(), "Le sous-titre", 400, false), chemin(s.photo(), false));
        return modifier(siteId, revision, auteur, "INFOS_MODIFIEES", ecole.nom(), p -> p.ecole = ecole);
    }

    /** Nouveau plan : image et taille en pixels. L'échelle est conservée si le plan en avait déjà une. */
    @Transactional
    public Brouillon modifierPlan(String siteId, int revision, SaisiePlan s, String auteur) {
        var image = chemin(s.image(), true);
        if (s.largeur() == null || s.hauteur() == null || s.largeur() <= 0 || s.hauteur() <= 0 || s.largeur() > 20000 || s.hauteur() > 20000)
            throw new DonneeInvalideException("Taille du plan invalide (1 à 20 000 pixels de côté).");
        return modifier(siteId, revision, auteur, "PLAN_MODIFIE", image + " (" + s.largeur() + " × " + s.hauteur() + " px)", p -> {
            var c = p.carte;
            p.carte = new CampusDocument.Carte(image, s.largeur(), s.hauteur(), c != null ? c.metresParPixel() : null,
                    c != null ? c.vitesseMarcheKmh() : null, c != null ? c.source() : null);
        });
    }

    /** Échelle : deux points du plan et leur distance réelle -> mètres par pixel. */
    @Transactional
    public Brouillon reglerEchelle(String siteId, int revision, SaisieEchelle s, String auteur) {
        var a = xy(s.a(), "Premier point");
        var b = xy(s.b(), "Second point");
        double pixels = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (pixels < 5) throw new DonneeInvalideException("Les deux points sont trop proches : choisissez-les éloignés sur le plan (au moins 5 pixels).");
        if (s.metres() == null || !(s.metres() > 0) || s.metres() > 100_000)
            throw new DonneeInvalideException("Indiquez la distance réelle entre les deux points, en mètres (plus de 0).");
        double mpp = s.metres() / pixels;
        return modifier(siteId, revision, auteur, "ECHELLE_REGLEE", "%.4f m/px (%.0f m pour %.0f px)".formatted(mpp, s.metres(), pixels), p -> {
            var c = plan(p);
            p.carte = new CampusDocument.Carte(c.image(), c.largeur(), c.hauteur(), mpp, c.vitesseMarcheKmh(), c.source());
        });
    }

    @Transactional
    public Brouillon ajouterLieu(String siteId, int revision, SaisieLieu s, String auteur) {
        var nom = texte(s.nom(), "Le nom du lieu", 120, true);
        return modifier(siteId, revision, auteur, "LIEU_AJOUTE", nom, p -> {
            var xy = dansLePlan(p, s.xy());
            var id = identifiantLibre(nom, p.lieux.stream().map(CampusDocument.Lieu::id).toList(), "lieu");
            var noeud = Portes.rattacher(p, Portes.PREFIXE + "lieu-" + id, xy[0], xy[1]);
            p.lieux.add(lieu(id, s, noeud, xy, false));
        });
    }

    /**
     * Modifie la fiche. Si la position change, la porte est recalculée (rattachement à l'allée la plus proche),
     * sauf si elle a été choisie à la main.
     */
    @Transactional
    public Brouillon modifierLieu(String siteId, int revision, String lieuId, SaisieLieu s, String auteur) {
        var nom = texte(s.nom(), "Le nom du lieu", 120, true);
        return modifier(siteId, revision, auteur, "LIEU_MODIFIE", nom + " (" + lieuId + ")", p -> {
            int i = indice(p.lieux.stream().map(CampusDocument.Lieu::id).toList(), lieuId, "Lieu");
            var avant = p.lieux.get(i);
            var position = s.xy() != null ? dansLePlan(p, s.xy()) : null;
            var noeud = avant.noeud();
            var manuelle = avant.aPorteManuelle();
            if (position != null && !manuelle && !aLaPosition(p, avant.xy(), avant.noeud(), position)) {
                p.lieux.set(i, lieu(lieuId, s, null, position, false));   // l'ancienne porte n'est plus référencée par ce lieu
                Portes.liberer(p, avant.noeud());
                noeud = Portes.rattacher(p, Portes.PREFIXE + "lieu-" + lieuId, position[0], position[1]);
            }
            p.lieux.set(i, lieu(lieuId, s, noeud, position != null ? position : xyOuNull(avant.xy()), manuelle));
        });
    }

    @Transactional
    public Brouillon supprimerLieu(String siteId, int revision, String lieuId, String auteur) {
        return modifier(siteId, revision, auteur, "LIEU_SUPPRIME", lieuId, p -> {
            int i = indice(p.lieux.stream().map(CampusDocument.Lieu::id).toList(), lieuId, "Lieu");
            var noeud = p.lieux.remove(i).noeud();
            Portes.liberer(p, noeud);
        });
    }

    @Transactional
    public Brouillon ajouterDepart(String siteId, int revision, SaisieDepart s, String auteur) {
        var nom = texte(s.nom(), "Le nom du départ", 120, true);
        return modifier(siteId, revision, auteur, "DEPART_AJOUTE", nom, p -> {
            var xy = dansLePlan(p, s.xy());
            var id = identifiantLibre(nom, p.departs.stream().map(CampusDocument.Depart::id).toList(), "depart");
            var noeud = Portes.rattacher(p, Portes.PREFIXE + "depart-" + id, xy[0], xy[1]);
            p.departs.add(new CampusDocument.Depart(id, nom, noeud, List.of(xy[0], xy[1])));
        });
    }

    @Transactional
    public Brouillon modifierDepart(String siteId, int revision, String departId, SaisieDepart s, String auteur) {
        var nom = texte(s.nom(), "Le nom du départ", 120, true);
        return modifier(siteId, revision, auteur, "DEPART_MODIFIE", nom + " (" + departId + ")", p -> {
            int i = indice(p.departs.stream().map(CampusDocument.Depart::id).toList(), departId, "Départ");
            var avant = p.departs.get(i);
            var position = s.xy() != null ? dansLePlan(p, s.xy()) : null;
            var noeud = avant.noeud();
            var manuelle = avant.aPorteManuelle();
            if (position != null && !manuelle && !aLaPosition(p, avant.xy(), avant.noeud(), position)) {
                p.departs.set(i, new CampusDocument.Depart(departId, nom, null, null));
                Portes.liberer(p, avant.noeud());
                noeud = Portes.rattacher(p, Portes.PREFIXE + "depart-" + departId, position[0], position[1]);
            }
            var xy = position != null ? List.of(position[0], position[1]) : avant.xy();
            p.departs.set(i, new CampusDocument.Depart(departId, nom, noeud, xy, manuelle));
        });
    }

    @Transactional
    public Brouillon supprimerDepart(String siteId, int revision, String departId, String auteur) {
        return modifier(siteId, revision, auteur, "DEPART_SUPPRIME", departId, p -> {
            int i = indice(p.departs.stream().map(CampusDocument.Depart::id).toList(), departId, "Départ");
            var noeud = p.departs.remove(i).noeud();
            Portes.liberer(p, noeud);
        });
    }

    /** Points posés sur une allée sans y être reliés (contrôle avant publication) : point -> « de – a ». */
    public static java.util.Map<String, String> pointsSurAllees(CampusDocument doc) {
        var r = new java.util.LinkedHashMap<String, String>();
        Allees.pointsSurAllees(new PlanEditable(doc)).forEach((n, e) -> r.put(n, e.de() + " – " + e.a()));
        return r;
    }

    /** Applique les opérations dans l'ordre ; si l'une échoue, aucune n'est enregistrée. Une ligne de journal par lot. */
    @Transactional
    public ResultatAllees modifierAllees(String siteId, int revision, SaisieAllees s, String auteur) {
        if (s.operations() == null || s.operations().isEmpty()) throw new DonneeInvalideException("Aucune modification à enregistrer.");
        if (s.operations().size() > 500) throw new DonneeInvalideException("Trop de modifications d'un coup (500 au plus).");
        var repares = new ArrayList<String>();
        var b = modifierEtDecrire(siteId, revision, auteur, "ALLEES_MODIFIEES", null, p -> {
            var avant = p.document();
            repares.addAll(OperationsAllees.appliquer(p, s.operations()));
            return ResumeGraphe.decrire(avant, p.document());
        });
        return new ResultatAllees(b, repares);
    }

    // --- Mécanique commune --------------------------------------------------------------------------

    private Brouillon modifier(String siteId, int revision, String auteur, String action, String detail, Consumer<PlanEditable> changement) {
        return modifierEtDecrire(siteId, revision, auteur, action, detail, p -> {
            changement.accept(p);
            return null;
        });
    }

    /** Variante dont le détail du journal est calculé par le changement lui-même (résumé de ce qui a changé). */
    private Brouillon modifierEtDecrire(String siteId, int revision, String auteur, String action, String detail,
                                        Function<PlanEditable, String> changement) {
        var e = entite(siteId);
        if (e.getRevision() != revision)
            throw new ConflitException("Le brouillon a été modifié entre-temps" + (e.getModifiePar() != null ? " par " + e.getModifiePar() : "")
                    + ". Rechargez la page pour voir la dernière version, puis recommencez.");
        var p = new PlanEditable(documents.lire(e.getDocument()));
        var calcule = changement.apply(p);
        e.modifier(documents.texte(p.document()), auteur);
        brouillons.flush();   // la révision augmente ici (verrou optimiste) : on renvoie la nouvelle
        journal.ecrire(auteur, siteId, action, calcule != null ? calcule : detail);
        return vue(e);
    }

    private BrouillonEntity entite(String siteId) {
        return brouillons.findById(siteId).orElseThrow(() -> new IntrouvableException("Site inconnu : " + siteId));
    }

    private Brouillon vue(BrouillonEntity e) {
        return new Brouillon(e.getSiteId(), e.getRevision(), documents.lire(e.getDocument()), e.getModifieLe(), e.getModifiePar());
    }

    private static CampusDocument.Lieu lieu(String id, SaisieLieu s, String noeud, int[] xy, boolean porteManuelle) {
        return new CampusDocument.Lieu(id, texte(s.nom(), "Le nom du lieu", 120, true), texte(s.categorie(), "La catégorie", 80, false),
                noeud, chemin(s.photo(), false), texte(s.description(), "La description", 1000, false),
                texte(s.horaires(), "Les horaires", 300, false), xy != null ? List.of(xy[0], xy[1]) : null, porteManuelle);
    }

    private static CampusDocument.Carte plan(PlanEditable p) {
        if (p.carte == null || p.carte.image() == null) throw new DonneeInvalideException("Importez d'abord le plan du site.");
        return p.carte;
    }

    /** La position demandée, vérifiée dans les limites du plan. */
    private static int[] dansLePlan(PlanEditable p, List<Integer> xy) {
        var c = plan(p);
        var v = xy(xy, "Position");
        if (v[0] < 0 || v[1] < 0 || v[0] > c.largeur() || v[1] > c.hauteur())
            throw new DonneeInvalideException("Position hors du plan : cliquez à l'intérieur de l'image.");
        return v;
    }

    /** Le marqueur est-il déjà à cette position (même endroit qu'avant : pas de nouveau rattachement) ? */
    private static boolean aLaPosition(PlanEditable p, List<Integer> xyAvant, String noeud, int[] position) {
        if (xyAvant != null) return xyAvant.get(0) == position[0] && xyAvant.get(1) == position[1];
        if (noeud == null || !p.noeuds.containsKey(noeud)) return false;
        var n = p.xy(noeud);
        return n[0] == position[0] && n[1] == position[1];
    }

    private static int[] xyOuNull(List<Integer> xy) {
        return xy == null ? null : new int[]{xy.get(0), xy.get(1)};
    }

    private static int[] xy(List<Integer> xy, String quoi) {
        if (xy == null || xy.size() != 2 || xy.stream().anyMatch(Objects::isNull))
            throw new DonneeInvalideException(quoi + " : coordonnées [x, y] attendues.");
        return new int[]{xy.get(0), xy.get(1)};
    }

    private static int indice(List<String> ids, String id, String quoi) {
        int i = ids.indexOf(id);
        if (i < 0) throw new IntrouvableException(quoi + " inconnu : " + id);
        return i;
    }

    /** Identifiant tiré du nom (« Bloc F » -> bloc-f), suffixé s'il est déjà pris. Figé ensuite : il apparaît dans les adresses. */
    static String identifiantLibre(String nom, List<String> pris, String parDefaut) {
        var base = SiteService.slug(nom);
        if (base == null) base = parDefaut;
        var id = base;
        for (int i = 2; pris.contains(id); i++) id = base + "-" + i;
        return id;
    }

    private static String texte(String v, String quoi, int max, boolean obligatoire) {
        var t = v == null ? null : v.strip();
        if (t == null || t.isEmpty()) {
            if (obligatoire) throw new DonneeInvalideException(quoi + " est obligatoire.");
            return null;
        }
        if (t.length() > max) throw new DonneeInvalideException(quoi + " ne doit pas dépasser " + max + " caractères.");
        return t;
    }

    private static String chemin(String v, boolean obligatoire) {
        if (v == null || v.isBlank()) {
            if (obligatoire) throw new DonneeInvalideException("Choisissez une image.");
            return null;
        }
        if (!FORMAT_CHEMIN.matcher(v).matches()) throw new DonneeInvalideException("Chemin d'image invalide : " + v);
        return v;
    }
}
