import { expect, test, type Page } from '@playwright/test'

// Phase 1 de l'outil d'administration, de bout en bout, contre la plateforme lancée (docker compose up).
// Chaque exécution crée son propre site (e2e-xxxx) et son propre compte éditeur : rien n'est modifié sur l'EPT ni l'UAM.

const ADMIN = process.env.E2E_ADMIN_IDENTIFIANT ?? process.env.CAMPUS_ADMIN_IDENTIFIANT ?? 'admin'
const MOT_DE_PASSE = process.env.E2E_ADMIN_MOT_DE_PASSE ?? process.env.CAMPUS_ADMIN_MOT_DE_PASSE ?? ''

const suffixe = Date.now().toString(36)
const SITE = `e2e-${suffixe}`
const EDITEUR = `editeur-${suffixe}`

/** Plan de 600 × 500 px. */
const PLAN = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="500"><rect width="600" height="500" fill="#e8efe0"/>'
  + '<path d="M50 50H550V450H50Z" stroke="#999" stroke-width="16" fill="none"/></svg>')

/** PNG 1 × 1 (photo de lieu). */
const PHOTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

/** Le même site avec ses allées : un tour du plan (a–b–c–d) et un départ « Entrée » en a. */
const CAMPUS = {
  ecole: { nom: 'Campus E2E' },
  carte: { image: 'img/plan.svg', largeur: 600, hauteur: 500, metresParPixel: 0.5 },
  departs: [{ id: 'entree', nom: 'Entrée', noeud: 'a' }],
  lieux: [{ id: 'labo', nom: 'Labo', noeud: 'c' }],
  noeuds: { a: { xy: [50, 50] }, b: { xy: [550, 50] }, c: { xy: [550, 450] }, d: { xy: [50, 450] } },
  aretes: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'a']],
}

async function connexion(page: Page, identifiant: string, motDePasse: string) {
  await page.goto('/#/admin')
  await page.getByLabel('Identifiant').fill(identifiant)
  await page.getByLabel('Mot de passe', { exact: true }).fill(motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('heading', { name: 'Sites' })).toBeVisible()
}

/** Clic sur le plan de l'éditeur, en proportion de sa taille (0..1). */
async function cliquerPlan(page: Page, fx: number, fy: number) {
  const carte = page.locator('.plan-editeur')
  const b = (await carte.boundingBox())!
  await page.mouse.click(b.x + b.width * fx, b.y + b.height * fy)
}

async function onglet(page: Page, nom: string | RegExp) {
  await page.getByRole('tab', { name: nom }).click()
}

async function televerserPlan(page: Page) {
  await onglet(page, 'Plan')
  await page.locator('.editeur-onglet input[type=file]').setInputFiles({ name: 'plan.svg', mimeType: 'image/svg+xml', buffer: PLAN })
  await expect(page.getByText('Plan importé (600 × 500 px).')).toBeVisible()
  await expect(page.locator('.plan-editeur img.leaflet-image-layer')).toBeVisible()
}

