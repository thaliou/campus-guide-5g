import { request } from '@playwright/test'

// Compte et nettoyage des tests de bout en bout. Les sites de test commencent tous par « e2e- » pour qu'on les
// reconnaisse ; le compte ADMIN des tests (créé par preparation.ts, mot de passe aléatoire) par « e2e-admin- ».

export const URL_BASE = process.env.E2E_URL ?? 'http://localhost:8088'
export const PREFIXE_COMPTE_TEST = 'e2e-admin-'

/** Le compte ADMIN temporaire de cette exécution (jamais le vrai compte admin : il n'apparaît pas dans les traces). */
export function compteTest() {
  const identifiant = process.env.E2E_COMPTE_IDENTIFIANT
  const motDePasse = process.env.E2E_COMPTE_MOT_DE_PASSE
  if (!identifiant || !motDePasse) throw new Error('Compte de test absent : les tests se lancent avec « npm run test:e2e » (globalSetup).')
  return { identifiant, motDePasse }
}

/** Supprime les sites (préfixe e2e- obligatoire, par sécurité) et les comptes donnés. Les absents sont ignorés. */
export async function nettoyer({ sites = [], comptes = [] }: { sites?: string[]; comptes?: string[] }) {
  const api = await request.newContext({ baseURL: URL_BASE })
  try {
    const { identifiant, motDePasse } = compteTest()
    const connexion = await api.post('/api/admin/connexion', { data: { identifiant, motDePasse } })
    if (!connexion.ok()) throw new Error(`Nettoyage impossible : connexion refusée (${connexion.status()})`)
    const headers = { Authorization: 'Bearer ' + (await connexion.json()).jeton }
    for (const site of sites) {
      if (!site.startsWith('e2e-')) throw new Error(`Refus de supprimer « ${site} » : seuls les sites e2e-… sont des sites de test.`)
      const r = await api.delete(`/api/admin/sites/${encodeURIComponent(site)}`, { headers })
      if (!r.ok() && r.status() !== 404) throw new Error(`Suppression du site ${site} : erreur ${r.status()}`)
    }
    if (comptes.length) {
      const tous: { id: number; identifiant: string }[] = await (await api.get('/api/admin/utilisateurs', { headers })).json()
      for (const c of tous.filter((u) => comptes.includes(u.identifiant)))
        await api.delete(`/api/admin/utilisateurs/${c.id}`, { headers })
    }
  } finally {
    await api.dispose()
  }
}
