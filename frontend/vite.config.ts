import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // Tests unitaires (npm test) : seulement src/ ; les tests de bout en bout (e2e/) passent par Playwright
  test: { include: ['src/**/*.test.ts'] },
  // Chemins relatifs : la version construite marche dans n'importe quel dossier, même sans serveur d'API.
  base: './',
  server: {
    // En développement, /api part vers la gateway (docker compose ou ./mvnw spring-boot:run)
    proxy: { '/api': process.env.GATEWAY_URL ?? 'http://localhost:8080' },
  },
})
