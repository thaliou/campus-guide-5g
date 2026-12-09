"""Génère un QR code PNG par point de départ d'un site.

Chaque QR code ouvre <adresse>?site=<site>&depart=<id> : l'application sait alors sur quel campus
et à quel endroit se trouve l'étudiant, sans GPS.

Installation :   pip install qrcode pillow
Utilisation :    python tools/generer_qr.py http://192.168.70.140/ ept                  (réseau 5G)
                 python tools/generer_qr.py https://guide.mon-ecole.sn/ uam             (serveur ordinaire)
                 python tools/generer_qr.py <adresse> uam uam-campus.json               (site exporté par l'API)
Résultat :       frontend/public/sites/<site>/qr/qr_<id>.png, à imprimer et coller à l'endroit indiqué.
"""
import json
import sys
from pathlib import Path
from urllib.parse import urlencode

try:
    import qrcode
except ImportError:
    sys.exit("Bibliothèque manquante : lancez d'abord  pip install qrcode pillow")

RACINE = Path(__file__).resolve().parent.parent
DOSSIER_SEEDS = RACINE / "services" / "campus-service" / "src" / "main" / "resources" / "seed"


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    adresse = sys.argv[1] if sys.argv[1].endswith("/") else sys.argv[1] + "/"
    site = sys.argv[2]
    fichier_campus = Path(sys.argv[3]) if len(sys.argv) > 3 else DOSSIER_SEEDS / f"{site}.json"
    dossier_qr = RACINE / "frontend" / "public" / "sites" / site / "qr"

    with open(fichier_campus, encoding="utf-8") as f:
        campus = json.load(f)

    dossier_qr.mkdir(parents=True, exist_ok=True)
    for depart in campus["departs"]:
        url = f"{adresse}?{urlencode({'site': site, 'depart': depart['id']})}"
        # Correction d'erreur élevée (H) : le QR reste lisible même un peu abîmé
        qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H, box_size=10, border=4)
        qr.add_data(url)
        qr.make(fit=True)
        fichier = dossier_qr / f"qr_{depart['id']}.png"
        qr.make_image(fill_color="black", back_color="white").save(fichier)
        print(f"{fichier.relative_to(RACINE)}  ->  {url}   ({depart['nom']})")


if __name__ == "__main__":
    main()
