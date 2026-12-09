import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'
import type { Carte } from '../donnees/types'
import { limitesPlan } from './coordonnees'

interface Props {
  carte: Carte
  className?: string
  /**
   * Dessine sur la carte (tracé, marqueurs…) dans le calque fourni, vidé à chaque appel.
   * Peut renvoyer une fonction de nettoyage (par ex. pour retirer un écouteur de clic).
   */
  dessiner?: (map: L.Map, calque: L.LayerGroup) => void | (() => void)
}

/** Le plan de l'école dans Leaflet, en coordonnées pixels (L.CRS.Simple). */
export function PlanCampus({ carte, className, dessiner }: Props) {
  const conteneur = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<{ map: L.Map; calque: L.LayerGroup } | null>(null)

  useEffect(() => {
    const limites = limitesPlan(carte)
    const m = L.map(conteneur.current!, {
      crs: L.CRS.Simple, // pas de projection géographique : de simples pixels
      minZoom: -5, // zoom négatif = plan réduit (utile sur un écran de 360 px)
      maxZoom: 3,
      zoomSnap: 0.25,
      maxBounds: L.latLngBounds(limites).pad(0.2),
      attributionControl: false,
    })
    // Attribution du fond de plan (licence OpenStreetMap par ex.) : obligatoire quand elle est fournie
    if (carte.source) L.control.attribution({ prefix: false }).addAttribution(carte.source).addTo(m)
    L.imageOverlay(carte.image, limites).addTo(m)
    m.fitBounds(limites)
    setMap({ map: m, calque: L.layerGroup().addTo(m) })
    return () => { m.stop(); m.remove() }
  }, [carte])

  useEffect(() => {
    if (!map || !dessiner) return
    map.calque.clearLayers()
    map.map.invalidateSize()
    return dessiner(map.map, map.calque) || undefined
  }, [map, dessiner])

  return <div ref={conteneur} className={className ? `plan-carte ${className}` : 'plan-carte'} />
}
