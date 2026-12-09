import type { SourceDonnees } from './source'

// Adresses relatives : l'application marche quel que soit le dossier où elle est servie.
// En développement, Vite renvoie /api vers la gateway (vite.config.ts) ; en production, nginx le fait.
async function lire<T>(url: string): Promise<T> {
  let r: Response
  try {
    r = await fetch(url, { headers: { Accept: 'application/json' } })
  } catch {
    throw new Error('le serveur ne répond pas. Vérifiez votre connexion au réseau du campus.')
  }
  if (!r.ok) {
    // Les services renvoient des erreurs au format problem+json : on affiche leur « detail »
    const pb = await r.json().catch(() => null)
    throw new Error(pb?.detail ?? `erreur HTTP ${r.status} sur ${url}`)
  }
  return r.json()
}

const q = encodeURIComponent

export const sourceApi: SourceDonnees = {
  sites: () => lire('api/sites'),
  site: (s) => lire(`api/sites/${q(s)}`),
  siteComplet: (s) => lire(`api/sites/${q(s)}/export`),
  itineraire: (s, d, l, o) =>
    lire(`api/navigation/sites/${q(s)}/itineraire?depart=${q(d)}&lieu=${q(l)}${o?.sansEscaliers ? '&sansEscaliers=true' : ''}`),
  trajetsImpossibles: (s) => lire(`api/navigation/sites/${q(s)}/controle`),
}
