package sn.campusguide.campus.persistance;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface DepartRepository extends JpaRepository<DepartEntity, CleSite> {

    /** Dans l'ordre du fichier campus.json. */
    List<DepartEntity> findAllBySiteIdOrderByOrdre(String siteId);

    @Modifying
    @Query("delete from DepartEntity x where x.siteId = :siteId")
    void supprimerDuSite(String siteId);
}
