import { expect, test, type Page } from '@playwright/test'
import { compteTest, nettoyer, URL_BASE } from './nettoyage.ts'

// Jonctions entre allées : un tracé qui commence ou se termine sur une allée existante doit la couper et partager le
// point (sinon les deux allées ne sont pas reliées et des lieux deviennent inaccessibles), à tous les niveaux de zoom ;
// un point lâché sur une allée ou sur un point s'y accroche ; un point posé sur une allée sans y être relié est signalé.

const SITE = `e2e-jonctions-${Date.now().toString(36)}`
const LARGEUR = 1200
const HAUTEUR = 1000
const PLAN = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${LARGEUR}" height="${HAUTEUR}"><rect width="${LARGEUR}" height="${HAUTEUR}" fill="#e8efe0"/></svg>`)

type Arete = [string, string] | { de: string; a: string }
interface Doc { noeuds: Record<string, { xy: [number, number] }>; aretes: Arete[] }

let jeton = ''

async function brouillon(page: Page): Promise<Doc> {
  const r = await page.request.get(`${URL_BASE}/api/admin/sites/${SITE}/brouillon`, { headers: { Authorization: 'Bearer ' + jeton } })
  return (await r.json()).document
}

const paire = (e: Arete): [string, string] => (Array.isArray(e) ? e : [e.de, e.a])

/** Nombre de morceaux de graphe séparés (1 = tout est relié). */
function morceaux(d: Doc) {
  const parent = new Map(Object.keys(d.noeuds).map((n) => [n, n]))
  const racine = (n: string): string => (parent.get(n) === n ? n : racine(parent.get(n)!))
  for (const e of d.aretes) { const [u, v] = paire(e); parent.set(racine(u), racine(v)) }
  return new Set(Object.keys(d.noeuds).map(racine)).size
}

/** Degré (nombre d'allées) de chaque point. */
function degres(d: Doc) {
  const g = new Map<string, number>()
  for (const e of d.aretes) for (const n of paire(e)) g.set(n, (g.get(n) ?? 0) + 1)
  return g
}

/** Centre, à l'écran, du point du graphe situé à la hauteur y (à 4 px près). */
async function pointA(page: Page, y: number) {
  return page.locator('.admin-noeud').evaluateAll((els, hauteur) => {
    const r = els.map((e) => e.getBoundingClientRect()).find((b) => Math.abs(b.y + b.height / 2 - hauteur) < 4)!
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }, y)
}

const enregistre = (page: Page) => expect(page.locator('.admin-enregistrement')).toHaveText('✓ Enregistré', { timeout: 10_000 })

/** Centre de la carte, à l'écran. */
async function centre(page: Page) {
  const r = (await page.locator('.plan-editeur').boundingBox())!
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
}

async function zoomer(page: Page, crans: number) {
  for (let i = 0; i < Math.abs(crans); i++) {
    await page.click(crans > 0 ? '.leaflet-control-zoom-in' : '.leaflet-control-zoom-out')
    await page.waitForTimeout(350)
  }
}

/** Trace une allée entre deux points de l'écran (Entrée pour terminer). */
async function tracer(page: Page, a: { x: number; y: number }, b: { x: number; y: number }) {
  await page.mouse.click(a.x, a.y)
  await page.waitForTimeout(80)
  await page.mouse.click(b.x, b.y)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(150)
}

test.describe.configure({ mode: 'serial' })

test.afterAll(() => nettoyer({ sites: [SITE] }))

test.beforeEach(async ({ page }) => {
  const { identifiant, motDePasse } = compteTest()
  const r = await page.request.post(URL_BASE + '/api/admin/connexion', { data: { identifiant, motDePasse } })
  jeton = (await r.json()).jeton
  await page.goto('/#/admin')
  await page.evaluate((j) => sessionStorage.setItem('campus-admin-jeton', j), jeton)
})

test('un tracé terminé sur une allée la coupe et partage le point, à tous les niveaux de zoom', async ({ page }) => {
  await page.request.post(`${URL_BASE}/api/admin/sites`, { headers: { Authorization: 'Bearer ' + jeton }, data: { id: SITE, nom: 'Jonctions' } })
  await page.goto(`/#/admin/sites/${SITE}`)
  await page.locator('.editeur-onglet input[type=file]').setInputFiles({ name: 'plan.svg', mimeType: 'image/svg+xml', buffer: PLAN })
  await expect(page.getByText(`Plan importé (${LARGEUR} × ${HAUTEUR} px).`)).toBeVisible()
  await page.getByRole('tab', { name: /^Allées/ }).click()

  for (const [crans, ecart] of [[-1, 0], [0, 0], [0, 4], [1, 1], [2, 0], [2, 6]] as const) {
    await zoomer(page, crans)
    const c = await centre(page)
    await page.getByRole('button', { name: '+ Tracer une allée' }).click()
    await tracer(page, { x: c.x - 120, y: c.y }, { x: c.x + 120, y: c.y })
    // Fin à « ecart » pixels du trait (sous l'accrochage de 10 px), et au tiers de l'allée
    await tracer(page, { x: c.x - 37, y: c.y + 100 }, { x: c.x - 37, y: c.y + ecart })
    await page.keyboard.press('Escape')
    await enregistre(page)

    const d = await brouillon(page)
    const quand = `zoom ${crans > 0 ? '+' : ''}${crans}, fin à ${ecart} px du trait`
    expect(Object.keys(d.noeuds), quand).toHaveLength(4)
    expect(d.aretes, quand).toHaveLength(3)
    expect(morceaux(d), quand).toBe(1)
    expect([...degres(d).values()].sort(), quand).toEqual([1, 1, 1, 3])

    // Retour à zéro pour le niveau suivant : annuler les deux tracés, revenir au zoom d'origine
    await page.keyboard.press('Control+z')
    await page.keyboard.press('Control+z')
    await enregistre(page)
    expect((await brouillon(page)).aretes, quand).toHaveLength(0)
    await zoomer(page, -crans)
  }
})

