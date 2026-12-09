-- Outil d'administration : comptes, brouillons, versions publiées, fichiers téléversés, journal.
-- Les tables site/noeud/arete/depart/lieu restent la version publiée, lue par le guide et navigation-service.

-- Horaires d'ouverture d'un lieu (texte libre, ex. « Lun–ven 8 h–18 h »)
alter table lieu add column horaires varchar(300);

create table utilisateur (
    id            bigserial    primary key,
    identifiant   varchar(60)  not null unique,
    nom           varchar(120) not null,
    mot_de_passe  varchar(100) not null,                       -- haché BCrypt
    role          varchar(10)  not null check (role in ('ADMIN', 'EDITEUR')),
    actif         boolean      not null default true,
    cree_le       timestamptz  not null default now()
);

-- Sites attribués à un EDITEUR (un ADMIN les voit tous). Pas de clé étrangère vers site :
-- un site en cours de création n'existe encore que sous forme de brouillon.
create table utilisateur_site (
    utilisateur_id  bigint      not null references utilisateur (id) on delete cascade,
    site_id         varchar(60) not null,
    primary key (utilisateur_id, site_id)
);

-- Le brouillon d'un site : un campus.json complet (texte JSON), modifié par l'outil. revision = verrou optimiste.
create table site_brouillon (
    site_id      varchar(60)  primary key check (site_id ~ '^[a-z0-9][a-z0-9-]*$'),
    document     text         not null,   -- JSON ; text et non jsonb : jsonb réordonne les clés (ordre des nœuds)
    revision     integer      not null,
    modifie_le   timestamptz  not null default now(),
    modifie_par  varchar(60)
);

-- Versions publiées, numérotées par site. Jamais modifiées ni supprimées (voir le trigger).
create table site_version (
    site_id      varchar(60)  not null,
    numero       integer      not null check (numero > 0),
    document     text         not null,   -- JSON ; text et non jsonb : jsonb réordonne les clés (ordre des nœuds)
    commentaire  varchar(300),
    publie_le    timestamptz  not null default now(),
    publie_par   varchar(60),
    primary key (site_id, numero)
);

create function site_version_immuable() returns trigger language plpgsql as $$
begin
    raise exception 'Une version publiée ne peut être ni modifiée ni supprimée (site %, version %)', old.site_id, old.numero;
end $$;

create trigger site_version_immuable before update or delete on site_version
    for each row execute function site_version_immuable();

-- Images téléversées (plans, photos). Identifiant = empreinte SHA-256 du contenu : un même fichier n'est stocké qu'une fois.
create table fichier (
    site_id    varchar(60)  not null,
    id         varchar(64)  not null,
    type       varchar(40)  not null,
    taille     integer      not null,
    contenu    bytea        not null,
    cree_le    timestamptz  not null default now(),
    cree_par   varchar(60),
    primary key (site_id, id)
);

-- Qui a fait quoi, quand.
create table journal (
    id           bigserial     primary key,
    quand        timestamptz   not null default now(),
    utilisateur  varchar(60),
    site_id      varchar(60),
    action       varchar(40)   not null,
    detail       varchar(1000)
);

create index journal_site_idx on journal (site_id, quand desc);
