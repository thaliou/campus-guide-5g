package sn.campusguide.campus.persistance;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface NoeudRepository extends JpaRepository<NoeudEntity, CleSite> {

    /** Dans l'ordre du fichier campus.json. */
    List<NoeudEntity> findAllBySiteIdOrderByOrdre(String siteId);

    @Modifying
    @Query("delete from NoeudEntity x where x.siteId = :siteId")
    void supprimerDuSite(String siteId);
}
