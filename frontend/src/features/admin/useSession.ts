import { createContext, use } from 'react'
import type { Compte } from './api'

export interface ValeurSession {
  /** Compte connecté, ou null (écran de connexion). */
  compte: Compte | null
  /** Message affiché sur l'écran de connexion (session expirée…). */
  message: string | null
  connecter(identifiant: string, motDePasse: string): Promise<void>
  deconnecter(): void
}

export const ContexteSession = createContext<ValeurSession | null>(null)

/** La session de l'outil d'administration, fournie par <SessionProvider>. */
export function useSession(): ValeurSession {
  const v = use(ContexteSession)
  if (!v) throw new Error('useSession doit être utilisé sous <SessionProvider>')
  return v
}
