import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api, type Role, type SiteAdmin, type Utilisateur } from './api'
import { Confirmation } from './Confirmation'
import { dateHeure } from './outils'
import { useSession } from './useSession'

/** Comptes de l'outil (ADMIN seulement) : rôle, sites attribués, activation, mot de passe. */
export function UtilisateursPage() {
  const { compte } = useSession()
  const [utilisateurs, setUtilisateurs] = useState<Utilisateur[] | null>(null)
  const [sites, setSites] = useState<SiteAdmin[]>([])
  const [edition, setEdition] = useState<Utilisateur | 'nouveau' | null>(null)
  const [aSupprimer, setASupprimer] = useState<Utilisateur | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  const recharger = useCallback(() => {
    api.utilisateurs().then(setUtilisateurs, (e: Error) => setErreur(e.message))
  }, [])

  useEffect(() => {
    recharger()
    api.sites().then(setSites, () => {})
  }, [recharger])

  const supprimer = async (u: Utilisateur) => {
    setASupprimer(null)
    try {
      await api.supprimerUtilisateur(u.id)
      recharger()
    } catch (e) {
      setErreur((e as Error).message)
    }
  }

  return (
    <section>
      <div className="admin-titre">
        <h1>Utilisateurs</h1>
        <button className="btn btn-vert" onClick={() => setEdition('nouveau')}>Nouveau compte</button>
      </div>
      <p className="admin-aide">
        Un <b>administrateur</b> gère tous les sites et les comptes. Un <b>éditeur</b> modifie et publie seulement les sites qui lui sont attribués.
      </p>
      {erreur && <p className="admin-erreur">{erreur}</p>}
      {edition && (
        <FormulaireCompte utilisateur={edition === 'nouveau' ? null : edition} sites={sites}
          onFermer={() => setEdition(null)} onEnregistre={() => { setEdition(null); recharger() }} />
      )}
      {utilisateurs && (
        <table className="admin-table">
          <thead><tr><th>Nom</th><th>Identifiant</th><th>Rôle</th><th>Sites</th><th>État</th><th>Créé le</th><th /></tr></thead>
          <tbody>
            {utilisateurs.map((u) => (
              <tr key={u.id} className={u.actif ? undefined : 'inactif'}>
                <td><b>{u.nom}</b></td>
                <td><code>{u.identifiant}</code></td>
                <td>{u.role === 'ADMIN' ? 'Administrateur' : 'Éditeur'}</td>
                <td>{u.role === 'ADMIN' ? 'tous' : u.sites.join(', ') || '—'}</td>
                <td>{u.actif ? <span className="admin-pastille vert">actif</span> : <span className="admin-pastille gris">désactivé</span>}</td>
                <td>{dateHeure(u.creeLe)}</td>
                <td className="admin-actions">
                  <button className="btn btn-petit btn-contour" onClick={() => setEdition(u)}>Modifier</button>
                  {u.id !== compte?.id && <button className="btn btn-petit btn-contour danger" onClick={() => setASupprimer(u)}>Supprimer</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {aSupprimer && (
        <Confirmation titre="Supprimer ce compte ?" libelle="Supprimer" danger
          onConfirmer={() => supprimer(aSupprimer)} onAnnuler={() => setASupprimer(null)}>
          <p>Le compte <b>{aSupprimer.identifiant}</b> ne pourra plus se connecter. Le journal garde la trace de ses modifications.
            Pour une absence temporaire, préférez « Modifier » puis décocher « Compte actif ».</p>
        </Confirmation>
      )}
    </section>
  )
}

function FormulaireCompte({ utilisateur, sites, onFermer, onEnregistre }: {
  utilisateur: Utilisateur | null
  sites: SiteAdmin[]
  onFermer(): void
  onEnregistre(): void
}) {
  const [identifiant, setIdentifiant] = useState(utilisateur?.identifiant ?? '')
  const [nom, setNom] = useState(utilisateur?.nom ?? '')
  const [role, setRole] = useState<Role>(utilisateur?.role ?? 'EDITEUR')
  const [choix, setChoix] = useState<string[]>(utilisateur?.sites ?? [])
  const [actif, setActif] = useState(utilisateur?.actif ?? true)
  const [motDePasse, setMotDePasse] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)

  const valider = async (e: FormEvent) => {
    e.preventDefault()
    setErreur(null)
    try {
      if (utilisateur) await api.modifierUtilisateur(utilisateur.id, { nom, role, actif, sites: choix, motDePasse: motDePasse || undefined })
      else await api.creerUtilisateur({ identifiant, nom, role, sites: choix, motDePasse })
      onEnregistre()
    } catch (err) {
      setErreur((err as Error).message)
    }
  }

  const basculer = (id: string) => setChoix((c) => c.includes(id) ? c.filter((x) => x !== id) : [...c, id])

  return (
    <form className="admin-carte admin-formulaire" onSubmit={valider}>
      <h2>{utilisateur ? `Modifier ${utilisateur.identifiant}` : 'Nouveau compte'}</h2>
      {!utilisateur && (
        <label>Identifiant de connexion
          <input value={identifiant} required minLength={3} maxLength={60} pattern="[a-z0-9][a-z0-9._\-]*" autoComplete="off"
            placeholder="awa.diop" onChange={(e) => setIdentifiant(e.target.value.toLowerCase())} />
        </label>
      )}
      <label>Nom affiché
        <input value={nom} maxLength={120} placeholder="Awa Diop" onChange={(e) => setNom(e.target.value)} />
      </label>
      <label>Rôle
        <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
          <option value="EDITEUR">Éditeur (sites attribués)</option>
          <option value="ADMIN">Administrateur (tous les sites, comptes)</option>
        </select>
      </label>
      {role === 'EDITEUR' && (
        <fieldset>
          <legend>Sites attribués</legend>
          {sites.length === 0 && <p className="admin-aide">Aucun site pour l'instant.</p>}
          {sites.map((s) => (
            <label key={s.id} className="admin-case">
              <input type="checkbox" checked={choix.includes(s.id)} onChange={() => basculer(s.id)} />{s.nom} <code>{s.id}</code>
            </label>
          ))}
        </fieldset>
      )}
      <label>{utilisateur ? 'Nouveau mot de passe (laisser vide pour ne pas changer)' : 'Mot de passe (10 caractères au moins)'}
        <input type="password" value={motDePasse} required={!utilisateur} minLength={10} autoComplete="new-password"
          onChange={(e) => setMotDePasse(e.target.value)} />
      </label>
      {utilisateur && (
        <label className="admin-case"><input type="checkbox" checked={actif} onChange={(e) => setActif(e.target.checked)} />Compte actif</label>
      )}
      {erreur && <p className="admin-erreur" role="alert">{erreur}</p>}
      <div className="admin-actions">
        <button type="button" className="btn btn-contour" onClick={onFermer}>Annuler</button>
        <button className="btn btn-vert">Enregistrer</button>
      </div>
    </form>
  )
}
