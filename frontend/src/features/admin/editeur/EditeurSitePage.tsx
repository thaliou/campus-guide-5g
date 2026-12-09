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
import { useGrapheLocal, type EtatEnregistrement } from './useGrapheLocal'

const TEXTES_ENREGISTREMENT: Record<EtatEnregistrement, string> = {
  enregistre: '✓ Enregistré',
  modifie: 'Modifications non enregistrées…',
  envoi: 'Enregistrement…',
  conflit: 'Conflit : le brouillon a été modifié ailleurs',
  erreur: 'Erreur d’enregistrement',
}

/** Où en est l'enregistrement automatique du graphe (« Enregistré / Enregistrement… / Conflit »). */
function EtatEnregistrementAffiche({ etat, onRecharger }: { etat: EtatEnregistrement; onRecharger(): void }) {
  return (
    <div className={`admin-enregistrement ${etat}`} role="status" aria-live="polite">
      {TEXTES_ENREGISTREMENT[etat]}
      {etat === 'conflit' && (
        <button className="btn btn-petit btn-contour" onClick={onRecharger}
          title="Vos modifications non enregistrées seront perdues">Recharger</button>
      )}
    </div>
  )
}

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

  const annoncer = useCallback((texte: string) => setMessage({ texte, erreur: false }), [])
  const signalerErreur = useCallback((texte: string) => setMessage({ texte, erreur: true }), [])

  // Modifications du graphe : appliquées tout de suite, enregistrées par lots, annulables
  const graphe = useGrapheLocal({ siteId: id, brouillon, setBrouillon, annoncer, signalerErreur })
  const { vider, reinitialiser, brouillonActuel, recevoir } = graphe

  const charger = useCallback(() => {
    api.brouillon(id).then((b) => {
      recevoir(b)
      reinitialiser()
      // Site déjà configuré : on ouvre sur les lieux ; site neuf : sur le plan
      setOnglet((o) => (o === 'plan' && b.document.carte ? 'lieux' : o))
    }, (e: Error) => setErreurChargement(e.message))
  }, [id, recevoir, reinitialiser])

  useEffect(charger, [charger])

  /** Une modification hors du graphe (fiche, plan, import…) : le graphe en attente part d'abord. */
  const executer = useCallback(async (f: (revision: number) => Promise<Brouillon>, succes?: string) => {
    await vider()
    const b = brouillonActuel()
    if (!b) return false
    try {
      recevoir(await f(b.revision))
      reinitialiser()
      setMessage(succes ? { texte: succes, erreur: false } : null)
      return true
    } catch (e) {
      const conflit = e instanceof ErreurApi && e.statut === 409
      setMessage({ texte: (e as Error).message, erreur: true, conflit })
      return false
    }
  }, [vider, reinitialiser, brouillonActuel, recevoir])

  const selectionner = useCallback((s: Selection) => {
    setSelection(s)
    setNouveau(null)
    if (s) setOnglet(s.type === 'lieu' ? 'lieux' : s.type === 'depart' ? 'departs' : 'allees')
  }, [])

  const { doc: docVu, modifierGraphe, annuler, retablir, peutAnnuler, peutRetablir, etat: enregistrement } = graphe
  const valeur = useMemo<ValeurEditeur | null>(() => brouillon && docVu && ({
    siteId: id, brouillon, doc: docVu, executer, annoncer, mode, setMode, selection, selectionner,
    nouveau, setNouveau, onglet, setOnglet,
    modifierGraphe, annuler, retablir, peutAnnuler, peutRetablir, enregistrement, recharger: charger,
  }), [id, brouillon, docVu, executer, annoncer, mode, selection, selectionner, nouveau, onglet,
    modifierGraphe, annuler, retablir, peutAnnuler, peutRetablir, enregistrement, charger])

  // Les messages de succès (flottants) s'effacent d'eux-mêmes ; les erreurs restent jusqu'à la prochaine action
  useEffect(() => {
    if (!message || message.erreur) return
    const t = setTimeout(() => setMessage(null), 4000)
    return () => clearTimeout(t)
  }, [message])

  // Ctrl+Z / Ctrl+Y (ou Ctrl+Maj+Z) dans l'onglet Allées, hors des champs de saisie
  useEffect(() => {
    if (onglet !== 'allees') return
    const surTouche = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      const cible = e.target as HTMLElement | null
      if (cible && (cible.tagName === 'INPUT' || cible.tagName === 'TEXTAREA' || cible.isContentEditable)) return
      const touche = e.key.toLowerCase()
      if (touche === 'z' && !e.shiftKey) { e.preventDefault(); annuler() }
      else if (touche === 'y' || (touche === 'z' && e.shiftKey)) { e.preventDefault(); retablir() }
    }
    document.addEventListener('keydown', surTouche)
    return () => document.removeEventListener('keydown', surTouche)
  }, [onglet, annuler, retablir])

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
            <small className="admin-aide">Modifié le {dateHeure(brouillon?.modifieLe)}{brouillon?.modifiePar && ` par ${brouillon.modifiePar}`}
              {' · '}Les visiteurs ne voient vos changements qu'après « Publier ».</small>
          </div>
          <EtatEnregistrementAffiche etat={enregistrement} onRecharger={charger} />
        </div>
        {message && (
          <p className={(message.erreur ? 'admin-erreur' : 'admin-succes') + ' editeur-message'} role={message.erreur ? 'alert' : 'status'}>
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
                  onClick={() => { vider(); setOnglet(o); setMode({ type: 'aucun' }); setNouveau(null); setSelection(null) }}>{libelle}</button>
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
