import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  titre: string
  children: ReactNode
  libelle: string
  /** Action destructrice (supprimer, restaurer) : bouton rouge. */
  danger?: boolean
  onConfirmer(): void
  onAnnuler(): void
}

/** Fenêtre de confirmation (élément <dialog> modal : Échap ou « Annuler » referment sans rien faire). */
export function Confirmation({ titre, children, libelle, danger, onConfirmer, onAnnuler }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    return () => d?.close()
  }, [])

  return (
    <dialog ref={ref} className="admin-dialogue" onCancel={(e) => { e.preventDefault(); onAnnuler() }}>
      <h2>{titre}</h2>
      <div>{children}</div>
      <div className="admin-actions">
        <button className="btn btn-contour" onClick={onAnnuler} autoFocus>Annuler</button>
        <button className={danger ? 'btn btn-rouge' : 'btn btn-vert'} onClick={onConfirmer}>{libelle}</button>
      </div>
    </dialog>
  )
}
