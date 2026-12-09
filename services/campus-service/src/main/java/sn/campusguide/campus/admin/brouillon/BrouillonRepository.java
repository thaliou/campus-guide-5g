package sn.campusguide.campus.admin.brouillon;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface BrouillonRepository extends JpaRepository<BrouillonEntity, String> {
    List<BrouillonEntity> findAllByOrderBySiteId();
}
