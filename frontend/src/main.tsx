import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Route, Routes } from 'react-router'
import { Guide } from './app/Guide'
import './styles/global.css'

// Outil d'administration (#/admin) : chargé seulement quand on l'ouvre, et absent du tout si VITE_ADMIN=false
// (déploiement 5g sur le réseau des visiteurs, version statique hors ligne).
const AdminApp = import.meta.env.VITE_ADMIN === 'false' ? null : lazy(() => import('./features/admin/AdminApp'))

// Routage par « # » (#/trajet/auditorium) : marche sur n'importe quel serveur statique,
// et les adresses des QR codes existants (/?depart=entree, ?site=uam&depart=…) restent valables.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <Routes>
        {AdminApp && (
          <Route path="/admin/*" element={<Suspense fallback={<div className="admin-chargement">Chargement…</div>}><AdminApp /></Suspense>} />
        )}
        <Route path="*" element={<Guide />} />
      </Routes>
    </HashRouter>
  </StrictMode>,
)
