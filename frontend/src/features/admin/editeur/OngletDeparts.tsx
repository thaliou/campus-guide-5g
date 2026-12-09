import { useState, type FormEvent } from 'react'
import type { Depart } from '../../../shared/donnees/types'
import { api } from '../api'
import { Confirmation } from '../Confirmation'
import { ChoixPorte } from './ChoixPorte'
import { useEditeur } from './contexte'

/** Adresse encodée dans le QR code d'un départ. */
function adresseQr(siteId: string, departId: string) {
  return `${location.origin}${location.pathname}?site=${encodeURIComponent(siteId)}&depart=${encodeURIComponent(departId)}`
}

/** Les points de départ (un QR code affiché à chacun) : placement, nom, adresse du QR code. */
export function OngletDeparts() {
  const { doc, mode, setMode, selection, selectionner, nouveau, setNouveau } = useEditeur()
  if (!doc.carte) return <p className="admin-aide">Importez d'abord le plan du site.</p>

  const choisi = selection?.type === 'depart' ? doc.departs.find((d) => d.id === selection.id) : undefined
  if (nouveau?.type === 'depart') return <FicheDepart key="nouveau" onFermer={() => setNouveau(null)} />
  if (choisi) return <FicheDepart key={choisi.id} depart={choisi} onFermer={() => selectionner(null)} />

  return (
    <div className="admin-pile">
      {mode.type === 'placer-depart' ? (
        <div className="admin-encadre">
          <p>Cliquez sur le plan, là où le QR code sera affiché.</p>
          <button className="btn btn-contour" onClick={() => setMode({ type: 'aucun' })}>Annuler</button>
        </div>
      ) : (
        <button className="btn btn-vert" onClick={() => { setNouveau(null); setMode({ type: 'placer-depart' }) }}>+ Placer un départ</button>
      )}
      {doc.departs.length === 0 && <p className="admin-info">Aucun départ pour l'instant.</p>}
      <ul className="admin-liste">
        {doc.departs.map((d) => (
          <li key={d.id}>
            <button onClick={() => selectionner({ type: 'depart', id: d.id })}><b>{d.nom}</b><small><code>{d.id}</code></small></button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function FicheDepart({ depart, onFermer }: { depart?: Depart; onFermer(): void }) {
  const { siteId, doc, executer, nouveau, selectionner } = useEditeur()
  const [nom, setNom] = useState(depart?.nom ?? '')
  const [confirmer, setConfirmer] = useState(false)

  const enregistrer = async (e: FormEvent) => {
    e.preventDefault()
    if (depart) {
      await executer((r) => api.modifierDepart(siteId, r, depart.id, nom), `« ${nom} » enregistré.`)
    } else if (nouveau) {
      const avant = new Set(doc.departs.map((d) => d.id))
      let cree: string | undefined
      const ok = await executer(async (r) => {
        const b = await api.ajouterDepart(siteId, r, nom, nouveau.xy)
        cree = b.document.departs.find((d) => !avant.has(d.id))?.id
        return b
      }, `« ${nom} » ajouté.`)
      if (ok && cree) selectionner({ type: 'depart', id: cree })
    }
  }

  const supprimer = async () => {
    setConfirmer(false)
    if (depart && await executer((r) => api.supprimerDepart(siteId, r, depart.id), `« ${depart.nom} » supprimé.`)) onFermer()
  }

  return (
    <form className="admin-pile admin-formulaire" onSubmit={enregistrer}>
      <button type="button" className="lien" onClick={onFermer}>← Tous les départs</button>
      <h3>{depart ? depart.nom : 'Nouveau départ'}</h3>
      <label>Nom affiché aux visiteurs<input value={nom} onChange={(e) => setNom(e.target.value)} required maxLength={120} autoFocus={!depart} placeholder="Entrée principale" /></label>
      {depart && <ChoixPorte cible="depart" id={depart.id} noeud={depart.noeud} manuelle={depart.porteManuelle === true} />}
      {depart && (
        <div className="admin-encadre">
          <p>Adresse du QR code (identifiant <code>{depart.id}</code>, définitif) :</p>
          <code className="admin-url">{adresseQr(siteId, depart.id)}</code>
          <p className="admin-aide">Les affiches QR en PDF arriveront en phase 3.</p>
        </div>
      )}
      <div className="admin-actions">
        {depart && <button type="button" className="btn btn-contour danger" onClick={() => setConfirmer(true)}>Supprimer</button>}
        <button className="btn btn-vert">{depart ? 'Enregistrer' : 'Ajouter le départ'}</button>
      </div>
      {confirmer && depart && (
        <Confirmation titre={`Supprimer « ${depart.nom} » ?`} libelle="Supprimer" danger onConfirmer={supprimer} onAnnuler={() => setConfirmer(false)}>
          <p>Après publication, le QR code déjà imprimé pour ce départ ne mènera plus à un point de départ :
            le visiteur devra choisir où il se trouve.</p>
        </Confirmation>
      )}
    </form>
  )
}
