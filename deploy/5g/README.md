# Déployer le guide sur un réseau 5G (OpenAirInterface)

Le cœur 5G de la formation (dossier `5g_introduction` du dépôt « Heterogeneous Networking Blueprint », hors de ce projet) crée le réseau Docker `oaiworkshop` (192.168.70.128/26). Le guide est publié à l'adresse **192.168.70.140**, sur le réseau de données (N6), à côté de `oai-ext-dn` :

```
UE (10.0.x.x) ──Uu──> gNB ──N3 / GTP-U──> oai-upf (192.168.70.134) ──N6──> guide (192.168.70.140)
```

Le conteneur ajoute au démarrage la route `10.0.0.0/16 via 192.168.70.134` : les réponses vers les UE repartent par l'UPF (d'où `cap_add: NET_ADMIN`).

Pour un téléphone en Wi-Fi qui passe par un UE OAI (« box 5G »), utilisez le kit `box5g` (hors de ce projet) : le guide reste à 192.168.70.140, rien à y changer.

## Option A : la plateforme complète

Seul le frontend (nginx) rejoint le réseau 5G. La gateway, les services et PostgreSQL restent sur le réseau Docker interne.

```bash
# 1. Cœur 5G démarré (réseau oaiworkshop présent)
docker network inspect oaiworkshop >/dev/null && echo OK

# 2. Depuis la racine du projet
docker compose -f docker-compose.yml -f deploy/5g/docker-compose.5g.yml up -d --build
```

## Option B : la version statique (un seul conteneur nginx)

Même interface, sans Java ni base de données, pour **un** site. Le navigateur lit `data/campus.json` et calcule lui-même l'itinéraire.

```bash
docker compose -f deploy/5g/docker-compose.statique.yml up -d --build            # site EPT
SITE=uam docker compose -f deploy/5g/docker-compose.statique.yml up -d --build   # site UAM
```

Pour publier les données à jour de la plateforme, sans reconstruire :

```bash
curl -o deploy/5g/campus.json http://<plateforme>/api/sites/<site>/export
# puis décommenter le volume dans docker-compose.statique.yml et relancer
```

## Serveur sans Internet

Préparez les images sur une machine connectée, puis copiez l'archive et le dossier du projet :

```bash
./deploy/5g/images-hors-ligne.sh exporter            # option A (ou : exporter statique)
# … copie de campus-guide-images.tar et du projet sur le serveur …
./deploy/5g/images-hors-ligne.sh charger
docker compose -f docker-compose.yml -f deploy/5g/docker-compose.5g.yml up -d   # sans --build
```

## QR codes

```bash
pip install qrcode pillow
python tools/generer_qr.py http://192.168.70.140/ ept   # un appel par site
```

## Vérifier que le trafic passe bien par la 5G (depuis l'UE)

```bash
ip addr show oaitun_ue1
curl --interface oaitun_ue1 http://192.168.70.140/
curl --interface oaitun_ue1 "http://192.168.70.140/api/navigation/itineraire?depart=entree&lieu=auditorium"
```

**Piège** : le serveur atteint aussi 192.168.70.140 directement par le bridge Docker, sans passer par la 5G. Pour qu'un navigateur du serveur passe par l'UE : `sudo ip route add 192.168.70.140/32 dev oaitun_ue1`. Preuve pour un jury : une capture sur le bridge montre les requêtes HTTP encapsulées dans GTP-U.

## Outil d'administration

Il n'existe pas dans ce mode, pour qu'il ne soit jamais joignable depuis le réseau des visiteurs :
- campus-service tourne avec le profil `5g` (`/api/admin/**` répond 404) ;
- nginx bloque `/api/admin/` ;
- l'interface est construite sans `/admin`.

Configurez et publiez les sites sur le déploiement ordinaire (`docker compose up`, puis `/#/admin`), puis démarrez la surcouche 5G sur la même base.