test('un tracé qui part d’une allée la coupe et partage le point', async ({ page }) => {
  await page.goto(`/#/admin/sites/${SITE}`)
  await page.getByRole('tab', { name: /^Allées/ }).click()
  const c = await centre(page)
  await page.getByRole('button', { name: '+ Tracer une allée' }).click()
  await tracer(page, { x: c.x - 120, y: c.y }, { x: c.x + 120, y: c.y })
  await tracer(page, { x: c.x + 50, y: c.y + 2 }, { x: c.x + 50, y: c.y - 100 })
  await page.keyboard.press('Escape')
  await enregistre(page)
  const d = await brouillon(page)
  expect(morceaux(d)).toBe(1)
  expect([...degres(d).values()].sort()).toEqual([1, 1, 1, 3])
})

test('un point lâché sur une allée la coupe ; lâché sur un point, il fusionne', async ({ page }) => {
  await page.goto(`/#/admin/sites/${SITE}`)
  await page.getByRole('tab', { name: /^Allées/ }).click()
  const c = await centre(page)
  // Une allée isolée sous la précédente : son extrémité haute sera lâchée sur l'allée horizontale
  await page.getByRole('button', { name: '+ Tracer une allée' }).click()
  await tracer(page, { x: c.x - 80, y: c.y + 150 }, { x: c.x - 80, y: c.y + 60 })
  await page.keyboard.press('Escape')
  await enregistre(page)
  expect(morceaux(await brouillon(page))).toBe(2)

  const haut = await pointA(page, c.y + 60)
  await page.mouse.move(haut.x, haut.y)
  await page.mouse.down()
  await page.mouse.move(haut.x + 5, c.y + 3, { steps: 6 })   // lâché à 3 px du trait
  await page.mouse.up()
  await enregistre(page)
  let d = await brouillon(page)
  expect(morceaux(d)).toBe(1)
  expect([...degres(d).values()].filter((v) => v === 3)).toHaveLength(2)   // deux jonctions en T

  // Le bas de cette allée, lâché sur l'extrémité gauche de l'allée horizontale : fusion
  const bas = await pointA(page, c.y + 150)
  const nbAvant = Object.keys(d.noeuds).length
  await page.mouse.move(bas.x, bas.y)
  await page.mouse.down()
  await page.mouse.move(c.x - 120 + 4, c.y + 4, { steps: 8 })
  await page.mouse.up()
  await enregistre(page)
  d = await brouillon(page)
  expect(Object.keys(d.noeuds)).toHaveLength(nbAvant - 1)
  expect(morceaux(d)).toBe(1)
})

test('un point posé sur une allée sans y être relié est signalé, et « Relier » le relie', async ({ page }) => {
  const h = { Authorization: 'Bearer ' + jeton }
  // État importé tel quel : le point d est à 2 px de l'allée a–b, sans en être une extrémité
  const doc = {
    ecole: { nom: 'Jonctions' }, carte: { image: 'img/x.svg', largeur: LARGEUR, hauteur: HAUTEUR, metresParPixel: 0.5 },
    departs: [{ id: 'entree', nom: 'Entrée', noeud: 'c' }], lieux: [{ id: 'labo', nom: 'Labo', noeud: 'b' }],
    noeuds: { a: { xy: [100, 500] }, b: { xy: [900, 500] }, c: { xy: [400, 800] }, d: { xy: [400, 502] } },
    aretes: [['a', 'b'], ['c', 'd']],
  }
  const r = (await (await page.request.get(`${URL_BASE}/api/admin/sites/${SITE}/brouillon`, { headers: h })).json()).revision
  expect((await page.request.put(`${URL_BASE}/api/admin/sites/${SITE}/brouillon?revision=${r}`, { headers: h, data: doc })).ok()).toBeTruthy()

  await page.goto(`/#/admin/sites/${SITE}`)
  await page.getByRole('tab', { name: 'Publier' }).click()
  await expect(page.getByText('Labo : inaccessible depuis Entrée')).toBeVisible()
  await expect(page.getByText('Un point posé sur une allée sans y être relié')).toBeVisible()
  await expect(page.getByText("d, sur l'allée a – b")).toBeVisible()
  await page.getByRole('button', { name: 'Relier', exact: true }).click()
  await expect(page.getByText('Point relié à son allée.')).toBeVisible()
  await expect(page.getByText('Un point posé sur une allée sans y être relié')).toHaveCount(0)
  await expect(page.getByText('Labo : inaccessible depuis Entrée')).toHaveCount(0)
  const d = await brouillon(page)
  expect(d.aretes.map(paire)).toEqual([['a', 'd'], ['d', 'b'], ['c', 'd']])
})
