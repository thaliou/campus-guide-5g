package sn.campusguide.campus.admin.utilisateurs;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.Set;
import java.util.TreeSet;

/** Un compte de l'outil d'administration. */
@Entity
@Table(name = "utilisateur")
public class UtilisateurEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String identifiant;
    private String nom;
    /** Haché BCrypt, jamais le mot de passe lui-même. */
    private String motDePasse;
    @Enumerated(EnumType.STRING)
    private Role role;
    private boolean actif;
    private Instant creeLe;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "utilisateur_site", joinColumns = @JoinColumn(name = "utilisateur_id"))
    @Column(name = "site_id")
    private Set<String> sites = new TreeSet<>();

    protected UtilisateurEntity() {}

    public UtilisateurEntity(String identifiant, String nom, String motDePasse, Role role, Set<String> sites) {
        this.identifiant = identifiant;
        this.nom = nom;
        this.motDePasse = motDePasse;
        this.role = role;
        this.actif = true;
        this.creeLe = Instant.now();
        this.sites = new TreeSet<>(sites);
    }

    public Long getId() { return id; }
    public String getIdentifiant() { return identifiant; }
    public String getNom() { return nom; }
    public String getMotDePasse() { return motDePasse; }
    public Role getRole() { return role; }
    public boolean isActif() { return actif; }
    public Instant getCreeLe() { return creeLe; }
    public Set<String> getSites() { return sites; }

    public void setNom(String nom) { this.nom = nom; }
    public void setMotDePasse(String motDePasse) { this.motDePasse = motDePasse; }
    public void setRole(Role role) { this.role = role; }
    public void setActif(boolean actif) { this.actif = actif; }
    public void setSites(Set<String> sites) { this.sites.clear(); this.sites.addAll(sites); }
}
