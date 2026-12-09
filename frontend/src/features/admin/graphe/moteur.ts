// Moteur du graphe des allées de l'éditeur : appliquer une modification tout de suite à l'écran, avant l'envoi au serveur.
// Même algorithme, mêmes identifiants de nœuds et mêmes messages que campus-service (admin/brouillon : Graphe, Portes,
// Allees, OperationsAllees). Le serveur fait autorité ; les cas communs (tests/graphe/cas.json) vérifient l'accord.
import { ecrireArete, normaliserArete } from '../../../shared/donnees/aretes'
import type { Arete, AreteFichier, Depart, Lieu, Noeud, Point } from '../../../shared/donnees/types'

export type Operation =
  | { type: 'tracer'; points: Point[]; tolerance?: number }
  /** Avec tolerance : le point lâché s'accroche (fusion avec un point proche, ou découpe d'une allée proche). */
  | { type: 'deplacer-noeud'; noeud: string; xy: Point; tolerance?: number }
  /** Relie les points posés sur une allée sans y être reliés (tous, ou ceux donnés). */
  | { type: 'relier-points'; noeuds?: string[] }
  | { type: 'nommer-noeud'; noeud: string; nom: string }
  | { type: 'supprimer-noeud'; noeud: string }
  | { type: 'supprimer-aretes'; aretes: [string, string][] }
  | { type: 'fusionner-noeuds'; garde: string; absorbe: string }
  | {
    type: 'modifier-aretes'; aretes: [string, string][]
    /** Absent = inchangé ; libellé vide = effacé ; inverser = retourner le sens (de ↔ a). */
    escalier?: boolean; accessibleFauteuil?: boolean; sensUnique?: boolean; libelle?: string; inverser?: boolean
  }
  /** Porte choisie à la main (un point, ou un point d'une allée), ou retour au rattachement automatique (auto). */
  | { type: 'porte'; cible: 'lieu' | 'depart'; id: string; noeud?: string; arete?: [string, string]; xy?: Point; auto?: boolean }
  /** Rétablit un état complet du graphe et des portes (annuler / rétablir). */
  | { type: 'restaurer-graphe'; graphe: EtatGraphe }

/** Une porte dans un état du graphe. */
export interface EtatPorte { noeud: string; porteManuelle?: boolean }

/** Un état complet du graphe : nœuds, allées, portes des lieux et départs (sans leurs fiches ni leurs positions). */
export interface EtatGraphe {
  noeuds: Record<string, Noeud>
  aretes: AreteFichier[]
  portes: { lieux: Record<string, EtatPorte>; departs: Record<string, EtatPorte> }
}

/** L'état du graphe d'un brouillon, pour pouvoir y revenir. */
export function instantane(g: Graphe): EtatGraphe {
  const porte = (x: Lieu | Depart): [string, EtatPorte] => [x.id, { noeud: x.noeud, ...(x.porteManuelle && { porteManuelle: true }) }]
  return {
    noeuds: structuredClone(g.noeuds),
    aretes: structuredClone(g.aretes),
    portes: { lieux: Object.fromEntries((g.lieux ?? []).map(porte)), departs: Object.fromEntries((g.departs ?? []).map(porte)) },
  }
}

/** Le graphe d'un brouillon, sous une forme facile à modifier (Map : l'ordre d'insertion des nœuds est conservé). */
export interface Plan {
  carte: { largeur: number; hauteur: number }
  noeuds: Map<string, Noeud>
  aretes: Arete[]
  lieux: Lieu[]
  departs: Depart[]
}

/** Ce qui, dans un brouillon, concerne le graphe. */
export interface Graphe {
  carte?: { largeur: number; hauteur: number }
  noeuds: Record<string, Noeud>
  aretes: AreteFichier[]
  lieux?: Lieu[]
  departs?: Depart[]
}

export class ErreurGraphe extends Error {}

const TOLERANCE_PAR_DEFAUT = 10
const PREFIXE_PORTE = 'porte-'
/** En deçà de cette distance (pixels) d'une extrémité d'allée, on réutilise l'extrémité au lieu de couper. */
const ACCROCHE_EXTREMITE = 2

