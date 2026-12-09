import { useState, type FormEvent } from 'react'
import { normaliserArete } from '../../../shared/donnees/aretes'
import { Confirmation } from '../Confirmation'
import { useEditeur } from './contexte'
import { useEnvoiAllees } from './useEnvoiAllees'

/** Le graphe des allées : tracer, fusionner, sélectionner un point ou une allée. */
export function OngletAllees() {
  const { doc, mode, setMode, selection, selectionner } = useEditeur()
  if (!doc.carte) return <p className="admin-aide">Importez d'abord le plan du site.</p>

  if (mode.type === 'fusionner') return <Fusion />
  if (selection?.type === 'noeud' && doc.noeuds[selection.id]) return <FichePoint key={selection.id} id={selection.id} />
  if (selection?.type === 'allee') return <FicheAllee key={selection.a + '|' + selection.b} a={selection.a} b={selection.b} />

  return (
    <div className="admin-pile">
      {mode.type === 'tracer' ? (
        <div className="admin-encadre">
          <p><b>Tracé en cours.</b> Cliquez pour poser chaque point ; <b>double-cliquez</b> ou appuyez sur <b>Entrée</b> pour terminer l'allée.</p>
          <p className="admin-aide">Un point posé à moins de 10 pixels (à l'écran) d'un point ou d'une allée existante s'y accroche. Là où le tracé croise une allée, un carrefour est créé.</p>
          <div className="admin-actions">
            <button className="btn btn-contour" onClick={() => setMode({ type: 'aucun' })}>Arrêter de tracer (Échap)</button>
          </div>
        </div>
      ) : (
        <div className="admin-actions">
          <button className="btn btn-vert" onClick={() => { selectionner(null); setMode({ type: 'tracer' }) }}>+ Tracer une allée</button>
          <button className="btn btn-contour" onClick={() => { selectionner(null); setMode({ type: 'fusionner' }) }}>Fusionner deux points</button>
        </div>
      )}
      <p className="admin-aide">
        {Object.keys(doc.noeuds).length} points, {doc.aretes.length} allées. Cliquez sur un point ou une allée pour le modifier ;
        glissez un point pour le déplacer (ses allées suivent). Les points cerclés de rouge sont des portes de lieux ou de départs.
      </p>
    </div>
  )
}

/** Lieux et départs dont ce point est la porte. */
function utilisateurs(doc: ReturnType<typeof useEditeur>['doc'], id: string) {
  return [
    ...doc.lieux.filter((l) => l.noeud === id).map((l) => `« ${l.nom} »`),
    ...doc.departs.filter((d) => d.noeud === id).map((d) => `départ « ${d.nom} »`),
  ]
}

function Fusion() {
  const { doc, mode, setMode } = useEditeur()
  const envoyer = useEnvoiAllees()
  if (mode.type !== 'fusionner') return null
  const nom = (id: string) => doc.noeuds[id]?.nom ?? id
  const fusionner = async () => {
    if (!mode.garde || !mode.absorbe) return
    if (await envoyer([{ type: 'fusionner-noeuds', garde: mode.garde, absorbe: mode.absorbe }], 'Points fusionnés.')) setMode({ type: 'aucun' })
  }
  return (
    <div className="admin-pile">
      <div className="admin-encadre">
        {!mode.garde && <p>Cliquez sur le point <b>à garder</b>.</p>}
        {mode.garde && !mode.absorbe && <p>Point gardé : <b>{nom(mode.garde)}</b>. Cliquez maintenant sur le point <b>à absorber</b>.</p>}
        {mode.garde && mode.absorbe && (
          <>
            <p>Fusionner <b>{nom(mode.absorbe)}</b> dans <b>{nom(mode.garde)}</b> ?</p>
            <p className="admin-aide">Les allées et les portes du second passent au premier, qui garde sa position. Les allées en double disparaissent.</p>
          </>
        )}
        <div className="admin-actions">
          <button className="btn btn-contour" onClick={() => setMode({ type: 'aucun' })}>Annuler</button>
          {mode.garde && mode.absorbe && <button className="btn btn-vert" onClick={fusionner}>Fusionner</button>}
        </div>
      </div>
    </div>
  )
}

function FichePoint({ id }: { id: string }) {
  const { doc, selectionner } = useEditeur()
  const envoyer = useEnvoiAllees()
  const n = doc.noeuds[id]
  const [nom, setNom] = useState(n.nom ?? '')
  const [confirmer, setConfirmer] = useState(false)
  const portes = utilisateurs(doc, id)
  const nbAllees = doc.aretes.map(normaliserArete).filter((e) => e.de === id || e.a === id).length

  const enregistrer = (e: FormEvent) => {
    e.preventDefault()
    envoyer([{ type: 'nommer-noeud', noeud: id, nom }], nom ? `Point nommé « ${nom} ».` : 'Nom du point effacé.')
  }

  const supprimer = async () => {
    setConfirmer(false)
    if (await envoyer([{ type: 'supprimer-noeud', noeud: id }], 'Point supprimé.')) selectionner(null)
  }

  return (
    <form className="admin-pile admin-formulaire" onSubmit={enregistrer}>
      <button type="button" className="lien" onClick={() => selectionner(null)}>← Allées</button>
      <h3>Point <code>{id}</code></h3>
      <p className="admin-aide">{nbAllees} allée{nbAllees > 1 ? 's' : ''} · position [{n.xy[0]}, {n.xy[1]}] · glissez-le sur la carte pour le déplacer.</p>
      {portes.length > 0 && <p className="admin-info">Porte de : {portes.join(', ')}.</p>}
      <label>Nom de repère (facultatif)
        <input value={nom} onChange={(e) => setNom(e.target.value)} maxLength={120} placeholder="Carrefour des sports" />
      </label>
      <p className="admin-aide">Un point nommé est cité dans les étapes de l'itinéraire : « Passez par : Carrefour des sports ».</p>
      <div className="admin-actions">
        <button type="button" className="btn btn-contour danger" onClick={() => setConfirmer(true)}>Supprimer le point</button>
        <button className="btn btn-vert">Enregistrer</button>
      </div>
      {confirmer && (
        <Confirmation titre="Supprimer ce point ?" libelle="Supprimer" danger onConfirmer={supprimer} onAnnuler={() => setConfirmer(false)}>
          <p>Le point et ses {nbAllees} allée{nbAllees > 1 ? 's' : ''} disparaissent du brouillon.</p>
          {portes.length > 0 && (
            <p><b>C'est la porte de {portes.join(', ')}</b> : elle sera recalculée sur l'allée la plus proche
              (une porte choisie à la main redevient automatique).</p>
          )}
        </Confirmation>
      )}
    </form>
  )
}

function FicheAllee({ a, b }: { a: string; b: string }) {
  const { doc, selectionner } = useEditeur()
  const envoyer = useEnvoiAllees()
  const [confirmer, setConfirmer] = useState(false)
  const na = doc.noeuds[a], nb = doc.noeuds[b]
  if (!na || !nb) return null
  const pixels = Math.hypot(na.xy[0] - nb.xy[0], na.xy[1] - nb.xy[1])
  const mpp = doc.carte?.metresParPixel
  const nom = (id: string) => doc.noeuds[id]?.nom ?? id
  const portes = [...utilisateurs(doc, a), ...utilisateurs(doc, b)]

  const supprimer = async () => {
    setConfirmer(false)
    if (await envoyer([{ type: 'supprimer-aretes', aretes: [[a, b]] }], 'Allée supprimée.')) selectionner(null)
  }

  return (
    <div className="admin-pile">
      <button type="button" className="lien" onClick={() => selectionner(null)}>← Allées</button>
      <h3>Allée {nom(a)} – {nom(b)}</h3>
      <p className="admin-aide">Longueur : {mpp ? `${Math.round(pixels * mpp)} m` : `${Math.round(pixels)} pixels (échelle non réglée)`}.</p>
      <div className="admin-actions">
        <button className="btn btn-contour danger" onClick={() => setConfirmer(true)}>Supprimer l'allée</button>
      </div>
      {confirmer && (
        <Confirmation titre="Supprimer cette allée ?" libelle="Supprimer" danger onConfirmer={supprimer} onAnnuler={() => setConfirmer(false)}>
          <p>Les itinéraires ne pourront plus l'emprunter. Ses extrémités disparaissent si plus aucune allée ni aucun lieu ne les utilise.</p>
          {portes.length > 0 && <p>Si la porte de {portes.join(', ')} se retrouve sans allée, elle sera recalculée sur l'allée la plus proche.</p>}
        </Confirmation>
      )}
    </div>
  )
}
