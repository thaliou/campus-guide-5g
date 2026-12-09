import type { ReactNode } from 'react'
import { AccueilPage } from '../features/accueil/AccueilPage'
import { AProposPage } from '../features/apropos/AProposPage'
import { EditionPage } from '../features/edition/EditionPage'
import { LieuxPage } from '../features/lieux/LieuxPage'
import { DepartPage } from '../features/orientation/DepartPage'
import { DestinationPage } from '../features/orientation/DestinationPage'
import { SitesPage } from '../features/sites/SitesPage'
import { TrajetPage } from '../features/trajet/TrajetPage'

export interface Page {
  chemin: string
  element: ReactNode
  /** Lien du menu principal (absent = page hors menu). */
  menu?: string
  /** Rubrique du menu mise en surbrillance quand cette page est affichée. */
  rubrique?: string
  /** Lien du menu affiché seulement s'il existe plusieurs sites. */
  plusieursSites?: boolean
}

/**
 * Toutes les pages de l'application.
 * Ajouter une fonctionnalité : créer src/features/<nom>/ puis ajouter une ligne ici.
 */
export const pages: Page[] = [
  { chemin: '/', element: <AccueilPage />, menu: 'Accueil', rubrique: 'accueil' },
  { chemin: '/destination', element: <DestinationPage />, menu: "S'orienter", rubrique: 'orienter' },
  { chemin: '/depart', element: <DepartPage />, rubrique: 'orienter' },
  { chemin: '/trajet/:id', element: <TrajetPage />, rubrique: 'orienter' },
  { chemin: '/lieux', element: <LieuxPage />, menu: 'Les lieux', rubrique: 'lieux' },
  { chemin: '/apropos', element: <AProposPage />, menu: 'À propos de nous', rubrique: 'apropos' },
  { chemin: '/sites', element: <SitesPage />, menu: 'Changer de campus', rubrique: 'sites', plusieursSites: true },
  { chemin: '/edition', element: <EditionPage /> },
]
