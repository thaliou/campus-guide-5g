// Adresse d'arrivée, lue avant que le routeur n'ajoute « #/ » à l'adresse.
const params = new URLSearchParams(window.location.search)
const sansPage = window.location.hash === '' || window.location.hash === '#/'
let dejaTraite = false

/**
 * Page à ouvrir au premier affichage, ou null :
 *  - ?edit=1 (ancienne adresse du mode édition) -> /edition ;
 *  - QR code (?depart=…) sans page précise      -> droit au choix de la destination.
 */
export function pageDemandeeAuDemarrage(departValide: boolean): string | null {
  if (dejaTraite) return null
  dejaTraite = true
  if (params.has('edit')) return '/edition'
  if (sansPage && departValide) return '/destination'
  return null
}