export function versPlan(g: Graphe): Plan {
  return {
    carte: g.carte ?? { largeur: 0, hauteur: 0 },
    noeuds: new Map(Object.entries(g.noeuds ?? {})),
    aretes: (g.aretes ?? []).map(normaliserArete),
    lieux: [...(g.lieux ?? [])],
    departs: [...(g.departs ?? [])],
  }
}

export function depuisPlan(p: Plan): { noeuds: Record<string, Noeud>; aretes: AreteFichier[]; lieux: Lieu[]; departs: Depart[] } {
  return { noeuds: Object.fromEntries(p.noeuds), aretes: p.aretes.map(ecrireArete), lieux: p.lieux, departs: p.departs }
}

/** Applique les opérations dans l'ordre ; renvoie les lieux et départs dont la porte a été recalculée. */
export function appliquer(p: Plan, operations: Operation[]): string[] {
  if (!p.carte.largeur) throw new ErreurGraphe("Importez d'abord le plan du site.")
  const repares: string[] = []
  for (const op of operations) {
    switch (op.type) {
      case 'tracer': {
        const tol = op.tolerance == null ? TOLERANCE_PAR_DEFAUT : Math.max(0.5, Math.min(200, op.tolerance))
        tracer(p, op.points.map((xy) => dansLePlan(p, xy)), tol)
        break
      }
      case 'deplacer-noeud': {
        const [x, y] = dansLePlan(p, op.xy)
        if (op.tolerance == null) deplacerNoeud(p, op.noeud, x, y)
        else deplacerEtAccrocher(p, op.noeud, x, y, Math.max(0.5, Math.min(200, op.tolerance)))
        break
      }
      case 'relier-points': relierPointsSurAllees(p, op.noeuds); break
      case 'nommer-noeud': nommerNoeud(p, op.noeud, nomPropre(op.nom)); break
      case 'supprimer-noeud': repares.push(...supprimerNoeud(p, op.noeud)); break
      case 'supprimer-aretes': repares.push(...supprimerAllees(p, op.aretes)); break
      case 'fusionner-noeuds': fusionnerNoeuds(p, op.garde, op.absorbe); break
      case 'modifier-aretes': modifierAllees(p, op); break
      case 'restaurer-graphe': repares.push(...restaurer(p, op.graphe)); break
      case 'porte': choisirPorte(p, { ...op, xy: op.xy ? dansLePlan(p, op.xy) : undefined }); break
      default: throw new ErreurGraphe('Opération inconnue : ' + (op as { type: string }).type)
    }
  }
  return [...new Set(repares)]
}

function dansLePlan(p: Plan, xy: Point): Point {
  if (!Array.isArray(xy) || xy.length !== 2 || xy.some((v) => v == null)) throw new ErreurGraphe('Position : coordonnées [x, y] attendues.')
  const [x, y] = xy
  if (x < 0 || y < 0 || x > p.carte.largeur || y > p.carte.hauteur)
    throw new ErreurGraphe("Position hors du plan : cliquez à l'intérieur de l'image.")
  return [x, y]
}

function nomPropre(nom: string | undefined): string | undefined {
  if (nom == null || !nom.trim()) return undefined
  if (nom.length > 120) throw new ErreurGraphe('Le nom du point ne doit pas dépasser 120 caractères.')
  return nom.trim()
}

// --- Briques (Graphe.java) ----------------------------------------------------------------------

const touche = (e: Arete, n: string) => e.de === n || e.a === n
const relie = (e: Arete, u: string, v: string) => (e.de === u && e.a === v) || (e.de === v && e.a === u)
const autre = (e: Arete, n: string) => (e.de === n ? e.a : e.de)
const entre = (e: Arete, de: string, a: string): Arete => ({ ...e, de, a })
const memesAttributs = (e: Arete, f: Arete) =>
  e.escalier === f.escalier && e.accessibleFauteuil === f.accessibleFauteuil && e.sensUnique === f.sensUnique && e.libelle === f.libelle

