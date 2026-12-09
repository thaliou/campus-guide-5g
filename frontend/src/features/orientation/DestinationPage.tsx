import { Navigate, useNavigate } from 'react-router'
import { useSite } from '../../shared/donnees/useSite'
import type { Lieu } from '../../shared/donnees/types'
import { BoutonLieu } from '../../shared/ui/BoutonLieu'

/** Choix de la destination, sans clavier : des boutons regroupés par catégorie. */
export function DestinationPage() {
  const { campus, depart } = useSite()
  const naviguer = useNavigate()
  if (!depart) return <Navigate to="/depart" replace />   // départ absent ou inconnu dans l'adresse

  // { "Cours": [lieu, lieu], ... } dans l'ordre d'apparition
  const categories = new Map<string, Lieu[]>()
  for (const l of campus.lieux) {
    const c = l.categorie || 'Autres'
    categories.set(c, [...(categories.get(c) ?? []), l])
  }

  return (
    <section className="conteneur page">
      <div className="position">
        <span className="point" />
        <div><small>Vous êtes à :</small><b>{depart.nom}</b></div>
        <button className="lien-btn" onClick={() => naviguer('/depart')}>Changer</button>
      </div>
      <div className="page-titre" style={{ marginTop: 18 }}><h1>Où voulez-vous aller ?</h1></div>
      {[...categories].map(([categorie, lieux]) => (
        <div key={categorie}>
          <h2 className="categorie">{categorie}</h2>
          <div className="grille">
            {lieux.map((l) => <BoutonLieu key={l.id} lieu={l} />)}
          </div>
        </div>
      ))}
    </section>
  )
}
