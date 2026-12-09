import { useId, useState } from 'react'
import { cheminRessource } from '../../../shared/donnees/ressources'
import { api } from '../api'

interface Props {
  siteId: string
  libelle: string
  valeur: string | undefined
  onChange(chemin: string | undefined): void
}

/** Photo d'un lieu ou de l'accueil : téléversement immédiat, aperçu, retrait. */
export function ChampImage({ siteId, libelle, valeur, onChange }: Props) {
  const id = useId()
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  const choisir = async (f: File | undefined) => {
    if (!f) return
    setEnvoi(true)
    setErreur(null)
    try {
      onChange((await api.televerser(siteId, f)).chemin)
    } catch (e) {
      setErreur((e as Error).message)
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <div className="admin-image">
      <label htmlFor={id}>{libelle}</label>
      {valeur && <img src={cheminRessource(siteId, valeur)} alt="" />}
      <div className="admin-actions">
        <input id={id} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" disabled={envoi}
          onChange={(e) => { choisir(e.target.files?.[0]); e.target.value = '' }} />
        {valeur && <button type="button" className="btn btn-petit btn-contour" onClick={() => onChange(undefined)}>Retirer</button>}
      </div>
      {envoi && <small>Envoi…</small>}
      {erreur && <p className="admin-erreur" role="alert">{erreur}</p>}
    </div>
  )
}
