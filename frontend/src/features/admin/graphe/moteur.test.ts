import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Depart, Lieu } from '../../../shared/donnees/types'
import { appliquer, depuisPlan, versPlan, type Graphe, type Operation } from './moteur'

// Les cas communs du moteur de graphe (tests/graphe/cas.json), joués aussi par campus-service (JUnit) :
// le moteur de l'éditeur et le serveur doivent donner exactement le même graphe.
interface Cas {
  nom: string
  graphe: Graphe
  operations: Operation[]
  attendu?: {
    noeuds: Graphe['noeuds']
    aretes: Graphe['aretes']
    lieux?: Record<string, { noeud: string; porteManuelle: boolean }>
    departs?: Record<string, { noeud: string; porteManuelle: boolean }>
    portesRecalculees?: string[]
  }
  erreur?: string
}

const { cas } = JSON.parse(readFileSync(new URL('../../../../../tests/graphe/cas.json', import.meta.url), 'utf8')) as { cas: Cas[] }

const portes = (liste: (Lieu | Depart)[]) =>
  Object.fromEntries(liste.map((x) => [x.id, { noeud: x.noeud, porteManuelle: x.porteManuelle === true }]))

describe('moteur du graphe : cas communs avec campus-service', () => {
  it.each(cas.map((c) => [c.nom, c] as const))('%s', (_, c) => {
    const p = versPlan(structuredClone(c.graphe))
    if (c.erreur) {
      expect(() => appliquer(p, c.operations)).toThrow(c.erreur)
      return
    }
    const repares = appliquer(p, c.operations)
    const r = depuisPlan(p)
    const a = c.attendu!
    expect(r.noeuds).toEqual(a.noeuds)
    expect(r.aretes).toEqual(a.aretes)
    if (a.lieux) for (const [id, v] of Object.entries(a.lieux)) expect(portes(r.lieux)[id]).toEqual(v)
    if (a.departs) for (const [id, v] of Object.entries(a.departs)) expect(portes(r.departs)[id]).toEqual(v)
    expect(repares).toEqual(a.portesRecalculees ?? [])
  })
})
