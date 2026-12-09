import { createContext, use } from 'react'
import type { CampusApercu, Depart, SiteResume } from './types'

export interface ValeurSite {
  /** Tous les sites disponibles (un seul en version statique). */
  sites: SiteResume[]
  /** Le site affiché : un campus entier (EPT, UAM…). */
  site: SiteResume
  /** Son contenu au format campus.json : école, plan, départs, lieux. */
  campus: CampusApercu
  /** Point de départ courant (QR code ?depart=…), ou undefined s'il est absent ou inconnu dans ce site. */
  depart: Depart | undefined
  choisirDepart(id: string): void
  choisirSite(id: string): void
}

export const ContexteSite = createContext<ValeurSite | null>(null)

/** Le site chargé par <SiteProvider>, et le point de départ courant. */
export function useSite(): ValeurSite {
  const v = use(ContexteSite)
  if (!v) throw new Error('useSite doit être utilisé sous <SiteProvider>')
  return v
}
