import { useEditeur } from './contexte'
import { useEnvoiAllees } from './useEnvoiAllees'

/**
 * La porte d'un lieu ou d'un départ (où l'itinéraire rejoint les allées) : automatique, ou choisie à la main sur la
 * carte (un point, ou un point d'une allée). Une porte choisie à la main ne bouge plus quand on déplace le marqueur.
 */
export function ChoixPorte({ cible, id, noeud, manuelle }: { cible: 'lieu' | 'depart'; id: string; noeud: string; manuelle: boolean }) {
  const { mode, setMode, doc } = useEditeur()
  const envoyer = useEnvoiAllees()
  const enChoix = mode.type === 'choisir-porte' && mode.cible === cible && mode.id === id
  const nom = doc.noeuds[noeud]?.nom

  return (
    <div className="admin-encadre">
      <p>
        <b>Porte</b> (où l'itinéraire rejoint les allées) : {manuelle ? <b>choisie à la main</b> : 'automatique, sur l’allée la plus proche du marqueur'}
        {' '}— point <code>{noeud}</code>{nom && ` (${nom})`}.
      </p>
      {manuelle && <p className="admin-aide">Elle ne bouge plus quand vous déplacez le marqueur.</p>}
      {enChoix ? (
        <>
          <p><b>Cliquez sur un point ou sur une allée</b> du plan pour en faire la porte (Échap pour annuler).</p>
          <div className="admin-actions">
            <button type="button" className="btn btn-petit btn-contour" onClick={() => setMode({ type: 'aucun' })}>Annuler</button>
          </div>
        </>
      ) : (
        <div className="admin-actions">
          <button type="button" className="btn btn-petit btn-contour" onClick={() => setMode({ type: 'choisir-porte', cible, id })}>
            Choisir la porte
          </button>
          {manuelle && (
            <button type="button" className="btn btn-petit btn-contour"
              onClick={() => envoyer([{ type: 'porte', cible, id, auto: true }], 'Porte rattachée automatiquement.')}>
              Rattacher automatiquement
            </button>
          )}
        </div>
      )}
    </div>
  )
}
