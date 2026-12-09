import { createContext, use } from 'react'
import type { Point } from '../../../shared/donnees/types'
import type { Brouillon, DocumentBrouillon } from '../api'

/** Ce que fait un clic sur la carte. */
export type Mode =
  | { type: 'aucun' }
  | { type: 'placer-lieu' }
  | { type: 'placer-depart' }
  | { type: 'echelle'; points: Point[] }

export type Selection = { type: 'lieu' | 'depart'; id: string } | null

/** Lieu ou départ en cours de création : position choisie, fiche pas encore enregistrée. */
export type Nouveau = { type: 'lieu' | 'depart'; xy: Point } | null

export type Onglet = 'plan' | 'lieux' | 'departs' | 'infos' | 'publier'

export interface ValeurEditeur {
  siteId: string
  brouillon: Brouillon
  doc: DocumentBrouillon
  /** Envoie une modification (avec la révision courante) ; met à jour le brouillon si elle réussit. */
  executer(f: (revision: number) => Promise<Brouillon>, succes?: string): Promise<boolean>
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