async function publier(page: Page, numero: number, commentaire: string) {
  await onglet(page, 'Publier')
  await page.getByLabel('Commentaire (facultatif)').fill(commentaire)
  await page.getByRole('button', { name: `Publier la version ${numero}` }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Publier' }).click()
  await expect(page.getByText(`Version ${numero} publiée`)).toBeVisible()
}

test.describe.configure({ mode: 'serial' })

test.beforeAll(() => {
  if (!MOT_DE_PASSE) throw new Error('Définissez E2E_ADMIN_MOT_DE_PASSE (ou CAMPUS_ADMIN_MOT_DE_PASSE) pour lancer les tests de bout en bout.')
})

test('un site neuf se configure dans l’outil mais ne se publie pas sans allées', async ({ page }) => {
  await connexion(page, ADMIN, MOT_DE_PASSE)

  // Nouveau site
  await page.getByRole('button', { name: 'Nouveau site' }).click()
  await page.getByLabel('Nom affiché').fill('Campus E2E')
  await page.getByLabel(/^Identifiant/).fill(SITE)
  await page.getByRole('button', { name: 'Créer le site' }).click()
  await expect(page.getByRole('heading', { name: /Campus E2E/ })).toBeVisible()

  // Plan, puis échelle : deux clics + distance réelle
  await televerserPlan(page)
  await page.getByRole('button', { name: "Régler l'échelle" }).click()
  await cliquerPlan(page, 0.3, 0.5)
  await cliquerPlan(page, 0.7, 0.5)
  await page.getByLabel('Distance réelle (mètres)').fill('120')
  await page.getByRole('button', { name: 'Valider' }).click()
  await expect(page.getByText('Échelle enregistrée.')).toBeVisible()
  await expect(page.getByText(/1 pixel = .* m/)).toBeVisible()

  // Un lieu et un départ, placés d'un clic
  await onglet(page, /^Lieux/)
  await page.getByRole('button', { name: '+ Placer un lieu' }).click()
  await cliquerPlan(page, 0.6, 0.4)
  await page.getByLabel('Nom', { exact: true }).fill('Urgences')
  await page.getByRole('button', { name: 'Ajouter le lieu' }).click()
  await expect(page.getByText('« Urgences » ajouté.')).toBeVisible()
  await expect(page.locator('.admin-repere.repere-lieu', { hasText: 'Urgences' })).toBeVisible()

  await onglet(page, /^Départs/)
  await page.getByRole('button', { name: '+ Placer un départ' }).click()
  await cliquerPlan(page, 0.2, 0.8)
  await page.getByLabel('Nom affiché aux visiteurs').fill('Portail')
  await page.getByRole('button', { name: 'Ajouter le départ' }).click()
  await expect(page.getByText('« Portail » ajouté.')).toBeVisible()
  await expect(page.getByText(`?site=${SITE}&depart=portail`)).toBeVisible()

  // Publication refusée : aucune allée ne relie le départ au lieu
  await onglet(page, 'Publier')
  await expect(page.getByText('Urgences : inaccessible depuis Portail')).toBeVisible()
  await expect(page.getByRole('button', { name: /Publier la version/ })).toHaveCount(0)
  const reponse = await page.request.get(`/api/sites/${SITE}`)
  expect(reponse.status()).toBe(404)   // toujours invisible des visiteurs
})

test('avec des allées, le lieu est rattaché, publié, visible dans le guide ; une version se restaure', async ({ page }) => {
  await connexion(page, ADMIN, MOT_DE_PASSE)
  await page.goto(`/#/admin/sites/${SITE}`)

  // Import d'un campus.json avec allées dans le brouillon, puis remise du vrai plan
  await onglet(page, 'Publier')
  await page.locator('.btn-fichier input[accept*=json]').setInputFiles({
    name: 'campus.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(CAMPUS)),
  })
  await page.getByRole('dialog').getByRole('button', { name: 'Importer' }).click()
  await expect(page.getByText('campus.json importé dans le brouillon.')).toBeVisible()
  await televerserPlan(page)

  // Nouveau lieu avec horaires et photo : sa porte (point gris) se pose sur l'allée la plus proche
  await onglet(page, /^Lieux/)
  await page.getByRole('button', { name: '+ Placer un lieu' }).click()
  await cliquerPlan(page, 0.45, 0.3)
  await page.getByLabel('Nom', { exact: true }).fill('Bibliothèque')
  await page.getByLabel('Horaires').fill('Lun–ven 8 h–18 h')
  await page.locator('.admin-image input[type=file]').setInputFiles({ name: 'biblio.png', mimeType: 'image/png', buffer: PHOTO })
  await expect(page.locator('.admin-image img')).toBeVisible()
  await page.getByRole('button', { name: 'Ajouter le lieu' }).click()
  await expect(page.getByText('« Bibliothèque » ajouté.')).toBeVisible()
  const brouillon = await (await page.request.get(`/api/admin/sites/${SITE}/brouillon`, {
    headers: { Authorization: 'Bearer ' + await page.evaluate(() => sessionStorage.getItem('campus-admin-jeton')) },
  })).json()
  const biblio = brouillon.document.lieux.find((l: { id: string }) => l.id === 'bibliotheque')
  expect(biblio.noeud).toBe('porte-lieu-bibliotheque')
  expect(brouillon.document.aretes).toContainEqual(['porte-lieu-bibliotheque', expect.any(String)])

  await publier(page, 1, 'Ouverture')

  // Le guide public : itinéraire Entrée -> Bibliothèque, avec les horaires
  const guide = await page.context().newPage()
  await guide.goto(`/?site=${SITE}&depart=entree#/trajet/bibliotheque`)
  await expect(guide.getByRole('heading', { name: 'Entrée → Bibliothèque' })).toBeVisible()
  await expect(guide.getByText('Lun–ven 8 h–18 h')).toBeVisible()
  await expect(guide.locator('.resume b').first()).toHaveText(/\d+ m/)
  await expect(guide.locator('.itineraire-chevron').first()).toBeAttached()

  // Version 2 (lieu renommé), puis retour à la version 1
  await page.locator('.admin-repere.repere-lieu', { hasText: 'Bibliothèque' }).click()
  await page.getByLabel('Nom', { exact: true }).fill('Médiathèque')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('« Médiathèque » enregistré.')).toBeVisible()
  await publier(page, 2, 'Nouveau nom')
  await guide.reload()
  await expect(guide.getByRole('heading', { name: 'Entrée → Médiathèque' })).toBeVisible()

  await page.locator('.admin-versions li', { hasText: 'v1' }).getByRole('button', { name: 'Restaurer' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Restaurer et publier' }).click()
  await expect(page.getByText('Version 1 republiée comme version 3')).toBeVisible()
  await guide.reload()
  await expect(guide.getByRole('heading', { name: 'Entrée → Bibliothèque' })).toBeVisible()

  // Le journal garde la trace
  await page.getByRole('link', { name: 'Journal' }).click()
  await page.getByLabel('Site').selectOption(SITE)
  await expect(page.locator('.admin-table tbody tr').first()).toContainText('Restauration')
})

test('le guide de l’EPT calcule toujours ses itinéraires', async ({ page }) => {
  await page.goto('/?site=ept&depart=restaurant#/trajet/blocF')
  await expect(page.getByRole('heading', { name: 'Restaurant → Bloc F' })).toBeVisible()
  await expect(page.locator('.resume b').first()).toHaveText(/\d+ m/)
  await expect(page.locator('.itineraire-chevron').first()).toBeAttached()
})

test('un éditeur ne voit que les sites qui lui sont attribués', async ({ page }) => {
  await connexion(page, ADMIN, MOT_DE_PASSE)
  await page.getByRole('link', { name: 'Utilisateurs' }).click()
  await page.getByRole('button', { name: 'Nouveau compte' }).click()
  await page.getByLabel('Identifiant de connexion').fill(EDITEUR)
  await page.getByLabel('Nom affiché').fill('Éditeur E2E')
  await page.locator('label.admin-case', { hasText: SITE }).getByRole('checkbox').check()
  await page.getByLabel(/^Mot de passe/).fill('mot-de-passe-e2e')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.locator('.admin-table')).toContainText(EDITEUR)
  await page.getByRole('button', { name: 'Se déconnecter' }).click()

  await connexion(page, EDITEUR, 'mot-de-passe-e2e')
  await expect(page.locator('.admin-table tbody tr')).toHaveCount(1)
  await expect(page.locator('.admin-table tbody')).toContainText(SITE)
  await expect(page.getByRole('link', { name: 'Utilisateurs' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Nouveau site' })).toHaveCount(0)
  const ept = await page.request.get('/api/admin/sites/ept/brouillon', {
    headers: { Authorization: 'Bearer ' + await page.evaluate(() => sessionStorage.getItem('campus-admin-jeton')) },
  })
  expect(ept.status()).toBe(403)
})
