import { request } from '@playwright/test'

// Nettoyage après les tests de bout en bout (afterAll : même en cas d'échec). Les sites de test commencent tous par
// « e2e- » pour qu'on les reconnaisse ; les comptes de test, par « editeur- » suivi du suffixe de l'exécution.

export const URL_BASE = process.env.E2E_URL ?? 'http://localhost:8088'
export const ADMIN = process.env.E2E_ADMIN_IDENTIFIANT ?? process.env.CAMPUS_ADMIN_IDENTIFIANT ?? 'admin'
export const MOT_DE_PASSE = process.env.E2E_ADMIN_MOT_DE_PASSE ?? process.env.CAMPUS_ADMIN_MOT_DE_PASSE ?? ''

/** Supprime les sites (préfixe e2e- obligatoire, par sécurité) et les comptes donnés. Les absents sont ignorés. */
export async function nettoyer({ sites = [], comptes = [] }: { sites?: string[]; comptes?: string[] }) {
  const api = await request.newContext({ baseURL: URL_BASE })
  try {
    const connexion = await api.post('/api/admin/connexion', { data: { identifiant: ADMIN, motDePasse: MOT_DE_PASSE } })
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
