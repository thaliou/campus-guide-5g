import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ErreurApi, type Brouillon, type DocumentBrouillon } from '../api'
import { Historique } from '../graphe/historique'
import { appliquer, depuisPlan, instantane, versPlan, type EtatGraphe, type Operation } from '../graphe/moteur'

/** Où en est l'enregistrement des modifications du graphe. */
export type EtatEnregistrement = 'enregistre' | 'modifie' | 'envoi' | 'conflit' | 'erreur'

/** Délai d'enregistrement automatique après la dernière modification. */
const DELAI_MS = 2000

interface Options {
  siteId: string
  brouillon: Brouillon | null
  setBrouillon(b: Brouillon): void
  annoncer(texte: string): void
  signalerErreur(texte: string): void
}

/** Le brouillon avec un graphe modifié (nœuds, allées, portes) ; le reste du document ne change pas. */
function avecGraphe(doc: DocumentBrouillon, plan: ReturnType<typeof versPlan>): DocumentBrouillon {
  const g = depuisPlan(plan)
  return { ...doc, noeuds: g.noeuds, aretes: g.aretes, lieux: g.lieux, departs: g.departs }
}

/** Applique des opérations au document avec le moteur de l'éditeur (le même que celui du serveur). */
function calculer(doc: DocumentBrouillon, ops: Operation[]) {
  const plan = versPlan({ ...doc, carte: doc.carte && { largeur: doc.carte.largeur, hauteur: doc.carte.hauteur } })
  const repares = appliquer(plan, ops)
  return { doc: avecGraphe(doc, plan), repares }
}

/**
 * Modifications du graphe des allées dans l'éditeur : appliquées tout de suite à l'écran (moteur local), envoyées
 * par lots au serveur DELAI_MS après la dernière, annulables (Ctrl+Z / Ctrl+Y, 100 étapes). Le serveur fait autorité :
 * après chaque envoi, l'éditeur repart de son brouillon (et y rejoue ce qui reste à envoyer).
 */
