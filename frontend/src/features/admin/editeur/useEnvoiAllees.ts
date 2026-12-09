import { useCallback } from 'react'
import { api } from '../api'
import type { Operation } from '../graphe/moteur'
import { useEditeur } from './contexte'

/** Envoie un lot de modifications du graphe ; prévient si des portes de lieux ou de départs ont été recalculées. */
export function useEnvoiAllees() {
  const { siteId, executer, annoncer } = useEditeur()
  return useCallback(async (operations: Operation[], succes: string) => {
    let portes: string[] = []
    const ok = await executer(async (r) => {
      const res = await api.allees(siteId, r, operations)
      portes = res.portesRecalculees
      return res.brouillon
    }, succes)
    if (ok && portes.length)
      annoncer(`${succes} Porte recalculée sur l'allée la plus proche pour : ${portes.join(', ')}.`)
    return ok
  }, [siteId, executer, annoncer])
}
