package sn.campusguide.campus.persistance;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface AreteRepository extends JpaRepository<AreteEntity, Long> {

    /** Dans l'ordre du fichier campus.json. */
    List<AreteEntity> findAllBySiteIdOrderByOrdre(String siteId);

    @Modifying
    @Query("delete from AreteEntity x where x.siteId = :siteId")
    void supprimerDuSite(String siteId);
}
