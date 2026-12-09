import L from 'leaflet'
import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { limitesPlan, versLL } from '../../shared/carte/coordonnees'
import { dessinerItineraire } from '../../shared/carte/ItineraireFleche'
import { PlanCampus } from '../../shared/carte/PlanCampus'
import { useSite } from '../../shared/donnees/useSite'
import { source } from '../../shared/donnees/source'
import type { Itineraire } from '../../shared/donnees/types'
import { Icone } from '../../shared/ui/Icone'
import { Photo } from '../../shared/ui/Photo'

// Option « Trajet accessible » retenue pour la visite (onglet du navigateur)
const CLE_ACCESSIBLE = 'guide-trajet-accessible'
const lireAccessible = () => {
  try { return sessionStorage.getItem(CLE_ACCESSIBLE) === '1' } catch { return false }
}

export function TrajetPage() {
  const { id = '' } = useParams()
  const { site, campus, depart } = useSite()
  const naviguer = useNavigate()
  const lieu = campus.lieux.find((l) => l.id === id)
  const [resultat, setResultat] = useState<{ cle: string; itineraire?: Itineraire; erreur?: string } | null>(null)
  const [accessible, setAccessible] = useState(lireAccessible)

  const cle = `${site.id}:${depart?.id}>${lieu?.id}:${accessible}`
  useEffect(() => {
    if (!depart || !lieu) return
    let annule = false
    source.itineraire(site.id, depart.id, lieu.id, { sansEscaliers: accessible }).then(
      (itineraire) => { if (!annule) setResultat({ cle, itineraire }) },
      (e: Error) => { if (!annule) setResultat({ cle, erreur: e.message }) },
    )
    return () => { annule = true }
  }, [cle, site, depart, lieu, accessible])

  const choisirAccessible = (v: boolean) => {
    setAccessible(v)
    try { sessionStorage.setItem(CLE_ACCESSIBLE, v ? '1' : '') } catch { /* réglage non conservé */ }
  }

  // Ne pas afficher le résultat d'un trajet précédent pendant le calcul du suivant
  const it = resultat?.cle === cle ? resultat.itineraire : undefined
  const erreur = resultat?.cle === cle ? resultat.erreur : undefined

  const dessiner = useCallback((map: L.Map, calque: L.LayerGroup) => {
    if (!it) return
    // Cadrage sans animation : une animation en cours quand on quitte la page ferait planter Leaflet
    if (!it.trouve) { map.fitBounds(limitesPlan(campus.carte), { animate: false }); return }
    // Points dans l'ordre de navigation-service (départ → arrivée) : c'est le sens des flèches
    const points = it.points.map((p) => versLL(campus.carte, p))
    const nettoyer = dessinerItineraire(map, calque, points, { arrivee: it.lieu.nom })
    // Zoom automatique sur le trajet (marge de 35 % pour voir les étiquettes)
    if (points.length > 1) map.fitBounds(L.latLngBounds(points).pad(0.35), { animate: false })
    else map.setView(points[0], 0, { animate: false })
    return nettoyer
  }, [it, campus.carte])

  if (!lieu) return <Navigate to="/destination" replace />
  if (!depart) return <Navigate to={'/depart?lieu=' + encodeURIComponent(lieu.id)} replace />

  return (
    <section className="conteneur page">
      <div className="trajet-entete"><small>Itinéraire</small><h1>{depart.nom} → {lieu.nom}</h1></div>
      <PlanCampus carte={campus.carte} dessiner={dessiner} />
      <label className="option-accessible">
        <input type="checkbox" checked={accessible} onChange={(e) => choisirAccessible(e.target.checked)} />
        <span>Trajet accessible <small>(fauteuil, poussette)</small></span>
      </label>

      {erreur && <div className="alerte">Impossible de calculer l'itinéraire : {erreur}</div>}
      {it && !it.trouve && accessible && (
        <div className="alerte">
          Aucun trajet accessible en fauteuil ou avec une poussette entre « {depart.nom} » et « {lieu.nom} » :
          tous les chemins passent par un escalier ou une allée non accessible. Décochez « Trajet accessible » pour voir
          le trajet le plus court.
        </div>
      )}
      {it && !it.trouve && !accessible && (
        <div className="alerte">
          Désolé, aucun chemin n'a été trouvé entre « {depart.nom} » et « {lieu.nom} ». Le plan des allées est
          incomplet : merci de prévenir les organisateurs.
        </div>
      )}
      {it?.trouve && (
        <div>
          <div className="resume">
            <div><span className="rond"><Icone nom="route" /></span><span><b>{it.distanceMetres} m</b>à pied</span></div>
            <div><span className="rond"><Icone nom="horloge" /></span><span><b>{it.dureeMinutes} min</b>de marche</span></div>
          </div>
          <div className="colonnes">
            <div className="carte-blanche etapes-bloc">
              <h3>Les étapes</h3>
              <ol className="etapes">
                {it.etapes.map((e, i) => (
                  <li key={i}>
                    {e.type === 'DEPART' && <>Partez de : <b>{e.nom}</b></>}
                    {e.type === 'PASSAGE' && <>Passez par : {e.nom}</>}
                    {e.type === 'ARRIVEE' && <>Arrivée : <b>{e.nom}</b> (bâtiment de la photo)</>}
                    {e.type === 'DEJA_SUR_PLACE' && <>Vous y êtes déjà : <b>{e.nom}</b></>}
                  </li>
                ))}
              </ol>
            </div>
            <div className="carte-blanche photo">
              <Photo src={lieu.photo} alt={'Photo : ' + lieu.nom} loading="eager" />
              <div>
                <b>{lieu.nom}</b><p>{lieu.description}</p>
                {lieu.horaires && <p className="horaires"><Icone nom="horloge" />{lieu.horaires}</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="actions">
        <button className="btn btn-contour" onClick={() => naviguer('/destination')}>Autre destination</button>
        <button className="btn btn-vert" onClick={() => naviguer('/depart')}>Changer de départ</button>
      </div>
    </section>
  )
}
