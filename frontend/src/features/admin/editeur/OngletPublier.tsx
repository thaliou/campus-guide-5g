import { useEffect, useState } from 'react'
import { api, type EtatPublication, type Version } from '../api'
import { Confirmation } from '../Confirmation'
import { dateHeure, lireJson, telechargerJson } from '../outils'
import { useEditeur } from './contexte'

/** Contrôle du brouillon, publication, historique des versions, import/export campus.json. */
export function OngletPublier() {
  const { siteId, brouillon, executer } = useEditeur()
  const [etat, setEtat] = useState<EtatPublication | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [succes, setSucces] = useState<string | null>(null)
  const [commentaire, setCommentaire] = useState('')
  const [dialogue, setDialogue] = useState<{ type: 'publier' } | { type: 'restaurer'; version: Version } | { type: 'importer'; doc: unknown; nom: string } | null>(null)
  const [recharge, setRecharge] = useState(0)

  // Relu à chaque modification du brouillon (révision) et après chaque publication
  useEffect(() => {
    let annule = false
    api.etatPublication(siteId).then((e) => { if (!annule) setEtat(e) }, (e: Error) => setErreur(e.message))
    return () => { annule = true }
  }, [siteId, brouillon.revision, recharge])

  const publier = async () => {
    setDialogue(null)
    setErreur(null)
    try {
      const v = await api.publier(siteId, brouillon.revision, commentaire)
      setSucces(`Version ${v.numero} publiée : les visiteurs la voient dès maintenant.`)
      setCommentaire('')
    } catch (e) {
      setErreur((e as Error).message)
    }
    setRecharge((x) => x + 1)
  }

  const restaurer = async (v: Version) => {
    setDialogue(null)
    setErreur(null)
    const ok = await executer(async () => {
      const r = await api.restaurer(siteId, v.numero)
      setSucces(`Version ${v.numero} republiée comme version ${r.numero}. Le brouillon a été remis sur cette version.`)
      return api.brouillon(siteId)
    })
    if (!ok) setSucces(null)
    setRecharge((x) => x + 1)
  }

  /** Relie à leur allée les points posés dessus sans y être reliés (découpe de l'allée en ce point). */
  const relier = async () => {
    if (!etat) return
    const n = etat.pointsARelier.length
    await executer(async (r) => (await api.allees(siteId, r, [{ type: 'relier-points', noeuds: etat.pointsARelier }])).brouillon,
      n > 1 ? `${n} points reliés à leur allée.` : 'Point relié à son allée.')
  }

  const importer = async (doc: unknown) => {
    setDialogue(null)
    if (await executer((r) => api.importerBrouillon(siteId, r, doc), 'campus.json importé dans le brouillon.')) setRecharge((x) => x + 1)
  }

  const choisirImport = async (f: File | undefined) => {
    if (!f) return
    try {
      setDialogue({ type: 'importer', doc: await lireJson(f), nom: f.name })
    } catch (e) {
      setErreur((e as Error).message)
    }
  }

  const derniere = etat?.versions[0]?.numero ?? 0
  const bloque = !!etat && etat.problemes.length > 0

  return (
    <div className="admin-pile">
      <section>
        <h3>Publier</h3>
        {!etat && <p className="admin-aide">Contrôle du brouillon…</p>}
        {etat && !etat.aPublier && etat.versions.length > 0 && <p className="admin-succes">Le brouillon est identique à la version en ligne (v{derniere}).</p>}
        {bloque && (
          <div className="admin-erreur">
            <b>Publication impossible tant que ces points ne sont pas corrigés :</b>
            <ul>{etat.problemes.map((p) => <li key={p}>{p}</li>)}</ul>
            {etat.problemes.some((p) => p.includes('inaccessible')) && (
              <p>Un lieu est accessible s'il est relié aux départs par les allées, en respectant les sens uniques.
                Tracez les allées manquantes dans l'onglet « Allées », ou vérifiez le sens des allées à sens unique.</p>
            )}
          </div>
        )}
        {etat && etat.pointsARelier.length > 0 && (
          <div className="admin-avertissement admin-avertissements">
            <b>{etat.pointsARelier.length > 1 ? `${etat.pointsARelier.length} points posés` : 'Un point posé'} sur une allée sans y être relié{etat.pointsARelier.length > 1 ? 's' : ''}</b>
            <p>Sur le plan, le point semble sur l'allée, mais les itinéraires ne peuvent pas passer de l'un à l'autre
              (cela peut rendre des lieux inaccessibles). « Relier » coupe l'allée en ce point.</p>
            <ul>{etat.avertissements.filter((a) => a.startsWith('Point posé')).map((a) => <li key={a}>{a.replace(/^Point posé sur une allée sans y être relié : /, '')}</li>)}</ul>
            <div className="admin-actions">
              <button className="btn btn-petit btn-vert" onClick={relier}>Relier</button>
            </div>
          </div>
        )}
        {etat && !bloque && etat.avertissements.some((a) => !a.startsWith('Point posé')) && (
          <div className="admin-avertissement admin-avertissements">
            <b>À vérifier (la publication reste possible) :</b>
            <ul>{etat.avertissements.filter((a) => !a.startsWith('Point posé')).map((a) => <li key={a}>{a}</li>)}</ul>
            <p>Dans le guide, l'option « Trajet accessible » dira aux visiteurs concernés qu'aucun trajet sans escaliers n'existe.
              Pour y remédier, tracez une allée accessible (rampe, ascenseur) ou corrigez les attributs des allées.</p>
          </div>
        )}
        {etat && !bloque && etat.aPublier && (
          <>
            <label>Commentaire (facultatif)
              <input value={commentaire} onChange={(e) => setCommentaire(e.target.value)} maxLength={300} placeholder="Ajout de la cafétéria" />
            </label>
            <button className="btn btn-vert" onClick={() => setDialogue({ type: 'publier' })}>Publier la version {derniere + 1}</button>
          </>
        )}
        {succes && <p className="admin-succes" role="status">{succes}</p>}
        {erreur && <p className="admin-erreur" role="alert">{erreur}</p>}
      </section>

      <section>
        <h3>Versions publiées</h3>
        {etat && etat.versions.length === 0 && <p className="admin-aide">Jamais publié : le site est invisible des visiteurs.</p>}
        <ol className="admin-versions">
          {etat?.versions.map((v, i) => (
            <li key={v.numero}>
              <div>
                <b>v{v.numero}</b>{i === 0 && <span className="admin-pastille vert">en ligne</span>}
                <small>{dateHeure(v.publieLe)}{v.publiePar && ` · ${v.publiePar}`}</small>
                {v.commentaire && <p>{v.commentaire}</p>}
              </div>
              {i > 0 && <button className="btn btn-petit btn-contour" onClick={() => setDialogue({ type: 'restaurer', version: v })}>Restaurer</button>}
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h3>campus.json</h3>
        <p className="admin-aide">Sauvegarde du brouillon, ou reprise d'un dossier de carte existant.</p>
        <div className="admin-actions">
          <button className="btn btn-contour" onClick={() => api.exportBrouillon(siteId).then((d) => telechargerJson(`${siteId}-campus.json`, d), (e: Error) => setErreur(e.message))}>
            Exporter le brouillon
          </button>
          <label className="btn btn-contour btn-fichier">Importer dans le brouillon…
            <input type="file" accept=".json,application/json" onChange={(e) => { choisirImport(e.target.files?.[0]); e.target.value = '' }} />
          </label>
        </div>
      </section>

      {dialogue?.type === 'publier' && (
        <Confirmation titre={`Publier la version ${derniere + 1} ?`} libelle="Publier" onConfirmer={publier} onAnnuler={() => setDialogue(null)}>
          <p>Les visiteurs verront immédiatement le contenu du brouillon. La version actuelle reste dans l'historique et pourra être restaurée.</p>
        </Confirmation>
      )}
      {dialogue?.type === 'restaurer' && (
        <Confirmation titre={`Restaurer la version ${dialogue.version.numero} ?`} libelle="Restaurer et publier" danger
          onConfirmer={() => restaurer(dialogue.version)} onAnnuler={() => setDialogue(null)}>
          <p>La version {dialogue.version.numero} redevient visible des visiteurs (elle est republiée comme version {derniere + 1}).</p>
          <p><b>Le brouillon est remplacé par cette version</b> : les modifications non publiées seront perdues.</p>
        </Confirmation>
      )}
      {dialogue?.type === 'importer' && (
        <Confirmation titre="Remplacer tout le brouillon ?" libelle="Importer" danger
          onConfirmer={() => importer(dialogue.doc)} onAnnuler={() => setDialogue(null)}>
          <p>Le brouillon sera remplacé par le contenu de <b>{dialogue.nom}</b>. Rien n'est publié tant que vous ne cliquez pas sur « Publier ».</p>
        </Confirmation>
      )}
    </div>
  )
}
