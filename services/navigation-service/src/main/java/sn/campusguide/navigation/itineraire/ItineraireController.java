package sn.campusguide.navigation.itineraire;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClientException;

import java.util.List;

@RestController
@RequestMapping("/api/navigation/sites/{siteId}")
public class ItineraireController {

    private final ItineraireService service;

    public ItineraireController(ItineraireService service) {
        this.service = service;
    }

    /**
     * Plus court chemin d'un point de départ (QR code) vers un lieu du site, en respectant les sens uniques.
     * {@code sansEscaliers=true} : trajet accessible (fauteuil, poussette), qui n'emprunte que les allées accessibles.
     */
    @GetMapping("/itineraire")
    public Itineraire itineraire(@PathVariable String siteId, @RequestParam String depart, @RequestParam String lieu,
                                 @RequestParam(defaultValue = "false") boolean sansEscaliers) {
        return service.itineraire(siteId, depart, lieu, sansEscaliers);
    }

    /** Contrôle du graphe : liste des trajets « départ → lieu » impossibles. */
    @GetMapping("/controle")
    public List<String> controle(@PathVariable String siteId) {
        return service.trajetsImpossibles(siteId);
    }

    @ExceptionHandler(IntrouvableException.class)
    public ProblemDetail introuvable(IntrouvableException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(RestClientException.class)
    public ProblemDetail campusIndisponible(RestClientException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, "campus-service indisponible : " + e.getMessage());
    }
}
