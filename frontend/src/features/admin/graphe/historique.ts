/**
 * Annuler / rétablir : pile des états passés et des états annulés. Toute nouvelle modification efface les états
 * annulés (on ne peut plus les rétablir). Au-delà de la limite, les plus anciens états sont oubliés.
 */
export class Historique<T> {
  private passe: T[] = []
  private futur: T[] = []
  private readonly limite: number

  constructor(limite = 100) {
    this.limite = limite
  }

  /** À appeler avec l'état d'avant chaque modification. */
  enregistrer(avant: T) {
    this.passe.push(avant)
    if (this.passe.length > this.limite) this.passe.shift()
    this.futur = []
  }

  /** L'état à rétablir pour annuler la dernière modification (courant = l'état affiché), ou undefined. */
  annuler(courant: T): T | undefined {
    const e = this.passe.pop()
    if (e !== undefined) this.futur.push(courant)
    return e
  }

  /** L'état à rétablir pour refaire la dernière modification annulée, ou undefined. */
  retablir(courant: T): T | undefined {
    const e = this.futur.pop()
    if (e !== undefined) this.passe.push(courant)
    return e
  }

  get peutAnnuler() { return this.passe.length > 0 }
  get peutRetablir() { return this.futur.length > 0 }

  vider() {
    this.passe = []
    this.futur = []
  }
}