const xy = (p: Plan, id: string): Point => p.noeuds.get(id)!.xy
const existe = (p: Plan, u: string, v: string) => p.aretes.some((x) => relie(x, u, v))
const estReference = (p: Plan, n: string) => p.lieux.some((l) => l.noeud === n) || p.departs.some((d) => d.noeud === n)
const aDesAllees = (p: Plan, n: string) => p.aretes.some((x) => touche(x, n))
const distance = (a: Point, x: number, y: number) => Math.hypot(a[0] - x, a[1] - y)

function creerNoeud(p: Plan, nom: string, x: number, y: number): string {
  let id = nom
  for (let i = 2; p.noeuds.has(id); i++) id = nom + '-' + i
  p.noeuds.set(id, { xy: [x, y] })
  return id
}

function creerNoeudTrace(p: Plan, x: number, y: number): string {
  let i = 1
  while (p.noeuds.has('n-' + i)) i++
  p.noeuds.set('n-' + i, { xy: [x, y] })
  return 'n-' + i
}

function couper(p: Plan, i: number, noeud: string) {
  const e = p.aretes[i]
  p.aretes.splice(i, 1, entre(e, e.de, noeud), entre(e, noeud, e.a))
}

function retirerSiOrphelin(p: Plan, n: string) {
  if (p.noeuds.has(n) && !estReference(p, n) && !aDesAllees(p, n)) p.noeuds.delete(n)
}

interface Projection { indice: number; x: number; y: number; distance: number }

function projeter(a: Point, b: Point, x: number, y: number, indice: number): Projection {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const l2 = dx * dx + dy * dy
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2))
  const px = a[0] + t * dx, py = a[1] + t * dy
  return { indice, x: px, y: py, distance: Math.hypot(px - x, py - y) }
}

function alleeLaPlusProche(p: Plan, x: number, y: number): Projection | null {
  let meilleure: Projection | null = null
  p.aretes.forEach((e, i) => {
    const pr = projeter(xy(p, e.de), xy(p, e.a), x, y, i)
    if (!meilleure || pr.distance < meilleure.distance) meilleure = pr
  })
  return meilleure
}

/** Arrondi comme Java (Math.round : moitié vers le haut). */
const arrondi = (v: number) => Math.floor(v + 0.5)

// --- Portes (Portes.java) -----------------------------------------------------------------------

export function rattacher(p: Plan, nomPorte: string, x: number, y: number): string {
  const proche = alleeLaPlusProche(p, x, y)
  if (!proche) return creerNoeud(p, nomPorte, x, y)
  return surAllee(p, proche, nomPorte)
}

function surAllee(p: Plan, proche: Projection, nom: string): string {
  const e = p.aretes[proche.indice]
  const px = arrondi(proche.x), py = arrondi(proche.y)
  if (distance(xy(p, e.de), px, py) < ACCROCHE_EXTREMITE) return e.de
  if (distance(xy(p, e.a), px, py) < ACCROCHE_EXTREMITE) return e.a
  const porte = creerNoeud(p, nom, px, py)
  couper(p, proche.indice, porte)
  return porte
}

/** Retire une porte créée par l'outil que plus rien n'utilise (nœud isolé, ou passage refusionné). */
export function liberer(p: Plan, noeud: string | undefined) {
  if (!noeud || !noeud.startsWith(PREFIXE_PORTE) || !p.noeuds.has(noeud) || estReference(p, noeud)) return
  const touchees = p.aretes.filter((e) => touche(e, noeud))
  if (touchees.length === 0) { p.noeuds.delete(noeud); return }
  if (touchees.length !== 2) return
  const [e1, e2] = touchees
  const autre1 = autre(e1, noeud), autre2 = autre(e2, noeud)
  if (autre1 === autre2 || !memesAttributs(e1, e2)) return
  const enChaine = e1.a === noeud && e2.de === noeud
  const enChaineInverse = e2.a === noeud && e1.de === noeud
  if (e1.sensUnique && !enChaine && !enChaineInverse) return
  const fusion = enChaineInverse ? entre(e1, autre2, autre1) : entre(e1, autre1, autre2)
  const place = p.aretes.indexOf(e1)
  p.aretes.splice(p.aretes.indexOf(e1), 1)
  p.aretes.splice(p.aretes.indexOf(e2), 1)
  if (!existe(p, autre1, autre2)) p.aretes.splice(Math.min(place, p.aretes.length), 0, fusion)
  p.noeuds.delete(noeud)
}

