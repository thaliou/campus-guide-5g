import type { SourceDonnees } from './source'
import type { CampusDocument } from './types'
import { calculerItineraire, plusCourtChemin, verifierCampus } from './itineraire'

// Version hors ligne : un seul site (VITE_SITE), dont le campus.json est lu une fois.
const SITE = import.meta.env.VITE_SITE || 'ept'
let campus: Promise<CampusDocument> | null = null

function charger(siteId: string): Promise<CampusDocument> {
  if (siteId !== SITE) return Promise.reject(new Error(`site « ${siteId} » absent de cette version hors ligne (site : ${SITE}).`))
  campus ??= fetch('data/campus.json')
    .then((r) => {
      if (!r.ok) throw new Error(`fichier data/campus.json introuvable (erreur HTTP ${r.status}).`)
      return r.json().catch(() => {
        throw new Error("data/campus.json n'est pas un JSON valide (virgule en trop ou manquante, guillemets…).")
      })
    })
    .then((d: CampusDocument) => {
      const pb = verifierCampus(d)
      if (pb.length) throw new Error('data/campus.json contient des erreurs : ' + pb.join(' ; ') + '.')
      return d
    })
  return campus
}

export const sourceStatique: SourceDonnees = {
  sites: async () => [{ id: SITE, nom: (await charger(SITE)).ecole?.nom || SITE.toUpperCase() }],
  site: charger,
  siteComplet: charger,
  itineraire: async (s, d, l, o) => calculerItineraire(await charger(s), d, l, o),
  trajetsImpossibles: async (s) => {
    const c = await charger(s)
    return c.departs.flatMap((dep) =>
      c.lieux.filter((l) => !plusCourtChemin(c, dep.noeud, l.noeud)).map((l) => `${dep.nom} → ${l.nom}`),
    )
  },
}
