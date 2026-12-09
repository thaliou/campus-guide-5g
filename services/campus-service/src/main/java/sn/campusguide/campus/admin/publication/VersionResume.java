package sn.campusguide.campus.admin.publication;

import java.time.Instant;

/** Une version publiée, sans son document (l'historique n'a pas besoin de charger chaque campus.json). */
public record VersionResume(String siteId, int numero, String commentaire, Instant publieLe, String publiePar) {}
