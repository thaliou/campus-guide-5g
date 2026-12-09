// Les deux formats d'allée de campus.json, comme côté serveur (CampusDocument.Arete).
import type { Arete, AreteFichier } from './types'

/** Lit une allée, ancien ou nouveau format. Une forme inconnue donne une allée sans extrémités. */
export function normaliserArete(x: AreteFichier): Arete {
  if (Array.isArray(x)) return { de: x[0], a: x[1], escalier: false, accessibleFauteuil: true, sensUnique: false }
  const escalier = x?.escalier === true
  const libelle = typeof x?.libelle === 'string' && x.libelle.trim() ? x.libelle : undefined
  return {
    de: x?.de, a: x?.a, escalier,
    accessibleFauteuil: escalier ? false : x?.accessibleFauteuil !== false,
    sensUnique: x?.sensUnique === true,
    ...(libelle !== undefined && { libelle }),
  }
}

export function sansAttribut(a: Arete): boolean {
  return !a.escalier && a.accessibleFauteuil && !a.sensUnique && a.libelle === undefined
}

/** Écrit une allée : [a, b] sans attribut (comme avant), sinon l'objet avec les seuls champs utiles. */
export function ecrireArete(a: Arete): AreteFichier {
  if (sansAttribut(a)) return [a.de, a.a]
  return {
    de: a.de, a: a.a,
    ...(a.escalier && { escalier: true }),
    ...(!a.accessibleFauteuil && !a.escalier && { accessibleFauteuil: false }),
    ...(a.sensUnique && { sensUnique: true }),
    ...(a.libelle !== undefined && { libelle: a.libelle }),
  }
}