/** Rétablit un état du graphe ; une porte absente ou dont le nœud n'existe plus est rattachée automatiquement. */
function restaurer(p: Plan, g: EtatGraphe): string[] {
  if (!g || !g.noeuds || !g.aretes) throw new ErreurGraphe('État du graphe incomplet.')
  for (const [id, n] of Object.entries(g.noeuds))
    if (!n || !Array.isArray(n.xy) || n.xy.length !== 2 || n.xy.some((v) => v == null))
      throw new ErreurGraphe(`État du graphe : point « ${id} » sans position.`)
  const aretes = g.aretes.map(normaliserArete)
  if (aretes.some((a) => !(a.de in g.noeuds) || !(a.a in g.noeuds))) throw new ErreurGraphe('État du graphe : allée vers un point inconnu.')
  const avant = positions(p)
  p.noeuds = new Map(Object.entries(structuredClone(g.noeuds)))
  p.aretes = aretes
  const appliquerPorte = <T extends Lieu | Depart>(x: T, e: EtatPorte | undefined): T => {
    if (!e || !e.noeud || !p.noeuds.has(e.noeud)) return x
    const r = { ...sansPorte(x), noeud: e.noeud }
    return e.porteManuelle ? { ...r, porteManuelle: true } : r
  }
  p.lieux = p.lieux.map((l) => appliquerPorte(l, g.portes?.lieux?.[l.id]))
  p.departs = p.departs.map((d) => appliquerPorte(d, g.portes?.departs?.[d.id]))
  return reparer(p, avant)
}

/** Porte choisie à la main (marquée porteManuelle), ou retour au rattachement automatique. Voir Portes.choisir (Java). */
function choisirPorte(p: Plan, op: Extract<Operation, { type: 'porte' }>) {
  const lieu = op.cible === 'lieu'
  if (!lieu && op.cible !== 'depart') throw new ErreurGraphe('Porte : « lieu » ou « depart » attendu.')
  const liste: (Lieu | Depart)[] = lieu ? p.lieux : p.departs
  const i = liste.findIndex((x) => x.id === op.id)
  if (i < 0) throw new ErreurGraphe(`${lieu ? 'Lieu' : 'Départ'} inconnu : ${op.id}`)
  const ancien = liste[i].noeud
  let nouveau: string
  let manuelle: boolean
  if (op.auto) {
    const pos = liste[i].xy ?? (ancien && p.noeuds.has(ancien) ? xy(p, ancien) : undefined)
    if (!pos) throw new ErreurGraphe("Position inconnue : déplacez d'abord le marqueur.")
    // L'ancienne porte est libérée d'abord : la nouvelle peut reprendre son nom (porte-lieu-<id>)
    liste[i] = sansPorte(liste[i])
    liberer(p, ancien)
    nouveau = rattacher(p, PREFIXE_PORTE + op.cible + '-' + op.id, pos[0], pos[1])
    manuelle = false
  } else if (op.noeud != null) {
    if (!p.noeuds.has(op.noeud)) throw new ErreurGraphe('Point inconnu : ' + op.noeud)
    nouveau = op.noeud
    manuelle = true
  } else if (op.arete && op.xy) {
    const [u, v] = op.arete
    const k = p.aretes.findIndex((x) => relie(x, u, v))
    if (k < 0) throw new ErreurGraphe(`Allée inconnue : ${u} – ${v}`)
    const e = p.aretes[k]
    nouveau = surAllee(p, projeter(xy(p, e.de), xy(p, e.a), op.xy[0], op.xy[1], k), PREFIXE_PORTE + op.cible + '-' + op.id)
    manuelle = true
  } else {
    throw new ErreurGraphe('Porte : choisissez un point ou une allée.')
  }
  const { porteManuelle: _, ...reste } = liste[i]
  liste[i] = { ...reste, noeud: nouveau, ...(manuelle && { porteManuelle: true }) }
  if (ancien && ancien !== nouveau) liberer(p, ancien)
}

