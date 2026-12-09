import { defineConfig } from '@playwright/test'

// Tests de bout en bout contre la plateforme lancée par « docker compose up » (voir e2e/admin.spec.ts).
//   E2E_URL                 adresse du site (défaut http://localhost:8088)
//   E2E_ADMIN_IDENTIFIANT   compte ADMIN (défaut : CAMPUS_ADMIN_IDENTIFIANT)
//   E2E_ADMIN_MOT_DE_PASSE  son mot de passe (défaut : CAMPUS_ADMIN_MOT_DE_PASSE)
// Ce compte ne sert qu'à e2e/preparation.ts (par l'API, hors traces) : il attend que la plateforme soit prête et crée
// un compte ADMIN temporaire, à mot de passe aléatoire, avec lequel les tests se connectent.
export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/preparation.ts',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_URL ?? 'http://localhost:8088',
    // Chrome installé sur la machine : pas de navigateur à télécharger
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    locale: 'fr-FR',
    trace: 'retain-on-failure',
  },
})
