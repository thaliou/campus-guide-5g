// Petits pictogrammes en trait (aucune police d'icônes externe : tout marche hors ligne).
const TRACES = {
  boussole: <><circle cx="12" cy="12" r="10" /><polygon points="16.2 7.8 14 14 7.8 16.2 10 10 16.2 7.8" /></>,
  pin: <><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></>,
  qr: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" /></>,
  doigt: <><path d="M9 11V5a2 2 0 0 1 4 0v5" /><path d="M13 10a2 2 0 0 1 4 0v2" /><path d="M17 12a2 2 0 0 1 4 0v3a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.4L4.3 15a2 2 0 0 1 3.4-2L9 15" /></>,
  route: <><circle cx="6" cy="19" r="3" /><circle cx="18" cy="5" r="3" /><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15" /></>,
  horloge: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  fleche: <path d="M5 12h14M13 6l6 6-6 6" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  croix: <path d="M6 6l12 12M18 6L6 18" />,
}

export type NomIcone = keyof typeof TRACES

export function Icone({ nom, className }: { nom: NomIcone; className?: string }) {
  return (
    <svg className={className ? `ic ${className}` : 'ic'} viewBox="0 0 24 24" aria-hidden="true">
      {TRACES[nom]}
    </svg>
  )
}
