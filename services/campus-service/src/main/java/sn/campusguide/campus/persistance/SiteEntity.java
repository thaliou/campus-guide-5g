package sn.campusguide.campus.persistance;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Un site = un campus entier (EPT, UAM…) : son nom, sa page d'accueil et son plan. */
@Entity
@Table(name = "site")
public class SiteEntity {

    @Id
    private String id;
    @Column(nullable = false)
    private String nom;
    private String titreAccueil;
    private String sousTitre;
    private String photo;
    @Column(nullable = false)
    private String carteImage;
    private int carteLargeur;
    private int carteHauteur;
    private double metresParPixel;
    private double vitesseMarcheKmh;
    private String carteSource;

    protected SiteEntity() {}

    public SiteEntity(String id, String nom, String titreAccueil, String sousTitre, String photo, String carteImage,
                      int carteLargeur, int carteHauteur, double metresParPixel, double vitesseMarcheKmh, String carteSource) {
        this.id = id;
        this.nom = nom;
        this.titreAccueil = titreAccueil;
        this.sousTitre = sousTitre;
        this.photo = photo;
        this.carteImage = carteImage;
        this.carteLargeur = carteLargeur;
        this.carteHauteur = carteHauteur;
        this.metresParPixel = metresParPixel;
        this.vitesseMarcheKmh = vitesseMarcheKmh;
        this.carteSource = carteSource;
    }

    public String getId() { return id; }
    public String getNom() { return nom; }
    public String getTitreAccueil() { return titreAccueil; }
    public String getSousTitre() { return sousTitre; }
    public String getPhoto() { return photo; }
    public String getCarteImage() { return carteImage; }
    public int getCarteLargeur() { return carteLargeur; }
    public int getCarteHauteur() { return carteHauteur; }
    public double getMetresParPixel() { return metresParPixel; }
    public double getVitesseMarcheKmh() { return vitesseMarcheKmh; }
    public String getCarteSource() { return carteSource; }
}
