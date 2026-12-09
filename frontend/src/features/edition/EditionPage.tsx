import L from 'leaflet'
import { useCallback, useEffect, useState } from 'react'
import { versLL, versPixel } from '../../shared/carte/coordonnees'
import { PlanCampus } from '../../shared/carte/PlanCampus'
import { normaliserArete } from '../../shared/donnees/aretes'
import { source } from '../../shared/donnees/source'
import { useSite } from '../../shared/donnees/useSite'
import type { CampusDocument } from '../../shared/donnees/types'

/**
 * Outil pour les organisateurs : chaque clic sur le plan relève les coordonnées d'un nouveau nœud.
 * Le graphe existant est affiché en gris, et on vérifie que chaque lieu est atteignable depuis chaque départ.
 */
export function EditionPage() {
  const { site } = useSite()
  const [campus, setCampus] = useState<CampusDocument | null>(null)
  const [impossibles, setImpossibles] = useState<string[] | null>(null)
  const [releves, setReleves] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    source.siteComplet(site.id).then(setCampus, (e: Error) => setErreur(e.message))
    source.trajetsImpossibles(site.id).then(setImpossibles, (e: Error) => setErreur(e.message))
  }, [site])

  const dessiner = useCallback((map: L.Map, calque: L.LayerGroup) => {
    if (!campus) return
    const c = campus.carte
    campus.aretes.map(normaliserArete).forEach(({ de: a, a: b }) =>
      L.polyline([versLL(c, campus.noeuds[a].xy), versLL(c, campus.noeuds[b].xy)], { color: '#6B7280', weight: 3, dashArray: '6 6' }).addTo(calque))
    Object.entries(campus.noeuds).forEach(([id, n]) =>
      L.circleMarker(versLL(c, n.xy), { radius: 4, color: '#6B7280', fillOpacity: 1 }).addTo(calque).bindTooltip(id))

    // Numérotation n1, n2… en sautant les noms déjà utilisés
    let i = 1
    const auClic = (e: L.LeafletMouseEvent) => {
      const [x, y] = versPixel(c, e.latlng)
      if (x < 0 || y < 0 || x > c.largeur || y > c.hauteur) return   // hors du plan
      while (campus.noeuds['n' + i]) i++
      L.circleMarker(e.latlng, { radius: 6, color: '#C77D16', fillOpacity: 0.8 }).addTo(calque)
        .bindTooltip('n' + i, { permanent: true, direction: 'right' })
      setReleves((r) => r + `"n${i}": {"xy": [${x}, ${y}]},\n`)
      i++
    }
    map.on('click', auClic)
    return () => { map.off('click', auClic) }
  }, [campus])

  if (erreur) return <div className="conteneur page"><div className="alerte">Erreur : {erreur}</div></div>
  if (!campus) return <div className="conteneur page chargement">Chargement du graphe…</div>

  return (
    <section className="conteneur page">
      <PlanCampus carte={campus.carte} className="plan-edition" dessiner={dessiner} />
      <div className="edition">
        <b>Mode édition</b> : chaque clic sur le plan ajoute un point numéroté. Copiez les lignes ci-dessous dans{' '}
        <code>"noeuds"</code> de <code>campus.json</code> du site {site.nom}, puis réimportez-le. Les nœuds et allées déjà définis sont en gris.
        <div className="controle-graphe">
          {impossibles === null ? 'Contrôle du graphe…'
            : impossibles.length ? '⚠ Trajets impossibles : ' + impossibles.join(', ')
            : '✔ Graphe connexe : tous les lieux sont atteignables depuis chaque départ.'}
        </div>
        <textarea readOnly value={releves} />
      </div>
    </section>
  )
}
