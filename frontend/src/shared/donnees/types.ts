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
  /** Porte choisie à la main dans l'outil d'administration : jamais recalculée automatiquement. */
  porteManuelle?: boolean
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
  /** Porte choisie à la main dans l'outil d'administration : jamais recalculée automatiquement. */
  porteManuelle?: boolean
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

/**
 * Une allée dans campus.json : [a, b] (allée simple, dans les deux sens), ou un objet avec ses attributs
 * (champs facultatifs). Une allée sans attribut s'écrit toujours [a, b].
 */
export type AreteFichier = [string, string] | AreteObjet

export interface AreteObjet {
  de: string
  a: string
  /** Marches : jamais accessible en fauteuil. */
  escalier?: boolean
  /** Praticable en fauteuil roulant ou avec une poussette (vrai par défaut, faux si escalier). */
  accessibleFauteuil?: boolean
  /** Ne se parcourt que de « de » vers « a ». */
  sensUnique?: boolean
  libelle?: string
}

/** Une allée, attributs explicites (forme de travail, voir normaliserArete). */
export interface Arete {
  de: string
  a: string
  escalier: boolean
  accessibleFauteuil: boolean
  sensUnique: boolean
  libelle?: string
}

/** Le fichier campus.json complet : un site entier, graphe des allées compris. */
export interface CampusDocument extends CampusApercu {
  noeuds: Record<string, Noeud>
  aretes: AreteFichier[]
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
