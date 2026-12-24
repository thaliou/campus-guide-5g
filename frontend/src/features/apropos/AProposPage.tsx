import { MODE_DONNEES } from '../../shared/donnees/source'
import { equipe } from './equipe'

export function AProposPage() {
  return (
    <section className="conteneur page">
      <div className="page-titre">
        <h1>À propos de nous</h1>
        <p>Un projet né au Urban Digital Services Hackathon.</p>
      </div>
      <div className="texte-long">
        <h2>Le projet</h2>
        <p>
          Les nouveaux étudiants se perdent souvent les premiers jours. Le <b>Guide du campus</b> leur indique le plus
          court chemin vers chaque bâtiment, à partir d'un simple QR code : pas d'application à installer, pas de GPS,
          pas de saisie au clavier.
        </p>
      </div>
      <div className="texte-long">
        <h2>Un service local, avec ou sans 5G</h2>
        <p>
          Le guide peut être hébergé sur le réseau de données d'un cœur 5G OpenAirInterface, ou sur n'importe quel
          serveur du campus. Il fonctionne <b>sans aucun accès à Internet</b> : plan, photos et calcul d'itinéraire sont
          tous servis localement.
        </p>
        <div className="chaine"><span>Téléphone (UE)</span><i>→</i><span>gNB</span><i>→</i><span>UPF</span><i>→</i><span>Guide du campus</span></div>
      </div>
      <div className="texte-long">
        <h2>Comment l'itinéraire est calculé</h2>
        <p>
          Les allées du campus forment un graphe : des points (portes, carrefours) reliés par des chemins. L'algorithme
          de <b>Dijkstra</b> y cherche le plus court chemin,{' '}
          {MODE_DONNEES === 'api' ? 'sur le serveur du campus' : 'directement dans votre navigateur'}. Le temps de
          marche est estimé à 4,5 km/h.
        </p>
      </div>
      <div className="texte-long">
        <h2>L'équipe</h2>
        <p>Huit élèves ingénieurs de quatre écoles, réunis pour le Urban Digital Services Hackathon.</p>
        <div className="equipe">
          {equipe.map((m) => (
            <div className="membre" key={m.nom}>
              <span className="initiales">{m.initiales}</span>
              <div><b>{m.nom}</b><span>{m.formation}</span><em>{m.ecole}</em></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
