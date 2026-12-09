import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api, type SiteAdmin } from './api'
import { Confirmation } from './Confirmation'
import { dateHeure, identifiantPropose, lireJson } from './outils'
import { useSession } from './useSession'

/** Les sites que le compte peut gérer, et (ADMIN) la création d'un site. */
export function SitesAdminPage() {
  const { compte } = useSession()
  const [sites, setSites] = useState<SiteAdmin[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [creation, setCreation] = useState<'vide' | 'import' | null>(null)
  const [aSupprimer, setASupprimer] = useState<SiteAdmin | null>(null)
  const [saisie, setSaisie] = useState('')
  const [info, setInfo] = useState<string | null>(null)

  const recharger = () => api.sites().then(setSites, (e: Error) => setErreur(e.message))
  useEffect(() => { recharger() }, [])

  const supprimer = async (s: SiteAdmin) => {
    setASupprimer(null)
    setSaisie('')
    try {
      await api.supprimerSite(s.id)
      setInfo(`Site « ${s.nom} » supprimé.`)
      setErreur(null)
      recharger()
    } catch (e) {
      setErreur((e as Error).message)
    }
  }

  return (
    <section>
      <div className="admin-titre">
        <h1>Sites</h1>
        {compte?.role === 'ADMIN' && (
          <div className="admin-actions">
            <button className="btn btn-contour" onClick={() => setCreation('import')}>Importer un campus.json</button>
            <button className="btn btn-vert" onClick={() => setCreation('vide')}>Nouveau site</button>
          </div>
        )}
      </div>
      {creation && <NouveauSite mode={creation} onFermer={() => setCreation(null)} />}
      {erreur && <p className="admin-erreur">{erreur}</p>}
      {info && <p className="admin-succes" role="status">{info}</p>}
      {sites && sites.length === 0 && <p className="admin-info">Aucun site ne vous est attribué pour l'instant.</p>}
      {sites && sites.length > 0 && (
        <table className="admin-table">
          <thead><tr><th>Site</th><th>Identifiant</th><th>Version en ligne</th><th>Brouillon</th><th>Dernière modification</th>{compte?.role === 'ADMIN' && <th />}</tr></thead>
          <tbody>
            {sites.map((s) => (
              <tr key={s.id}>
                <td><Link to={'/admin/sites/' + encodeURIComponent(s.id)}><b>{s.nom}</b></Link></td>
                <td><code>{s.id}</code></td>
                <td>{s.versionPubliee ? `v${s.versionPubliee} · ${dateHeure(s.publieLe)}` : <span className="admin-pastille gris">jamais publié</span>}</td>
                <td>{s.aPublier ? <span className="admin-pastille or">modifications à publier</span> : <span className="admin-pastille vert">à jour</span>}</td>
                <td>{dateHeure(s.modifieLe)}{s.modifiePar && <small> · {s.modifiePar}</small>}</td>
                {compte?.role === 'ADMIN' && (
                  <td><button className="btn btn-petit btn-contour danger" onClick={() => { setSaisie(''); setASupprimer(s) }}>Supprimer</button></td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {aSupprimer && (
        <Confirmation titre={`Supprimer « ${aSupprimer.nom} » ?`} libelle="Supprimer définitivement" danger
          desactive={saisie.trim() !== aSupprimer.id} onConfirmer={() => supprimer(aSupprimer)} onAnnuler={() => setASupprimer(null)}>
          <p>Le site disparaît du guide, avec son brouillon, <b>toutes ses versions publiées</b> et ses images.
            Ses QR codes ne mèneront plus nulle part. <b>C'est définitif</b> (le journal en garde la trace).</p>
          <label className="admin-confirmation-saisie">Pour confirmer, tapez l'identifiant <code>{aSupprimer.id}</code>
            <input value={saisie} onChange={(e) => setSaisie(e.target.value)} autoComplete="off" spellCheck={false} />
          </label>
        </Confirmation>
      )}
    </section>
  )
}

function NouveauSite({ mode, onFermer }: { mode: 'vide' | 'import'; onFermer(): void }) {
  const naviguer = useNavigate()
  const [nom, setNom] = useState('')
  const [id, setId] = useState('')
  const [idModifie, setIdModifie] = useState(false)
  const [fichier, setFichier] = useState<File | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  const valider = async (e: FormEvent) => {
    e.preventDefault()
    setEnvoi(true)
    setErreur(null)
    try {
      const b = mode === 'vide' ? await api.creerSite(id, nom) : await api.importerSite(id, await lireJson(fichier!))
      naviguer('/admin/sites/' + encodeURIComponent(b.siteId))
    } catch (err) {
      setErreur((err as Error).message)
      setEnvoi(false)
    }
  }

  return (
    <form className="admin-carte admin-formulaire" onSubmit={valider}>
      <h2>{mode === 'vide' ? 'Nouveau site' : 'Importer un site (campus.json)'}</h2>
      {mode === 'vide' ? (
        <label>Nom affiché
          <input value={nom} required maxLength={120} placeholder="Hôpital Fann" autoFocus
            onChange={(e) => { setNom(e.target.value); if (!idModifie) setId(identifiantPropose(e.target.value)) }} />
        </label>
      ) : (
        <label>Fichier campus.json
          <input type="file" accept=".json,application/json" required
            onChange={(e) => { const f = e.target.files?.[0] ?? null; setFichier(f); if (f && !idModifie) setId(identifiantPropose(f.name.replace(/(-campus)?\.json$/i, ''))) }} />
        </label>
      )}
      <label>Identifiant (dans les adresses et les QR codes, définitif)
        <input value={id} required pattern="[a-z0-9][a-z0-9\-]*" maxLength={60} placeholder="hopital-fann"
          onChange={(e) => { setId(e.target.value); setIdModifie(true) }} />
      </label>
      <p className="admin-aide">Le site reste invisible des visiteurs tant que vous ne l'avez pas publié.</p>
      {erreur && <p className="admin-erreur" role="alert">{erreur}</p>}
      <div className="admin-actions">
        <button type="button" className="btn btn-contour" onClick={onFermer}>Annuler</button>
        <button className="btn btn-vert" disabled={envoi}>{mode === 'vide' ? 'Créer le site' : 'Importer'}</button>
      </div>
    </form>
  )
}
