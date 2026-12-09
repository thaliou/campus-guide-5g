package sn.campusguide.campus.application;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.campusguide.campus.document.CampusDocument;
import sn.campusguide.campus.document.ValidateurCampus;
import sn.campusguide.campus.persistance.*;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Les sites (un site = un campus entier) et leur passage vers et depuis le format campus.json.
 * Un lieu est une destination à l'intérieur d'un site.
 */
@Service
public class SiteService {

    /** Identifiant d'un site : il apparaît dans les adresses et les QR codes (?site=uam). */
    public static final Pattern FORMAT_ID = Pattern.compile("[a-z0-9][a-z0-9-]{0,59}");

    public record SiteResume(String id, String nom) {}

    private final SiteRepository sites;
    private final NoeudRepository noeuds;
    private final AreteRepository aretes;
    private final DepartRepository departs;
    private final LieuRepository lieux;

    public SiteService(SiteRepository sites, NoeudRepository noeuds, AreteRepository aretes,
                       DepartRepository departs, LieuRepository lieux) {
        this.sites = sites;
        this.noeuds = noeuds;
        this.aretes = aretes;
        this.departs = departs;
        this.lieux = lieux;
    }

    public List<SiteResume> lister() {
        return sites.findAllByOrderByNom().stream().map(s -> new SiteResume(s.getId(), s.getNom())).toList();
    }

    public boolean existe(String siteId) {
        return sites.existsById(siteId);
    }

    /** Ce qu'affiche l'interface : école, plan, départs et lieux, sans le graphe des allées. */
    @Transactional(readOnly = true)
    public CampusDocument apercu(String siteId) {
        return apercu(site(siteId));
    }

    /** Le site complet au format campus.json (version statique hors ligne, sauvegarde, copie vers un autre serveur). */
    @Transactional(readOnly = true)
    public CampusDocument exporter(String siteId) {
        var doc = apercu(site(siteId));
        var n = new LinkedHashMap<String, CampusDocument.Noeud>();
        noeuds.findAllBySiteIdOrderByOrdre(siteId)
                .forEach(x -> n.put(x.getId(), new CampusDocument.Noeud(List.of(x.getX(), x.getY()), x.getNom())));
        var a = aretes.findAllBySiteIdOrderByOrdre(siteId).stream().map(x -> CampusDocument.Arete.simple(x.getNoeudA(), x.getNoeudB())).toList();
        return new CampusDocument(doc.ecole(), doc.carte(), doc.departs(), doc.lieux(), n, a);
    }

    /** Crée un site à partir d'un campus.json. */
    @Transactional
    public void creer(String siteId, CampusDocument doc) {
        if (sites.existsById(siteId)) throw new SiteExisteDejaException(siteId);
        enregistrer(siteId, doc);
    }

    /** Crée le site ou remplace entièrement son contenu (tout ou rien). */
    @Transactional
    public void remplacer(String siteId, CampusDocument doc) {
        valider(doc);
        aretes.supprimerDuSite(siteId);   // ordre imposé par les clés étrangères
        departs.supprimerDuSite(siteId);
        lieux.supprimerDuSite(siteId);
        noeuds.supprimerDuSite(siteId);
        sites.findById(siteId).ifPresent(s -> { sites.delete(s); sites.flush(); });
        enregistrer(siteId, doc);
    }

    /** Retire le site publié et tout son contenu (allées, départs, lieux, nœuds). Sans effet s'il n'est pas publié. */
    @Transactional
    public void supprimer(String siteId) {
        aretes.supprimerDuSite(siteId);   // ordre imposé par les clés étrangères
        departs.supprimerDuSite(siteId);
        lieux.supprimerDuSite(siteId);
        noeuds.supprimerDuSite(siteId);
        sites.findById(siteId).ifPresent(sites::delete);
    }

    /** Identifiant proposé pour un campus.json sans identifiant explicite : le nom de l'école, sans accents ni espaces. */
    public static String identifiantPropose(CampusDocument doc) {
        if (doc == null || doc.ecole() == null || doc.ecole().nom() == null) return null;
        return slug(doc.ecole().nom());
    }

    /** Texte -> identifiant d'adresse : sans accents, minuscules, tirets (« Bâtiment 5 » -> batiment-5). Null si rien ne reste. */
    public static String slug(String texte) {
        if (texte == null) return null;
        var id = Normalizer.normalize(texte, Normalizer.Form.NFD).replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        if (id.length() > 50) id = id.substring(0, 50).replaceAll("-$", "");
        return id.isEmpty() ? null : id;
    }

    private void enregistrer(String siteId, CampusDocument doc) {
        valider(doc);
        var e = doc.ecole() != null ? doc.ecole() : new CampusDocument.Ecole(null, null, null, null);
        var c = doc.carte();
        // Sans bloc « ecole », le site s'affiche sous son identifiant en majuscules (uam -> UAM)
        var nom = e.nom() != null && !e.nom().isBlank() ? e.nom() : siteId.toUpperCase(Locale.ROOT);
        sites.saveAndFlush(new SiteEntity(siteId, nom, e.titreAccueil(), e.sousTitre(), e.photo(), c.image(), c.largeur(),
                c.hauteur(), c.metresParPixel(), c.vitesseMarcheKmh() != null ? c.vitesseMarcheKmh() : 4.5, c.source()));

        var n = new ArrayList<NoeudEntity>();
        doc.noeuds().forEach((id, x) -> n.add(new NoeudEntity(siteId, id, x.xy().get(0), x.xy().get(1), x.nom(), n.size())));
        noeuds.saveAllAndFlush(n);

        var a = new ArrayList<AreteEntity>();
        doc.aretes().forEach(x -> a.add(new AreteEntity(siteId, x.de(), x.a(), a.size())));
        aretes.saveAll(a);

        var d = new ArrayList<DepartEntity>();
        doc.departs().forEach(x -> d.add(new DepartEntity(siteId, x.id(), x.nom(), x.noeud(), d.size())));
        departs.saveAll(d);

        var l = new ArrayList<LieuEntity>();
        doc.lieux().forEach(x -> l.add(new LieuEntity(siteId, x.id(), x.nom(), x.categorie(), x.noeud(), x.photo(), x.description(), x.horaires(), l.size())));
        lieux.saveAll(l);
    }

    private static void valider(CampusDocument doc) {
        var pb = ValidateurCampus.problemes(doc);
        if (!pb.isEmpty()) throw new CampusInvalideException(pb);
    }

    private SiteEntity site(String siteId) {
        return sites.findById(siteId).orElseThrow(() -> new SiteIntrouvableException(siteId));
    }

    private CampusDocument apercu(SiteEntity s) {
        var ecole = new CampusDocument.Ecole(s.getNom(), s.getTitreAccueil(), s.getSousTitre(), s.getPhoto());
        var carte = new CampusDocument.Carte(s.getCarteImage(), s.getCarteLargeur(), s.getCarteHauteur(),
                s.getMetresParPixel(), s.getVitesseMarcheKmh(), s.getCarteSource());
        var d = departs.findAllBySiteIdOrderByOrdre(s.getId()).stream()
                .map(x -> new CampusDocument.Depart(x.getId(), x.getNom(), x.getNoeud())).toList();
        var l = lieux.findAllBySiteIdOrderByOrdre(s.getId()).stream()
                .map(x -> new CampusDocument.Lieu(x.getId(), x.getNom(), x.getCategorie(), x.getNoeud(), x.getPhoto(), x.getDescription(),
                        x.getHoraires(), null))
                .toList();
        return new CampusDocument(ecole, carte, d, l, null, null);
    }
}
