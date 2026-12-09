package sn.campusguide.campus.admin.utilisateurs;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.campusguide.campus.admin.ConflitException;
import sn.campusguide.campus.admin.DonneeInvalideException;
import sn.campusguide.campus.admin.IntrouvableException;
import sn.campusguide.campus.admin.journal.Journal;
import sn.campusguide.campus.application.SiteService;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

/** Comptes de l'outil d'administration. Les règles qui protègent l'accès (dernier ADMIN, soi-même) sont ici. */
@Service
public class UtilisateurService {

    static final Pattern FORMAT_IDENTIFIANT = Pattern.compile("[a-z0-9][a-z0-9._-]{2,59}");
    static final int LONGUEUR_MIN_MOT_DE_PASSE = 10;

    public record Utilisateur(long id, String identifiant, String nom, Role role, boolean actif, Set<String> sites, Instant creeLe) {}

    public record Saisie(String identifiant, String nom, String motDePasse, Role role, Boolean actif, Set<String> sites) {}

    private final UtilisateurRepository comptes;
    private final PasswordEncoder hachage;
    private final Journal journal;
    /** Haché factice : on vérifie un mot de passe même pour un identifiant inconnu (même durée de réponse). */
    private final String hacheFactice;

    public UtilisateurService(UtilisateurRepository comptes, PasswordEncoder hachage, Journal journal) {
        this.comptes = comptes;
        this.hachage = hachage;
        this.journal = journal;
        this.hacheFactice = hachage.encode("mot-de-passe-factice-pour-temps-constant");
    }

    /** Le compte si l'identifiant et le mot de passe sont bons et le compte actif. */
    @Transactional(readOnly = true)
    public Optional<CompteConnecte> authentifier(String identifiant, String motDePasse) {
        var u = identifiant == null ? Optional.<UtilisateurEntity>empty() : comptes.findByIdentifiant(normaliser(identifiant));
        // BCrypt refuse (exception) un mot de passe de plus de 72 octets : aucun compte ne peut en avoir un, c'est un refus
        var candidat = motDePasse == null || motDePasse.getBytes(StandardCharsets.UTF_8).length > 72 ? "" : motDePasse;
        var ok = hachage.matches(candidat, u.map(UtilisateurEntity::getMotDePasse).orElse(hacheFactice)) && !candidat.isEmpty();
        return u.filter(x -> ok && x.isActif()).map(CompteConnecte::de);
    }

    /** Relit un compte actif (à chaque requête authentifiée). */
    @Transactional(readOnly = true)
    public Optional<CompteConnecte> compteActif(long id) {
        return comptes.findById(id).filter(UtilisateurEntity::isActif).map(CompteConnecte::de);
    }

    @Transactional(readOnly = true)
    public List<Utilisateur> lister() {
        return comptes.findAllByOrderByIdentifiant().stream().map(UtilisateurService::vue).toList();
    }

    public boolean aucunCompte() {
        return comptes.count() == 0;
    }

    @Transactional
    public Utilisateur creer(Saisie s, String auteur) {
        var identifiant = normaliser(s.identifiant());
        if (identifiant == null || !FORMAT_IDENTIFIANT.matcher(identifiant).matches())
            throw new DonneeInvalideException("Identifiant invalide : 3 à 60 caractères, lettres minuscules, chiffres, point, tiret ou souligné.");
        if (comptes.existsByIdentifiant(identifiant)) throw new ConflitException("L'identifiant « " + identifiant + " » est déjà utilisé.");
        verifierMotDePasse(s.motDePasse());
        var role = s.role() != null ? s.role() : Role.EDITEUR;
        var u = comptes.save(new UtilisateurEntity(identifiant, nom(s.nom(), identifiant), hachage.encode(s.motDePasse()), role, sites(s.sites())));
        journal.ecrire(auteur, null, "COMPTE_CREE", identifiant + " (" + role + ")");
        return vue(u);
    }

    /** Modifie nom, rôle, état, sites ; mot de passe seulement s'il est fourni. */
    @Transactional
    public Utilisateur modifier(long id, Saisie s, CompteConnecte auteur) {
        var u = comptes.findById(id).orElseThrow(() -> new IntrouvableException("Compte inconnu."));
        var role = s.role() != null ? s.role() : u.getRole();
        var actif = s.actif() != null ? s.actif() : u.isActif();
        if (u.getId() == auteur.id() && (!actif || role != u.getRole()))
            throw new DonneeInvalideException("Vous ne pouvez ni désactiver votre propre compte, ni changer votre propre rôle.");
        if (u.getRole() == Role.ADMIN && u.isActif() && (role != Role.ADMIN || !actif) && comptes.countByRoleAndActifTrue(Role.ADMIN) <= 1)
            throw new DonneeInvalideException("Il doit rester au moins un administrateur actif.");
        if (s.nom() != null) u.setNom(nom(s.nom(), u.getIdentifiant()));
        if (s.motDePasse() != null && !s.motDePasse().isEmpty()) {
            verifierMotDePasse(s.motDePasse());
            u.setMotDePasse(hachage.encode(s.motDePasse()));
        }
        u.setRole(role);
        u.setActif(actif);
        if (s.sites() != null) u.setSites(sites(s.sites()));
        journal.ecrire(auteur.identifiant(), null, "COMPTE_MODIFIE", u.getIdentifiant() + " (" + role + (actif ? "" : ", désactivé") + ")");
        return vue(u);
    }

    @Transactional
    public void supprimer(long id, CompteConnecte auteur) {
        var u = comptes.findById(id).orElseThrow(() -> new IntrouvableException("Compte inconnu."));
        if (u.getId() == auteur.id()) throw new DonneeInvalideException("Vous ne pouvez pas supprimer votre propre compte.");
        if (u.getRole() == Role.ADMIN && u.isActif() && comptes.countByRoleAndActifTrue(Role.ADMIN) <= 1)
            throw new DonneeInvalideException("Il doit rester au moins un administrateur actif.");
        comptes.delete(u);
        journal.ecrire(auteur.identifiant(), null, "COMPTE_SUPPRIME", u.getIdentifiant());
    }

    private static void verifierMotDePasse(String m) {
        if (m == null || m.length() < LONGUEUR_MIN_MOT_DE_PASSE)
            throw new DonneeInvalideException("Le mot de passe doit contenir au moins " + LONGUEUR_MIN_MOT_DE_PASSE + " caractères.");
        // Limite de BCrypt : 72 octets (une lettre accentuée en compte deux)
        if (m.getBytes(StandardCharsets.UTF_8).length > 72) throw new DonneeInvalideException("Le mot de passe est trop long (72 octets au plus).");
    }

    private static Set<String> sites(Set<String> s) {
        if (s == null) return Set.of();
        for (var id : s)
            if (id == null || !SiteService.FORMAT_ID.matcher(id).matches()) throw new DonneeInvalideException("Site invalide : " + id);
        return s;
    }

    private static String nom(String nom, String identifiant) {
        if (nom == null || nom.isBlank()) return identifiant;
        if (nom.length() > 120) throw new DonneeInvalideException("Le nom ne doit pas dépasser 120 caractères.");
        return nom.strip();
    }

    private static String normaliser(String identifiant) {
        return identifiant == null ? null : identifiant.strip().toLowerCase(Locale.ROOT);
    }

    private static Utilisateur vue(UtilisateurEntity u) {
        return new Utilisateur(u.getId(), u.getIdentifiant(), u.getNom(), u.getRole(), u.isActif(), Set.copyOf(u.getSites()), u.getCreeLe());
    }
}