/** Lieux et départs dont la porte a disparu ou n'est plus reliée : rattachés automatiquement. */
function reparer(p: Plan, positionsAvant: Map<string, Point>): string[] {
  const repares: string[] = []
  const aReparer = (n: string | undefined) => !n || !p.noeuds.has(n) || (p.aretes.length > 0 && !aDesAllees(p, n))
  const traiter = <T extends Lieu | Depart>(liste: T[], prefixe: string) => {
    liste.forEach((x, i) => {
      if (!aReparer(x.noeud)) return
      const pos = x.xy ?? positionsAvant.get(x.noeud)
      if (!pos) return
      const ancien = x.noeud
      liste[i] = sansPorte(x)
      const n = rattacher(p, PREFIXE_PORTE + prefixe + x.id, pos[0], pos[1])
      liste[i] = { ...sansPorte(x), noeud: n }
      if (ancien && ancien !== n) retirerSiOrphelin(p, ancien)
      repares.push(x.nom)
    })
  }
  traiter(p.lieux, 'lieu-')
  traiter(p.departs, 'depart-')
  return repares
}

function sansPorte<T extends Lieu | Depart>(x: T): T {
  const r = { ...x, noeud: undefined as unknown as string }
  delete r.porteManuelle
  return r
}

// --- Dessin (Allees.java) -----------------------------------------------------------------------

function tracer(p: Plan, points: Point[], tolerance: number) {
  if (points.length < 2) throw new ErreurGraphe('Un tracé compte au moins deux points.')
  let precedent: string | null = null
  for (const [x, y] of points) {
    const n = accrocher(p, x, y, tolerance)
    if (precedent !== null && n !== precedent) relier(p, precedent, n, tolerance)
    precedent = n
  }
}

function deplacerNoeud(p: Plan, id: string, x: number, y: number) {
  const n = noeud(p, id)
  p.noeuds.set(id, { xy: [x, y], ...(n.nom !== undefined && { nom: n.nom }) })
}

/** Distance (pixels du plan) en deçà de laquelle un point est considéré posé sur une allée. */
export const SUR_ALLEE = 3

/** Déplace un point et l'accroche là où il est lâché : fusion avec un point proche, sinon découpe d'une allée proche. */
function deplacerEtAccrocher(p: Plan, id: string, x: number, y: number, tolerance: number) {
  deplacerNoeud(p, id, x, y)
  let autre: string | null = null
  let dmin = Number.MAX_VALUE
  for (const [k, n] of p.noeuds) {
    if (k === id) continue
    const d = distance(n.xy, x, y)
    if (d < dmin) { dmin = d; autre = k }
  }
  if (autre !== null && dmin <= tolerance) {
    fusionnerNoeuds(p, autre, id)
    return
  }
  const allee = alleeProcheSansToucher(p, id, x, y)
  if (allee && allee.distance <= tolerance) {
    deplacerNoeud(p, id, arrondi(allee.x), arrondi(allee.y))
    insererDans(p, allee.indice, id)
  }
}

/** Relie les points posés sur une allée (à moins de SUR_ALLEE px) sans en être une extrémité ; renvoie ces points. */
function relierPointsSurAllees(p: Plan, noeuds?: string[]): string[] {
  const relies: string[] = []
  for (const id of [...p.noeuds.keys()]) {
    if (noeuds && !noeuds.includes(id)) continue
    const [x, y] = xy(p, id)
    const allee = alleeProcheSansToucher(p, id, x, y)
    if (!allee || allee.distance > SUR_ALLEE) continue
    insererDans(p, allee.indice, id)
    relies.push(id)
  }
  return relies
}

/** Points posés sur une allée sans y être reliés : point -> allée (contrôle avant publication). */
export function pointsSurAllees(g: Graphe): Map<string, Arete> {
  const p = versPlan(g)
  const r = new Map<string, Arete>()
  for (const [id, n] of p.noeuds) {
    const allee = alleeProcheSansToucher(p, id, n.xy[0], n.xy[1])
    if (allee && allee.distance <= SUR_ALLEE) r.set(id, p.aretes[allee.indice])
  }
  return r
}

