import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // Chemins relatifs : la version construite marche dans n'importe quel dossier, même sans serveur d'API.
  base: './',
  server: {
    // En développement, /api part vers la gateway (docker compose ou ./mvnw spring-boot:run)
    proxy: { '/api': process.env.GATEWAY_URL ?? 'http://localhost:8080' },
  },
})
