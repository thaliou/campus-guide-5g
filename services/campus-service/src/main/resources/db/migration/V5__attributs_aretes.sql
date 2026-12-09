-- Attributs d'une allée. Valeurs par défaut = comportement d'avant : praticable par tous, dans les deux sens.
alter table arete
    add column escalier            boolean      not null default false,
    add column accessible_fauteuil boolean      not null default true,
    add column sens_unique         boolean      not null default false,   -- de noeud_a vers noeud_b
    add column libelle             varchar(120),
    add constraint arete_escalier_non_accessible check (not (escalier and accessible_fauteuil));
