// Place un campus.json à côté de l'application, pour la version statique hors ligne.
//   node scripts/copier-campus.mjs [dossier]       -> <dossier>/data/campus.json (défaut : public)
// Source : CAMPUS_JSON (fichier exporté par GET /api/sites/<site>/export), sinon le site de départ
// VITE_SITE (défaut : ept) de campus-service.
import { copyFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const dossier = process.argv[2] ?? 'public'
const site = process.env.VITE_SITE || 'ept'
const source = process.env.CAMPUS_JSON ?? `../services/campus-service/src/main/resources/seed/${site}.json`
mkdirSync(join(dossier, 'data'), { recursive: true })
copyFileSync(source, join(dossier, 'data', 'campus.json'))
console.log(`${source} -> ${join(dossier, 'data', 'campus.json')}`)
