# Guide du campus : plateforme

[![CI](https://github.com/thaliou/campus-guide-5g/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/thaliou/campus-guide-5g/actions/workflows/ci.yml)

Ce projet est né au **Urban Digital Services Hackathon**, organisé pendant la 2e DIGITAfrica Summer School (UNESCO Campus Africa, REPFIS et ASCII) à l'EPT de Thiès, du 12 au 15 octobre 2026. L'équipe « My Way » y a remporté le **1er prix** (voir [Équipe du hackathon](#équipe-du-hackathon)). Le prototype est depuis devenu une plateforme multi-sites, qui sert aujourd'hui l'EPT et l'UAM.

| Choisir sa destination | Suivre l'itinéraire | Dessiner les allées (administration) |
| --- | --- | --- |
| ![Liste des destinations de l'EPT, depuis l'entrée principale](docs/captures/destination.png) | ![Itinéraire de l'entrée principale à l'Auditorium sur le plan de l'EPT](docs/captures/itineraire.png) | ![Éditeur d'allées de l'outil d'administration, sur le plan de l'EPT](docs/captures/editeur-allees.png) |

Un nouvel arrivant scanne un QR code affiché sur le campus. La page sait déjà où il se trouve, **sans GPS**. Il touche sa destination et voit le plus court chemin sur le plan de l'école, avec la distance, le temps de marche, les repères et la photo du bâtiment.

Vocabulaire, utilisé partout dans le code :
- un **site** est un campus entier (EPT, UAM, UCAD…), décrit par un fichier `campus.json` ;
- un **lieu** est une destination à l'intérieur d'un site (Auditorium, Bâtiment 2…).

La plateforme gère plusieurs sites. Un QR code indique le site et le point de départ (`?site=uam&depart=entree-sud`). Les anciens QR codes de l'EPT (`?depart=entree`, sans site) ouvrent le site par défaut, `ept`.

La même application se déploie de trois façons :

| Mode | Quand | Ce qui tourne |
| --- | --- | --- |
| **Microservices** | Cas normal : serveur de l'école, cloud, démonstration | React + gateway + 2 services Spring Boot + PostgreSQL |
| **Microservices sur 5G** | Un cœur 5G OpenAirInterface est disponible | Pareil, le site est publié sur le réseau de données (N6) du cœur 5G |
| **Statique hors ligne** | Petite machine, pas de Java, ou secours | Un seul nginx pour **un** site : son `campus.json` + calcul d'itinéraire dans le navigateur |

## Architecture

```
                navigateur (téléphone)
                         │
               ┌─────────▼─────────┐
               │ frontend (nginx)  │  React, servi en fichiers statiques
               │  /      → React   │
               │  /api/  → gateway │
               └─────────┬─────────┘
               ┌─────────▼─────────┐
               │      gateway      │  Spring Cloud Gateway : une route par service
               └───┬───────────┬───┘
    /api/sites/**  │           │  /api/navigation/**
       ┌───────────▼──┐     ┌──▼─────────────────┐
       │campus-service│◄────┤ navigation-service │  Dijkstra sur le graphe des allées
       └──────┬───────┘     └────────────────────┘
              │ Flyway / JPA
         ┌────▼─────┐
         │PostgreSQL│
         └──────────┘
```

| Dossier | Rôle |
| --- | --- |
| `frontend/` | React 19 + TypeScript + Vite + Leaflet. Organisé par fonctionnalité (`src/features/*`) |
| `services/campus-service/` | Les sites et leurs données (école, plan, départs, lieux, graphe). Import et export au format `campus.json` |
| `services/navigation-service/` | Calcul d'itinéraire : plus court chemin, distance, temps de marche, étapes |
| `services/gateway/` | Point d'entrée unique de l'API |
| `deploy/5g/` | Surcouche 5G, version statique, export des images pour un serveur sans Internet |
| `tools/ajouter_site.py` | Ajoute un site au projet à partir de son dossier de carte (`data/campus.json` + `img/`) |
| `tools/generer_qr.py` | QR codes des points de départ d'un site |

Chaque service est un projet Maven indépendant (Spring Boot 4.2, Java 25) avec son Maven Wrapper et son `Dockerfile`. On peut le construire, le tester et le déployer seul.

## Lancer

### Tout avec Docker (recommandé)

```bash
cp .env.example .env          # facultatif
docker compose up -d --build
```

Puis ouvrir **http://localhost:8088** (comme un scan du QR code de l'entrée : http://localhost:8088/?depart=entree).

Au démarrage, `campus-service` crée ou met à jour les tables (Flyway), puis importe chaque site de départ absent de la base : `services/campus-service/src/main/resources/seed/<site>.json` (`ept.json`, `uam.json`…). Un site déjà présent n'est jamais écrasé.

### En développement

Frontend avec rechargement à chaud, API dans Docker :

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build postgres campus-service navigation-service gateway
cd frontend
npm install
npm run dev              # http://localhost:5173, /api est renvoyé vers la gateway (localhost:8080)
npm run dev:statique     # sans aucun service : lit public/data/campus.json (site VITE_SITE, défaut ept)
```

Pour travailler sur un service Java, lancez-le depuis l'IDE ou avec `./mvnw spring-boot:run` dans son dossier. Les ports par défaut sont : campus 8081, navigation 8082, gateway 8080. `docker-compose.dev.yml` publie aussi PostgreSQL sur le port 5432 (identifiants `campus` / `campus`).

### Tests

```bash
cd services/campus-service && ./mvnw test        # campus.json, outil d'administration (PostgreSQL via Testcontainers : Docker requis)
cd services/navigation-service && ./mvnw test    # plus court chemin, distance, étapes, cache
cd services/gateway && ./mvnw test               # démarrage de la gateway (chargement du contexte Spring)
cd frontend && npx tsc -b && npm run lint
cd frontend && npm test                          # tests unitaires Vitest (src/**/*.test.ts) : moteur du graphe, annuler / rétablir, itinéraire
cd frontend && npm run test:e2e                  # bout en bout, contre « docker compose up » (voir ci-dessous)
```

Les tests de bout en bout (Playwright, avec le Chrome installé) lisent le compte ADMIN dans `E2E_ADMIN_IDENTIFIANT` / `E2E_ADMIN_MOT_DE_PASSE`, ou à défaut dans `CAMPUS_ADMIN_IDENTIFIANT` / `CAMPUS_ADMIN_MOT_DE_PASSE`. Ils peuvent être lancés juste après `docker compose up --build` : `e2e/preparation.ts` attend que la plateforme soit prête (2 minutes au plus) avant le premier test.

Ce compte ne sert qu'à la préparation, par l'API : les tests se connectent avec un compte ADMIN temporaire (`e2e-admin-…`, mot de passe aléatoire), supprimé à la fin. Le mot de passe du vrai compte n'apparaît donc jamais dans les traces ni dans `test-results/` (Playwright y écrit en clair ce qui est saisi). Les sites `e2e-…` et comptes créés par les tests sont supprimés à la fin, même en cas d'échec. À lancer sur une base de développement (l'UAM y est modifiée puis restaurée).

## Administration (configurer un site sans code)

Ouvrir **http://localhost:8088/#/admin**. Au premier démarrage, le compte ADMIN est créé à partir de `CAMPUS_ADMIN_IDENTIFIANT` et `CAMPUS_ADMIN_MOT_DE_PASSE` (`.env`, voir `.env.example`). Définissez aussi `CAMPUS_JWT_SECRET`, sinon il faut se reconnecter après chaque redémarrage.

- **Sites** : créer un site (ADMIN), ou l'importer depuis un `campus.json`. L'EPT et l'UAM s'y trouvent déjà, avec leur version 1.
- **Plan** : téléverser l'image du plan, puis régler l'échelle : deux clics sur le plan et la distance réelle en mètres.
- **Allées** : dessiner le graphe sur lequel les itinéraires sont calculés.
  - « Tracer une allée » : un clic par point, double-clic ou Entrée pour terminer. Un point posé à moins de 10 pixels (à l'écran) d'un point ou d'une allée existante s'y accroche ; là où le tracé croise une allée, un carrefour est créé.
  - Jonctions : un point glissé puis lâché près d'un autre point ou d'une allée s'y accroche de la même façon. « Fusionner deux points » réunit deux points en un seul (les allées et les portes du second passent au premier).
  - Un clic sur une allée (Maj+clic pour en sélectionner plusieurs) permet de la marquer **escalier**, **accessible en fauteuil / poussette** ou **sens unique** (avec « Inverser le sens »), de lui donner un libellé ou de la supprimer. Un point peut recevoir un nom de repère, cité dans les étapes (« Passez par : Carrefour des sports »).
  - **Annuler / Rétablir** (Ctrl+Z / Ctrl+Y) : les modifications du graphe (allées, points, portes). L'historique repart à zéro après une modification faite ailleurs (fiche, import, restauration).
- **Lieux / Départs** : « Placer » puis cliquer sur le plan, remplir la fiche (nom, catégorie, description, horaires, photo). Un marqueur se déplace en le glissant. Sa **porte** (point gris) est rattachée automatiquement à l'allée la plus proche : l'allée est coupée à cet endroit, sans changer les distances. « Choisir la porte » permet de la désigner à la main (un point, ou un endroit d'une allée) ; elle ne bouge plus quand on déplace le marqueur, jusqu'à « Rattacher automatiquement ».
- **Trajet accessible** : dans le guide, l'option « Trajet accessible (fauteuil, poussette) » demande un itinéraire qui n'emprunte que les allées accessibles.
- **Publier** : on modifie toujours un **brouillon**, que les visiteurs ne voient pas. « Publier » crée une version numérotée, figée, visible aussitôt. Une ancienne version peut être restaurée (elle est republiée comme nouvelle version). Contrôles avant publication :
  - bloquant : le brouillon doit être un `campus.json` valide, et chaque lieu doit être accessible depuis chaque départ, en respectant les sens uniques ;
  - avertissement : un lieu qu'on ne peut atteindre que par un escalier ou une allée non accessible en fauteuil ;
  - avertissement : un point posé sur une allée sans y être relié ; le bouton « Relier » coupe l'allée en ce point.
- **Utilisateurs** (ADMIN) : un ADMIN gère tout ; un EDITEUR modifie et publie les sites qui lui sont attribués.
- **Journal** : qui a modifié quoi, quand.

Un site neuf peut donc être entièrement construit dans l'outil : plan, échelle, allées, lieux, départs, puis publication.

Sécurité :
- mots de passe hachés (BCrypt), jeton JWT de 8 h ;
- compte relu à chaque requête : un compte désactivé est refusé aussitôt ;
- connexion freinée par adresse IP et par identifiant : un tiers ne peut pas bloquer le compte de l'administrateur ;
- images vérifiées au contenu, SVG servis sans droit d'exécuter de script.

En **5G**, l'outil n'existe pas : profil Spring `5g`, nginx et interface construite sans `/admin` (voir `deploy/5g/docker-compose.5g.yml`).

## API

| Méthode | Adresse | Rôle |
| --- | --- | --- |
| GET | `/api/sites` | Liste des sites : `[{"id":"ept","nom":"EPT"}, …]` |
| GET | `/api/sites/{siteId}` | École, plan, départs et lieux du site (ce qu'affiche l'interface) |
| GET | `/api/sites/{siteId}/export` | Le site complet au format `campus.json` (pour la version statique hors ligne) |
| POST | `/api/sites/import?id=uam` | Crée un site à partir d'un `campus.json`. Sans `id`, il est déduit de `ecole.nom`. 409 si le site existe déjà |
| PUT | `/api/sites/{siteId}` | Remplace tout le contenu d'un site (ou le crée) |
| GET | `/api/sites/{siteId}/fichiers/{empreinte}.png` | Image téléversée dans l'outil d'administration |
| … | `/api/admin/**` | Outil d'administration (jeton JWT), voir « Administration » |
| GET | `/api/navigation/sites/{siteId}/itineraire?depart=entree&lieu=auditorium` | Plus court chemin |
| GET | `/api/navigation/sites/{siteId}/controle` | Trajets « départ → lieu » impossibles (graphe incomplet) |

L'import et le remplacement exigent l'en-tête `X-Admin-Token`, égal à la variable `CAMPUS_ADMIN_TOKEN` (fichier `.env`). Sans cette variable, ils sont désactivés. Ils publient directement (une nouvelle version apparaît dans l'historique) : préférez l'outil d'administration.

Les erreurs sont renvoyées en `application/problem+json`. Un `campus.json` invalide renvoie 422 avec la liste de **tous** les problèmes. Un identifiant de site s'écrit en minuscules, chiffres et tirets (`uam`, `ucad-2`).

## Ajouter un site (par exemple l'UAM)

Chaque campus arrive sous la forme d'un dossier de carte : `data/campus.json` + `img/` (plan et photos).

```bash
python tools/ajouter_site.py chemin/vers/carte-uam uam
docker compose up -d --build campus-service frontend
python tools/generer_qr.py http://192.168.70.140/ uam      # QR codes ?site=uam&depart=…
```

Le script vérifie le fichier, puis copie `campus.json` en `seed/uam.json` (importé au démarrage) et les images dans `frontend/public/sites/uam/img/`. Les chemins de `campus.json` (`img/plan_uam.svg`) sont relatifs à ce dossier : ne les modifiez pas.

Sur un serveur déjà installé, on peut aussi créer le site par l'API, sans redémarrer. Les images, elles, doivent être ajoutées au frontend, puis le frontend reconstruit :

```bash
curl -X POST -H "Content-Type: application/json" -H "X-Admin-Token: $CAMPUS_ADMIN_TOKEN" \
     --data-binary @carte-uam/data/campus.json "http://localhost:8088/api/sites/import?id=uam"
```

Ajoutez un bloc `"ecole": {"nom": …, "titreAccueil": …, "sousTitre": …, "photo": …}` au `campus.json` pour personnaliser la page d'accueil du site. Sans ce bloc, le site s'affiche sous son identifiant en majuscules (UAM).

Si la carte a un champ `"source"` (par exemple `© OpenStreetMap contributors (ODbL)`), il est affiché sur le plan, comme l'exige la licence.

## Modifier les données d'un site

Le plus simple : l'outil d'administration (**/#/admin**, ci-dessus). Sans lui :

1. Exporter : `curl -o uam.json http://localhost:8088/api/sites/uam/export`
2. Modifier le fichier. Pour relever des coordonnées sur le plan, utilisez la page **`/?site=uam#/edition`** : chaque clic donne `[x, y]`, et la page vérifie que tous les lieux sont atteignables.
3. Réimporter :
   `curl -X PUT -H "Content-Type: application/json" -H "X-Admin-Token: $CAMPUS_ADMIN_TOKEN" --data-binary @uam.json http://localhost:8088/api/sites/uam`

Pensez à recopier le fichier dans `seed/uam.json` pour qu'une nouvelle installation parte des mêmes données.

## Ajouter une fonctionnalité

**Une page dans l'interface** (par exemple des horaires d'ouverture) :
1. Créer `frontend/src/features/horaires/HorairesPage.tsx`.
2. Ajouter une ligne dans `frontend/src/app/routes.tsx`. Avec `menu: 'Horaires'`, le lien apparaît dans le menu.
3. Les données passent par `useSite()` (site courant et son contenu, déjà chargés) ou par une nouvelle méthode de `SourceDonnees` (`shared/donnees/source.ts`). Une méthode de `SourceDonnees` doit être écrite deux fois : pour l'API et pour le mode statique.

**Une donnée de plus sur les lieux** (par exemple un étage) : nouvelle migration `V3__….sql` dans campus-service, champ dans `LieuEntity` et `CampusDocument.Lieu`, puis dans `types.ts`. Les anciens fichiers `campus.json` restent valides si le champ est facultatif.

**Un nouveau microservice** (par exemple `evenements-service`) :
1. Le générer sur start.spring.io dans `services/` (copier le `Dockerfile` d'un service existant).
2. Ajouter une route dans `services/gateway/src/main/resources/application.yaml` (`Path=/api/evenements/**`).
3. Ajouter le service dans `docker-compose.yml` (réseau `interne`) et l'URL dans l'environnement de la gateway.

Le frontend n'a rien à changer pour l'atteindre : tout passe par `/api/…`.

## Déploiement sur un réseau 5G

Voir [deploy/5g/README.md](deploy/5g/README.md).

## Prochaines étapes

Pas encore dans l'outil d'administration :
- les affiches QR des points de départ, prêtes à imprimer (pour l'instant : `tools/generer_qr.py`) ;
- un mode test, pour vérifier un trajet A → B dans le brouillon avant de publier ;
- l'export de la version statique hors ligne d'un site.

## Équipe du hackathon

Équipe « My Way », 1er prix du Urban Digital Services Hackathon (EPT Thiès, octobre 2026) : huit élèves ingénieurs de quatre écoles.

| Membre | Formation | École |
| --- | --- | --- |
| Aliou THIAM | Élève ingénieur en 4e année, Systèmes d'Information et de Données | Polytech Diamniadio (UAM) |
| Adama FALL | Élève ingénieur en 4e année, Systèmes d'Information et de Données | Polytech Diamniadio (UAM) |
| Assane CISS | Élève ingénieur des travaux des Eaux et Forêts, 3e année | ISFAR (ex-ENCR) |
| Mouhamadou Moustapha Mbacké NDIAYE | Élève ingénieur des travaux en Production végétale, 2e année | ISFAR (ex-ENCR) |
| Ahmadou Makhtar ANE | Élève ingénieur en 2e année, Génie rural | ISFAR (ex-ENCR), Bambey |
| Maman Mbayang NGOM | Élève ingénieur en classe préparatoire | Institut Polytechnique de Saint-Louis (IPSL) |
| Ndeye Fatou NDOYE | Élève ingénieur en 4e année, Aérospatiale | École Polytechnique de Thiès (EPT) |
| Ismail NIANG | Élève ingénieur en 4e année, Aérospatiale | École Polytechnique de Thiès (EPT) |
