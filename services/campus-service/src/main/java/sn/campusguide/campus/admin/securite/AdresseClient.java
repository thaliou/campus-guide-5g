package sn.campusguide.campus.admin.securite;

import jakarta.servlet.http.HttpServletRequest;

import java.util.regex.Pattern;

/**
 * Adresse IP du navigateur. Derrière nginx, c'est l'en-tête X-Real-IP, que nginx remplace toujours par l'adresse
 * réelle ($remote_addr) : un client ne peut pas la falsifier. Sans lui (développement), l'adresse de la connexion TCP.
 */
final class AdresseClient {

    private static final Pattern FORMAT_IP = Pattern.compile("[0-9a-fA-F:.]{2,45}");

    private AdresseClient() {}

    static String de(HttpServletRequest requete) {
        var reelle = requete.getHeader("X-Real-IP");
        if (reelle != null && FORMAT_IP.matcher(reelle.strip()).matches()) return reelle.strip();
        return requete.getRemoteAddr();
    }
}
