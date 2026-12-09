package sn.campusguide.campus.admin.fichiers;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.campusguide.campus.admin.DonneeInvalideException;
import sn.campusguide.campus.admin.IntrouvableException;
import sn.campusguide.campus.admin.journal.Journal;
import sn.campusguide.campus.persistance.CleSite;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Images téléversées (plans, photos), rangées en base : rien à sauvegarder à part la base.
 * Le type est reconnu au contenu (signature), pas au nom ni à l'en-tête envoyés par le navigateur.
 */
@Service
public class FichierService {

    public static final int TAILLE_MAX = 10 * 1024 * 1024;

    /** Nom public d'un fichier : empreinte SHA-256 + extension (fichiers/<sha>.png). */
    static final Pattern FORMAT_NOM = Pattern.compile("([0-9a-f]{64})\\.(png|jpg|webp|svg)");

    private static final Map<String, String> TYPES = Map.of(
            "png", "image/png", "jpg", "image/jpeg", "webp", "image/webp", "svg", "image/svg+xml");

    public record Fichier(String type, byte[] contenu) {}

    private final FichierRepository fichiers;
    private final Journal journal;

    public FichierService(FichierRepository fichiers, Journal journal) {
        this.fichiers = fichiers;
        this.journal = journal;
    }

    /** Enregistre l'image et renvoie son chemin dans campus.json (fichiers/<sha>.<ext>). */
    @Transactional
    public String televerser(String siteId, String nomOriginal, byte[] contenu, String auteur) {
        if (contenu == null || contenu.length == 0) throw new DonneeInvalideException("Le fichier est vide.");
        if (contenu.length > TAILLE_MAX) throw new DonneeInvalideException("Image trop lourde : 10 Mo au plus.");
        var ext = extension(contenu);
        if (ext == null) throw new DonneeInvalideException("Format non reconnu : choisissez une image PNG, JPEG, WebP ou SVG.");
        var id = sha256(contenu);
        if (!fichiers.existsById(new CleSite(siteId, id))) {
            fichiers.save(new FichierEntity(siteId, id, TYPES.get(ext), contenu, auteur));
            journal.ecrire(auteur, siteId, "FICHIER_TELEVERSE", (nomOriginal != null ? nomOriginal + " -> " : "") + id + "." + ext);
        }
        return "fichiers/" + id + "." + ext;
    }

    @Transactional(readOnly = true)
    public Fichier lire(String siteId, String nom) {
        var m = FORMAT_NOM.matcher(nom);
        if (!m.matches()) throw new IntrouvableException("Fichier inconnu.");
        var f = fichiers.findById(new CleSite(siteId, m.group(1))).orElseThrow(() -> new IntrouvableException("Fichier inconnu."));
        if (!f.getType().equals(TYPES.get(m.group(2)))) throw new IntrouvableException("Fichier inconnu.");
        return new Fichier(f.getType(), f.getContenu());
    }

    /** Extension d'après les premiers octets ; null si ce n'est pas une image acceptée. */
    static String extension(byte[] c) {
        if (commencePar(c, 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A)) return "png";
        if (commencePar(c, 0xFF, 0xD8, 0xFF)) return "jpg";
        if (c.length >= 12 && commencePar(c, 'R', 'I', 'F', 'F') && c[8] == 'W' && c[9] == 'E' && c[10] == 'B' && c[11] == 'P') return "webp";
        // SVG : du texte XML dont la balise racine est <svg (après déclaration XML, commentaires, DOCTYPE éventuels)
        var debut = new String(c, 0, Math.min(c.length, 4096), StandardCharsets.UTF_8).toLowerCase(Locale.ROOT);
        var sansPrologue = debut.replaceFirst("(?s)^\\x{FEFF}?\\s*(<\\?xml[^>]*\\?>\\s*)?((<!--.*?-->|<!doctype[^>]*>)\\s*)*", "");
        if (sansPrologue.startsWith("<svg")) return "svg";
        return null;
    }

    private static boolean commencePar(byte[] c, int... octets) {
        if (c.length < octets.length) return false;
        for (int i = 0; i < octets.length; i++) if ((c[i] & 0xFF) != octets[i]) return false;
        return true;
    }

    private static String sha256(byte[] c) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(c));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
