import { useNavigate, useSearchParams } from 'react-router'
import { useSite } from '../../shared/donnees/useSite'
import { Icone } from '../../shared/ui/Icone'

/** « Où êtes-vous ? ». ?lieu=<id> : un lieu déjà choisi, vers lequel on part directement ensuite. */
export function DepartPage() {
  const { campus, choisirDepart } = useSite()
  const naviguer = useNavigate()
  const [params] = useSearchParams()
  const lieuEnAttente = params.get('lieu')

  return (
    <section className="conteneur page">
      <div className="page-titre">
        <h1>Où êtes-vous ?</h1>
        <p>Choisissez le point le plus proche de vous. Astuce : scannez le QR code affiché sur place.</p>
      </div>
      <div className="grille">
        {campus.departs.map((d) => (
          <button
            key={d.id}
            className="choix"
            onClick={() => {
              choisirDepart(d.id)
              naviguer(lieuEnAttente ? '/trajet/' + encodeURIComponent(lieuEnAttente) : '/destination', { replace: true })
            }}
          >
            <span className="puce"><Icone nom="pin" /></span>
            <span className="texte">{d.nom}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