function alleeProcheSansToucher(p: Plan, id: string, x: number, y: number): Projection | null {
  let meilleure: Projection | null = null
  p.aretes.forEach((e, i) => {
    if (touche(e, id)) return
    const pr = projeter(xy(p, e.de), xy(p, e.a), x, y, i)
    // Projection sur une extrémité : le point est près d'un autre point, pas « sur » l'allée
    if (distance(xy(p, e.de), pr.x, pr.y) < ACCROCHE_EXTREMITE || distance(xy(p, e.a), pr.x, pr.y) < ACCROCHE_EXTREMITE) return
    if (!meilleure || pr.distance < meilleure.distance) meilleure = pr
  })
  return meilleure
}

/** Coupe l'allée i avec un point existant : de–a devient de–noeud puis noeud–a (sans créer de doublon). */
function insererDans(p: Plan, i: number, id: string) {
  const e = p.aretes[i]
  p.aretes.splice(i, 1)
  let k = i
  if (!existe(p, e.de, id)) p.aretes.splice(k++, 0, entre(e, e.de, id))
  if (!existe(p, id, e.a)) p.aretes.splice(k, 0, entre(e, id, e.a))
}

function nommerNoeud(p: Plan, id: string, nom: string | undefined) {
  const n = noeud(p, id)
  p.noeuds.set(id, { xy: n.xy, ...(nom !== undefined && { nom }) })
}

function positions(p: Plan): Map<string, Point> {
  return new Map([...p.noeuds].map(([id, n]) => [id, n.xy]))
}

function supprimerNoeud(p: Plan, id: string): string[] {
  noeud(p, id)
  const avant = positions(p)
  const voisins = p.aretes.filter((x) => touche(x, id)).map((x) => autre(x, id))
  p.aretes = p.aretes.filter((x) => !touche(x, id))
  p.noeuds.delete(id)
  const repares = reparer(p, avant)
  voisins.forEach((v) => retirerSiOrphelin(p, v))
  return repares
}

function supprimerAllees(p: Plan, aretes: [string, string][]): string[] {
  if (!aretes || aretes.length === 0) throw new ErreurGraphe('Aucune allée à supprimer.')
  const avant = positions(p)
  const extremites: string[] = []
  for (const [u, v] of aretes) {
    const reste = p.aretes.filter((x) => !relie(x, u, v))
    if (reste.length === p.aretes.length) throw new ErreurGraphe(`Allée inconnue : ${u} – ${v}`)
    p.aretes = reste
    extremites.push(u, v)
  }
  const repares = reparer(p, avant)
  extremites.forEach((n) => retirerSiOrphelin(p, n))
  return repares
}

function fusionnerNoeuds(p: Plan, garde: string, absorbe: string) {
  const g = noeud(p, garde)
  const a = noeud(p, absorbe)
  if (garde === absorbe) throw new ErreurGraphe('Choisissez deux points différents.')
  const resultat: Arete[] = []
  for (const x of p.aretes) {
    const y = entre(x, x.de === absorbe ? garde : x.de, x.a === absorbe ? garde : x.a)
    if (y.de === y.a) continue
    if (resultat.some((r) => relie(r, y.de, y.a))) continue
    resultat.push(y)
  }
  p.aretes = resultat
  p.lieux = p.lieux.map((l) => (l.noeud === absorbe ? { ...l, noeud: garde } : l))
  p.departs = p.departs.map((d) => (d.noeud === absorbe ? { ...d, noeud: garde } : d))
  p.noeuds.delete(absorbe)
  if (g.nom === undefined && a.nom !== undefined) p.noeuds.set(garde, { xy: g.xy, nom: a.nom })
}

