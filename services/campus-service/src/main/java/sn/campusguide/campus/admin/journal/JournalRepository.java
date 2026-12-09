package sn.campusguide.campus.admin.journal;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface JournalRepository extends JpaRepository<JournalEntity, Long> {

    List<JournalEntity> findAllByOrderByIdDesc(Pageable page);

    List<JournalEntity> findAllBySiteIdInOrderByIdDesc(Collection<String> sites, Pageable page);
}
