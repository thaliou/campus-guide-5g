import { useState } from 'react'
import { Link } from 'react-router'
import { useSite } from '../../shared/donnees/useSite'
import { BoutonLieu } from '../../shared/ui/BoutonLieu'
import { NOM_RESEAU } from '../../shared/config'
import { Icone, type NomIcone } from '../../shared/ui/Icone'

const GESTES: { icone: NomIcone; titre: string; texte: string }[] = [
  { icone: 'qr', titre: '1. Scannez le QR code', texte: "Il est affiché à l'entrée, au parking et à l'arrêt de bus. Il indique où vous êtes, sans GPS." },
  { icone: 'doigt', titre: '2. Touchez votre destination', texte: 'Scolarité, bibliothèque, amphithéâtres… Tous les lieux sont rangés par catégorie.' },
  { icone: 'route', titre: '3. Suivez le tracé vert', texte: "Le plus court chemin s'affiche sur le plan, avec la distance, le temps de marche et une photo du bâtiment." },
]

export function AccueilPage() {
  const { campus } = useSite()
  const ecole = campus.ecole ?? {}
  const [photoOk, setPhotoOk] = useState(true)

  return (
    <section>
      <div className="hero">
        {ecole.photo && photoOk && <img src={ecole.photo} alt="Photo de l'école" onError={() => setPhotoOk(false)} />}
        <div className="conteneur">
          <span className="pastille"><i />Fonctionne sans Internet, sur le {NOM_RESEAU}</span>
          <h1>{ecole.titreAccueil ?? 'Bienvenue sur le campus'}</h1>
          <p>{ecole.sousTitre ?? 'Trouvez votre chemin en quelques secondes.'}</p>
          <div className="boutons">
            <Link className="btn btn-plein" to="/destination"><Icone nom="boussole" />S'orienter</Link>
            <Link className="btn btn-verre" to="/lieux">Voir les lieux</Link>
          </div>
        </div>
      </div>

      <div className="conteneur">
        <div className="chiffres">
          <div><b>{campus.lieux.length}</b><span>lieux</span></div>
          <div><b>{campus.departs.length}</b><span>points QR</span></div>
          <div><b>0</b><span>saisie au clavier</span></div>
        </div>

        <section className="bloc">
          <p className="surtitre">Comment ça marche</p>
          <h2>Trois gestes pour arriver</h2>
          <div className="etapes-accueil">
            {GESTES.map((g) => (
              <div className="etape-carte" key={g.titre}>
                <div className="rond"><Icone nom={g.icone} /></div>
                <h3>{g.titre}</h3>
                <p>{g.texte}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bloc">
          <p className="surtitre">Accès rapide</p>
          <h2>Où voulez-vous aller ?</h2>
          <div className="grille">
            {campus.lieux.slice(0, 6).map((l) => <BoutonLieu key={l.id} lieu={l} />)}
          </div>
        </section>
      </div>
    </section>
  )
}
