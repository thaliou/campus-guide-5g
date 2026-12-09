package sn.campusguide.campus.application;

public class SiteIntrouvableException extends RuntimeException {
    public SiteIntrouvableException(String siteId) {
        super("Site inconnu : " + siteId);
    }
}
