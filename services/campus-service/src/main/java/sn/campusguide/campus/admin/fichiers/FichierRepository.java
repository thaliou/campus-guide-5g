package sn.campusguide.campus.admin.fichiers;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.campusguide.campus.persistance.CleSite;

public interface FichierRepository extends JpaRepository<FichierEntity, CleSite> {}
