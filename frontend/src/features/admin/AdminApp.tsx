import { useState, type FormEvent } from 'react'
import { Link, Navigate, NavLink, Route, Routes } from 'react-router'
import { Icone } from '../../shared/ui/Icone'
import '../../styles/admin.css'
import { EditeurSitePage } from './editeur/EditeurSitePage'
import { JournalPage } from './JournalPage'
import { SessionProvider } from './session'
import { useSession } from './useSession'
import { SitesAdminPage } from './SitesAdminPage'
import { UtilisateursPage } from './UtilisateursPage'

/** L'outil d'administration (#/admin/…), chargé à la demande : le guide des visiteurs ne l'embarque pas. */
export default function AdminApp() {
  return (
    <SessionProvider>
      <Admin />
    </SessionProvider>
  )
}

function Admin() {
  const { compte, deconnecter } = useSession()
  if (!compte) return <ConnexionPage />
  return (
    <div className="admin">
      <aside className="admin-menu">
        <Link to="/admin" className="admin-marque"><span className="logo"><Icone nom="boussole" /></span>Administration du guide</Link>
        <nav aria-label="Administration">
          <NavLink to="/admin" end>Sites</NavLink>
          {compte.role === 'ADMIN' && <NavLink to="/admin/utilisateurs">Utilisateurs</NavLink>}
          <NavLink to="/admin/journal">Journal</NavLink>
        </nav>
        <div className="admin-compte">
          <b>{compte.nom}</b>
          <small>{compte.identifiant} · {compte.role === 'ADMIN' ? 'administrateur' : 'éditeur'}</small>
          <button className="lien" onClick={deconnecter}>Se déconnecter</button>
          <a className="lien" href="#/">Voir le guide</a>
        </div>
      </aside>
      <main className="admin-contenu">
        <Routes>
          <Route index element={<SitesAdminPage />} />
          <Route path="sites/:id" element={<EditeurSitePage />} />
          {compte.role === 'ADMIN' && <Route path="utilisateurs" element={<UtilisateursPage />} />}
          <Route path="journal" element={<JournalPage />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  )
}

function ConnexionPage() {
  const { connecter, message } = useSession()
  const [identifiant, setIdentifiant] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  const valider = async (e: FormEvent) => {
    e.preventDefault()
    setEnvoi(true)
    setErreur(null)
    try {
      await connecter(identifiant, motDePasse)
    } catch (err) {
      setErreur((err as Error).message)
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <div className="admin-connexion">
      <form className="admin-carte" onSubmit={valider}>
        <span className="logo"><Icone nom="boussole" /></span>
        <h1>Administration du guide</h1>
        {message && <p className="admin-info">{message}</p>}
        <label>Identifiant
          <input autoComplete="username" value={identifiant} onChange={(e) => setIdentifiant(e.target.value)} required autoFocus />
        </label>
        <label>Mot de passe
          <input type="password" autoComplete="current-password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} required />
        </label>
        {erreur && <p className="admin-erreur" role="alert">{erreur}</p>}
        <button className="btn btn-vert" disabled={envoi}>{envoi ? 'Connexion…' : 'Se connecter'}</button>
        <a className="lien" href="#/">Retour au guide</a>
      </form>
    </div>
  )
}
