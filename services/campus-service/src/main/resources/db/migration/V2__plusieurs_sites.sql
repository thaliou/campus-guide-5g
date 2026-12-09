-- Plusieurs sites. Un site = un campus entier (EPT, UAM, UCAD…) ; un lieu = une destination dans un site.
-- Les nœuds, arêtes, départs et lieux appartiennent à un site ; leurs identifiants ne sont uniques que dans ce site.

create table site (
    id                  varchar(60)      primary key check (id ~ '^[a-z0-9][a-z0-9-]*$'),
    nom                 varchar(120)     not null,
    titre_accueil       varchar(200),
    sous_titre          varchar(400),
    photo               varchar(300),
    carte_image         varchar(300)     not null,
    carte_largeur       integer          not null check (carte_largeur > 0),
    carte_hauteur       integer          not null check (carte_hauteur > 0),
    metres_par_pixel    double precision not null check (metres_par_pixel > 0),
    vitesse_marche_kmh  double precision not null default 4.5 check (vitesse_marche_kmh > 0),
    -- Attribution du fond de plan (ex. OpenStreetMap, licence ODbL) : affichée sur la carte
    carte_source        varchar(300)
);

-- Le campus unique de la V1 était l'EPT (seed/campus.json) : il devient le site « ept ».
insert into site (id, nom, titre_accueil, sous_titre, photo, carte_image, carte_largeur, carte_hauteur,
                  metres_par_pixel, vitesse_marche_kmh)
select 'ept', coalesce(nom, 'EPT'), titre_accueil, sous_titre, photo, carte_image, carte_largeur, carte_hauteur,
       metres_par_pixel, vitesse_marche_kmh
from campus;

-- Les anciennes clés ne portaient que sur l'identifiant : on les remplace par (site_id, id)
alter table arete  drop constraint arete_noeud_a_fkey, drop constraint arete_noeud_b_fkey;
alter table depart drop constraint depart_noeud_fkey, drop constraint depart_pkey;
alter table lieu   drop constraint lieu_noeud_fkey, drop constraint lieu_pkey;
alter table noeud  drop constraint noeud_pkey;

alter table noeud  add column site_id varchar(60) references site (id);
alter table arete  add column site_id varchar(60) references site (id);
alter table depart add column site_id varchar(60) references site (id);
alter table lieu   add column site_id varchar(60) references site (id);

update noeud  set site_id = 'ept';
update arete  set site_id = 'ept';
update depart set site_id = 'ept';
update lieu   set site_id = 'ept';

alter table noeud  alter column site_id set not null, add primary key (site_id, id);
alter table depart alter column site_id set not null, add primary key (site_id, id);
alter table lieu   alter column site_id set not null, add primary key (site_id, id);
alter table arete  alter column site_id set not null;

alter table arete  add foreign key (site_id, noeud_a) references noeud (site_id, id),
                   add foreign key (site_id, noeud_b) references noeud (site_id, id);
alter table depart add foreign key (site_id, noeud) references noeud (site_id, id);
alter table lieu   add foreign key (site_id, noeud) references noeud (site_id, id);

create index arete_site_idx on arete (site_id);

drop table campus;