function modifierAllees(p: Plan, op: Extract<Operation, { type: 'modifier-aretes' }>) {
  if (!op.aretes || op.aretes.length === 0) throw new ErreurGraphe('Aucune allée sélectionnée.')
  if (op.libelle != null && op.libelle.trim().length > 120) throw new ErreurGraphe('Le libellé ne doit pas dépasser 120 caractères.')
  for (const [u, v] of op.aretes) {
    const i = p.aretes.findIndex((x) => relie(x, u, v))
    if (i < 0) throw new ErreurGraphe(`Allée inconnue : ${u} – ${v}`)
    const x = p.aretes[i]
    const escalier = op.escalier ?? x.escalier
    // Retirer l'escalier rend l'allée accessible, sauf indication contraire
    const fauteuil = op.accessibleFauteuil ?? ((x.escalier && !escalier) || x.accessibleFauteuil)
    p.aretes[i] = normaliserArete({
      de: op.inverser ? x.a : x.de, a: op.inverser ? x.de : x.a, escalier, accessibleFauteuil: fauteuil,
      sensUnique: op.sensUnique ?? x.sensUnique, libelle: op.libelle != null ? op.libelle.trim() : x.libelle,
    })
  }
}

export function accrocher(p: Plan, x: number, y: number, tolerance: number): string {
  let procheNoeud: string | null = null
  let dmin = Number.MAX_VALUE
  for (const [id, n] of p.noeuds) {
    const d = distance(n.xy, x, y)
    if (d < dmin) { dmin = d; procheNoeud = id }
  }
  if (procheNoeud !== null && dmin <= tolerance) return procheNoeud

  const allee = alleeLaPlusProche(p, x, y)
  if (allee && allee.distance <= tolerance) {
    const e = p.aretes[allee.indice]
    const px = arrondi(allee.x), py = arrondi(allee.y)
    for (const bout of [e.de, e.a]) if (distance(xy(p, bout), px, py) < ACCROCHE_EXTREMITE) return bout
    const n = creerNoeudTrace(p, px, py)
    couper(p, allee.indice, n)
    return n
  }
  return creerNoeudTrace(p, x, y)
}

function relier(p: Plan, u: string, v: string, tolerance: number) {
  const pu = xy(p, u), pv = xy(p, v)
  const croisements: { arete: Arete; t: number; x: number; y: number }[] = []
  for (const e of p.aretes) {
    if (touche(e, u) || touche(e, v)) continue
    const c = intersection(pu, pv, xy(p, e.de), xy(p, e.a))
    if (c) croisements.push({ arete: e, t: c[0], x: arrondi(c[1]), y: arrondi(c[2]) })
  }
  croisements.sort((a, b) => a.t - b.t)

  const chemin = [u]
  for (const c of croisements) {
    const i = p.aretes.indexOf(c.arete)
    if (i < 0) continue
    let n: string | null = null
    for (const bout of [c.arete.de, c.arete.a])
      if (n === null && distance(xy(p, bout), c.x, c.y) <= tolerance) n = bout
    if (n === null) {
      n = creerNoeudTrace(p, c.x, c.y)
      couper(p, i, n)
    }
    if (n !== chemin.at(-1)) chemin.push(n)
  }
  if (v !== chemin.at(-1)) chemin.push(v)

  for (let k = 1; k < chemin.length; k++) {
    const x = chemin[k - 1], y = chemin[k]
    if (x !== y && !existe(p, x, y)) p.aretes.push({ de: x, a: y, escalier: false, accessibleFauteuil: true, sensUnique: false })
  }
}

/** Point où [p1, p2] croise [p3, p4] strictement à l'intérieur des deux : [t, x, y], ou null. */
export function intersection(p1: Point, p2: Point, p3: Point, p4: Point): [number, number, number] | null {
  const rx = p2[0] - p1[0], ry = p2[1] - p1[1]
  const sx = p4[0] - p3[0], sy = p4[1] - p3[1]
  const d = rx * sy - ry * sx
  if (Math.abs(d) < 1e-9) return null
  const qx = p3[0] - p1[0], qy = p3[1] - p1[1]
  const t = (qx * sy - qy * sx) / d
  const s = (qx * ry - qy * rx) / d
  const e = 1e-6
  if (t <= e || t >= 1 - e || s <= e || s >= 1 - e) return null
  return [t, p1[0] + t * rx, p1[1] + t * ry]
}

function noeud(p: Plan, id: string): Noeud {
  const n = id == null ? undefined : p.noeuds.get(id)
  if (!n) throw new ErreurGraphe('Point inconnu : ' + id)
  return n
}
