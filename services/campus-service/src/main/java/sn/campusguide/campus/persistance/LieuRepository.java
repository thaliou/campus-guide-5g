package sn.campusguide.campus.persistance;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface LieuRepository extends JpaRepository<LieuEntity, CleSite> {

    /** Dans l'ordre du fichier campus.json. */
    List<LieuEntity> findAllBySiteIdOrderByOrdre(String siteId);

    @Modifying
    @Query("delete from LieuEntity x where x.siteId = :siteId")
    void supprimerDuSite(String siteId);
}
