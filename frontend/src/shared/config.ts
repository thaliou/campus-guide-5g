// Réglages choisis à la construction (variables VITE_*, voir .env.example).

/** Déployé derrière un cœur 5G (VITE_RESEAU=5g) ou sur un réseau ordinaire. Ne change que les textes affichés. */
export const SUR_RESEAU_5G = import.meta.env.VITE_RESEAU === '5g'

export const NOM_RESEAU = SUR_RESEAU_5G ? 'réseau 5G' : 'réseau du campus'
