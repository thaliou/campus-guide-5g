import { useState, type FormEvent } from 'react'
import { normaliserArete } from '../../../shared/donnees/aretes'
import { Confirmation } from '../Confirmation'
import { useEditeur } from './contexte'
import { useEnvoiAllees } from './useEnvoiAllees'

/** Le graphe des allées : tracer, fusionner, sélectionner un point ou une allée. */
export function OngletAllees() {
  const { doc, mode, setMode, selection, selectionner, annuler, retablir, peutAnnuler, peutRetablir } = useEditeur()
  if (!doc.carte) return <p className="admin-aide">Importez d'abord le plan du site.</p>

  if (mode.type === 'fusionner') return <Fusion />
  if (selection?.type === 'noeud' && doc.noeuds[selection.id]) return <FichePoint key={selection.id} id={selection.id} />
  if (selection?.type === 'aretes') return <FicheAllees key={selection.liste.map((x) => x.join('|')).join(',')} liste={selection.liste} />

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
      <div className="admin-actions">
        <button className="btn btn-petit btn-contour" onClick={annuler} disabled={!peutAnnuler} title="Ctrl+Z">↶ Annuler</button>
        <button className="btn btn-petit btn-contour" onClick={retablir} disabled={!peutRetablir} title="Ctrl+Y">↷ Rétablir</button>
      </div>
      <p className="admin-aide">
        {Object.keys(doc.noeuds).length} points, {doc.aretes.length} allées. Cliquez sur un point ou une allée pour le modifier
        (Maj+clic pour sélectionner plusieurs allées) ;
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

/** Valeur commune d'un attribut dans la sélection, ou « mixte ». */
type Etat = boolean | 'mixte'
const commun = (valeurs: boolean[]): Etat => (valeurs.every((v) => v === valeurs[0]) ? valeurs[0] : 'mixte')

/** Case à trois états : cochée, décochée, ou « mixte » (indéterminée) quand la sélection n'est pas homogène. */
function Case({ libelle, etat, desactivee, aide, onChange }: {
  libelle: string; etat: Etat; desactivee?: boolean; aide?: string; onChange(v: boolean): void
}) {
  return (
    <label className="admin-case" title={aide}>
      <input type="checkbox" checked={etat === true} disabled={desactivee}
        ref={(el) => { if (el) el.indeterminate = etat === 'mixte' }} onChange={(e) => onChange(e.target.checked)} />
      {libelle}{etat === 'mixte' && <small> (mixte)</small>}
    </label>
  )
}

type Attributs = { escalier?: boolean; accessibleFauteuil?: boolean; sensUnique?: boolean; libelle?: string; inverser?: boolean }

/** Une ou plusieurs allées : attributs modifiés ensemble, libellé, suppression. */
function FicheAllees({ liste }: { liste: [string, string][] }) {
  const { doc, selectionner } = useEditeur()
  const envoyer = useEnvoiAllees()
  const [confirmer, setConfirmer] = useState(false)
  const toutes = doc.aretes.map(normaliserArete)
  const choisies = liste
    .map(([u, v]) => toutes.find((x) => (x.de === u && x.a === v) || (x.de === v && x.a === u)))
    .filter((x): x is NonNullable<typeof x> => !!x)
  const [libelle, setLibelle] = useState(() => (new Set(choisies.map((x) => x.libelle ?? '')).size === 1 ? choisies[0]?.libelle ?? '' : ''))
  if (choisies.length === 0) return null

  const nom = (id: string) => doc.noeuds[id]?.nom ?? id
  const longueur = (x: (typeof choisies)[number]) =>
    Math.hypot(doc.noeuds[x.de].xy[0] - doc.noeuds[x.a].xy[0], doc.noeuds[x.de].xy[1] - doc.noeuds[x.a].xy[1])
  const pixels = choisies.reduce((s, x) => s + longueur(x), 0)
  const mpp = doc.carte?.metresParPixel
  const paires = choisies.map((x) => [x.de, x.a] as [string, string])
  const escalier = commun(choisies.map((x) => x.escalier))
  const fauteuil = commun(choisies.map((x) => x.accessibleFauteuil))
  const sens = commun(choisies.map((x) => x.sensUnique))
  const portes = [...new Set(paires.flat())].flatMap((id) => utilisateurs(doc, id))
  const plusieurs = choisies.length > 1
  const titre = plusieurs ? `${choisies.length} allées sélectionnées` : `Allée ${nom(choisies[0].de)} → ${nom(choisies[0].a)}`
  const modifier = (attrs: Attributs, succes: string) => envoyer([{ type: 'modifier-aretes', aretes: paires, ...attrs }], succes)

  const supprimer = async () => {
    setConfirmer(false)
    if (await envoyer([{ type: 'supprimer-aretes', aretes: paires }], plusieurs ? 'Allées supprimées.' : 'Allée supprimée.')) selectionner(null)
  }

  return (
    <div className="admin-pile">
      <button type="button" className="lien" onClick={() => selectionner(null)}>← Allées</button>
      <h3>{titre}</h3>
      <p className="admin-aide">
        Longueur{plusieurs ? ' totale' : ''} : {mpp ? `${Math.round(pixels * mpp)} m` : `${Math.round(pixels)} pixels (échelle non réglée)`}.
        {!plusieurs && " Maj+clic sur d'autres allées pour les modifier ensemble."}
      </p>
      <fieldset className="admin-attributs">
        <legend>Attributs</legend>
        <Case libelle="Escalier" etat={escalier} onChange={(v) => modifier({ escalier: v }, v ? 'Marqué escalier.' : 'Escalier retiré.')} />
        <Case libelle="Accessible en fauteuil / poussette" etat={escalier === true ? false : fauteuil} desactivee={escalier === true}
          aide={escalier === true ? "Un escalier n'est jamais accessible en fauteuil." : undefined}
          onChange={(v) => modifier({ accessibleFauteuil: v }, v ? 'Marqué accessible.' : 'Marqué non accessible.')} />
        <Case libelle="Sens unique" etat={sens} onChange={(v) => modifier({ sensUnique: v }, v ? 'Sens unique (voir la flèche).' : 'Double sens.')} />
        {sens !== false && (
          <button type="button" className="btn btn-petit btn-contour" onClick={() => modifier({ inverser: true }, 'Sens inversé.')}>Inverser le sens</button>
        )}
      </fieldset>
      <form className="admin-formulaire"
        onSubmit={(e) => { e.preventDefault(); modifier({ libelle }, libelle.trim() ? 'Libellé enregistré.' : 'Libellé effacé.') }}>
        <label>Libellé (facultatif)
          <input value={libelle} onChange={(e) => setLibelle(e.target.value)} maxLength={120} placeholder="Allée principale" />
        </label>
        <div className="admin-actions">
          <button type="button" className="btn btn-contour danger" onClick={() => setConfirmer(true)}>
            Supprimer {plusieurs ? `les ${choisies.length} allées` : "l'allée"}
          </button>
          <button className="btn btn-vert">Enregistrer le libellé</button>
        </div>
      </form>
      {confirmer && (
        <Confirmation titre={plusieurs ? `Supprimer ces ${choisies.length} allées ?` : 'Supprimer cette allée ?'} libelle="Supprimer" danger
          onConfirmer={supprimer} onAnnuler={() => setConfirmer(false)}>
          <p>Les itinéraires ne pourront plus les emprunter. Les points qui ne servent plus à rien disparaissent.</p>
          {portes.length > 0 && <p>Si la porte de {portes.join(', ')} se retrouve sans allée, elle sera recalculée sur l'allée la plus proche.</p>}
        </Confirmation>
      )}
    </div>
  )
}
