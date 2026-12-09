package sn.campusguide.campus.application;

public class SiteExisteDejaException extends RuntimeException {
    public SiteExisteDejaException(String siteId) {
        super("Le site « " + siteId + " » existe déjà : utilisez PUT /api/sites/" + siteId + " pour le remplacer.");
    }
}
