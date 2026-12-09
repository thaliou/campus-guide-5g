import { useCallback } from 'react'
import type { Operation } from '../graphe/moteur'
import { useEditeur } from './contexte'

/**
 * Modifie le graphe des allées : la modification s'affiche tout de suite et part au serveur avec le prochain lot
 * (enregistrement automatique). Renvoie faux si elle est impossible (message affiché).
 */
export function useEnvoiAllees() {
  const { modifierGraphe } = useEditeur()
  return useCallback(async (operations: Operation[], succes: string) => modifierGraphe(operations, succes), [modifierGraphe])
}
