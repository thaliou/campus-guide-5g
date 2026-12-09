package sn.campusguide.campus.admin.journal;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

/** Journal des modifications. Écrit dans la même transaction que la modification qu'il décrit. */
@Service
public class Journal {

    /** Nombre de lignes renvoyées par une lecture du journal (les plus récentes). */
    static final int TAILLE_PAGE = 300;

    public record Ligne(Instant quand, String utilisateur, String siteId, String action, String detail) {}

    private final JournalRepository lignes;

    public Journal(JournalRepository lignes) {
        this.lignes = lignes;
    }

    @Transactional
    public void ecrire(String utilisateur, String siteId, String action, String detail) {
        var d = detail != null && detail.length() > 1000 ? detail.substring(0, 1000) : detail;
        lignes.save(new JournalEntity(utilisateur, siteId, action, d));
    }

    /** Les lignes les plus récentes ; {@code sites} null = tous les sites (et les actions hors site, ex. comptes). */
    @Transactional(readOnly = true)
    public List<Ligne> lire(Collection<String> sites) {
        var page = PageRequest.of(0, TAILLE_PAGE);
        var l = sites == null ? lignes.findAllByOrderByIdDesc(page) : lignes.findAllBySiteIdInOrderByIdDesc(sites, page);
        return l.stream().map(x -> new Ligne(x.getQuand(), x.getUtilisateur(), x.getSiteId(), x.getAction(), x.getDetail())).toList();
    }
}
