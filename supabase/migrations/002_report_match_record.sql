-- Appliquée le 5 déc. 2026 : la partie complète est conservée (record) ; client_id empêche de compter deux fois la même partie.
alter table public.matches add column record jsonb;
alter table public.matches add column client_id bigint;
create unique index matches_client_uidx on public.matches (user_id, client_id) where client_id is not null;
-- report_match(res, opp, mv, opening, rec, cid) remplace l'ancienne version à 4 arguments (voir la fonction dans la base).
