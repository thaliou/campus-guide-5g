import { describe, expect, it } from 'vitest'
import { Historique } from './historique'

/** Simule l'éditeur : un état courant, des modifications, annuler et rétablir. */
function editeur(limite?: number) {
  const h = new Historique<number>(limite)
  let etat = 0
  return {
    get etat() { return etat },
    h,
    modifier(v: number) { h.enregistrer(etat); etat = v },
    annuler() { const e = h.annuler(etat); if (e !== undefined) etat = e },
    retablir() { const e = h.retablir(etat); if (e !== undefined) etat = e },
  }
}

describe('annuler / rétablir', () => {
  it('annule puis rétablit dans l’ordre', () => {
    const e = editeur()
    e.modifier(1); e.modifier(2); e.modifier(3)
    e.annuler(); expect(e.etat).toBe(2)
    e.annuler(); expect(e.etat).toBe(1)
    e.retablir(); expect(e.etat).toBe(2)
    e.retablir(); expect(e.etat).toBe(3)
    expect(e.h.peutRetablir).toBe(false)
  })

  it('remonte au moins 50 étapes', () => {
    const e = editeur()
    for (let i = 1; i <= 60; i++) e.modifier(i)
    for (let i = 0; i < 50; i++) e.annuler()
    expect(e.etat).toBe(10)
    for (let i = 0; i < 50; i++) e.retablir()
    expect(e.etat).toBe(60)
  })

  it('oublie les états au-delà de la limite (100 par défaut)', () => {
    const e = editeur()
    for (let i = 1; i <= 130; i++) e.modifier(i)
    for (let i = 0; i < 200; i++) e.annuler()
    expect(e.etat).toBe(30)
    expect(e.h.peutAnnuler).toBe(false)
  })

  it('une nouvelle modification efface ce qui avait été annulé', () => {
    const e = editeur()
    e.modifier(1); e.modifier(2)
    e.annuler()
    e.modifier(5)
    expect(e.h.peutRetablir).toBe(false)
    e.retablir(); expect(e.etat).toBe(5)
    e.annuler(); expect(e.etat).toBe(1)
  })

  it('rien à annuler ni à rétablir au départ', () => {
    const e = editeur()
    e.annuler(); e.retablir()
    expect(e.etat).toBe(0)
  })
})
