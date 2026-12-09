package sn.campusguide.campus.admin;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.ActiveProfiles;

import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Profil 5g : l'outil d'administration n'existe pas, le guide fonctionne normalement. */
@ActiveProfiles("5g")
class Admin5gTest extends BaseIntegration {

    @Test
    void lOutilDAdministrationRepond404() throws Exception {
        envoyer(post("/api/admin/connexion"), null, Map.of("identifiant", ADMIN, "motDePasse", MOT_DE_PASSE_ADMIN))
                .andExpect(status().isNotFound());
        envoyer(get("/api/admin/sites"), null, null).andExpect(status().isNotFound());
        envoyer(get("/api/admin/utilisateurs"), "Bearer x", null).andExpect(status().isNotFound());
    }

    @Test
    void leGuideResteDisponible() throws Exception {
        envoyer(get("/api/sites"), null, null).andExpect(status().isOk());
        envoyer(get("/api/sites/ept/export"), null, null).andExpect(status().isOk());
        envoyer(get("/api/sites/ept/fichiers/" + "0".repeat(64) + ".png"), null, null).andExpect(status().isNotFound());
    }
}
