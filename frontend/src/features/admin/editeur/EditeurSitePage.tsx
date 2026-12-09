import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, ErreurApi, type Brouillon } from '../api'
import { dateHeure } from '../outils'
import { CarteEditeur } from './CarteEditeur'
import { ContexteEditeur, type Mode, type Nouveau, type Onglet, type Selection, type ValeurEditeur } from './contexte'
import { OngletAllees } from './OngletAllees'
import { OngletDeparts } from './OngletDeparts'
import { OngletInfos } from './OngletInfos'
import { OngletLieux } from './OngletLieux'
import { OngletPlan } from './OngletPlan'
import { OngletPublier } from './OngletPublier'

/** Édition du brouillon d'un site : la carte à gauche, les réglages à droite. */
export function EditeurSitePage() {
  const { id = '' } = useParams()
  const [brouillon, setBrouillon] = useState<Brouillon | null>(null)
  const [erreurChargement, setErreurChargement] = useState<string | null>(null)
  const [message, setMessage] = useState<{ texte: string; erreur: boolean; conflit?: boolean } | null>(null)
  const [mode, setMode] = useState<Mode>({ type: 'aucun' })
  const [selection, setSelection] = useState<Selection>(null)
  const [nouveau, setNouveau] = useState<Nouveau>(null)
  const [onglet, setOnglet] = useState<Onglet>('plan')

  const charger = useCallback(() => {
    api.brouillon(id).then((b) => {
      setBrouillon(b)
      // Site déjà configuré : on ouvre sur les lieux ; site neuf : sur le plan
      setOnglet((o) => (o === 'plan' && b.document.carte ? 'lieux' : o))
    }, (e: Error) => setErreurChargement(e.message))
  }, [id])

  useEffect(charger, [charger])

  const executer = useCallback(async (f: (revision: number) => Promise<Brouillon>, succes?: string) => {
    if (!brouillon) return false
    try {
      setBrouillon(await f(brouillon.revision))
      setMessage(succes ? { texte: succes, erreur: false } : null)
      return true
    } catch (e) {
      const conflit = e instanceof ErreurApi && e.statut === 409
      setMessage({ texte: (e as Error).message, erreur: true, conflit })
      return false
    }
  }, [brouillon])

  const selectionner = useCallback((s: Selection) => {
    setSelection(s)
    setNouveau(null)
    if (s) setOnglet(s.type === 'lieu' ? 'lieux' : s.type === 'depart' ? 'departs' : 'allees')
  }, [])

  const annoncer = useCallback((texte: string) => setMessage({ texte, erreur: false }), [])

  const valeur = useMemo<ValeurEditeur | null>(() => brouillon && ({
    siteId: id, brouillon, doc: brouillon.document, executer, annoncer, mode, setMode, selection, selectionner,
    nouveau, setNouveau, onglet, setOnglet,
  }), [id, brouillon, executer, annoncer, mode, selection, selectionner, nouveau, onglet])

  if (erreurChargement) return <p className="admin-erreur">{erreurChargement} <Link to="/admin">Retour aux sites</Link></p>
  if (!valeur) return <p className="admin-info">Chargement du brouillon…</p>
  const doc = valeur.doc
  const onglets: [Onglet, string][] = [
    ['plan', 'Plan'],
    ['allees', `Allées (${doc.aretes.length})`],
    ['lieux', `Lieux (${doc.lieux.length})`],
    ['departs', `Départs (${doc.departs.length})`],
    ['infos', 'Infos'],
    ['publier', 'Publier'],
  ]

  return (
    <ContexteEditeur value={valeur}>
      <div className="editeur">
        <div className="admin-titre">
          <div>
            <Link to="/admin" className="lien">← Sites</Link>
            <h1>{doc.ecole?.nom ?? id} <small>brouillon</small></h1>
            <small className="admin-aide">Modifié le {dateHeure(valeur.brouillon.modifieLe)}{valeur.brouillon.modifiePar && ` par ${valeur.brouillon.modifiePar}`}
              {' · '}Les visiteurs ne voient vos changements qu'après « Publier ».</small>
          </div>
        </div>
        {message && (
          <p className={message.erreur ? 'admin-erreur' : 'admin-succes'} role={message.erreur ? 'alert' : 'status'}>
            {message.texte}
            {message.conflit && <button className="btn btn-petit btn-contour" onClick={() => { setMessage(null); charger() }}>Recharger</button>}
          </p>
        )}
        <div className="editeur-corps">
          <CarteEditeur />
          <div className="editeur-panneau">
            <div className="editeur-onglets" role="tablist">
              {onglets.map(([o, libelle]) => (
                <button key={o} role="tab" aria-selected={onglet === o} className={onglet === o ? 'actif' : undefined}
                  onClick={() => { setOnglet(o); setMode({ type: 'aucun' }); setNouveau(null); setSelection(null) }}>{libelle}</button>
              ))}
            </div>
            <div className="editeur-onglet" role="tabpanel">
              {onglet === 'plan' && <OngletPlan />}
              {onglet === 'allees' && <OngletAllees />}
              {onglet === 'lieux' && <OngletLieux />}
              {onglet === 'departs' && <OngletDeparts />}
              {onglet === 'infos' && <OngletInfos />}
              {onglet === 'publier' && <OngletPublier />}
            </div>
          </div>
        </div>
      </div>
    </ContexteEditeur>
  )
}
