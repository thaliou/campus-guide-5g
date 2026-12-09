package sn.campusguide.navigation.itineraire;

import org.springframework.stereotype.Service;
import sn.campusguide.navigation.campus.Campus;
import sn.campusguide.navigation.campus.CampusClient;
import sn.campusguide.navigation.itineraire.Itineraire.Etape;
import sn.campusguide.navigation.itineraire.Itineraire.Repere;
import sn.campusguide.navigation.itineraire.Itineraire.TypeEtape;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class ItineraireService {

    static final double VITESSE_PAR_DEFAUT_KMH = 4.5;

    private final CampusClient client;

    public ItineraireService(CampusClient client) {
        this.client = client;
    }

    public Itineraire itineraire(String siteId, String idDepart, String idLieu, boolean sansEscaliers) {
        return calculer(client.campus(siteId), idDepart, idLieu, sansEscaliers);
    }

    /** Trajets impossibles « départ → lieu » : vide si tous les lieux sont atteignables depuis chaque départ. */
    public List<String> trajetsImpossibles(String siteId) {
        var campus = client.campus(siteId);
        var positions = positions(campus);
        var manquants = new ArrayList<String>();
        for (var d : campus.departs())
            for (var l : campus.lieux())
                if (PlusCourtChemin.calculer(positions, campus.aretes(), d.noeud(), l.noeud()).isEmpty())
                    manquants.add(d.nom() + " → " + l.nom());
        return manquants;
    }

    static Itineraire calculer(Campus campus, String idDepart, String idLieu) {
        return calculer(campus, idDepart, idLieu, false);
    }

    /** @param sansEscaliers trajet accessible : seulement les allées praticables en fauteuil ou avec une poussette */
    static Itineraire calculer(Campus campus, String idDepart, String idLieu, boolean sansEscaliers) {
        var dep = campus.departs().stream().filter(d -> d.id().equals(idDepart)).findFirst()
                .orElseThrow(() -> new IntrouvableException("Départ inconnu : " + idDepart));
        var lieu = campus.lieux().stream().filter(l -> l.id().equals(idLieu)).findFirst()
                .orElseThrow(() -> new IntrouvableException("Lieu inconnu : " + idLieu));
        var repDep = new Repere(dep.id(), dep.nom());
        var repLieu = new Repere(lieu.id(), lieu.nom());

        var positions = positions(campus);
        var trouve = PlusCourtChemin.calculer(positions, campus.aretes(), dep.noeud(), lieu.noeud(), sansEscaliers);
        if (trouve.isEmpty()) return new Itineraire(repDep, repLieu, false, List.of(), 0, 0, List.of());
        var chemin = trouve.get();

        // Distance et temps de marche (1 min minimum)
        double metres = chemin.pixels() * campus.carte().metresParPixel();
        double vitesse = campus.carte().vitesseMarcheKmh() != null ? campus.carte().vitesseMarcheKmh() : VITESSE_PAR_DEFAUT_KMH;
        long minutes = Math.max(1, Math.round(metres / (vitesse * 1000 / 60)));

        // Étapes : départ, repères nommés traversés, arrivée
        var etapes = new ArrayList<Etape>();
        var n = chemin.noeuds();
        if (n.size() == 1) {
            etapes.add(new Etape(TypeEtape.DEJA_SUR_PLACE, lieu.nom()));
        } else {
            etapes.add(new Etape(TypeEtape.DEPART, dep.nom()));
            n.subList(1, n.size() - 1).stream()
                    .map(id -> campus.noeuds().get(id).nom())
                    .filter(nom -> nom != null && !nom.isBlank())
                    .forEach(nom -> etapes.add(new Etape(TypeEtape.PASSAGE, nom)));
            etapes.add(new Etape(TypeEtape.ARRIVEE, lieu.nom()));
        }
        var points = n.stream().map(positions::get).toList();
        return new Itineraire(repDep, repLieu, true, points, Math.round(metres), minutes, etapes);
    }

    private static Map<String, int[]> positions(Campus campus) {
        var p = new HashMap<String, int[]>();
        campus.noeuds().forEach((id, noeud) -> p.put(id, new int[]{noeud.xy().get(0), noeud.xy().get(1)}));
        return p;
    }
}
