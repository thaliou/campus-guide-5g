import { useState, type FormEvent } from 'react'
import { api } from '../api'
import { ChampImage } from './ChampImage'
import { useEditeur } from './contexte'

/** Nom du site et page d'accueil du guide. */
export function OngletInfos() {
  const { siteId, doc, executer } = useEditeur()
  const [nom, setNom] = useState(doc.ecole?.nom ?? '')
  const [titreAccueil, setTitreAccueil] = useState(doc.ecole?.titreAccueil ?? '')
  const [sousTitre, setSousTitre] = useState(doc.ecole?.sousTitre ?? '')
  const [photo, setPhoto] = useState(doc.ecole?.photo)

  const enregistrer = (e: FormEvent) => {
    e.preventDefault()
    executer((r) => api.infos(siteId, r, { nom, titreAccueil, sousTitre, photo }), 'Infos enregistrées.')
  }

  return (
    <form className="admin-pile admin-formulaire" onSubmit={enregistrer}>
      <label>Nom du site<input value={nom} onChange={(e) => setNom(e.target.value)} required maxLength={120} /></label>
      <label>Titre de la page d'accueil<input value={titreAccueil} onChange={(e) => setTitreAccueil(e.target.value)} maxLength={200} placeholder={`Bienvenue à ${nom || '…'}`} /></label>
      <label>Sous-titre<textarea value={sousTitre} onChange={(e) => setSousTitre(e.target.value)} maxLength={400} rows={3} /></label>
      <ChampImage siteId={siteId} libelle="Photo d'accueil" valeur={photo} onChange={setPhoto} />
      <div className="admin-actions"><button className="btn btn-vert">Enregistrer</button></div>
    </form>
  )
}
