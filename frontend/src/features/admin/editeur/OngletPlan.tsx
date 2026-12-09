import { useState } from 'react'
import { api } from '../api'
import { dimensionsImage } from '../outils'
import { useEditeur } from './contexte'

/** Import du plan (image) et réglage de l'échelle : deux points + leur distance réelle. */
export function OngletPlan() {
  const { siteId, doc, executer, mode, setMode } = useEditeur()
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [metres, setMetres] = useState('')
  const c = doc.carte
  const dejaRempli = doc.lieux.length + doc.departs.length > 0

  const importer = async (f: File | undefined) => {
    if (!f) return
    setEnvoi(true)
    setErreur(null)
    try {
      const { largeur, hauteur } = await dimensionsImage(f)
      const { chemin } = await api.televerser(siteId, f)
      await executer((r) => api.plan(siteId, r, chemin, largeur, hauteur), `Plan importé (${largeur} × ${hauteur} px).`)
    } catch (e) {
      setErreur((e as Error).message)
    } finally {
      setEnvoi(false)
    }
  }

  const points = mode.type === 'echelle' ? mode.points : []
  const pixels = points.length === 2 ? Math.hypot(points[1][0] - points[0][0], points[1][1] - points[0][1]) : 0

  const validerEchelle = async () => {
    const m = Number(metres.replace(',', '.'))
    if (await executer((r) => api.echelle(siteId, r, points[0], points[1], m), 'Échelle enregistrée.')) {
      setMode({ type: 'aucun' })
      setMetres('')
    }
  }

  return (
    <div className="admin-pile">
      <section>
        <h3>Plan du site</h3>
        {c ? (
          <p className="admin-aide">Image actuelle : {c.largeur} × {c.hauteur} pixels.</p>
        ) : (
          <p className="admin-aide">Une image du plan : PNG, JPEG ou SVG (10 Mo au plus). Un plan net et orienté nord en haut est plus lisible.</p>
        )}
        {c && dejaRempli && (
          <p className="admin-avertissement">Les lieux et départs sont positionnés en pixels : un nouveau plan d'une autre taille ou d'un autre cadrage les décalera.</p>
        )}
        <label className="btn btn-contour btn-fichier">
          {envoi ? 'Envoi…' : c ? 'Remplacer le plan…' : 'Choisir le plan…'}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" disabled={envoi}
            onChange={(e) => { importer(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        {erreur && <p className="admin-erreur" role="alert">{erreur}</p>}
      </section>

      {c && (
        <section>
          <h3>Échelle</h3>
          {c.metresParPixel ? (
            <p className="admin-aide">
              1 pixel = <b>{c.metresParPixel.toLocaleString('fr-FR', { maximumFractionDigits: 3 })} m</b>
              {' '}(le plan couvre environ {Math.round(c.largeur * c.metresParPixel)} × {Math.round(c.hauteur * c.metresParPixel)} m).
            </p>
          ) : (
            <p className="admin-avertissement">Échelle non réglée : les distances et temps de marche ne peuvent pas être calculés.</p>
          )}
          {mode.type !== 'echelle' ? (
            <button className="btn btn-vert" onClick={() => setMode({ type: 'echelle', points: [] })}>Régler l'échelle</button>
          ) : (
            <div className="admin-encadre">
              <p>
                {points.length < 2
                  ? `Cliquez sur le plan le ${points.length === 0 ? 'premier' : 'second'} point d'une distance connue (deux angles d'un bâtiment, un terrain de sport…).`
                  : `Distance mesurée sur le plan : ${Math.round(pixels)} pixels. Quelle est la distance réelle ?`}
              </p>
              {points.length === 2 && (
                <label>Distance réelle (mètres)
                  <input inputMode="decimal" value={metres} onChange={(e) => setMetres(e.target.value)} placeholder="ex. 100" autoFocus />
                </label>
              )}
              <div className="admin-actions">
                <button className="btn btn-contour" onClick={() => setMode({ type: 'aucun' })}>Annuler</button>
                {points.length === 2 && <button className="btn btn-vert" disabled={!(Number(metres.replace(',', '.')) > 0)} onClick={validerEchelle}>Valider</button>}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
