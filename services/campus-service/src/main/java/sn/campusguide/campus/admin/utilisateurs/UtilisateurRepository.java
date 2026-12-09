package sn.campusguide.campus.admin.utilisateurs;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UtilisateurRepository extends JpaRepository<UtilisateurEntity, Long> {

    Optional<UtilisateurEntity> findByIdentifiant(String identifiant);

    boolean existsByIdentifiant(String identifiant);

    List<UtilisateurEntity> findAllByOrderByIdentifiant();

    long countByRoleAndActifTrue(Role role);
}
