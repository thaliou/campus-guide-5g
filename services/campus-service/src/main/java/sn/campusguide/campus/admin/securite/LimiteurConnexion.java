package sn.campusguide.campus.admin.securite;

import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Freine les essais de mots de passe sans permettre de bloquer un compte depuis l'extérieur :
 * <ul>
 *   <li>{@value #MAX_PAR_COUPLE} échecs par couple (adresse IP, identifiant) : un attaquant ne bloque que lui-même,
 *       l'administrateur se connecte toujours depuis son poste ;</li>
 *   <li>{@value #MAX_PAR_IP} échecs par adresse IP, tous identifiants confondus : contre l'essai de nombreux comptes.</li>
 * </ul>
 * Fenêtre glissante de {@link #FENETRE}. Compteurs en mémoire : campus-service tourne en une seule instance.
 */
@Component
public class LimiteurConnexion {

    static final int MAX_PAR_COUPLE = 5;
    static final int MAX_PAR_IP = 20;
    static final Duration FENETRE = Duration.ofMinutes(15);
    /** Garde-fou mémoire : au-delà, les entrées les plus anciennes sont purgées. */
    private static final int MAX_CLES = 50_000;

    private final Map<String, Deque<Instant>> echecs = new ConcurrentHashMap<>();
    private final Clock horloge;

    public LimiteurConnexion() {
        this(Clock.systemUTC());
    }

    LimiteurConnexion(Clock horloge) {
        this.horloge = horloge;
    }

    /** Durée à attendre avant de pouvoir réessayer ; {@link Duration#ZERO} si l'essai est permis. */
    public Duration attente(String ip, String identifiant) {
        var maintenant = horloge.instant();
        return max(attente(cleCouple(ip, identifiant), MAX_PAR_COUPLE, maintenant), attente(cleIp(ip), MAX_PAR_IP, maintenant));
    }

    public void echec(String ip, String identifiant) {
        var maintenant = horloge.instant();
        if (echecs.size() > MAX_CLES) purger(maintenant);
        ajouter(cleCouple(ip, identifiant), maintenant);
        ajouter(cleIp(ip), maintenant);
    }

    /** Connexion réussie : on oublie les échecs de ce couple (pas ceux de l'adresse IP). */
    public void succes(String ip, String identifiant) {
        echecs.remove(cleCouple(ip, identifiant));
    }

    private Duration attente(String cle, int max, Instant maintenant) {
        var d = echecs.get(cle);
        if (d == null) return Duration.ZERO;
        synchronized (d) {
            oublierAnciens(d, maintenant);
            if (d.size() < max) return Duration.ZERO;
            // On pourra réessayer quand le plus ancien des échecs qui comptent sortira de la fenêtre
            var liberation = d.stream().skip(d.size() - max).findFirst().orElseThrow().plus(FENETRE);
            return Duration.between(maintenant, liberation);
        }
    }

    private void ajouter(String cle, Instant maintenant) {
        var d = echecs.computeIfAbsent(cle, k -> new ArrayDeque<>());
        synchronized (d) {
            oublierAnciens(d, maintenant);
            d.addLast(maintenant);
            while (d.size() > MAX_PAR_IP) d.removeFirst();
        }
    }

    private void oublierAnciens(Deque<Instant> d, Instant maintenant) {
        while (!d.isEmpty() && !d.peekFirst().plus(FENETRE).isAfter(maintenant)) d.removeFirst();
    }

    private void purger(Instant maintenant) {
        echecs.entrySet().removeIf(e -> {
            synchronized (e.getValue()) {
                oublierAnciens(e.getValue(), maintenant);
                return e.getValue().isEmpty();
            }
        });
    }

    private static String cleCouple(String ip, String identifiant) {
        return "c|" + ip + "|" + (identifiant == null ? "" : identifiant.strip().toLowerCase(Locale.ROOT));
    }

    private static String cleIp(String ip) {
        return "i|" + ip;
    }

    private static Duration max(Duration a, Duration b) {
        return a.compareTo(b) >= 0 ? a : b;
    }
}
