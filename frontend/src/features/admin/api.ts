// Appels à /api/admin/** avec le jeton de connexion. Les erreurs arrivent au format problem+json :
// leur « detail » est rédigé pour être affiché tel quel au gestionnaire.
import type { CampusDocument, Point } from '../../shared/donnees/types'
import type { Operation } from './graphe/moteur'

export type Role = 'ADMIN' | 'EDITEUR'

export interface Compte {
  id: number
  identifiant: string
  nom: string
  role: Role
  sites: string[]
}

export interface SiteAdmin {
  id: string
  nom: string
  /** Numéro de la version vue par les visiteurs ; null si le site n'a jamais été publié. */
  versionPubliee: number | null
  publieLe: string | null
  /** Le brouillon contient des modifications pas encore publiées. */
  aPublier: boolean
  modifieLe: string
  modifiePar: string | null
}

/** Brouillon d'un site : un campus.json en cours d'édition (carte absente tant qu'aucun plan n'est importé). */
export type DocumentBrouillon = Omit<CampusDocument, 'carte'> & {
  carte?: Omit<CampusDocument['carte'], 'metresParPixel'> & { metresParPixel?: number }
}

export interface Brouillon {
  siteId: string
  revision: number
  document: DocumentBrouillon
  modifieLe: string
  modifiePar: string | null
}

export interface Version {
  numero: number
  commentaire: string | null
  publieLe: string
  publiePar: string | null
}

export interface EtatPublication {
  aPublier: boolean
  /** Ce qui empêche de publier, en clair. Vide = publiable. */
  problemes: string[]
  /** À vérifier, sans empêcher de publier (ex. lieu inaccessible sans escaliers). */
  avertissements: string[]
  /** Points posés sur une allée sans y être reliés (bouton « Relier »). */
  pointsARelier: string[]
  versions: Version[]
}

export interface Utilisateur {
  id: number
  identifiant: string
  nom: string
  role: Role
  actif: boolean
  sites: string[]
  creeLe: string
}

export interface LigneJournal {
  quand: string
  utilisateur: string | null
  siteId: string | null
  action: string
  detail: string | null
}

export interface SaisieLieu {
  nom: string
  categorie?: string
  description?: string
  horaires?: string
  photo?: string
  xy?: Point
}

/** Le brouillon après un lot de modifications du graphe, et les lieux et départs dont la porte a été recalculée. */
export interface ResultatAllees {
  brouillon: Brouillon
  portesRecalculees: string[]
}

/** Erreur renvoyée par l'API, avec la liste des problèmes quand il y en a (publication refusée). */
export class ErreurApi extends Error {
  readonly statut: number
  readonly problemes: string[]
  constructor(statut: number, message: string, problemes: string[] = []) {
    super(message)
    this.statut = statut
    this.problemes = problemes
  }
}

// Le jeton vit dans sessionStorage : il disparaît à la fermeture de l'onglet.
const CLE_JETON = 'campus-admin-jeton'

export function jetonEnregistre(): string | null {
  try { return sessionStorage.getItem(CLE_JETON) } catch { return null }
}

export function enregistrerJeton(jeton: string | null) {
  try {
    if (jeton) sessionStorage.setItem(CLE_JETON, jeton)
    else sessionStorage.removeItem(CLE_JETON)
  } catch { /* stockage indisponible : la session ne survivra pas à un rechargement */ }
}

/** Appelé sur une réponse 401 : la session a expiré ou le compte a été désactivé. */
let surSessionExpiree: () => void = () => {}
export function quandSessionExpire(f: () => void) { surSessionExpiree = f }

async function appel<T>(methode: string, url: string, corps?: unknown): Promise<T> {
  const entetes: Record<string, string> = { Accept: 'application/json' }
  const jeton = jetonEnregistre()
  if (jeton) entetes.Authorization = 'Bearer ' + jeton
  let body: BodyInit | undefined
  if (corps instanceof FormData) body = corps
  else if (corps !== undefined) {
    entetes['Content-Type'] = 'application/json'
    body = JSON.stringify(corps)
  }

  let r: Response
  try {
    r = await fetch(url, { method: methode, headers: entetes, body })
  } catch {
    throw new ErreurApi(0, 'Le serveur ne répond pas. Vérifiez la connexion au réseau.')
  }
  if (r.status === 401 && !url.endsWith('/connexion')) {
    enregistrerJeton(null)
    surSessionExpiree()
  }
  if (!r.ok) {
    const pb = await r.json().catch(() => null)
    const message = pb?.detail
      ?? (r.status === 403 ? "Vous n'avez pas les droits pour cette action."
        : r.status === 404 ? 'Élément introuvable.'
        : `Erreur ${r.status}.`)
    throw new ErreurApi(r.status, message, pb?.problemes ?? [])
  }
  if (r.status === 204) return undefined as T
  return r.json()
}

