import { request, type APIRequestContext } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { PREFIXE_COMPTE_TEST, URL_BASE } from './nettoyage.ts'

// Préparation des tests de bout en bout (globalSetup de Playwright), avant le premier test :
//  1. attendre que la plateforme soit prête (campus-service, navigation-service, connexion admin), 2 minutes au plus :
//     juste après « docker compose up --build », les services démarrent et la première connexion est lente ;
//  2. créer un compte ADMIN temporaire (mot de passe aléatoire) pour les tests.
// Les tests se connectent avec ce compte : le mot de passe du vrai compte admin n'apparaît donc jamais dans les traces
// ni dans les instantanés de Playwright (error-context.md). Le compte est supprimé à la fin (fonction renvoyée =
// globalTeardown), et ceux d'une exécution interrompue le sont au lancement suivant.

const DELAI_MAX_MS = 120_000
const PAUSE_MS = 2_000
const DELAI_REQUETE_MS = 15_000

class PlateformeIndisponible extends Error {}

async function attendre(nom: string, essai: () => Promise<string | null>, finAuPlusTard: number) {
  let derniere = 'pas de réponse'
  for (;;) {
    try {
      const probleme = await essai()
      if (probleme === null) return
      derniere = probleme
    } catch (e) {
      if (e instanceof PlateformeIndisponible) throw e
      derniere = (e as Error).message.split('\n')[0]
    }
    if (Date.now() + PAUSE_MS > finAuPlusTard)
      throw new PlateformeIndisponible(
        `La plateforme n'est pas prête après ${DELAI_MAX_MS / 1000} s : ${nom} ne répond pas (${derniere}).\n`
        + `Vérifiez qu'elle tourne (docker compose ps, docker compose logs ${nom.split(' ')[0]}) et qu'elle répond sur ${URL_BASE}.`)
    await new Promise((ok) => setTimeout(ok, PAUSE_MS))
  }
}

async function jeton(api: APIRequestContext, identifiant: string, motDePasse: string) {
  const r = await api.post('/api/admin/connexion', { data: { identifiant, motDePasse }, timeout: DELAI_REQUETE_MS })
  return { r, jeton: r.ok() ? (await r.json()).jeton as string : null }
}

export default async function preparer() {
  const identifiant = process.env.E2E_ADMIN_IDENTIFIANT ?? process.env.CAMPUS_ADMIN_IDENTIFIANT ?? 'admin'
  const motDePasse = process.env.E2E_ADMIN_MOT_DE_PASSE ?? process.env.CAMPUS_ADMIN_MOT_DE_PASSE ?? ''
  if (!motDePasse)
    throw new Error('Définissez E2E_ADMIN_MOT_DE_PASSE (ou CAMPUS_ADMIN_MOT_DE_PASSE, fichier .env) pour lancer les tests de bout en bout.')

  const api = await request.newContext({ baseURL: URL_BASE })
  const fin = Date.now() + DELAI_MAX_MS
  let admin = ''
  try {
    let site = 'ept'
    await attendre('campus-service (via la gateway : /api/sites)', async () => {
      const r = await api.get('/api/sites', { timeout: DELAI_REQUETE_MS })
      if (!r.ok()) return `HTTP ${r.status()}`
      const sites: { id: string }[] = await r.json()
      if (!sites.length) return 'aucun site importé'
      site = sites[0].id
      return null
    }, fin)
    await attendre('navigation-service (/api/navigation)', async () => {
      const r = await api.get(`/api/navigation/sites/${site}/controle`, { timeout: DELAI_REQUETE_MS })
      return r.ok() ? null : `HTTP ${r.status()}`
    }, fin)
    await attendre('campus-service (connexion admin)', async () => {
      const { r, jeton: j } = await jeton(api, identifiant, motDePasse)
      if (j) { admin = j; return null }
      // Identifiants refusés : inutile d'insister (chaque échec compte pour la limitation des connexions)
      if (r.status() === 401 || r.status() === 429 || r.status() === 400)
        throw new PlateformeIndisponible(`Connexion admin refusée (HTTP ${r.status()}) : vérifiez E2E_ADMIN_IDENTIFIANT / E2E_ADMIN_MOT_DE_PASSE `
          + `(ou CAMPUS_ADMIN_IDENTIFIANT / CAMPUS_ADMIN_MOT_DE_PASSE dans .env).`)
      return `HTTP ${r.status()}`
    }, fin)

    // Compte de test : ADMIN, mot de passe aléatoire ; ceux d'une exécution interrompue sont supprimés d'abord
    const entetes = { Authorization: 'Bearer ' + admin }
    const comptes: { id: number; identifiant: string }[] = await (await api.get('/api/admin/utilisateurs', { headers: entetes })).json()
    for (const c of comptes.filter((x) => x.identifiant.startsWith(PREFIXE_COMPTE_TEST)))
      await api.delete(`/api/admin/utilisateurs/${c.id}`, { headers: entetes })
    const compte = PREFIXE_COMPTE_TEST + Date.now().toString(36)
    const motDePasseTest = randomBytes(18).toString('base64url')
    const creation = await api.post('/api/admin/utilisateurs', {
      headers: entetes, data: { identifiant: compte, nom: 'Tests de bout en bout', motDePasse: motDePasseTest, role: 'ADMIN' },
    })
    if (!creation.ok()) throw new Error(`Création du compte de test impossible (HTTP ${creation.status()}) : ${await creation.text()}`)
    // Première connexion de ce compte ici, pas dans un test (le premier passage par le chiffrement est le plus lent)
    if (!(await jeton(api, compte, motDePasseTest)).jeton) throw new Error('Le compte de test ne parvient pas à se connecter.')
    process.env.E2E_COMPTE_IDENTIFIANT = compte
    process.env.E2E_COMPTE_MOT_DE_PASSE = motDePasseTest
  } finally {
    await api.dispose()
  }

  // Fin des tests (globalTeardown) : suppression du compte de test, avec le vrai compte admin
  return async () => {
    const fin = await request.newContext({ baseURL: URL_BASE })
    try {
      const j = (await jeton(fin, identifiant, motDePasse)).jeton
      if (!j) return
      const entetes = { Authorization: 'Bearer ' + j }
      const comptes: { id: number; identifiant: string }[] = await (await fin.get('/api/admin/utilisateurs', { headers: entetes })).json()
      for (const c of comptes.filter((x) => x.identifiant === process.env.E2E_COMPTE_IDENTIFIANT))
        await fin.delete(`/api/admin/utilisateurs/${c.id}`, { headers: entetes })
    } finally {
      await fin.dispose()
    }
  }
}
