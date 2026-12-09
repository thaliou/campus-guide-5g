"""Ajoute un site (un campus entier) au projet, à partir de son dossier de carte.

Le dossier fourni pour chaque campus contient :
    data/campus.json      le site au format campus.json (plan, départs, lieux, nœuds, arêtes)
    img/                  le plan et les photos référencés par campus.json (img/plan_uam.svg…)

Utilisation :   python tools/ajouter_site.py chemin/vers/carte-uam uam

Résultat :
    services/campus-service/src/main/resources/seed/uam.json   importé au prochain démarrage de campus-service
    frontend/public/sites/uam/img/…                            servi par le frontend

Puis :          docker compose up -d --build campus-service frontend

Le fichier est vérifié avant d'être copié (mêmes règles que l'API). Si le site existe déjà en base, il n'est pas
écrasé au démarrage : remplacez-le avec PUT /api/sites/<site> (voir README).
"""
import json
import re
import shutil
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
DOSSIER_SEEDS = RACINE / "services" / "campus-service" / "src" / "main" / "resources" / "seed"
DOSSIER_SITES = RACINE / "frontend" / "public" / "sites"


def problemes(d):
    """Mêmes vérifications que ValidateurCampus.java : on liste tout au lieu de s'arrêter au premier."""
    pb = []
    c = d.get("carte") or {}
    if not c.get("image") or not all((c.get(k) or 0) > 0 for k in ("largeur", "hauteur", "metresParPixel")):
        pb.append('"carte" doit contenir image, largeur, hauteur et metresParPixel')
    for cle in ("departs", "lieux", "noeuds"):
        if not d.get(cle):
            pb.append(f'"{cle}" ne doit pas être vide')
    if pb:
        return pb
    noeuds = d["noeuds"]
    for x in d["departs"] + d["lieux"]:
        if x.get("noeud") not in noeuds:
            pb.append(f'"{x.get("id")}" : nœud "{x.get("noeud")}" inconnu')
    for i, a in enumerate(d.get("aretes", []), 1):
        if len(a) != 2 or a[0] not in noeuds or a[1] not in noeuds:
            pb.append(f"arête n°{i} {a} : nœud inconnu")
    return pb


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    dossier, site = Path(sys.argv[1]), sys.argv[2]
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,59}", site):
        sys.exit(f"Identifiant de site invalide : {site!r} (minuscules, chiffres et tirets, ex. uam)")

    with open(dossier / "data" / "campus.json", encoding="utf-8") as f:
        campus = json.load(f)
    pb = problemes(campus)
    if pb:
        sys.exit("campus.json contient des erreurs :\n  - " + "\n  - ".join(pb))

    # Les images référencées doivent exister dans img/
    references = {campus["carte"]["image"]} | {l["photo"] for l in campus["lieux"] if l.get("photo")}
    if (campus.get("ecole") or {}).get("photo"):
        references.add(campus["ecole"]["photo"])
    manquantes = sorted(r for r in references if not (dossier / r).is_file())
    if manquantes:
        print("Attention, images introuvables (la photo par défaut sera affichée) :", ", ".join(manquantes))

    DOSSIER_SEEDS.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(dossier / "data" / "campus.json", DOSSIER_SEEDS / f"{site}.json")
    cible = DOSSIER_SITES / site / "img"
    shutil.copytree(dossier / "img", cible, dirs_exist_ok=True)

    print(f"Site « {site} » : {len(campus['lieux'])} lieux, {len(campus['departs'])} départs, "
          f"{len(campus['noeuds'])} nœuds, {len(campus.get('aretes', []))} allées")
    print(f"  {(DOSSIER_SEEDS / f'{site}.json').relative_to(RACINE)}")
    print(f"  {cible.relative_to(RACINE)}/")
    if not campus.get("ecole"):
        print('Conseil : ajoutez un bloc "ecole" (nom, titreAccueil, sousTitre, photo) pour la page d\'accueil.')
    print("Ensuite : docker compose up -d --build campus-service frontend")


if __name__ == "__main__":
    main()
