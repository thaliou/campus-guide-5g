import { useEffect, useState } from 'react'
import { api, type LigneJournal, type SiteAdmin } from './api'
import { ACTIONS, dateHeure } from './outils'

/** Qui a modifié quoi, quand (les 300 dernières lignes). */
export function JournalPage() {
  const [sites, setSites] = useState<SiteAdmin[]>([])
  const [site, setSite] = useState('')
  const [lignes, setLignes] = useState<LigneJournal[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    api.sites().then(setSites, () => {})
  }, [])

  useEffect(() => {
    let annule = false
    api.journal(site || undefined).then((l) => { if (!annule) { setLignes(l); setErreur(null) } }, (e: Error) => setErreur(e.message))
    return () => { annule = true }
  }, [site])

  return (
    <section>
      <div className="admin-titre">
        <h1>Journal des modifications</h1>
        <label className="admin-filtre">Site
          <select value={site} onChange={(e) => setSite(e.target.value)}>
            <option value="">Tous</option>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}
          </select>
        </label>
      </div>
      {erreur && <p className="admin-erreur">{erreur}</p>}
      {lignes && lignes.length === 0 && <p className="admin-info">Rien pour l'instant.</p>}
      {lignes && lignes.length > 0 && (
        <table className="admin-table">
          <thead><tr><th>Quand</th><th>Qui</th><th>Site</th><th>Action</th><th>Détail</th></tr></thead>
          <tbody>
            {lignes.map((l, i) => (
              <tr key={i}>
                <td className="nowrap">{dateHeure(l.quand)}</td>
                <td>{l.utilisateur ?? '—'}</td>
                <td>{l.siteId ? <code>{l.siteId}</code> : '—'}</td>
                <td>{ACTIONS[l.action] ?? l.action}</td>
                <td>{l.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
