import { expect, test, type Page } from '@playwright/test'
import { ADMIN, MOT_DE_PASSE, nettoyer, URL_BASE } from './nettoyage.ts'

// Phase 2 de l'outil d'administration (dessin des allées), de bout en bout, contre la plateforme lancée.
// Le site créé (e2e-…) est supprimé à la fin, même en cas d'échec ; l'UAM, modifiée puis restaurée par le dernier
// test, est remise dans sa version d'origine si ce test échoue en route.

const SITE = `e2e-allees-${Date.now().toString(36)}`
const PLAN = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="500"><rect width="600" height="500" fill="#e8efe0"/></svg>')

let jeton = ''
let uam: { versionAvant: number; aRestaurer: boolean } | null = null

async function api(page: Page, methode: 'GET' | 'POST', chemin: string) {
  const r = await page.request.fetch(URL_BASE + chemin, { method: methode, headers: { Authorization: 'Bearer ' + jeton } })
  expect(r.ok(), `${methode} ${chemin} : ${r.status()}`).toBeTruthy()
  return r.json()
}

async function connexion(page: Page) {
  await page.goto('/#/admin')
  await page.getByLabel('Identifiant').fill(ADMIN)
  await page.getByLabel('Mot de passe', { exact: true }).fill(MOT_DE_PASSE)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('heading', { name: 'Sites' })).toBeVisible()
  jeton = (await page.evaluate(() => sessionStorage.getItem('campus-admin-jeton')))!
}

/** Point du plan (pixels du plan) -> point de l'écran. */
async function ecran(page: Page, x: number, y: number, largeur = 600, hauteur = 500) {
  const r = (await page.locator('.plan-editeur img.leaflet-image-layer').boundingBox())!
  return [r.x + (x / largeur) * r.width, r.y + (y / hauteur) * r.height] as const
}

async function clic(page: Page, x: number, y: number) {
  const [a, b] = await ecran(page, x, y)
  await page.mouse.click(a, b)
  await page.waitForTimeout(120)
}

/** Trace une allée point par point, terminée par Entrée. */
async function tracer(page: Page, ...points: [number, number][]) {
  for (const [x, y] of points) await clic(page, x, y)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(150)
}

const allees = (page: Page) => page.locator('path.admin-allee')
const enregistre = (page: Page) => expect(page.locator('.admin-enregistrement')).toHaveText('✓ Enregistré', { timeout: 10_000 })

