import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, enregistrerJeton, jetonEnregistre, quandSessionExpire, type Compte } from './api'
import { ContexteSession } from './useSession'

/** Session de l'outil d'administration : jeton en sessionStorage, compte relu au chargement. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [compte, setCompte] = useState<Compte | null>(null)
  const [pret, setPret] = useState(() => !jetonEnregistre())
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    quandSessionExpire(() => {
      setCompte(null)
      setMessage('Votre session a expiré : reconnectez-vous.')
    })
    if (!jetonEnregistre()) return
    api.moi().then(setCompte, () => enregistrerJeton(null)).finally(() => setPret(true))
  }, [])

  const connecter = useCallback(async (identifiant: string, motDePasse: string) => {
    const r = await api.connexion(identifiant, motDePasse)
    enregistrerJeton(r.jeton)
    setMessage(null)
    setCompte(r.compte)
  }, [])

  const deconnecter = useCallback(() => {
    enregistrerJeton(null)
    setMessage(null)
    setCompte(null)
  }, [])

  const valeur = useMemo(() => ({ compte, message, connecter, deconnecter }), [compte, message, connecter, deconnecter])
  if (!pret) return <div className="admin-chargement">Chargement…</div>
  return <ContexteSession value={valeur}>{children}</ContexteSession>
}
