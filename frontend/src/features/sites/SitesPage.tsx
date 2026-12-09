import { useNavigate } from 'react-router'
import { useSite } from '../../shared/donnees/useSite'
import { Icone } from '../../shared/ui/Icone'

/** Choix du site (campus) : EPT, UAM… */
export function SitesPage() {
  const { sites, site, choisirSite } = useSite()
  const naviguer = useNavigate()

  return (
    <section className="conteneur page">
      <div className="page-titre">
        <h1>Choisir un campus</h1>
        <p>Le guide couvre plusieurs sites. Les QR codes affichés sur place ouvrent directement le bon.</p>
      </div>
      <div className="grille">
        {sites.map((s) => (
          <button
            key={s.id}
            className={s.id === site.id ? 'choix choix-actif' : 'choix'}
            aria-current={s.id === site.id}
            onClick={() => {
              if (s.id !== site.id) choisirSite(s.id)
              naviguer('/')
            }}
          >
            <span className="puce"><Icone nom="pin" /></span>
            <span className="texte">{s.nom}{s.id === site.id && <small>Site affiché</small>}</span>
            <Icone nom="fleche" className="fleche" />
          </button>
        ))}
      </div>
    </section>
  )
}
