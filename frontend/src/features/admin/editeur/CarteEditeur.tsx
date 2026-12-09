import '@geoman-io/leaflet-geoman-free'
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css'
import L from 'leaflet'
import { useCallback, useEffect, useMemo } from 'react'
import { versLL, versPixel } from '../../../shared/carte/coordonnees'
import { PlanCampus } from '../../../shared/carte/PlanCampus'
import { cheminRessource } from '../../../shared/donnees/ressources'
import type { Arete, Carte, Point } from '../../../shared/donnees/types'
import { api } from '../api'
import { normaliserArete } from '../../../shared/donnees/aretes'
import { position, useEditeur } from './contexte'
import { useEnvoiAllees } from './useEnvoiAllees'

const echapper = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const icone = (type: 'lieu' | 'depart' | 'nouveau', nom: string, choisi: boolean) => L.divIcon({
  className: 'admin-repere-icone',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
  html: `<div class="admin-repere repere-${type}${choisi ? ' choisi' : ''}"><span></span><b>${echapper(nom)}</b></div>`,
})

const iconeNoeud = (classes: string, nom: string | undefined) => L.divIcon({
  className: 'admin-repere-icone',
  iconSize: [12, 12],
  iconAnchor: [6, 6],
  html: `<div class="admin-noeud ${classes}"><span></span>${nom ? `<b>${echapper(nom)}</b>` : ''}</div>`,
})

/** Couleur et trait d'une allée selon ses attributs (voir la légende). */
function styleAllee(a: Arete): L.PolylineOptions {
  if (a.escalier) return { color: '#C2410C', weight: 5, dashArray: '9 6' }
  if (!a.accessibleFauteuil) return { color: '#7C3AED', weight: 5 }
  return { color: '#334155', weight: 5 }
}

/** Accrochage : 10 pixels à l'écran, quel que soit le zoom. */
const PIXELS_ACCROCHE = 10

const OPTIONS_TRACE = {
  snappable: true,
  snapDistance: PIXELS_ACCROCHE,
  finishOn: 'dblclick' as const,
  templineStyle: { color: '#C77D16', weight: 4 },
  hintlineStyle: { color: '#C77D16', weight: 3, dashArray: '6, 6' },
  pathOptions: { color: '#C77D16', weight: 4 },
}

/**
 * Le plan du brouillon. Onglets Lieux et Départs : marqueurs déplaçables, leur porte sur l'allée (petit point gris relié
 * au marqueur), allées en gris clair. Onglet Allées : allées et points du graphe, déplaçables et sélectionnables,
 * tracé d'une nouvelle allée (accrochée aux points et allées à moins de 10 pixels).
 */
