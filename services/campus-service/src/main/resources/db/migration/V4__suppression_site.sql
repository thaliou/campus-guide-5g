-- Suppression d'un site depuis l'outil d'administration.
-- Une version publiée reste immuable : seule la suppression complète de son site peut l'effacer. Le service
-- l'annonce dans la transaction par set_config('campus.suppression_site', <site>, true) ; toute autre
-- modification ou suppression reste refusée.
create or replace function site_version_immuable() returns trigger language plpgsql as $$
begin
    if tg_op = 'DELETE' and old.site_id = current_setting('campus.suppression_site', true) then
        return old;
    end if;
    raise exception 'Une version publiée ne peut être ni modifiée ni supprimée (site %, version %)', old.site_id, old.numero;
end $$;
