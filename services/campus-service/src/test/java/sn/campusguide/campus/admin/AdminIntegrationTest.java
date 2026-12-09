package sn.campusguide.campus.admin;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** L'outil d'administration de bout en bout côté API : rôles, brouillon, portes, publication, versions, fichiers. */
class AdminIntegrationTest extends BaseIntegration {

    private static final String SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"600\" height=\"500\"/>";

    @Autowired
    JdbcTemplate jdbc;

    private static String nouvelId() {
        return "test-" + UUID.randomUUID().toString().substring(0, 8);
    }

    /** a (100,100) ── b (500,100) ── c (500,400) ; départ « Entrée » en a, lieu « Labo » en c. */
    private static Map<String, Object> campusAvecAllees() {
        return Map.of(
                "ecole", Map.of("nom", "Campus de test"),
                "carte", Map.of("image", "img/plan.svg", "largeur", 600, "hauteur", 500, "metresParPixel", 0.5),
                "departs", List.of(Map.of("id", "entree", "nom", "Entrée", "noeud", "a")),
                "lieux", List.of(Map.of("id", "labo", "nom", "Labo", "noeud", "c")),
                "noeuds", Map.of("a", Map.of("xy", List.of(100, 100)), "b", Map.of("xy", List.of(500, 100)), "c", Map.of("xy", List.of(500, 400))),
                "aretes", List.of(List.of("a", "b"), List.of("b", "c")));
    }

    private int revision(String jeton, String site) throws Exception {
        return corps(envoyer(get("/api/admin/sites/{s}/brouillon", site), jeton, null).andExpect(status().isOk())).get("revision").asInt();
    }

    // --- Démarrage et accès ------------------------------------------------------------------------

