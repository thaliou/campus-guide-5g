import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { plusCourtChemin } from './itineraire'
import type { AreteFichier, Noeud } from './types'

// Les cas communs du plus court chemin (tests/itineraires/cas.json), joués aussi par navigation-service (JUnit) :
// le guide hors ligne et le service doivent trouver le même trajet.
interface Requete { de: string; a: string; sansEscaliers?: boolean; chemin: string[] | null; pixels?: number }
interface Cas { nom: string; aretes: AreteFichier[]; requetes: Requete[] }

const racine = JSON.parse(readFileSync(new URL('../../../../tests/itineraires/cas.json', import.meta.url), 'utf8')) as {
  noeuds: Record<string, Noeud>
  cas: Cas[]
}

const requetes = racine.cas.flatMap((c) => c.requetes.map((q) => [
  `${c.nom} — ${q.de} → ${q.a}${q.sansEscaliers ? ' (accessible)' : ''}`, c, q,
] as const))

describe('plus court chemin : cas communs avec navigation-service', () => {
  it.each(requetes)('%s', (_, c, q) => {
    const r = plusCourtChemin({ noeuds: racine.noeuds, aretes: c.aretes }, q.de, q.a, { sansEscaliers: q.sansEscaliers })
    if (q.chemin === null) {
      expect(r).toBeNull()
      return
    }
    expect(r?.chemin).toEqual(q.chemin)
    expect(r?.pixels).toBe(q.pixels)
  })
})
