import { useEffect, useState } from 'react'
import { Link, matchPath, Outlet, useLocation, useNavigate } from 'react-router'
import { NOM_RESEAU } from '../shared/config'
import { useSite } from '../shared/donnees/useSite'
import { Icone } from '../shared/ui/Icone'
import { pageDemandeeAuDemarrage } from './demarrage'
import { pages } from './routes'

export function Layout() {
  const { sites, campus, depart } = useSite()
  const { pathname } = useLocation()
  const naviguer = useNavigate()
  const [menuOuvert, setMenuOuvert] = useState(false)

  // Arrivée par un QR code (?depart=…) ou une ancienne adresse (?edit=1) : on ouvre la bonne page
  useEffect(() => {
    const page = pageDemandeeAuDemarrage(!!depart)
    if (page) naviguer(page, { replace: true })
  }, [depart, naviguer])

  // Changement de page : retour en haut
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  const rubrique = pages.find((p) => matchPath(p.chemin, pathname))?.rubrique
  const enEdition = pathname === '/edition'

  return (
    <>
      <header className="barre">
        <div className="conteneur">
          <button className="burger" aria-label="Ouvrir le menu" aria-expanded={menuOuvert} aria-controls="menu"
            onClick={() => setMenuOuvert((o) => !o)}>
            <Icone nom={menuOuvert ? 'croix' : 'menu'} />
          </button>
          <nav id="menu" className={menuOuvert ? 'menu ouvert' : 'menu'} aria-label="Navigation principale"
            onClick={() => setMenuOuvert(false)}>
            {pages.filter((p) => p.menu && (!p.plusieursSites || sites.length > 1)).map((p) => (
              <Link key={p.chemin} to={p.chemin} className={p.rubrique === rubrique ? 'actif' : undefined}>{p.menu}</Link>
            ))}
          </nav>
          <Link className="marque" to="/" aria-label="Retour à l'accueil">
            <span>Guide {campus.ecole?.nom ?? 'du campus'}<small>Service local, {NOM_RESEAU}</small></span>
            <span className="logo"><Icone nom="boussole" /></span>
          </Link>
        </div>
      </header>

      <main><Outlet /></main>

      {!enEdition && (
        <footer><div className="conteneur">Guide du campus · Urban Digital Services Hackathon · Service local, sans Internet</div></footer>
      )}
    </>
  )
}
