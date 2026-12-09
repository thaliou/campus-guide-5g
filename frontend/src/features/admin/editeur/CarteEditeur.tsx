import L from 'leaflet'
import { useCallback, useMemo } from 'react'
import { versLL, versPixel } from '../../../shared/carte/coordonnees'
import { PlanCampus } from '../../../shared/carte/PlanCampus'
import { cheminRessource } from '../../../shared/donnees/ressources'
import type { Carte, Point } from '../../../shared/donnees/types'
import { api } from '../api'
import { position, useEditeur } from './contexte'

const echapper = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const icone = (type: 'lieu' | 'depart' | 'nouveau', nom: string, choisi: boolean) => L.divIcon({
  className: 'admin-repere-icone',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
  html: `<div class="admin-repere repere-${type}${choisi ? ' choisi' : ''}"><span></span><b>${echapper(nom)}</b></div>`,
})

/**
 * Le plan du brouillon : lieux (rouge) et départs (bleu) déplaçables, leur porte sur l'allée (petit point gris relié
 * au marqueur), les allées existantes en gris clair. Un clic place un lieu, un départ, ou un point de l'échelle.
 */
export function CarteEditeur() {
  const { siteId, doc, executer, mode, setMode, selection, selectionner, nouveau, setNouveau } = useEditeur()
  const c = doc.carte

  // Carte mémorisée sur l'image et la taille : la changer recréerait la carte Leaflet (et perdrait le zoom)
  const image = c?.image, largeur = c?.largeur, hauteur = c?.hauteur, source = c?.source
  const carte = useMemo<Carte | null>(() => image && largeur && hauteur
    ? { image: cheminRessource(siteId, image)!, largeur, hauteur, metresParPixel: 1, source }
    : null, [siteId, image, largeur, hauteur, source])

  const dessiner = useCallback((map: L.Map, calque: L.LayerGroup) => {
    if (!carte) return
    const ll = (p: Point) => versLL(carte, p)
    const dansLePlan = (latlng: L.LatLng): Point => {
      const [x, y] = versPixel(carte, latlng)
      return [Math.min(Math.max(x, 0), carte.largeur), Math.min(Math.max(y, 0), carte.hauteur)]
    }

    // Allées existantes (repère pour savoir où les portes vont se rattacher)
    for (const [a, b] of doc.aretes) {
      const na = doc.noeuds[a], nb = doc.noeuds[b]
      if (na && nb) L.polyline([ll(na.xy), ll(nb.xy)], { color: '#64748B', weight: 2, opacity: 0.45, interactive: false }).addTo(calque)
    }

    const reperes = [
      ...doc.lieux.map((l) => ({ type: 'lieu' as const, id: l.id, nom: l.nom, xy: position(doc, l), porte: doc.noeuds[l.noeud]?.xy })),
      ...doc.departs.map((d) => ({ type: 'depart' as const, id: d.id, nom: d.nom, xy: position(doc, d), porte: doc.noeuds[d.noeud]?.xy })),
    ]
    for (const r of reperes) {
      if (!r.xy) continue
      // Porte : où l'itinéraire rejoint l'allée
      if (r.porte && (r.porte[0] !== r.xy[0] || r.porte[1] !== r.xy[1])) {
        L.polyline([ll(r.xy), ll(r.porte)], { color: '#475569', weight: 1.5, dashArray: '4 4', interactive: false }).addTo(calque)
        L.circleMarker(ll(r.porte), { radius: 4, color: '#fff', weight: 1.5, fillColor: '#475569', fillOpacity: 1, interactive: false })
          .addTo(calque)
      }
      const choisi = selection?.type === r.type && selection.id === r.id
      const m = L.marker(ll(r.xy), { icon: icone(r.type, r.nom, choisi), draggable: true, title: r.nom, zIndexOffset: choisi ? 1000 : 0 })
        .addTo(calque)
      m.on('click', () => selectionner({ type: r.type, id: r.id }))
      m.on('dragend', () => {
        const xy = dansLePlan(m.getLatLng())
        if (r.type === 'lieu') {
          const l = doc.lieux.find((x) => x.id === r.id)!
          executer((rev) => api.modifierLieu(siteId, rev, r.id, { ...l, xy }), `« ${r.nom} » déplacé.`)
        } else {
          executer((rev) => api.modifierDepart(siteId, rev, r.id, r.nom, xy), `« ${r.nom} » déplacé.`)
        }
      })
    }

    if (nouveau) L.marker(ll(nouveau.xy), { icon: icone('nouveau', nouveau.type === 'lieu' ? 'Nouveau lieu' : 'Nouveau départ', true), interactive: false })
      .addTo(calque)

    if (mode.type === 'echelle') {
      mode.points.forEach((p) => L.circleMarker(ll(p), { radius: 6, color: '#fff', weight: 2, fillColor: '#C77D16', fillOpacity: 1 }).addTo(calque))
      if (mode.points.length === 2) L.polyline(mode.points.map(ll), { color: '#C77D16', weight: 3, dashArray: '8 6' }).addTo(calque)
    }

    if (mode.type === 'aucun') return
    map.getContainer().classList.add('en-placement')
    const auClic = (e: L.LeafletMouseEvent) => {
      const [x, y] = versPixel(carte, e.latlng)
      if (x < 0 || y < 0 || x > carte.largeur || y > carte.hauteur) return   // hors du plan
      if (mode.type === 'echelle') {
        setMode({ type: 'echelle', points: mode.points.length >= 2 ? [[x, y]] : [...mode.points, [x, y]] })
      } else {
        setNouveau({ type: mode.type === 'placer-lieu' ? 'lieu' : 'depart', xy: [x, y] })
        setMode({ type: 'aucun' })
      }
    }
    map.on('click', auClic)
    return () => {
      map.off('click', auClic)
      map.getContainer().classList.remove('en-placement')
    }
  }, [carte, doc, mode, selection, nouveau, siteId, executer, setMode, setNouveau, selectionner])

  if (!carte) {
    return (
      <div className="plan-carte plan-editeur editeur-vide">
        <p>Commencez par importer le plan du site (onglet « Plan »).</p>
      </div>
    )
  }
  return <PlanCampus carte={carte} className="plan-editeur" dessiner={dessiner} />
}
