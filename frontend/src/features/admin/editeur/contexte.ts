import { createContext, use } from 'react'
import type { Point } from '../../../shared/donnees/types'
import type { Brouillon, DocumentBrouillon } from '../api'
import type { Operation } from '../graphe/moteur'
import type { EtatEnregistrement } from './useGrapheLocal'

/** Ce que fait un clic sur la carte. */
export type Mode =
  | { type: 'aucun' }
  | { type: 'placer-lieu' }
  | { type: 'placer-depart' }
  | { type: 'echelle'; points: Point[] }
  | { type: 'tracer' }
  /** Fusion de deux points : d'abord le point gardé, puis le point absorbé. */
  | { type: 'fusionner'; garde?: string; absorbe?: string }
  /** Choix à la main de la porte d'un lieu ou d'un départ : clic sur un point ou une allée. */
  | { type: 'choisir-porte'; cible: 'lieu' | 'depart'; id: string }

export type Selection =
  | { type: 'lieu' | 'depart'; id: string }
  | { type: 'noeud'; id: string }
  /** Une ou plusieurs allées (Maj+clic pour en ajouter), modifiées ensemble. */
  | { type: 'aretes'; liste: [string, string][] }
  | null

/** Lieu ou départ en cours de création : position choisie, fiche pas encore enregistrée. */
export type Nouveau = { type: 'lieu' | 'depart'; xy: Point } | null

export type Onglet = 'plan' | 'allees' | 'lieux' | 'departs' | 'infos' | 'publier'

export interface ValeurEditeur {
  siteId: string
  brouillon: Brouillon
  doc: DocumentBrouillon
  /** Envoie une modification (avec la révision courante) ; met à jour le brouillon si elle réussit. */
  executer(f: (revision: number) => Promise<Brouillon>, succes?: string): Promise<boolean>
  /** Affiche un message d'information (après coup, ex. portes recalculées). */
  annoncer(texte: string): void
  /** Modifie le graphe : tout de suite à l'écran, enregistré avec le prochain lot. Faux si la modification est impossible. */
  modifierGraphe(ops: Operation[], succes: string): boolean
  annuler(): void
  retablir(): void
  peutAnnuler: boolean
  peutRetablir: boolean
  enregistrement: EtatEnregistrement
  /** Relit le brouillon du serveur (abandonne ce qui n'est pas enregistré). */
  recharger(): void
  mode: Mode
  setMode(m: Mode): void
  selection: Selection
  selectionner(s: Selection): void
  nouveau: Nouveau
  setNouveau(n: Nouveau): void
  onglet: Onglet
  setOnglet(o: Onglet): void
}

export const ContexteEditeur = createContext<ValeurEditeur | null>(null)

export function useEditeur(): ValeurEditeur {
  const v = use(ContexteEditeur)
  if (!v) throw new Error('useEditeur doit être utilisé dans l\'éditeur de site')
  return v
}

/** Position affichée d'un lieu ou d'un départ : son marqueur s'il a été posé dans l'outil, sinon son nœud. */
export function position(doc: DocumentBrouillon, x: { xy?: Point; noeud: string }): Point | undefined {
  return x.xy ?? doc.noeuds[x.noeud]?.xy
}
