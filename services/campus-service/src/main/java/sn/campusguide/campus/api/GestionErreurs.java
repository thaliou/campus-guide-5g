package sn.campusguide.campus.api;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import sn.campusguide.campus.admin.ConflitException;
import sn.campusguide.campus.admin.DonneeInvalideException;
import sn.campusguide.campus.admin.IntrouvableException;
import sn.campusguide.campus.admin.PublicationImpossibleException;
import sn.campusguide.campus.admin.securite.ConnexionRefuseeException;
import sn.campusguide.campus.admin.securite.TropDeTentativesException;
import sn.campusguide.campus.application.CampusInvalideException;
import sn.campusguide.campus.application.SiteExisteDejaException;
import sn.campusguide.campus.application.SiteIntrouvableException;

/** Erreurs métier rendues au format RFC 9457 (application/problem+json). Le « detail » est affiché tel quel à l'écran. */
@RestControllerAdvice
public class GestionErreurs {

    @ExceptionHandler(CampusInvalideException.class)
    public ProblemDetail campusInvalide(CampusInvalideException e) {
        var p = ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_CONTENT, e.getMessage());
        p.setTitle("campus.json invalide");
        p.setProperty("problemes", e.problemes());
        return p;
    }

    @ExceptionHandler(PublicationImpossibleException.class)
    public ProblemDetail publicationImpossible(PublicationImpossibleException e) {
        var p = ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_CONTENT, e.getMessage());
        p.setTitle("Publication impossible");
        p.setProperty("problemes", e.problemes());
        return p;
    }

    @ExceptionHandler({SiteIntrouvableException.class, IntrouvableException.class})
    public ProblemDetail introuvable(RuntimeException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler({SiteExisteDejaException.class, ConflitException.class})
    public ProblemDetail conflit(RuntimeException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, e.getMessage());
    }

    /** Deux écritures simultanées sur le même brouillon (verrou optimiste), ou deux publications au même instant. */
    @ExceptionHandler({OptimisticLockingFailureException.class, DataIntegrityViolationException.class})
    public ProblemDetail ecritureConcurrente(RuntimeException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                "Une autre modification vient d'être enregistrée. Rechargez la page, puis recommencez.");
    }

    @ExceptionHandler(DonneeInvalideException.class)
    public ProblemDetail donneeInvalide(DonneeInvalideException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ProblemDetail tropLourd(MaxUploadSizeExceededException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONTENT_TOO_LARGE, "Image trop lourde : 10 Mo au plus.");
    }

    @ExceptionHandler(ConnexionRefuseeException.class)
    public ProblemDetail connexionRefusee(ConnexionRefuseeException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, e.getMessage());
    }

    @ExceptionHandler(TropDeTentativesException.class)
    public ResponseEntity<ProblemDetail> tropDeTentatives(TropDeTentativesException e) {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header(HttpHeaders.RETRY_AFTER, Long.toString(Math.max(1, e.attente().toSeconds())))
                .body(ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, e.getMessage()));
    }
}
