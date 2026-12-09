/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** « api » (défaut) : microservices ; « statique » : data/campus.json, itinéraire calculé dans le navigateur. */
  readonly VITE_SOURCE_DONNEES?: 'api' | 'statique'
  /** « 5g » : textes adaptés à un déploiement derrière un cœur 5G. */
  readonly VITE_RESEAU?: '5g'
  /** Site par défaut (adresses sans ?site=, anciens QR codes de l'EPT) ; en version statique, le seul site. Défaut : ept. */
  readonly VITE_SITE?: string
  /** « false » : pas d'outil d'administration (/admin) dans l'application (déploiement 5g, version statique). */
  readonly VITE_ADMIN?: 'true' | 'false'
}
