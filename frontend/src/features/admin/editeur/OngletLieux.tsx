import { useState, type FormEvent } from 'react'
import type { Lieu } from '../../../shared/donnees/types'
import { api, type SaisieLieu } from '../api'
import { Confirmation } from '../Confirmation'
import { ChampImage } from './ChampImage'
import { ChoixPorte } from './ChoixPorte'
import { useEditeur } from './contexte'

/** Les destinations du site : liste, placement sur la carte, fiche. */
export function OngletLieux() {
  const { doc, mode, setMode, selection, selectionner, nouveau, setNouveau } = useEditeur()
  if (!doc.carte) return <p className="admin-aide">Importez d'abord le plan du site.</p>

  const choisi = selection?.type === 'lieu' ? doc.lieux.find((l) => l.id === selection.id) : undefined
  const enCreation = nouveau?.type === 'lieu'

  if (enCreation) return <FicheLieu key="nouveau" onFermer={() => setNouveau(null)} />
  if (choisi) return <FicheLieu key={choisi.id} lieu={choisi} onFermer={() => selectionner(null)} />

  return (
    <div className="admin-pile">
      {mode.type === 'placer-lieu' ? (
        <div className="admin-encadre">
          <p>Cliquez sur le plan, à l'entrée du lieu.</p>
          <button className="btn btn-contour" onClick={() => setMode({ type: 'aucun' })}>Annuler</button>
        </div>
      ) : (
        <button className="btn btn-vert" onClick={() => { setNouveau(null); setMode({ type: 'placer-lieu' }) }}>+ Placer un lieu</button>
      )}
      <p className="admin-aide">Glissez un marqueur pour le déplacer : son point d'accès à l'allée la plus proche (point gris) suit.</p>
      {doc.lieux.length === 0 && <p className="admin-info">Aucun lieu pour l'instant.</p>}
      <ul className="admin-liste">
        {doc.lieux.map((l) => (
          <li key={l.id}>
            <button onClick={() => selectionner({ type: 'lieu', id: l.id })}>
              <b>{l.nom}</b><small>{l.categorie ?? 'Sans catégorie'}{!l.photo && ' · sans photo'}</small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function FicheLieu({ lieu, onFermer }: { lieu?: Lieu; onFermer(): void }) {
  const { siteId, doc, executer, nouveau, selectionner } = useEditeur()
  const [f, setF] = useState<SaisieLieu>({
    nom: lieu?.nom ?? '', categorie: lieu?.categorie ?? '', description: lieu?.description ?? '',
    horaires: lieu?.horaires ?? '', photo: lieu?.photo,
  })
  const [confirmer, setConfirmer] = useState(false)
  const categories = [...new Set(doc.lieux.map((l) => l.categorie).filter((c): c is string => !!c))]
  const champ = (k: keyof SaisieLieu) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  const enregistrer = async (e: FormEvent) => {
    e.preventDefault()
    if (lieu) {
      await executer((r) => api.modifierLieu(siteId, r, lieu.id, f), `« ${f.nom} » enregistré.`)
    } else if (nouveau) {
      const avant = new Set(doc.lieux.map((l) => l.id))
      let cree: string | undefined
      const ok = await executer(async (r) => {
        const b = await api.ajouterLieu(siteId, r, { ...f, xy: nouveau.xy })
        cree = b.document.lieux.find((l) => !avant.has(l.id))?.id
        return b
      }, `« ${f.nom} » ajouté.`)
      if (ok && cree) selectionner({ type: 'lieu', id: cree })
    }
  }

  const supprimer = async () => {
    setConfirmer(false)
    if (lieu && await executer((r) => api.supprimerLieu(siteId, r, lieu.id), `« ${lieu.nom} » supprimé.`)) onFermer()
  }

  return (
    <form className="admin-pile admin-formulaire" onSubmit={enregistrer}>
      <button type="button" className="lien" onClick={onFermer}>← Tous les lieux</button>
      <h3>{lieu ? lieu.nom : 'Nouveau lieu'}</h3>
      {lieu && <p className="admin-aide">Identifiant : <code>{lieu.id}</code> (dans les adresses, ne change pas). Glissez le marqueur pour le déplacer.</p>}
      {lieu && <ChoixPorte cible="lieu" id={lieu.id} noeud={lieu.noeud} manuelle={lieu.porteManuelle === true} />}
      <label>Nom<input value={f.nom} onChange={champ('nom')} required maxLength={120} autoFocus={!lieu} /></label>
      <label>Catégorie
        <input value={f.categorie} onChange={champ('categorie')} maxLength={80} list="categories-lieux" placeholder="Administration, Cours, Santé…" />
        <datalist id="categories-lieux">{categories.map((c) => <option key={c} value={c} />)}</datalist>
      </label>
      <label>Description<textarea value={f.description} onChange={champ('description')} maxLength={1000} rows={4} /></label>
      <label>Horaires<input value={f.horaires} onChange={champ('horaires')} maxLength={300} placeholder="Lun–ven 8 h–18 h" /></label>
      <ChampImage siteId={siteId} libelle="Photo du bâtiment" valeur={f.photo} onChange={(photo) => setF((x) => ({ ...x, photo }))} />
      <div className="admin-actions">
        {lieu && <button type="button" className="btn btn-contour danger" onClick={() => setConfirmer(true)}>Supprimer</button>}
        <button className="btn btn-vert">{lieu ? 'Enregistrer' : 'Ajouter le lieu'}</button>
      </div>
      {confirmer && lieu && (
        <Confirmation titre={`Supprimer « ${lieu.nom} » ?`} libelle="Supprimer" danger onConfirmer={supprimer} onAnnuler={() => setConfirmer(false)}>
          <p>Le lieu disparaît du brouillon. Les visiteurs le verront encore jusqu'à la prochaine publication ;
            une version publiée peut toujours être restaurée.</p>
        </Confirmation>
      )}
    </form>
  )
}
