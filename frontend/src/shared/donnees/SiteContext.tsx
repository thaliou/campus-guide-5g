import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { source } from './source'
import type { CampusApercu, SiteResume } from './types'
import { ContexteSite } from './useSite'

// Site et départ vivent dans l'adresse, avant le « # » (?site=uam&depart=entree-sud) : c'est ce qu'encodent
// les QR codes, et un rechargement de la page les conserve.
// Les anciens QR codes de l'EPT (?depart=entree, sans site) ouvrent le site par défaut.
const SITE_PAR_DEFAUT = import.meta.env.VITE_SITE || 'ept'
const parametre = (nom: string) => new URLSearchParams(window.location.search).get(nom)

function ecrireAdresse(site: string, depart?: string) {
  const p = new URLSearchParams({ site })
  if (depart) p.set('depart', depart)
  history.replaceState(history.state, '', '?' + p + location.hash)
}

/** Charge la liste des sites, puis le site courant, et les fournit à toutes les pages. */
export function SiteProvider({ children }: { children: ReactNode }) {
  const [sites, setSites] = useState<SiteResume[] | null>(null)
  const [idSite, setIdSite] = useState(() => parametre('site'))
  const [idDepart, setIdDepart] = useState(() => parametre('depart'))
  const [charge, setCharge] = useState<{ id: string; campus: CampusApercu } | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    source.sites().then(setSites, (e: Error) => setErreur(e.message))
  }, [])

  // Site demandé, sinon le site par défaut, sinon le premier
  const site = sites && (sites.find((s) => s.id === idSite) ?? sites.find((s) => s.id === SITE_PAR_DEFAUT) ?? sites[0])
  const siteInconnu = !!sites && !!idSite && site?.id !== idSite

  useEffect(() => {
    if (!site) return
    let annule = false
    source.site(site.id).then(
      (campus) => { if (!annule) setCharge({ id: site.id, campus }) },
      (e: Error) => { if (!annule) setErreur(e.message) },
    )
    return () => { annule = true }
  }, [site])

  const choisirDepart = useCallback((id: string) => {
    if (!site) return
    setIdDepart(id)
    ecrireAdresse(site.id, id)
  }, [site])

  const choisirSite = useCallback((id: string) => {
    setIdSite(id)
    setIdDepart(null)   // les départs d'un site n'existent pas dans un autre
    ecrireAdresse(id)
  }, [])

  const valeur = useMemo(() => {
    if (!sites || !site || charge?.id !== site.id) return null
    const campus = charge.campus
    return { sites, site, campus, depart: campus.departs.find((d) => d.id === idDepart), choisirDepart, choisirSite }
  }, [sites, site, charge, idDepart, choisirDepart, choisirSite])

  if (erreur) return <div className="conteneur"><div className="alerte">Erreur : {erreur}</div></div>
  if (sites && sites.length === 0) return <div className="conteneur"><div className="alerte">Aucun site n'a encore été importé.</div></div>
  if (!valeur) return <div className="conteneur page chargement">Chargement du campus…</div>
  return (
    <ContexteSite value={valeur}>
      {siteInconnu && (
        <div className="conteneur"><div className="alerte">Site « {idSite} » inconnu : affichage de {valeur.site.nom}.</div></div>
      )}
      {children}
    </ContexteSite>
  )
}
