package sn.campusguide.campus.admin.publication;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface VersionRepository extends JpaRepository<VersionEntity, VersionEntity.Cle> {

    @Query("select new sn.campusguide.campus.admin.publication.VersionResume(v.siteId, v.numero, v.commentaire, v.publieLe, v.publiePar)"
            + " from VersionEntity v where v.siteId = :siteId order by v.numero desc")
    List<VersionResume> historique(String siteId);

    /** La dernière version de chaque site. */
    @Query("select new sn.campusguide.campus.admin.publication.VersionResume(v.siteId, v.numero, v.commentaire, v.publieLe, v.publiePar)"
            + " from VersionEntity v where v.numero = (select max(w.numero) from VersionEntity w where w.siteId = v.siteId)")
    List<VersionResume> dernieres();

    Optional<VersionEntity> findFirstBySiteIdOrderByNumeroDesc(String siteId);

    boolean existsBySiteId(String siteId);
}
