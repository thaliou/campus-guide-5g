import L from 'leaflet'
import './ItineraireFleche.css'

export interface OptionsItineraire {
  /** Nom du lieu d'arrivée, affiché sur le marqueur rouge. */
  arrivee: string
  /** Couleur du trait (vert de l'ancienne version par défaut). */
  couleur?: string
  /** Épaisseur du trait vert, en pixels écran. */
  epaisseur?: number
  /** Écart entre deux chevrons, en pixels écran (constant quel que soit le zoom). */
  espacementFleches?: number
}

const LISERE = 2 // liseré blanc de chaque côté du trait, en pixels
const PAS_POINTILLES = 14 // un point blanc tous les 14 px (repris dans ItineraireFleche.css)

/** Calques superposés : trait < chevrons < marqueurs départ/arrivée < étiquettes (tooltipPane, 650). */
function panneau(map: L.Map, nom: string, zIndex: number) {
  const p = map.getPane(nom) ?? map.createPane(nom)
  p.style.zIndex = String(zIndex)
  return nom
}

const iconeChevron = (angle: number) => L.divIcon({
  className: 'itineraire-chevron',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
  html: `<svg viewBox="-7 -7 14 14" width="14" height="14" style="transform:rotate(${angle}deg)" aria-hidden="true">`
    + '<path d="M-2.5 -4 L2 0 L-2.5 4"/></svg>',
})

/**
 * Le trajet à la manière de l'ancien Guide EPT : trait vert à liseré blanc, pointillés qui défilent
 * vers l'arrivée, chevrons orientés dans le sens de la marche, marqueurs « Vous êtes ici » et arrivée.
 *
 * `points` doit être dans l'ordre renvoyé par navigation-service (départ → arrivée), sinon les flèches
 * sont à l'envers. Pensé pour le `dessiner` de PlanCampus : renvoie la fonction de nettoyage.
 */
export function dessinerItineraire(
  map: L.Map,
  calque: L.LayerGroup,
  points: L.LatLngExpression[],
  { arrivee, couleur = '#1E9E4A', epaisseur = 9, espacementFleches = 70 }: OptionsItineraire,
): () => void {
  const groupe = L.layerGroup().addTo(calque)
  const trait = panneau(map, 'itineraire-trait', 440)
  const fleches = panneau(map, 'itineraire-fleches', 450)
  const reperes = panneau(map, 'itineraire-reperes', 610)
  const style = { pane: trait, interactive: false, lineCap: 'round', lineJoin: 'round' } as const

  if (points.length > 1) {
    L.polyline(points, { ...style, color: '#FFFFFF', weight: epaisseur + 2 * LISERE, opacity: 0.95 }).addTo(groupe)
    L.polyline(points, { ...style, color: couleur, weight: epaisseur, opacity: 1 }).addTo(groupe)
    // Tiret de longueur nulle + extrémités rondes = un point rond ; le défilement est en CSS
    L.polyline(points, {
      ...style, color: '#FFFFFF', weight: 2.5, opacity: 0.9,
      dashArray: `0 ${PAS_POINTILLES}`, className: 'itineraire-pointilles',
    }).addTo(groupe)
  }

  // Chevrons : placés en pixels écran, donc recalculés à chaque changement de zoom
  const chevrons = L.layerGroup().addTo(groupe)
  const placerChevrons = () => {
    chevrons.clearLayers()
    const px = points.map((p) => map.latLngToLayerPoint(p))
    let prochain = espacementFleches / 2 // distance parcourue où poser le prochain chevron
    let parcouru = 0
    const total = px.slice(1).reduce((s, p, i) => s + p.distanceTo(px[i]), 0)
    for (let i = 1; i < px.length; i++) {
      const a = px[i - 1], b = px[i]
      const longueur = a.distanceTo(b)
      if (longueur === 0) continue
      const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
      // Pas de chevron collé à l'arrivée, sous le marqueur rouge
      while (prochain <= parcouru + longueur && prochain < total - 12) {
        const t = (prochain - parcouru) / longueur
        const ll = map.layerPointToLatLng(L.point(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t))
        L.marker(ll, { icon: iconeChevron(angle), pane: fleches, interactive: false, keyboard: false }).addTo(chevrons)
        prochain += espacementFleches
      }
      parcouru += longueur
    }
  }
  if (points.length > 1) {
    placerChevrons()
    map.on('zoomend', placerChevrons)
  }

  // Marqueur bleu au départ, rouge à l'arrivée, au-dessus du trait et des chevrons
  const repere = { pane: reperes, color: '#fff', weight: 3, fillOpacity: 1 }
  L.circleMarker(points[0], { ...repere, radius: 9, fillColor: '#2B6CB0' })
    .addTo(groupe).bindTooltip('Vous êtes ici', { permanent: true, direction: 'top' })
  L.circleMarker(points.at(-1)!, { ...repere, radius: 10, fillColor: '#C0392B' })
    .addTo(groupe).bindTooltip(arrivee, { permanent: true, direction: 'top' })

  return () => {
    map.off('zoomend', placerChevrons)
    calque.removeLayer(groupe)
  }
}
