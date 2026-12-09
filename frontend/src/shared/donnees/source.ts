import { cheminsDuSite } from './ressources'
import { sourceApi } from './sourceApi'
import { sourceStatique } from './sourceStatique'
import type { OptionsItineraire } from './itineraire'
import type { CampusApercu, CampusDocument, Itineraire, SiteResume } from './types'

/**
 * D'où viennent les données. Deux implémentations, la même interface :
 *  - « api »      : les microservices (campus-service, navigation-service) via la gateway ;
 *  - « statique » : un seul site, lu dans data/campus.json, itinéraire calculé dans le navigateur
 *                   (version hors ligne, servie par n'importe quel serveur web, par ex. sur le réseau 5G).
 * Choisie à la construction : VITE_SOURCE_DONNEES=api (défaut) ou statique.
 */
export interface SourceDonnees {
  sites(): Promise<SiteResume[]>
  site(siteId: string): Promise<CampusApercu>
  /** Le campus.json complet du site, graphe compris (mode édition). */
  siteComplet(siteId: string): Promise<CampusDocument>
  /** Plus court chemin (sens uniques respectés) ; options.sansEscaliers : trajet accessible (fauteuil, poussette). */
  itineraire(siteId: string, idDepart: string, idLieu: string, options?: OptionsItineraire): Promise<Itineraire>
  /** Trajets « départ → lieu » impossibles dans le site ; vide si son graphe est connexe. */
  trajetsImpossibles(siteId: string): Promise<string[]>
}

export const MODE_DONNEES = import.meta.env.VITE_SOURCE_DONNEES === 'statique' ? 'statique' : 'api'

const brute: SourceDonnees = MODE_DONNEES === 'statique' ? sourceStatique : sourceApi

/** La source choisie, avec les chemins d'images (img/…) rendus relatifs au dossier du site. */
export const source: SourceDonnees = {
  ...brute,
  site: async (id) => cheminsDuSite(id, await brute.site(id)),
  siteComplet: async (id) => cheminsDuSite(id, await brute.siteComplet(id)),
}
