// Types du format campus.json (identiques côté campus-service) et des réponses de l'API.
// Un site = un campus entier (EPT, UAM…) ; un lieu = une destination à l'intérieur d'un site.

export interface SiteResume {
  /** Identifiant dans les adresses et les QR codes (?site=uam). */
  id: string
  nom: string
}

export interface Ecole {
  nom?: string
  titreAccueil?: string
  sousTitre?: string
  photo?: string
}

/** Le plan est une image : coordonnées en pixels, origine en haut à gauche. */
export interface Carte {
  image: string
  largeur: number
  hauteur: number
  metresParPixel: number
  vitesseMarcheKmh?: number
  /** Attribution du fond de plan (ex. OpenStreetMap, licence ODbL) : affichée sur la carte. */
  source?: string
}

export interface Depart {
  id: string
  nom: string
  noeud: string
  /** Position du marqueur posé dans l'outil d'administration ; sinon, celle du nœud. */
  xy?: Point
}

export interface Lieu {
  id: string
  nom: string
  categorie?: string
  noeud: string
  photo?: string
  description?: string
  /** Texte libre, ex. « Lun–ven 8 h–18 h ». */
  horaires?: string
  /** Position du marqueur posé dans l'outil d'administration ; sinon, celle du nœud. */
  xy?: Point
}

/** Ce que l'interface affiche : sans le graphe des allées. */
export interface CampusApercu {
  ecole?: Ecole
  carte: Carte
  departs: Depart[]
  lieux: Lieu[]
}

export type Point = [x: number, y: number]

export interface Noeud {
  xy: Point
  nom?: string
}

/** Le fichier campus.json complet : un site entier, graphe des allées compris. */
export interface CampusDocument extends CampusApercu {
  noeuds: Record<string, Noeud>
  aretes: [string, string][]
}

export type TypeEtape = 'DEPART' | 'PASSAGE' | 'ARRIVEE' | 'DEJA_SUR_PLACE'

export interface Itineraire {
  depart: { id: string; nom: string }
  lieu: { id: string; nom: string }
  /** false : aucun chemin (graphe incomplet) ; points et étapes sont alors vides. */
  trouve: boolean
  points: Point[]
  distanceMetres: number
  dureeMinutes: number
  etapes: { type: TypeEtape; nom: string }[]
}
