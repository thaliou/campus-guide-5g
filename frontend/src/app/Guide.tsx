import { Navigate, Route, Routes } from 'react-router'
import { SiteProvider } from '../shared/donnees/SiteContext'
import { Layout } from './Layout'
import { pages } from './routes'

/** Le guide des visiteurs : il a besoin du site chargé (SiteProvider), contrairement à l'administration. */
export function Guide() {
  return (
    <SiteProvider>
      <Routes>
        <Route element={<Layout />}>
          {pages.map((p) => <Route key={p.chemin} path={p.chemin} element={p.element} />)}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </SiteProvider>
  )
}
