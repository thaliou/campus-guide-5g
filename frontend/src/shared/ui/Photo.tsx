import type { ImgHTMLAttributes } from 'react'

const PHOTO_ABSENTE = 'img/photo-absente.svg'

/** Image avec remplacement automatique si le fichier manque. */
export function Photo({ src, ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  return (
    <img
      loading="lazy"
      {...props}
      src={src || PHOTO_ABSENTE}
      onError={(e) => {
        const img = e.currentTarget
        if (!img.src.endsWith(PHOTO_ABSENTE)) img.src = PHOTO_ABSENTE
      }}
    />
  )
}