export function useGrapheLocal({ siteId, brouillon, setBrouillon, annoncer, signalerErreur }: Options) {
  const [local, setLocal] = useState<DocumentBrouillon | null>(null)
  const [etat, setEtat] = useState<EtatEnregistrement>('enregistre')
  // Annuler / rétablir possibles (copie de l'historique pour l'affichage des boutons)
  const [pile, setPile] = useState({ annuler: false, retablir: false })

  const file = useRef<Operation[]>([])
  const envoiEnCours = useRef<Promise<void> | null>(null)
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null)
  const historique = useRef(new Historique<EtatGraphe>(100))
  const majPile = useCallback(() => setPile({ annuler: historique.current.peutAnnuler, retablir: historique.current.peutRetablir }), [])
  const dernierBrouillon = useRef(brouillon)
  const affiche = local ?? brouillon?.document ?? null
  const docAffiche = useRef(affiche)
  const etatCourant = useRef(etat)
  const planifier = useRef<() => void>(() => {})
  useEffect(() => {
    docAffiche.current = affiche
    etatCourant.current = etat
  })
  useEffect(() => { dernierBrouillon.current = brouillon }, [brouillon])

  /** Le dernier brouillon reçu du serveur (sa révision sert à la prochaine écriture). */
  const brouillonActuel = useCallback(() => dernierBrouillon.current, [])
  const recevoir = useCallback((b: Brouillon) => {
    dernierBrouillon.current = b
    setBrouillon(b)
  }, [setBrouillon])

  const envoyer = useCallback(async (): Promise<void> => {
    if (minuterie.current) { clearTimeout(minuterie.current); minuterie.current = null }
    if (envoiEnCours.current) return envoiEnCours.current
    if (file.current.length === 0 || !dernierBrouillon.current) return
    const ops = file.current.splice(0)
    setEtat('envoi')
    const envoi = (async () => {
      try {
        const res = await api.allees(siteId, dernierBrouillon.current!.revision, ops)
        dernierBrouillon.current = res.brouillon
        setBrouillon(res.brouillon)
        if (file.current.length) {
          // Des modifications ont été faites pendant l'envoi : on les rejoue sur la version du serveur
          setLocal(calculer(res.brouillon.document, file.current).doc)
          setEtat('modifie')
        } else {
          setLocal(null)
          setEtat('enregistre')
        }
      } catch (e) {
        if (e instanceof ErreurApi && e.statut === 409) {
          file.current.unshift(...ops)
          setEtat('conflit')
        } else {
          // Refusé par le serveur : on revient à sa version
          file.current = []
          setLocal(null)
          historique.current.vider()
          majPile()
          setEtat('erreur')
          signalerErreur(`Modification refusée par le serveur : ${(e as Error).message}`)
        }
      } finally {
        envoiEnCours.current = null
      }
    })()
    envoiEnCours.current = envoi
    await envoi
    if (file.current.length && etatCourant.current !== 'conflit') planifier.current()
  }, [siteId, setBrouillon, signalerErreur, majPile])

  useEffect(() => {
    planifier.current = () => {
      if (minuterie.current) clearTimeout(minuterie.current)
      minuterie.current = setTimeout(() => { envoyer() }, DELAI_MS)
    }
  }, [envoyer])

  /** Applique des modifications du graphe : tout de suite à l'écran, puis au serveur avec le prochain lot. */
  const modifierGraphe = useCallback((ops: Operation[], succes: string): boolean => {
    const courant = docAffiche.current
    if (!courant) return false
    let resultat: ReturnType<typeof calculer>
    try {
      resultat = calculer(courant, ops)
    } catch (e) {
      signalerErreur((e as Error).message)
      return false
    }
    historique.current.enregistrer(instantane(courant))
    majPile()
    docAffiche.current = resultat.doc   // plusieurs modifications de suite, avant le prochain rendu
    setLocal(resultat.doc)
    file.current.push(...ops)
    if (etatCourant.current !== 'conflit') setEtat('modifie')
    planifier.current()
    annoncer(resultat.repares.length
      ? `${succes} Porte recalculée sur l'allée la plus proche pour : ${resultat.repares.join(', ')}.`
      : succes)
    return true
  }, [annoncer, signalerErreur, majPile])

  /** Revient à un état du graphe (annuler / rétablir) : à l'écran, et au serveur avec le prochain lot. */
  const revenirA = useCallback((cible: EtatGraphe) => {
    const courant = docAffiche.current
    if (!courant) return
    const op: Operation = { type: 'restaurer-graphe', graphe: cible }
    let doc: DocumentBrouillon
    try {
      doc = calculer(courant, [op]).doc
    } catch (e) {
      signalerErreur((e as Error).message)
      return
    }
    docAffiche.current = doc
    setLocal(doc)
    // L'état visé est complet : il remplace ce qui n'était pas encore envoyé
    file.current = [op]
    setEtat('modifie')
    planifier.current()
    majPile()
  }, [signalerErreur, majPile])

  const annuler = useCallback(() => {
    const courant = docAffiche.current
    if (!courant) return
    const cible = historique.current.annuler(instantane(courant))
    if (cible) { revenirA(cible); annoncer('Modification annulée.') }
  }, [revenirA, annoncer])

  const retablir = useCallback(() => {
    const courant = docAffiche.current
    if (!courant) return
    const cible = historique.current.retablir(instantane(courant))
    if (cible) { revenirA(cible); annoncer('Modification rétablie.') }
  }, [revenirA, annoncer])

  /** Envoie tout ce qui reste à enregistrer (avant une autre action, en quittant l'onglet…). */
  const vider = useCallback(async () => {
    while (file.current.length || envoiEnCours.current) {
      if (etatCourant.current === 'conflit') return
      await envoyer()
      if (envoiEnCours.current) await envoiEnCours.current
    }
  }, [envoyer])

  /** Après une modification faite ailleurs (fiche, import, restauration) : on repart du brouillon du serveur. */
  const reinitialiser = useCallback(() => {
    if (minuterie.current) clearTimeout(minuterie.current)
    file.current = []
    historique.current.vider()
    majPile()
    setLocal(null)
    setEtat('enregistre')
  }, [majPile])

  // Avertir avant de quitter la page avec des modifications non enregistrées
  useEffect(() => {
    const avertir = (e: BeforeUnloadEvent) => {
      if (file.current.length || envoiEnCours.current) e.preventDefault()
    }
    window.addEventListener('beforeunload', avertir)
    return () => window.removeEventListener('beforeunload', avertir)
  }, [])

  // En quittant l'éditeur : envoyer ce qui reste
  useEffect(() => () => { if (file.current.length) envoyer() }, [envoyer])

  return {
    doc: affiche,
    etat,
    brouillonActuel,
    recevoir,
    modifierGraphe,
    annuler,
    retablir,
    peutAnnuler: pile.annuler,
    peutRetablir: pile.retablir,
    vider,
    reinitialiser,
  }
}
