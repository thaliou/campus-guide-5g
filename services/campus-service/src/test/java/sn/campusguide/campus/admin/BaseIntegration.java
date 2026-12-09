package sn.campusguide.campus.admin;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Tests sur un vrai PostgreSQL (Testcontainers, exige Docker), migrations Flyway et sites de départ (EPT, UAM) compris.
 * Un seul conteneur pour toutes les classes de test : chaque test crée ses propres sites et comptes.
 */
@SpringBootTest(properties = {
        // Clé de jetons de test, premier ADMIN, pas d'appel à navigation-service
        "campus.admin.jwt-secret=cle-de-test-suffisamment-longue-pour-hs256",
        "campus.admin.identifiant-initial=" + BaseIntegration.ADMIN,
        "campus.admin.mot-de-passe-initial=" + BaseIntegration.MOT_DE_PASSE_ADMIN,
        "campus.admin.navigation-url=",
})
@AutoConfigureMockMvc
public abstract class BaseIntegration {

    public static final String ADMIN = "admin";
    public static final String MOT_DE_PASSE_ADMIN = "mot-de-passe-admin-tests";

    /** Démarré une fois pour toute la suite (pas d'arrêt entre classes : Spring garde ses contextes en cache). */
    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine");

    static {
        POSTGRES.start();
    }

    @Autowired
    protected MockMvc mvc;

    @Autowired
    protected ObjectMapper json;

    protected String connexion(String identifiant, String motDePasse) throws Exception {
        var r = mvc.perform(post("/api/admin/connexion").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(java.util.Map.of("identifiant", identifiant, "motDePasse", motDePasse))))
                .andExpect(status().isOk()).andReturn();
        return lire(r.getResponse().getContentAsString()).get("jeton").asString();
    }

    protected String jetonAdmin() throws Exception {
        return connexion(ADMIN, MOT_DE_PASSE_ADMIN);
    }

    protected ResultActions envoyer(MockHttpServletRequestBuilder requete, String jeton, Object corps) throws Exception {
        if (jeton != null) requete.header("Authorization", "Bearer " + jeton);
        if (corps != null) requete.contentType(MediaType.APPLICATION_JSON).content(corps instanceof String s ? s : json.writeValueAsString(corps));
        return mvc.perform(requete);
    }

    protected JsonNode lire(String texte) {
        return json.readTree(texte);
    }

    protected JsonNode corps(ResultActions r) throws Exception {
        return lire(r.andReturn().getResponse().getContentAsString());
    }
}