async function publier(page: Page, commentaire: string) {
  await page.getByRole('tab', { name: 'Publier' }).click()
  await page.getByLabel('Commentaire (facultatif)').fill(commentaire)
  await page.getByRole('button', { name: /^Publier la version/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Publier' }).click()
  await expect(page.getByText(/Version \d+ publiée/)).toBeVisible()
}

test.describe.configure({ mode: 'serial' })

test.beforeAll(() => {
  if (!MOT_DE_PASSE) throw new Error('Définissez E2E_ADMIN_MOT_DE_PASSE (ou CAMPUS_ADMIN_MOT_DE_PASSE) pour lancer les tests de bout en bout.')
})

test.afterAll(async ({ browser }) => {
  // L'UAM d'abord : si le dernier test a publié sa correction sans la restaurer, on revient à la version d'avant
  if (uam?.aRestaurer) {
    const page = await browser.newPage()
    await connexion(page)
    await api(page, 'POST', `/api/admin/sites/uam/versions/${uam.versionAvant}/restaurer`)
    await page.close()
  }
  await nettoyer({ sites: [SITE] })
})

test('site neuf : plan, échelle, 3 allées qui se croisent, 2 lieux, 1 départ, publication, itinéraire', async ({ page }) => {
  await connexion(page)
  await page.getByRole('button', { name: 'Nouveau site' }).click()
  await page.getByLabel('Nom affiché').fill('Allées E2E')
  await page.getByLabel(/^Identifiant/).fill(SITE)
  await page.getByRole('button', { name: 'Créer le site' }).click()

  // Plan et échelle (400 px du plan = 200 m)
  await page.locator('.editeur-onglet input[type=file]').setInputFiles({ name: 'plan.svg', mimeType: 'image/svg+xml', buffer: PLAN })
  await expect(page.getByText('Plan importé (600 × 500 px).')).toBeVisible()
  await page.getByRole('button', { name: "Régler l'échelle" }).click()
  await clic(page, 100, 480)
  await clic(page, 500, 480)
  await page.getByLabel('Distance réelle (mètres)').fill('200')
  await page.getByRole('button', { name: 'Valider' }).click()
  await expect(page.getByText('Échelle enregistrée.')).toBeVisible()

  // Trois allées qui se croisent : un U, une traverse qui le coupe, une allée qui ferme la boucle en haut
  await page.getByRole('tab', { name: /^Allées/ }).click()
  await page.getByRole('button', { name: '+ Tracer une allée' }).click()
  await tracer(page, [200, 50], [200, 450], [400, 450], [400, 50])
  await tracer(page, [80, 250], [520, 250])
  await tracer(page, [200, 50], [400, 50])
  await page.keyboard.press('Escape')
  await expect(allees(page)).toHaveCount(9)   // U (3) + traverse coupée en 3 + U coupé deux fois (+2) + haut (1)
  await enregistre(page)

  // Annuler / rétablir
  await page.keyboard.press('Control+z')
  await expect(allees(page)).toHaveCount(8)
  await page.keyboard.press('Control+y')
  await expect(allees(page)).toHaveCount(9)
  await enregistre(page)

  // Deux lieux et un départ (portes rattachées aux allées)
  await page.getByRole('tab', { name: /^Lieux/ }).click()
  for (const [nom, x, y] of [['Laboratoire', 520, 270], ['Cafétéria', 300, 470]] as const) {
    await page.getByRole('button', { name: '+ Placer un lieu' }).click()
    await clic(page, x, y)
    await page.getByLabel('Nom', { exact: true }).fill(nom)
    await page.getByRole('button', { name: 'Ajouter le lieu' }).click()
    await expect(page.getByText(`« ${nom} » ajouté.`)).toBeVisible()
    await page.getByRole('button', { name: '← Tous les lieux' }).click()
  }
  await page.getByRole('tab', { name: /^Départs/ }).click()
  await page.getByRole('button', { name: '+ Placer un départ' }).click()
  await clic(page, 80, 270)
  await page.getByLabel('Nom affiché aux visiteurs').fill('Portail')
  await page.getByRole('button', { name: 'Ajouter le départ' }).click()
  await expect(page.getByText('« Portail » ajouté.')).toBeVisible()

  await publier(page, 'Allées dessinées')

  const guide = await page.context().newPage()
  await guide.goto(`/?site=${SITE}&depart=portail#/trajet/laboratoire`)
  await expect(guide.getByRole('heading', { name: 'Portail → Laboratoire' })).toBeVisible()
  await expect(guide.locator('.resume b').first()).toHaveText('220 m')
  await expect(guide.locator('.itineraire-chevron').first()).toBeAttached()
})

test('une allée « escalier » : le trajet accessible fait le détour', async ({ page }) => {
  await connexion(page)
  await page.goto(`/#/admin/sites/${SITE}`)
  await page.getByRole('tab', { name: /^Allées/ }).click()
  await clic(page, 300, 250)   // la traverse, entre les deux carrefours
  await page.getByLabel('Escalier').check()
  await expect(page.getByLabel('Accessible en fauteuil / poussette')).toBeDisabled()
  await enregistre(page)
  await publier(page, 'Escalier au milieu')

  const guide = await page.context().newPage()
  await guide.goto(`/?site=${SITE}&depart=portail#/trajet/laboratoire`)
  await expect(guide.locator('.resume b').first()).toHaveText('220 m')
  await guide.getByLabel(/Trajet accessible/).check()
  await expect(guide.locator('.resume b').first()).toHaveText('420 m')   // par le haut de la boucle : +200 m
  await guide.getByLabel(/Trajet accessible/).uncheck()
  await expect(guide.locator('.resume b').first()).toHaveText('220 m')
})

test('corriger une allée de l’UAM, publier, puis restaurer la version d’avant', async ({ page }) => {
  await connexion(page)
  const exportAvant = await (await page.request.get(URL_BASE + '/api/sites/uam/export')).text()
  const etatAvant = await api(page, 'GET', '/api/admin/sites/uam/versions')
  uam = { versionAvant: etatAvant.versions[0].numero, aRestaurer: false }

  // L'allée la plus longue de l'UAM, sélectionnée sur la carte
  const doc = (await api(page, 'GET', '/api/admin/sites/uam/brouillon')).document
  const xy = (id: string) => doc.noeuds[id].xy as [number, number]
  const paire = (e: string[] | { de: string; a: string }) => (Array.isArray(e) ? e : [e.de, e.a])
  const [u, v] = doc.aretes.map(paire).sort((e1: string[], e2: string[]) =>
    Math.hypot(xy(e2[0])[0] - xy(e2[1])[0], xy(e2[0])[1] - xy(e2[1])[1]) - Math.hypot(xy(e1[0])[0] - xy(e1[1])[0], xy(e1[0])[1] - xy(e1[1])[1]))[0]
  await page.goto('/#/admin/sites/uam')
  await page.getByRole('tab', { name: /^Allées/ }).click()
  const [mx, my] = [(xy(u)[0] + xy(v)[0]) / 2, (xy(u)[1] + xy(v)[1]) / 2]
  const [a, b] = await ecran(page, mx, my, doc.carte.largeur, doc.carte.hauteur)
  await page.mouse.click(a, b)
  await page.getByLabel('Libellé (facultatif)').fill('Allée corrigée (test)')
  await page.getByRole('button', { name: 'Enregistrer le libellé' }).click()
  await enregistre(page)

  await publier(page, 'Correction de test')
  uam.aRestaurer = true
  expect(await (await page.request.get(URL_BASE + '/api/sites/uam/export')).text()).toContain('Allée corrigée (test)')

  await page.locator('.admin-versions li', { hasText: `v${uam.versionAvant}` }).getByRole('button', { name: 'Restaurer' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Restaurer et publier' }).click()
  await expect(page.getByText(new RegExp(`Version ${uam.versionAvant} republiée`))).toBeVisible()
  uam.aRestaurer = false
  expect(await (await page.request.get(URL_BASE + '/api/sites/uam/export')).text()).toBe(exportAvant)
})