const q = encodeURIComponent
const b = (site: string) => `api/admin/sites/${q(site)}`

export const api = {
  connexion: (identifiant: string, motDePasse: string) =>
    appel<{ jeton: string; expireLe: string; compte: Compte }>('POST', 'api/admin/connexion', { identifiant, motDePasse }),
  moi: () => appel<Compte>('GET', 'api/admin/moi'),

  sites: () => appel<SiteAdmin[]>('GET', 'api/admin/sites'),
  creerSite: (id: string, nom: string) => appel<Brouillon>('POST', 'api/admin/sites', { id, nom }),
  supprimerSite: (id: string) => appel<void>('DELETE', `api/admin/sites/${q(id)}`),
  importerSite: (id: string, doc: unknown) => appel<Brouillon>('POST', `api/admin/sites/import?id=${q(id)}`, doc),

  brouillon: (s: string) => appel<Brouillon>('GET', `${b(s)}/brouillon`),
  importerBrouillon: (s: string, r: number, doc: unknown) => appel<Brouillon>('PUT', `${b(s)}/brouillon?revision=${r}`, doc),
  infos: (s: string, r: number, infos: { nom: string; titreAccueil?: string; sousTitre?: string; photo?: string }) =>
    appel<Brouillon>('PUT', `${b(s)}/brouillon/infos?revision=${r}`, infos),
  plan: (s: string, r: number, image: string, largeur: number, hauteur: number) =>
    appel<Brouillon>('PUT', `${b(s)}/brouillon/plan?revision=${r}`, { image, largeur, hauteur }),
  echelle: (s: string, r: number, a: Point, bb: Point, metres: number) =>
    appel<Brouillon>('PUT', `${b(s)}/brouillon/echelle?revision=${r}`, { a, b: bb, metres }),
  ajouterLieu: (s: string, r: number, l: SaisieLieu) => appel<Brouillon>('POST', `${b(s)}/brouillon/lieux?revision=${r}`, l),
  modifierLieu: (s: string, r: number, id: string, l: SaisieLieu) =>
    appel<Brouillon>('PUT', `${b(s)}/brouillon/lieux/${q(id)}?revision=${r}`, l),
  supprimerLieu: (s: string, r: number, id: string) => appel<Brouillon>('DELETE', `${b(s)}/brouillon/lieux/${q(id)}?revision=${r}`),
  ajouterDepart: (s: string, r: number, nom: string, xy: Point) =>
    appel<Brouillon>('POST', `${b(s)}/brouillon/departs?revision=${r}`, { nom, xy }),
  modifierDepart: (s: string, r: number, id: string, nom: string, xy?: Point) =>
    appel<Brouillon>('PUT', `${b(s)}/brouillon/departs/${q(id)}?revision=${r}`, { nom, xy }),
  supprimerDepart: (s: string, r: number, id: string) => appel<Brouillon>('DELETE', `${b(s)}/brouillon/departs/${q(id)}?revision=${r}`),
  /** Modifications du graphe des allées, appliquées ensemble (tout ou rien). */
  allees: (s: string, r: number, operations: Operation[]) =>
    appel<ResultatAllees>('POST', `${b(s)}/brouillon/allees?revision=${r}`, { operations }),
  televerser: (s: string, fichier: File) => {
    const f = new FormData()
    f.append('fichier', fichier)
    return appel<{ chemin: string }>('POST', `${b(s)}/fichiers`, f)
  },
  exportBrouillon: (s: string) => appel<unknown>('GET', `${b(s)}/brouillon/export`),

  etatPublication: (s: string) => appel<EtatPublication>('GET', `${b(s)}/versions`),
  publier: (s: string, r: number, commentaire: string) => appel<Version>('POST', `${b(s)}/publier?revision=${r}`, { commentaire }),
  restaurer: (s: string, numero: number) => appel<Version>('POST', `${b(s)}/versions/${numero}/restaurer`),

  utilisateurs: () => appel<Utilisateur[]>('GET', 'api/admin/utilisateurs'),
  creerUtilisateur: (u: Partial<Utilisateur> & { motDePasse: string }) => appel<Utilisateur>('POST', 'api/admin/utilisateurs', u),
  modifierUtilisateur: (id: number, u: Partial<Utilisateur> & { motDePasse?: string }) =>
    appel<Utilisateur>('PUT', `api/admin/utilisateurs/${id}`, u),
  supprimerUtilisateur: (id: number) => appel<void>('DELETE', `api/admin/utilisateurs/${id}`),

  journal: (site?: string) => appel<LigneJournal[]>('GET', 'api/admin/journal' + (site ? `?site=${q(site)}` : '')),
}
