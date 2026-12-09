# Guide du campus : plateforme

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
cd frontend && npx tsc -b && npm run lint
cd frontend && npm run test:e2e                  # bout en bout, contre « docker compose up » (voir ci-dessous)
```

Les tests de bout en bout (Playwright, avec le Chrome installé) lisent le compte ADMIN dans `E2E_ADMIN_IDENTIFIANT` / `E2E_ADMIN_MOT_DE_PASSE`, ou à défaut dans `CAMPUS_ADMIN_IDENTIFIANT` / `CAMPUS_ADMIN_MOT_DE_PASSE`. Ils peuvent être lancés juste après `docker compose up --build` : `e2e/preparation.ts` attend que la plateforme soit prête (2 minutes au plus) avant le premier test.

Ce compte ne sert qu'à la préparation, par l'API : les tests se connectent avec un compte ADMIN temporaire (`e2e-admin-…`, mot de passe aléatoire), supprimé à la fin. Le mot de passe du vrai compte n'apparaît donc jamais dans les traces ni dans `test-results/` (Playwright y écrit en clair ce qui est saisi). Les sites `e2e-…` et comptes créés par les tests sont supprimés à la fin, même en cas d'échec. À lancer sur une base de développement (l'UAM y est modifiée puis restaurée).

## Administration (configurer un site sans code)

Ouvrir **http://localhost:8088/#/admin**. Au premier démarrage, le compte ADMIN est créé à partir de `CAMPUS_ADMIN_IDENTIFIANT` et `CAMPUS_ADMIN_MOT_DE_PASSE` (`.env`, voir `.env.example`). Définissez aussi `CAMPUS_JWT_SECRET`, sinon il faut se reconnecter après chaque redémarrage.

- **Sites** : créer un site (ADMIN), ou l'importer depuis un `campus.json`. L'EPT et l'UAM s'y trouvent déjà, avec leur version 1.
- **Plan** : téléverser l'image du plan, puis régler l'échelle : deux clics sur le plan et la distance réelle en mètres.
- **Lieux / Départs** : « Placer » puis cliquer sur le plan, remplir la fiche (nom, catégorie, description, horaires, photo). Un marqueur se déplace en le glissant. Sa **porte** (point gris) est rattachée automatiquement à l'allée la plus proche : l'allée est coupée à cet endroit, sans changer les distances.
- **Publier** : on modifie toujours un **brouillon**, que les visiteurs ne voient pas. « Publier » crée une version numérotée, figée, visible aussitôt. Une ancienne version peut être restaurée (elle est republiée comme nouvelle version). La publication est refusée tant qu'un lieu est inaccessible depuis un départ.
- **Utilisateurs** (ADMIN) : un ADMIN gère tout ; un EDITEUR modifie et publie les sites qui lui sont attribués.
- **Journal** : qui a modifié quoi, quand.

En phase 1, l'outil ne dessine pas encore les allées : un site neuf n'est publiable qu'à partir d'un `campus.json` qui les contient.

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
