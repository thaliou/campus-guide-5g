import type { CampusApercu } from './types'

/**
 * Les images d'un site sont rangées dans public/sites/<site>/ : sites/uam/img/plan_uam.svg.
 * campus.json garde des chemins relatifs à son propre dossier (img/plan_uam.svg), comme dans le dossier fourni
 * pour chaque campus : on les préfixe ici, une fois pour toutes, au chargement.
 * Les images téléversées dans l'outil d'administration (fichiers/<empreinte>.png) sont servies par campus-service.
 */
export function cheminRessource(siteId: string, chemin: string | undefined): string | undefined {
  if (!chemin || /^(https?:|data:|\/)/.test(chemin)) return chemin
  if (chemin.startsWith('fichiers/')) return `api/sites/${encodeURIComponent(siteId)}/${chemin}`
  return `sites/${encodeURIComponent(siteId)}/${chemin}`
}

export function cheminsDuSite<T extends CampusApercu>(siteId: string, d: T): T {
  const r = (c?: string) => cheminRessource(siteId, c)
  return {
    ...d,
    ecole: d.ecole && { ...d.ecole, photo: r(d.ecole.photo) },
    carte: { ...d.carte, image: r(d.carte.image)! },
    lieux: d.lieux.map((l) => ({ ...l, photo: r(l.photo) })),
  }
}
