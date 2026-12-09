package sn.campusguide.navigation.campus;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Appels de service à service, sur le réseau Docker interne. La gateway ne route que /api/** :
 * /interne/** n'est jamais joignable depuis un navigateur.
 */
@RestController
public class InterneController {

    private final CampusClient campus;

    public InterneController(CampusClient campus) {
        this.campus = campus;
    }

    /** Appelé par campus-service après chaque publication : recharger le graphe du site à la prochaine demande. */
    @PostMapping("/interne/sites/{siteId}/recharger")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void recharger(@PathVariable String siteId) {
        campus.oublier(siteId);
    }
}
