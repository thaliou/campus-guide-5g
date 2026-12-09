import { Link } from 'react-router'
import { useSite } from '../../shared/donnees/useSite'
import { Icone } from '../../shared/ui/Icone'
import { Photo } from '../../shared/ui/Photo'

/** Tous les lieux, une carte par lieu avec sa photo. */
export function LieuxPage() {
  const { campus } = useSite()
  return (
    <section className="conteneur page">
      <div className="page-titre">
        <h1>Les lieux du campus</h1>
        <p>Touchez « Y aller » pour afficher l'itinéraire.</p>
      </div>
      <div className="grille-lieux">
        {campus.lieux.map((l) => (
          <article className="lieu" key={l.id}>
            <Photo src={l.photo} alt={'Photo : ' + l.nom} />
            <div>
              <span className="etiquette">{l.categorie || 'Autres'}</span>
              <h3>{l.nom}</h3>
              <p>{l.description}</p>
              {l.horaires && <p className="horaires"><Icone nom="horloge" />{l.horaires}</p>}
              <Link className="btn btn-vert" to={'/trajet/' + encodeURIComponent(l.id)}>Y aller<Icone nom="fleche" /></Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
