import L from 'leaflet'
import type { Carte, Point } from '../donnees/types'

/** Pixel (x, y) du plan, depuis le coin haut-gauche -> coordonnées Leaflet [lat, lng] (axe vertical vers le haut). */
export const versLL = (carte: Carte, [x, y]: Point): L.LatLngTuple => [carte.hauteur - y, x]

/** Inverse de versLL, arrondi au pixel. */
export const versPixel = (carte: Carte, ll: L.LatLng): Point => [Math.round(ll.lng), Math.round(carte.hauteur - ll.lat)]

export const limitesPlan = (carte: Carte): L.LatLngBoundsLiteral => [[0, 0], [carte.hauteur, carte.largeur]]
