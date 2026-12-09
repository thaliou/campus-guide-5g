import { useNavigate } from 'react-router'
import type { Lieu } from '../donnees/types'
import { Icone } from './Icone'
import { Photo } from './Photo'

/** Bouton d'un lieu : vignette photo, nom en gras, description en petit. Ouvre l'itinéraire. */
export function BoutonLieu({ lieu }: { lieu: Lieu }) {
  const naviguer = useNavigate()
  return (
    <button className="choix" onClick={() => naviguer('/trajet/' + encodeURIComponent(lieu.id))}>
      <Photo src={lieu.photo} alt="" className="vignette" />
      <span className="texte">
        {lieu.nom}
        {lieu.description && <small>{lieu.description}</small>}
      </span>
      <Icone nom="fleche" className="fleche" />
    </button>
  )
}
