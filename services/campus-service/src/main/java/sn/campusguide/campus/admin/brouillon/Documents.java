package sn.campusguide.campus.admin.brouillon;

import org.springframework.stereotype.Component;
import sn.campusguide.campus.document.CampusDocument;
import tools.jackson.databind.ObjectMapper;

/**
 * campus.json <-> texte, pour les brouillons et les versions. Toujours la même sérialisation :
 * deux documents identiques donnent le même texte (« le brouillon diffère-t-il de la dernière version ? »).
 */
@Component
public class Documents {

    private final ObjectMapper json;

    public Documents(ObjectMapper json) {
        this.json = json;
    }

    public String texte(CampusDocument d) {
        return json.writeValueAsString(d);
    }

    public CampusDocument lire(String texte) {
        return json.readValue(texte, CampusDocument.class);
    }
}