    @Test
    void lesSitesExistantsSOuvrentDansLOutilAvecLeurVersion1() throws Exception {
        var jeton = jetonAdmin();
        envoyer(get("/api/admin/sites"), jeton, null).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == 'ept')].versionPubliee").value(hasItem(1)))
                .andExpect(jsonPath("$[?(@.id == 'uam')].versionPubliee").value(hasItem(1)))
                .andExpect(jsonPath("$[?(@.id == 'ept')].aPublier").value(hasItem(false)));
        envoyer(get("/api/admin/sites/ept/brouillon"), jeton, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.document.lieux[?(@.id == 'blocF')].nom").value(hasItem("Bloc F")));
    }

    @Test
    void sansJetonLOutilEstFermeMaisLeGuideResteOuvert() throws Exception {
        envoyer(get("/api/admin/sites"), null, null).andExpect(status().isUnauthorized());
        envoyer(get("/api/admin/sites"), "jeton-bidon", null).andExpect(status().isUnauthorized());
        envoyer(get("/api/sites"), null, null).andExpect(status().isOk());
        envoyer(get("/api/sites/ept/export"), null, null).andExpect(status().isOk());
    }

    @Test
    void mauvaisMotDePasseRefuseSansDireSiLeCompteExiste() throws Exception {
        var inconnu = envoyer(post("/api/admin/connexion"), null, Map.of("identifiant", "personne", "motDePasse", "x"))
                .andExpect(status().isUnauthorized()).andReturn().getResponse().getContentAsString();
        var mauvais = envoyer(post("/api/admin/connexion"), null, Map.of("identifiant", ADMIN, "motDePasse", "faux-mot-de-passe"))
                .andExpect(status().isUnauthorized()).andReturn().getResponse().getContentAsString();
        assertThat(lire(inconnu).get("detail")).isEqualTo(lire(mauvais).get("detail"));
    }

    @Test
    void uneSaisieIncompleteEstUneErreurDeFormulaireEtNeComptePasCommeUnEssai() throws Exception {
        for (var corps : List.of(
                Map.of("identifiant", ADMIN, "motDePasse", ""),
                Map.of("identifiant", ADMIN),
                Map.of("identifiant", "  ", "motDePasse", "x"),
                Map.<String, Object>of()))
            envoyer(post("/api/admin/connexion"), null, corps).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value("Saisissez l'identifiant et le mot de passe."));
        // Six saisies vides de plus : toujours 400, jamais 429 (le limiteur ne les compte pas)
        for (int k = 0; k < 6; k++)
            envoyer(post("/api/admin/connexion").header("X-Real-IP", "10.9.9.9"), null, Map.of("identifiant", ADMIN, "motDePasse", ""))
                    .andExpect(status().isBadRequest());
        jetonAdmin();
    }

    @Test
    void unMotDePasseTropLongPourBcryptEstUnRefusOrdinaire() throws Exception {
        envoyer(post("/api/admin/connexion").header("X-Real-IP", "10.9.9.8"), null, Map.of("identifiant", ADMIN, "motDePasse", "é".repeat(60)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void unEditeurNeGereQueSesSites() throws Exception {
        var admin = jetonAdmin();
        var identifiant = "editeur-" + UUID.randomUUID().toString().substring(0, 6);
        envoyer(post("/api/admin/utilisateurs"), admin,
                Map.of("identifiant", identifiant, "nom", "Éditrice UAM", "motDePasse", "mot-de-passe-editeur", "role", "EDITEUR", "sites", List.of("uam")))
                .andExpect(status().isCreated());
        var editeur = connexion(identifiant, "mot-de-passe-editeur");

        envoyer(get("/api/admin/sites"), editeur, null).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id").value(hasItem("uam")))
                .andExpect(jsonPath("$[*].id").value(not(hasItem("ept"))));
        envoyer(get("/api/admin/sites/uam/brouillon"), editeur, null).andExpect(status().isOk());
        envoyer(get("/api/admin/sites/ept/brouillon"), editeur, null).andExpect(status().isForbidden());
        envoyer(put("/api/admin/sites/ept/brouillon/infos?revision=0"), editeur, Map.of("nom", "Piraté")).andExpect(status().isForbidden());
        envoyer(post("/api/admin/sites/ept/publier?revision=0"), editeur, null).andExpect(status().isForbidden());
        envoyer(get("/api/admin/journal?site=ept"), editeur, null).andExpect(status().isForbidden());
        // Réservé aux ADMIN
        envoyer(get("/api/admin/utilisateurs"), editeur, null).andExpect(status().isForbidden());
        envoyer(post("/api/admin/sites"), editeur, Map.of("id", nouvelId(), "nom", "X")).andExpect(status().isForbidden());
    }

    @Test
    void unCompteDesactiveEstRefuseAussitotMemeAvecUnJetonValide() throws Exception {
        var admin = jetonAdmin();
        var identifiant = "temporaire-" + UUID.randomUUID().toString().substring(0, 6);
        var id = corps(envoyer(post("/api/admin/utilisateurs"), admin,
                Map.of("identifiant", identifiant, "motDePasse", "mot-de-passe-temporaire", "role", "EDITEUR"))).get("id").asLong();
        var jeton = connexion(identifiant, "mot-de-passe-temporaire");
        envoyer(get("/api/admin/moi"), jeton, null).andExpect(status().isOk()).andExpect(jsonPath("$.identifiant").value(identifiant));

        envoyer(put("/api/admin/utilisateurs/{id}", id), admin, Map.of("actif", false)).andExpect(status().isOk());
        envoyer(get("/api/admin/moi"), jeton, null).andExpect(status().isUnauthorized());
    }

    @Test
    void ilResteToujoursUnAdministrateur() throws Exception {
        var admin = jetonAdmin();
        var moi = corps(envoyer(get("/api/admin/moi"), admin, null)).get("id").asLong();
        envoyer(put("/api/admin/utilisateurs/{id}", moi), admin, Map.of("role", "EDITEUR"))
                .andExpect(status().isBadRequest());
        envoyer(delete("/api/admin/utilisateurs/{id}", moi), admin, null).andExpect(status().isBadRequest());
    }

    // --- Brouillon, portes, publication --------------------------------------------------------------

    @Test
    void siteNeufSansAlleesPasPubliablePuisPublieAvecUnGraphe() throws Exception {
        var jeton = jetonAdmin();
        var site = nouvelId();
        envoyer(post("/api/admin/sites"), jeton, Map.of("id", site, "nom", "Hôpital de test")).andExpect(status().isCreated());

        // Plan : téléversement puis réglage
        var chemin = corps(mvc.perform(multipart("/api/admin/sites/{s}/fichiers", site)
                .file(new MockMultipartFile("fichier", "plan.svg", "image/svg+xml", SVG.getBytes(StandardCharsets.UTF_8)))
                .header("Authorization", "Bearer " + jeton)).andExpect(status().isCreated())).get("chemin").asString();
        assertThat(chemin).matches("fichiers/[0-9a-f]{64}\\.svg");
        envoyer(put("/api/admin/sites/{s}/brouillon/plan?revision=" + revision(jeton, site), site), jeton,
                Map.of("image", chemin, "largeur", 600, "hauteur", 500)).andExpect(status().isOk());

        // Échelle : 300 px mesurent 150 m
        envoyer(put("/api/admin/sites/{s}/brouillon/echelle?revision=" + revision(jeton, site), site), jeton,
                Map.of("a", List.of(0, 0), "b", List.of(300, 0), "metres", 150)).andExpect(status().isOk())
                .andExpect(jsonPath("$.document.carte.metresParPixel").value(0.5));

        // Lieu et départ : pas encore d'allée, chacun a sa porte isolée
        envoyer(post("/api/admin/sites/{s}/brouillon/lieux?revision=" + revision(jeton, site), site), jeton,
                Map.of("nom", "Urgences", "horaires", "24 h/24", "xy", List.of(200, 200))).andExpect(status().isOk())
                .andExpect(jsonPath("$.document.lieux[0].id").value("urgences"))
                .andExpect(jsonPath("$.document.lieux[0].noeud").value("porte-lieu-urgences"));
        envoyer(post("/api/admin/sites/{s}/brouillon/departs?revision=" + revision(jeton, site), site), jeton,
                Map.of("nom", "Portail", "xy", List.of(10, 490))).andExpect(status().isOk());

        // Publication refusée : l'Urgences n'est pas accessible depuis le Portail
        envoyer(post("/api/admin/sites/{s}/publier?revision=" + revision(jeton, site), site), jeton, Map.of())
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.problemes[0]").value("Urgences : inaccessible depuis Portail"));
        envoyer(get("/api/sites/{s}", site), null, null).andExpect(status().isNotFound());   // rien de publié

        // Import d'un campus.json avec allées, puis lieu rattaché à l'allée la plus proche
        envoyer(put("/api/admin/sites/{s}/brouillon?revision=" + revision(jeton, site), site), jeton, campusAvecAllees())
                .andExpect(status().isOk());
        var b = corps(envoyer(post("/api/admin/sites/{s}/brouillon/lieux?revision=" + revision(jeton, site), site), jeton,
                Map.of("nom", "Bibliothèque", "categorie", "Études", "horaires", "Lun–ven 8 h–18 h", "xy", List.of(300, 130)))
                .andExpect(status().isOk()));
        var biblio = b.get("document").get("lieux").get(1);
        assertThat(biblio.get("noeud").asString()).isEqualTo("porte-lieu-bibliotheque");
        assertThat(b.get("document").get("noeuds").get("porte-lieu-bibliotheque").get("xy").toString()).isEqualTo("[300,100]");
        assertThat(b.get("document").get("aretes").toString()).isEqualTo("[[\"a\",\"porte-lieu-bibliotheque\"],[\"porte-lieu-bibliotheque\",\"b\"],[\"b\",\"c\"]]");

        // Publication : version 1, visible dans le guide avec les horaires
        envoyer(post("/api/admin/sites/{s}/publier?revision=" + revision(jeton, site), site), jeton, Map.of("commentaire", "Ouverture"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.numero").value(1));
        envoyer(get("/api/sites/{s}", site), null, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.lieux[1].horaires").value("Lun–ven 8 h–18 h"))
                .andExpect(jsonPath("$.lieux[1].xy").doesNotExist());
        envoyer(get("/api/admin/sites/{s}/versions", site), jeton, null)
                .andExpect(jsonPath("$.aPublier").value(false))
                .andExpect(jsonPath("$.problemes").isEmpty());
    }

    @Test
    void deplacerPuisSupprimerUnLieuRefusionneLAllee() throws Exception {
        var jeton = jetonAdmin();
        var site = nouvelId();
        envoyer(post("/api/admin/sites/import?id=" + site), jeton, campusAvecAllees()).andExpect(status().isCreated());
        envoyer(post("/api/admin/sites/{s}/brouillon/lieux?revision=" + revision(jeton, site), site), jeton,
                Map.of("nom", "Cafétéria", "xy", List.of(250, 80))).andExpect(status().isOk());

        // Déplacée près de b–c : l'ancienne porte disparaît, a–b est refusionnée, b–c est coupée
        var d = corps(envoyer(put("/api/admin/sites/{s}/brouillon/lieux/cafeteria?revision=" + revision(jeton, site), site), jeton,
                Map.of("nom", "Cafétéria", "xy", List.of(530, 250))).andExpect(status().isOk())).get("document");
        assertThat(d.get("noeuds").get("porte-lieu-cafeteria").get("xy").toString()).isEqualTo("[500,250]");
        assertThat(d.get("aretes").toString()).isEqualTo("[[\"a\",\"b\"],[\"b\",\"porte-lieu-cafeteria\"],[\"porte-lieu-cafeteria\",\"c\"]]");

        var apres = corps(envoyer(delete("/api/admin/sites/{s}/brouillon/lieux/cafeteria?revision=" + revision(jeton, site), site), jeton, null)
                .andExpect(status().isOk())).get("document");
        assertThat(apres.get("noeuds").has("porte-lieu-cafeteria")).isFalse();
        assertThat(apres.get("aretes").toString()).isEqualTo("[[\"a\",\"b\"],[\"b\",\"c\"]]");
    }

    @Test
    void deplacerUnLieuDeLEPTNeTouchePasAuxNoeudsDOrigine() throws Exception {
        var jeton = jetonAdmin();
        var site = nouvelId();
        // Copie de l'EPT, pour ne pas modifier le vrai site pendant les tests
        var ept = envoyer(get("/api/admin/sites/ept/brouillon/export"), jeton, null).andReturn().getResponse().getContentAsString();
        envoyer(post("/api/admin/sites/import?id=" + site), jeton, ept).andExpect(status().isCreated());
        var avant = corps(envoyer(get("/api/admin/sites/{s}/brouillon", site), jeton, null)).get("document");
        var noeudDirection = avant.get("lieux").get(0).get("noeud").asString();   // d_dir, partagé avec le départ Direction

        var apres = corps(envoyer(put("/api/admin/sites/{s}/brouillon/lieux/direction?revision=" + revision(jeton, site), site), jeton,
                Map.of("nom", "Direction", "xy", List.of(700, 700))).andExpect(status().isOk())).get("document");

        assertThat(apres.get("noeuds").get(noeudDirection).toString()).isEqualTo(avant.get("noeuds").get(noeudDirection).toString());
        var idsAvant = new ArrayList<String>();
        avant.get("noeuds").propertyNames().forEach(idsAvant::add);
        for (var id : idsAvant) assertThat(apres.get("noeuds").has(id)).as("nœud %s conservé", id).isTrue();
        envoyer(get("/api/admin/sites/{s}/versions", site), jeton, null).andExpect(jsonPath("$.problemes").isEmpty());
    }

    @Test
    void uneRevisionPerimeeEstRefusee() throws Exception {
        var jeton = jetonAdmin();
        var site = nouvelId();
        envoyer(post("/api/admin/sites"), jeton, Map.of("id", site, "nom", "Avant")).andExpect(status().isCreated());
        int r = revision(jeton, site);
        envoyer(put("/api/admin/sites/{s}/brouillon/infos?revision=" + r, site), jeton, Map.of("nom", "Premier")).andExpect(status().isOk());
        envoyer(put("/api/admin/sites/{s}/brouillon/infos?revision=" + r, site), jeton, Map.of("nom", "Second"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(containsString("modifié entre-temps")));
    }

    @Test
    void restaurerRepublieLAncienneVersionCommeNouvelleVersion() throws Exception {
        var jeton = jetonAdmin();
        var site = nouvelId();
        envoyer(post("/api/admin/sites/import?id=" + site), jeton, campusAvecAllees()).andExpect(status().isCreated());
        envoyer(post("/api/admin/sites/{s}/publier?revision=" + revision(jeton, site), site), jeton, null).andExpect(status().isOk());
        envoyer(put("/api/admin/sites/{s}/brouillon/lieux/labo?revision=" + revision(jeton, site), site), jeton,
                Map.of("nom", "Laboratoire rénové")).andExpect(status().isOk());
        envoyer(post("/api/admin/sites/{s}/publier?revision=" + revision(jeton, site), site), jeton, null)
                .andExpect(jsonPath("$.numero").value(2));
        envoyer(get("/api/sites/{s}", site), null, null).andExpect(jsonPath("$.lieux[0].nom").value("Laboratoire rénové"));

        envoyer(post("/api/admin/sites/{s}/versions/1/restaurer", site), jeton, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.numero").value(3))
                .andExpect(jsonPath("$.commentaire").value("Restauration de la version 1"));
        envoyer(get("/api/sites/{s}", site), null, null).andExpect(jsonPath("$.lieux[0].nom").value("Labo"));
        envoyer(get("/api/admin/sites/{s}/brouillon", site), jeton, null).andExpect(jsonPath("$.document.lieux[0].nom").value("Labo"));
        envoyer(get("/api/admin/journal?site=" + site), jeton, null).andExpect(jsonPath("$[0].action").value("RESTAURATION"));
    }

    @Test
    void uneVersionPublieeNePeutPasEtreModifieeEnBase() {
        assertThatThrownBy(() -> jdbc.update("update site_version set commentaire = 'falsifié' where site_id = 'ept' and numero = 1"))
                .hasMessageContaining("ne peut être ni modifiée ni supprimée");
        assertThatThrownBy(() -> jdbc.update("delete from site_version where site_id = 'ept'"))
                .hasMessageContaining("ne peut être ni modifiée ni supprimée");
    }

    @Test
    void lesAttributsDesAlleesSontPubliesEtExportesSansToucherAuxAlleesSimples() throws Exception {
        var jeton = jetonAdmin();
        var site = nouvelId();
        envoyer(post("/api/admin/sites/import?id=" + site), jeton, campusAvecAllees()).andExpect(status().isCreated());
        envoyer(post("/api/admin/sites/{s}/brouillon/allees?revision=" + revision(jeton, site), site), jeton, Map.of("operations", List.of(
                Map.of("type", "modifier-aretes", "aretes", List.of(List.of("c", "b")), "escalier", true, "libelle", "Escalier du labo"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.brouillon.document.aretes[1].escalier").value(true));
        envoyer(post("/api/admin/sites/{s}/publier?revision=" + revision(jeton, site), site), jeton, null).andExpect(status().isOk());

        var export = envoyer(get("/api/sites/{s}/export", site), null, null).andReturn().getResponse().getContentAsString();
        assertThat(lire(export).get("aretes").toString())
                .isEqualTo("[[\"a\",\"b\"],{\"de\":\"b\",\"a\":\"c\",\"escalier\":true,\"libelle\":\"Escalier du labo\"}]");
        envoyer(get("/api/admin/journal?site=" + site), jeton, null)
                .andExpect(jsonPath("$[?(@.action == 'ALLEES_MODIFIEES')].detail").value(hasItem("1 allée modifiée")));
    }

    @Test
    void unePorteChoisieALaMainNeBougePlusQuandLeLieuEstDeplace() throws Exception {
        var jeton = jetonAdmin();
        var site = nouvelId();
        envoyer(post("/api/admin/sites/import?id=" + site), jeton, campusAvecAllees()).andExpect(status().isCreated());
        envoyer(post("/api/admin/sites/{s}/brouillon/allees?revision=" + revision(jeton, site), site), jeton, Map.of("operations", List.of(
                Map.of("type", "porte", "cible", "lieu", "id", "labo", "noeud", "a"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.brouillon.document.lieux[0].noeud").value("a"))
                .andExpect(jsonPath("$.brouillon.document.lieux[0].porteManuelle").value(true));

        envoyer(put("/api/admin/sites/{s}/brouillon/lieux/labo?revision=" + revision(jeton, site), site), jeton,
                Map.of("nom", "Labo", "xy", List.of(480, 420))).andExpect(status().isOk())
                .andExpect(jsonPath("$.document.lieux[0].noeud").value("a"))
                .andExpect(jsonPath("$.document.lieux[0].porteManuelle").value(true))
                .andExpect(jsonPath("$.document.lieux[0].xy[0]").value(480));
        // Le marquage ne sort jamais vers le guide public
        envoyer(post("/api/admin/sites/{s}/publier?revision=" + revision(jeton, site), site), jeton, null).andExpect(status().isOk());
        envoyer(get("/api/sites/{s}", site), null, null).andExpect(jsonPath("$.lieux[0].porteManuelle").doesNotExist());
    }

    @Test
    void unLotEstAppliqueEnToutOuRien() throws Exception {
        var jeton = jetonAdmin();
        var site = nouvelId();
        envoyer(post("/api/admin/sites/import?id=" + site), jeton, campusAvecAllees()).andExpect(status().isCreated());
        int r = revision(jeton, site);
        envoyer(post("/api/admin/sites/{s}/brouillon/allees?revision=" + r, site), jeton, Map.of("operations", List.of(
                Map.of("type", "deplacer-noeud", "noeud", "a", "xy", List.of(120, 110)),
                Map.of("type", "supprimer-noeud", "noeud", "inconnu"))))
                .andExpect(status().isNotFound());
        envoyer(get("/api/admin/sites/{s}/brouillon", site), jeton, null)
                .andExpect(jsonPath("$.revision").value(r))
                .andExpect(jsonPath("$.document.noeuds.a.xy[0]").value(100));
    }

    // --- Suppression d'un site ---------------------------------------------------------------------

    @Test
    void unAdminSupprimeUnSiteAvecSesVersionsEtSesImages() throws Exception {
        var jeton = jetonAdmin();
        var site = nouvelId();
        envoyer(post("/api/admin/sites/import?id=" + site), jeton, campusAvecAllees()).andExpect(status().isCreated());
        envoyer(post("/api/admin/sites/{s}/publier?revision=" + revision(jeton, site), site), jeton, null).andExpect(status().isOk());
        var chemin = corps(mvc.perform(multipart("/api/admin/sites/{s}/fichiers", site)
                .file(new MockMultipartFile("fichier", "plan.svg", "image/svg+xml", SVG.getBytes(StandardCharsets.UTF_8)))
                .header("Authorization", "Bearer " + jeton)).andExpect(status().isCreated())).get("chemin").asString();

        envoyer(delete("/api/admin/sites/{s}", site), jeton, null).andExpect(status().isNoContent());

        envoyer(get("/api/sites/{s}", site), null, null).andExpect(status().isNotFound());
        envoyer(get("/api/sites/" + site + "/" + chemin), null, null).andExpect(status().isNotFound());
        envoyer(get("/api/admin/sites/{s}/brouillon", site), jeton, null).andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("select count(*) from site_version where site_id = ?", Integer.class, site)).isZero();
        envoyer(get("/api/admin/journal?site=" + site), jeton, null).andExpect(jsonPath("$[0].action").value("SITE_SUPPRIME"));
        envoyer(delete("/api/admin/sites/{s}", site), jeton, null).andExpect(status().isNotFound());
        // Le verrou des versions reste entier pour tous les autres sites
        assertThatThrownBy(() -> jdbc.update("delete from site_version where site_id = 'ept'"))
                .hasMessageContaining("ne peut être ni modifiée ni supprimée");
    }

    @Test
    void lesSitesDeDepartEtLesEditeursNeSupprimentPas() throws Exception {
        var admin = jetonAdmin();
        envoyer(delete("/api/admin/sites/ept"), admin, null).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("site de départ")));
        var identifiant = "editeur-" + UUID.randomUUID().toString().substring(0, 6);
        envoyer(post("/api/admin/utilisateurs"), admin,
                Map.of("identifiant", identifiant, "motDePasse", "mot-de-passe-editeur", "role", "EDITEUR", "sites", List.of("uam")))
                .andExpect(status().isCreated());
        envoyer(delete("/api/admin/sites/uam"), connexion(identifiant, "mot-de-passe-editeur"), null).andExpect(status().isForbidden());
        envoyer(get("/api/sites/uam"), null, null).andExpect(status().isOk());
    }

    // --- Fichiers ------------------------------------------------------------------------------------

    @Test
    void lesImagesSontServiesSansDroitDExecuterDeScript() throws Exception {
        var jeton = jetonAdmin();
        var svg = "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>";
        var chemin = corps(mvc.perform(multipart("/api/admin/sites/uam/fichiers")
                .file(new MockMultipartFile("fichier", "piege.svg", "image/svg+xml", svg.getBytes(StandardCharsets.UTF_8)))
                .header("Authorization", "Bearer " + jeton)).andExpect(status().isCreated())).get("chemin").asString();

        envoyer(get("/api/sites/uam/" + chemin), null, null).andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/svg+xml"))
                .andExpect(header().string("Content-Security-Policy", containsString("sandbox")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));
        envoyer(get("/api/sites/ept/" + chemin), null, null).andExpect(status().isNotFound());   // rangé par site
    }

    @Test
    void unFichierQuiNEstPasUneImageEstRefuse() throws Exception {
        var jeton = jetonAdmin();
        mvc.perform(multipart("/api/admin/sites/uam/fichiers")
                        .file(new MockMultipartFile("fichier", "plan.png", "image/png", "<html>pas une image</html>".getBytes(StandardCharsets.UTF_8)))
                        .header("Authorization", "Bearer " + jeton))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("PNG, JPEG, WebP ou SVG")));
    }
}
