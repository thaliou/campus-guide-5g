package sn.campusguide.campus.admin.securite;

import java.time.Duration;

/** Trop d'échecs de connexion récents : 429, avec l'attente avant de réessayer (en-tête Retry-After). */
public class TropDeTentativesException extends RuntimeException {

    private final Duration attente;

    public TropDeTentativesException(Duration attente) {
        super("Trop de tentatives de connexion. Réessayez dans " + Math.max(1, (attente.toSeconds() + 59) / 60) + " min.");
        this.attente = attente;
    }

    public Duration attente() {
        return attente;
    }
}
