// Petites fonctions partagées par les écrans d'administration.

/** Texte -> identifiant d'adresse, comme côté serveur : « Hôpital Fann » -> hopital-fann. */
export function identifiantPropose(texte: string): string {
  return texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50).replace(/-$/, '')
}

const format = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

export function dateHeure(iso: string | null | undefined): string {
  return iso ? format.format(new Date(iso)) : '—'
}

/** Propose un fichier JSON au téléchargement. */
export function telechargerJson(nomFichier: string, contenu: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(contenu, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nomFichier
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Lit un fichier JSON choisi par l'utilisateur. */
export async function lireJson(fichier: File): Promise<unknown> {
  try {
    return JSON.parse(await fichier.text())
  } catch {
    throw new Error(`« ${fichier.name} » n'est pas un fichier JSON valide.`)
  }
}

/** Largeur et hauteur naturelles d'une image (PNG, JPEG, WebP ou SVG), en pixels. */
export function dimensionsImage(fichier: File): Promise<{ largeur: number; hauteur: number }> {
  return new Promise((ok, echec) => {
    const url = URL.createObjectURL(fichier)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      if (!img.naturalWidth || !img.naturalHeight)
        echec(new Error("Impossible de lire la taille de l'image (pour un SVG, il faut un attribut width/height ou viewBox)."))
      else ok({ largeur: img.naturalWidth, hauteur: img.naturalHeight })
    }
    img.onerror = () => { URL.revokeObjectURL(url); echec(new Error("Ce fichier n'est pas une image lisible.")) }
    img.src = url
  })
}

/** Libellés des actions du journal. */
export const ACTIONS: Record<string, string> = {
  CONNEXION: 'Connexion',
  CONNEXION_REFUSEE: 'Connexion refusée',
  SITE_CREE: 'Site créé',
  SITE_SUPPRIME: 'Site supprimé',
  INFOS_MODIFIEES: 'Infos modifiées',
  PLAN_MODIFIE: 'Plan importé',
  ECHELLE_REGLEE: 'Échelle réglée',
  LIEU_AJOUTE: 'Lieu ajouté',
  LIEU_MODIFIE: 'Lieu modifié',
  LIEU_SUPPRIME: 'Lieu supprimé',
  DEPART_AJOUTE: 'Départ ajouté',
  DEPART_MODIFIE: 'Départ modifié',
  DEPART_SUPPRIME: 'Départ supprimé',
  BROUILLON_IMPORTE: 'campus.json importé',
  ALLEES_MODIFIEES: 'Allées modifiées',
  FICHIER_TELEVERSE: 'Image téléversée',
  PUBLICATION: 'Publication',
  RESTAURATION: 'Restauration',
  COMPTE_CREE: 'Compte créé',
  COMPTE_MODIFIE: 'Compte modifié',
  COMPTE_SUPPRIME: 'Compte supprimé',
}