export function CarteEditeur() {
  const { siteId, doc, executer, mode, setMode, selection, selectionner, nouveau, setNouveau, onglet } = useEditeur()
  const envoyer = useEnvoiAllees()
  const c = doc.carte
  const enAllees = onglet === 'allees'

  // Carte mémorisée sur l'image et la taille : la changer recréerait la carte Leaflet (et perdrait le zoom)
  const image = c?.image, largeur = c?.largeur, hauteur = c?.hauteur, source = c?.source
  const carte = useMemo<Carte | null>(() => image && largeur && hauteur
    ? { image: cheminRessource(siteId, image)!, largeur, hauteur, metresParPixel: 1, source }
    : null, [siteId, image, largeur, hauteur, source])

  // Échap abandonne le tracé ou le placement en cours
  useEffect(() => {
    if (mode.type === 'aucun') return
    const surTouche = (e: KeyboardEvent) => { if (e.key === 'Escape') setMode({ type: 'aucun' }) }
    document.addEventListener('keydown', surTouche)
    return () => document.removeEventListener('keydown', surTouche)
  }, [mode, setMode])

  const dessiner = useCallback((map: L.Map, calque: L.LayerGroup) => {
    if (!carte) return
    const ll = (p: Point) => versLL(carte, p)
    const dansLePlan = (latlng: L.LatLng): Point => {
      const [x, y] = versPixel(carte, latlng)
      return [Math.min(Math.max(x, 0), carte.largeur), Math.min(Math.max(y, 0), carte.hauteur)]
    }
    const trace = mode.type === 'tracer'
    const choixPorte = mode.type === 'choisir-porte' ? mode : null
    const grapheVisible = enAllees || !!choixPorte
    // Pixels du plan correspondant à 10 pixels d'écran (CRS.Simple : 1 pixel du plan = 2^zoom pixels d'écran)
    const tolerance = () => PIXELS_ACCROCHE / Math.pow(2, map.getZoom())

    const nettoyages: (() => void)[] = []
    const nettoyer = () => nettoyages.forEach((f) => f())

    // Allées : repère discret, ou objets modifiables (et colorés selon leurs attributs) dans l'onglet Allées
    const choisies = selection?.type === 'aretes' ? selection.liste : []
    const estChoisie = (a: string, b: string) => choisies.some(([u, v]) => (u === a && v === b) || (u === b && v === a))
    for (const arete of doc.aretes.map(normaliserArete)) {
      const { de: a, a: b } = arete
      const na = doc.noeuds[a], nb = doc.noeuds[b]
      if (!na || !nb) continue
      if (!grapheVisible) {
        L.polyline([ll(na.xy), ll(nb.xy)], { color: '#64748B', weight: 2, opacity: 0.45, interactive: false }).addTo(calque)
        continue
      }
      const choisie = estChoisie(a, b)
      const style = styleAllee(arete)
      if (choisie) L.polyline([ll(na.xy), ll(nb.xy)], { color: '#C77D16', weight: 11, opacity: 0.55, interactive: false }).addTo(calque)
      L.polyline([ll(na.xy), ll(nb.xy)], { ...style, opacity: 0.9, interactive: mode.type === 'aucun' || !!choixPorte, className: 'admin-allee' })
        .addTo(calque)
        .on('click', (e: L.LeafletMouseEvent) => {
          if (choixPorte) {
            const op = { type: 'porte' as const, cible: choixPorte.cible, id: choixPorte.id, arete: [a, b] as [string, string], xy: dansLePlan(e.latlng) }
            envoyer([op], 'Porte choisie sur l’allée.').then((ok) => ok && setMode({ type: 'aucun' }))
            return
          }
          // Maj+clic : ajouter ou retirer l'allée de la sélection
          if (e.originalEvent.shiftKey && selection?.type === 'aretes') {
            const liste = estChoisie(a, b) ? choisies.filter(([u, v]) => !((u === a && v === b) || (u === b && v === a))) : [...choisies, [a, b] as [string, string]]
            selectionner(liste.length ? { type: 'aretes', liste } : null)
          } else selectionner({ type: 'aretes', liste: [[a, b]] })
        })
      if (arete.sensUnique) {
        // Flèche au milieu, dans le sens de → a (y du plan vers le bas, comme l'écran)
        const angle = (Math.atan2(nb.xy[1] - na.xy[1], nb.xy[0] - na.xy[0]) * 180) / Math.PI
        L.marker(ll([(na.xy[0] + nb.xy[0]) / 2, (na.xy[1] + nb.xy[1]) / 2]), {
          icon: L.divIcon({ className: 'admin-fleche', iconSize: [16, 16], iconAnchor: [8, 8],
            html: `<svg viewBox="-8 -8 16 16" style="transform:rotate(${angle}deg)" aria-hidden="true"><path d="M-5 -6 L6 0 L-5 6 Z"/></svg>` }),
          interactive: false, keyboard: false, snapIgnore: true,
        }).addTo(calque)
      }
    }

    if (enAllees) {
      const legende = new L.Control({ position: 'bottomleft' })
      legende.onAdd = () => {
        const div = L.DomUtil.create('div', 'admin-legende')
        div.innerHTML = '<b>Allées</b>'
          + '<span><i class="normale"></i>praticable par tous</span>'
          + '<span><i class="escalier"></i>escalier</span>'
          + '<span><i class="non-accessible"></i>non accessible en fauteuil</span>'
          + '<span><i class="sens">▶</i>sens unique</span>'
          + '<span><i class="porte"></i>porte d’un lieu ou départ</span>'
        return div
      }
      legende.addTo(map)
      nettoyages.push(() => legende.remove())
    }

    if (grapheVisible) {
      const portes = new Set([...doc.lieux.map((l) => l.noeud), ...doc.departs.map((d) => d.noeud)])
      for (const [id, n] of Object.entries(doc.noeuds)) {
        const fusion = mode.type === 'fusionner' && (mode.garde === id || mode.absorbe === id)
        const choisi = (selection?.type === 'noeud' && selection.id === id) || fusion
        const classes = [portes.has(id) && 'porte', n.nom && 'nomme', choisi && 'choisi'].filter(Boolean).join(' ')
        const m = L.marker(ll(n.xy), {
          // Pendant un tracé, les points laissent passer le clic à geoman (qui s'y accroche), sinon le tracé ne démarre pas
          icon: iconeNoeud(classes, n.nom), draggable: mode.type === 'aucun', interactive: !trace, title: n.nom ?? id,
          zIndexOffset: choisi ? 1000 : 500,
        }).addTo(calque)
        m.on('click', () => {
          if (choixPorte) {
            envoyer([{ type: 'porte', cible: choixPorte.cible, id: choixPorte.id, noeud: id }], 'Porte choisie.')
              .then((ok) => ok && setMode({ type: 'aucun' }))
          } else if (mode.type !== 'fusionner') selectionner({ type: 'noeud', id })
          else if (!mode.garde) setMode({ type: 'fusionner', garde: id })
          else if (mode.garde !== id) setMode({ type: 'fusionner', garde: mode.garde, absorbe: id })
        })
        // Lâché sur un point ou une allée (à moins de 10 px à l'écran) : il s'y accroche (fusion ou découpe)
        m.on('dragend', () => envoyer([{ type: 'deplacer-noeud', noeud: id, xy: dansLePlan(m.getLatLng()), tolerance: tolerance() }], 'Point déplacé.'))
      }
    }

    const reperes = [
      ...doc.lieux.map((l) => ({ type: 'lieu' as const, id: l.id, nom: l.nom, xy: position(doc, l), porte: doc.noeuds[l.noeud]?.xy })),
      ...doc.departs.map((d) => ({ type: 'depart' as const, id: d.id, nom: d.nom, xy: position(doc, d), porte: doc.noeuds[d.noeud]?.xy })),
    ]
    for (const r of reperes) {
      if (!r.xy) continue
      // Porte : où l'itinéraire rejoint l'allée
      if (r.porte && (r.porte[0] !== r.xy[0] || r.porte[1] !== r.xy[1])) {
        L.polyline([ll(r.xy), ll(r.porte)], { color: '#475569', weight: 1.5, dashArray: '4 4', interactive: false, snapIgnore: true }).addTo(calque)
        if (!enAllees) L.circleMarker(ll(r.porte), { radius: 4, color: '#fff', weight: 1.5, fillColor: '#475569', fillOpacity: 1, interactive: false })
          .addTo(calque)
      }
      const choisi = selection?.type === r.type && selection.id === r.id
      // Dans l'onglet Allées, les lieux et départs restent visibles mais ne se déplacent pas
      const m = L.marker(ll(r.xy), {
        icon: icone(r.type, r.nom, choisi), draggable: !enAllees, interactive: !enAllees, title: r.nom,
        zIndexOffset: choisi ? 1000 : 0, opacity: enAllees ? 0.55 : 1, snapIgnore: true,
      }).addTo(calque)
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

    if (trace) {
      // Tracé avec leaflet-geoman : un clic par point, double-clic (ou clic sur le dernier point) pour terminer
      map.doubleClickZoom.disable()
      map.pm.setLang('fr')
      map.pm.enableDraw('Line', OPTIONS_TRACE)
      const surTrace = (e: { layer: L.Layer }) => {
        const points = ((e.layer as L.Polyline).getLatLngs() as L.LatLng[]).map(dansLePlan)
        e.layer.remove()
        if (points.length >= 2) envoyer([{ type: 'tracer', points, tolerance: tolerance() }], 'Allée tracée.')
      }
      // Entrée termine le tracé en cours (comme un double-clic)
      const surTouche = (e: KeyboardEvent) => {
        if (e.key !== 'Enter') return
        const ligne = (map.pm.Draw as unknown as { Line?: { _finishShape?: () => void } }).Line
        ligne?._finishShape?.()
      }
      map.on('pm:create', surTrace)
      document.addEventListener('keydown', surTouche)
      nettoyages.push(() => {
        document.removeEventListener('keydown', surTouche)
        map.off('pm:create', surTrace)
        map.pm.disableDraw()
        map.doubleClickZoom.enable()
      })
      return nettoyer
    }

    if (mode.type === 'aucun' || mode.type === 'fusionner' || choixPorte) return nettoyer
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
    nettoyages.push(() => {
      map.off('click', auClic)
      map.getContainer().classList.remove('en-placement')
    })
    return nettoyer
  }, [carte, doc, mode, selection, nouveau, siteId, enAllees, executer, envoyer, setMode, setNouveau, selectionner])

  if (!carte) {
    return (
      <div className="plan-carte plan-editeur editeur-vide">
        <p>Commencez par importer le plan du site (onglet « Plan »).</p>
      </div>
    )
  }
  return <PlanCampus carte={carte} className="plan-editeur" dessiner={dessiner} />
}
