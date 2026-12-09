-- Données d'un campus, au même découpage que campus.json.
-- Les identifiants (texte) sont ceux du fichier : ils apparaissent dans les URL et les QR codes.

-- Une seule ligne : l'école et son plan.
create table campus (
    id                  smallint primary key default 1 check (id = 1),
    nom                 varchar(120),
    titre_accueil       varchar(200),
    sous_titre          varchar(400),
    photo               varchar(300),
    carte_image         varchar(300)     not null,
    carte_largeur       integer          not null check (carte_largeur > 0),
    carte_hauteur       integer          not null check (carte_hauteur > 0),
    metres_par_pixel    double precision not null check (metres_par_pixel > 0),
    vitesse_marche_kmh  double precision not null default 4.5 check (vitesse_marche_kmh > 0)
);

-- Points du graphe des allées : portes, carrefours, points de départ. Coordonnées en pixels du plan.
create table noeud (
    id   varchar(60) primary key,
    x    integer      not null,
    y    integer      not null,
    nom  varchar(120),
    ordre integer     not null
);

-- Allée praticable dans les deux sens entre deux nœuds.
create table arete (
    id        bigserial primary key,
    noeud_a   varchar(60) not null references noeud (id),
    noeud_b   varchar(60) not null references noeud (id),
    ordre     integer     not null
);

-- Points de départ (un QR code chacun).
create table depart (
    id     varchar(60)  primary key,
    nom    varchar(120) not null,
    noeud  varchar(60)  not null references noeud (id),
    ordre  integer      not null
);

-- Destinations proposées.
create table lieu (
    id           varchar(60)  primary key,
    nom          varchar(120) not null,
    categorie    varchar(80),
    noeud        varchar(60)  not null references noeud (id),
    photo        varchar(300),
    description  varchar(1000),
    ordre        integer      not null
);
