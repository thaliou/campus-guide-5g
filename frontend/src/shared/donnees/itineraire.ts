// Calcul d'itinéraire dans le navigateur, pour la version statique hors ligne.
// Même règles que navigation-service (ItineraireService.java) : garder les deux en accord.
import { normaliserArete } from './aretes'
import type { CampusDocument, Itineraire } from './types'

const VITESSE_PAR_DEFAUT_KMH = 4.5

/** Liste tous les problèmes de campus.json au lieu de planter. */
export function verifierCampus(d: CampusDocument): string[] {
  const pb: string[] = []
  if (!d || typeof d !== 'object') return ['le fichier ne contient pas un objet JSON']
  const c = d.carte
  if (!c || !c.image || !(c.largeur > 0) || !(c.hauteur > 0) || !(c.metresParPixel > 0))
    pb.push('"carte" doit contenir image, largeur, hauteur et metresParPixel')
  if (!Array.isArray(d.departs) || d.departs.length === 0) pb.push('"departs" doit être une liste non vide')
  if (!Array.isArray(d.lieux) || d.lieux.length === 0) pb.push('"lieux" doit être une liste non vide')
  if (!d.noeuds || typeof d.noeuds !== 'object') pb.push('"noeuds" doit être un objet')
  if (!Array.isArray(d.aretes)) pb.push('"aretes" doit être une liste')
  if (pb.length) return pb

  for (const [id, n] of Object.entries(d.noeuds))
    if (!Array.isArray(n.xy) || n.xy.length !== 2 || !n.xy.every(Number.isFinite))
      pb.push(`nœud "${id}" : "xy" doit être [x, y]`)
  const existe = (id: string) => Object.hasOwn(d.noeuds, id)
  d.departs.forEach((x) => { if (!existe(x.noeud)) pb.push(`départ "${x.id}" : nœud "${x.noeud}" inconnu`) })
  d.lieux.forEach((x) => { if (!existe(x.noeud)) pb.push(`lieu "${x.id}" : nœud "${x.noeud}" inconnu`) })
  d.aretes.forEach((x, i) => {
    const a = normaliserArete(x)
    if (!existe(a.de) || !existe(a.a)) pb.push(`arête n°${i + 1} ${JSON.stringify(x)} : nœud inconnu`)
  })
  return pb
}

export interface OptionsItineraire {
  /** Trajet accessible (fauteuil, poussette) : seulement les allées accessibles, sans escalier. */
  sansEscaliers?: boolean
}

/**
 * Dijkstra sur le graphe des allées (sens uniques respectés). Renvoie les nœuds traversés et la longueur en pixels, ou null.
 * Mêmes règles que navigation-service (PlusCourtChemin.java) : cas communs dans tests/itineraires/cas.json.
 */
export function plusCourtChemin(d: Pick<CampusDocument, 'noeuds' | 'aretes'>, depart: string, arrivee: string, options: OptionsItineraire = {}) {
  // Liste d'adjacence ; poids = distance euclidienne ; une allée en sens unique ne se parcourt que de « de » vers « a »
  const g = new Map<string, [string, number][]>(Object.keys(d.noeuds).map((n) => [n, []]))
  for (const arete of d.aretes.map(normaliserArete)) {
    if (options.sansEscaliers && !arete.accessibleFauteuil) continue
    const { de: a, a: b } = arete
    const [x1, y1] = d.noeuds[a].xy, [x2, y2] = d.noeuds[b].xy
    const w = Math.hypot(x2 - x1, y2 - y1)
    g.get(a)!.push([b, w])
    if (!arete.sensUnique) g.get(b)!.push([a, w])
  }
  if (!g.has(depart) || !g.has(arrivee)) return null

  const dist = new Map<string, number>([[depart, 0]])
  const prec = new Map<string, string>()
  const vus = new Set<string>()
  for (;;) {
    // Le nœud non visité le plus proche (graphe de quelques centaines de nœuds : pas besoin de tas)
    let u: string | null = null
    for (const [n, dn] of dist) if (!vus.has(n) && (u === null || dn < dist.get(u)!)) u = n
    if (u === null || u === arrivee) break
    vus.add(u)
    for (const [v, w] of g.get(u)!) {
      const nd = dist.get(u)! + w
      if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); prec.set(v, u) }
    }
  }
  if (!dist.has(arrivee)) return null
  const chemin = [arrivee]
  while (chemin[0] !== depart) chemin.unshift(prec.get(chemin[0])!)
  return { chemin, pixels: dist.get(arrivee)! }
}

export function calculerItineraire(d: CampusDocument, idDepart: string, idLieu: string, options: OptionsItineraire = {}): Itineraire {
  const dep = d.departs.find((x) => x.id === idDepart)
  const lieu = d.lieux.find((x) => x.id === idLieu)
  if (!dep) throw new Error(`Départ inconnu : ${idDepart}`)
  if (!lieu) throw new Error(`Lieu inconnu : ${idLieu}`)
  const base = { depart: { id: dep.id, nom: dep.nom }, lieu: { id: lieu.id, nom: lieu.nom } }

  const r = plusCourtChemin(d, dep.noeud, lieu.noeud, options)
  if (!r) return { ...base, trouve: false, points: [], distanceMetres: 0, dureeMinutes: 0, etapes: [] }

  const metres = r.pixels * d.carte.metresParPixel
  const vitesse = d.carte.vitesseMarcheKmh || VITESSE_PAR_DEFAUT_KMH
  const etapes: Itineraire['etapes'] =
    r.chemin.length === 1
      ? [{ type: 'DEJA_SUR_PLACE', nom: lieu.nom }]
      : [
          { type: 'DEPART', nom: dep.nom },
          ...r.chemin.slice(1, -1).map((n) => d.noeuds[n].nom).filter((nom): nom is string => !!nom)
            .map((nom) => ({ type: 'PASSAGE' as const, nom })),
          { type: 'ARRIVEE', nom: lieu.nom },
        ]
  return {
    ...base,
    trouve: true,
    points: r.chemin.map((n) => d.noeuds[n].xy),
    distanceMetres: Math.round(metres),
    dureeMinutes: Math.max(1, Math.round(metres / ((vitesse * 1000) / 60))),
    etapes,
  }
}
