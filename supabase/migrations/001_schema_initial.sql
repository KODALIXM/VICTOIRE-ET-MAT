-- Appliquée au projet Supabase « victoire-et-mat » (qqqhuhewreneyyoipbax, région eu-west-3) le 4 déc. 2026.
-- Fichier de référence : la version appliquée remplace auth.uid() par (select auth.uid()) dans les politiques RLS et ajoute set search_path à pass_cap.
-- VICTOIRE & MAT : base de données Supabase (offre gratuite).
-- STATUT : écrit, NON EXÉCUTÉ ni testé (aucun projet Supabase n'existe encore).
-- À coller dans Supabase > SQL Editor après création du projet.
-- Principe : le téléphone ne peut RIEN écrire directement. Tout passe par des fonctions
-- côté serveur qui lisent l'identité dans le jeton (auth.uid()) et appliquent les règles.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  pseudo text check (pseudo is null or (char_length(pseudo) between 2 and 20 and pseudo ~ '^[[:alnum:] _.''-]+$')),
  elo int not null default 800 check (elo between 400 and 3600),
  games_played int not null default 0,
  pass text not null default 'free' check (pass in ('free','p1','p2')),
  theme text not null default 'dark' check (theme in ('dark','light','auto')),
  created_at timestamptz not null default now()
);
create table public.daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  games int not null default 0,
  rewards int not null default 0,
  primary key (user_id, day)
);
create table public.matches (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  played_at timestamptz not null default now(),
  result text not null check (result in ('win','draw','loss')),
  opponent_elo int not null check (opponent_elo between 400 and 3600),
  elo_before int not null,
  elo_after int not null,
  moves jsonb not null,
  opening text
);
create table public.purchases (            -- écrite uniquement par le webhook de paiement (clé service)
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('wave','orange_money','djamo','autre')),
  provider_ref text not null,
  pass text not null check (pass in ('p1','p2')),
  amount_fcfa int not null,
  status text not null check (status in ('confirmed','refunded')),
  created_at timestamptz not null default now(),
  unique (provider, provider_ref)           -- une transaction ne peut être comptée qu'une fois
);
create table public.ad_rewards (            -- écrite uniquement par la fonction serveur de vérification AdMob
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  transaction_id text not null unique,      -- identifiant fourni par la vérification côté serveur d'AdMob
  created_at timestamptz not null default now()
);
create table public.audit_log (
  id bigint generated always as identity primary key,
  user_id uuid,
  event text not null,
  detail jsonb,
  at timestamptz not null default now()
);

-- Sécurité au niveau des lignes : lecture de ses propres lignes uniquement, aucune écriture directe.
alter table public.profiles    enable row level security;
alter table public.daily_usage enable row level security;
alter table public.matches     enable row level security;
alter table public.purchases   enable row level security;
alter table public.ad_rewards  enable row level security;
alter table public.audit_log   enable row level security;
create policy "lire son profil"   on public.profiles    for select using (id = auth.uid());
create policy "lire son usage"    on public.daily_usage for select using (user_id = auth.uid());
create policy "lire ses parties"  on public.matches     for select using (user_id = auth.uid());
create policy "lire ses achats"   on public.purchases   for select using (user_id = auth.uid());
create policy "lire ses récompenses" on public.ad_rewards for select using (user_id = auth.uid());
-- audit_log : aucune politique = inaccessible aux clients.
revoke insert, update, delete on all tables in schema public from anon, authenticated;

-- Création du profil à l'inscription.
create function public.on_signup() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.audit_log (user_id, event) values (new.id, 'signup');
  return new;
end $$;
create trigger trg_signup after insert on auth.users for each row execute function public.on_signup();

-- Zone d'Elo autorisée selon le Pass (appliquée ici, pas sur le téléphone).
create function public.pass_cap(p text) returns int language sql immutable as $$
  select case p when 'p2' then 3600 when 'p1' then 1200 else 1000 end $$;

create function public.set_pseudo(v text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'non connecté'; end if;
  update public.profiles set pseudo = v where id = auth.uid();   -- la contrainte CHECK valide le format
end $$;

-- Démarrer une partie : 5 gratuites par jour + vidéos récompensées. Pass 1 et 2 : illimité.
create function public.start_game() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); pr public.profiles; du public.daily_usage; allowed int;
begin
  if u is null then raise exception 'non connecté'; end if;
  select * into pr from public.profiles where id = u;
  if pr.pass in ('p1','p2') then return jsonb_build_object('ok', true, 'left', null); end if;
  insert into public.daily_usage (user_id, day) values (u, (now() at time zone 'utc')::date) on conflict do nothing;
  select * into du from public.daily_usage where user_id = u and day = (now() at time zone 'utc')::date for update;
  allowed := 5 + du.rewards;
  if du.games >= allowed then
    insert into public.audit_log (user_id, event) values (u, 'quota_atteint');
    return jsonb_build_object('ok', false, 'left', 0);
  end if;
  update public.daily_usage set games = games + 1 where user_id = u and day = du.day;
  return jsonb_build_object('ok', true, 'left', allowed - du.games - 1);
end $$;

-- Fin de partie : l'Elo est calculé ICI (attendu, K dynamique, plafond du Pass).
create function public.report_match(res text, opp int, mv jsonb, opening text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); pr public.profiles; e float; s float; k int; d int; nr int;
begin
  if u is null then raise exception 'non connecté'; end if;
  if res not in ('win','draw','loss') or opp not between 400 and 3600 then raise exception 'données invalides'; end if;
  if jsonb_typeof(mv) <> 'array' or jsonb_array_length(mv) > 600 then raise exception 'coups invalides'; end if;
  select * into pr from public.profiles where id = u for update;
  e := 1 / (1 + power(10, (opp - pr.elo) / 400.0));
  s := case res when 'win' then 1 when 'draw' then .5 else 0 end;
  k := case when pr.games_played < 10 then 40 when pr.elo < 2000 then 24 else 16 end;
  d := round(k * (s - e));
  nr := pr.elo + d;
  if d > 0 then nr := least(nr, greatest(pr.elo, public.pass_cap(pr.pass))); end if;   -- le Pass plafonne les gains
  nr := greatest(400, least(3600, nr));
  update public.profiles set elo = nr, games_played = games_played + 1 where id = u;
  insert into public.matches (user_id, result, opponent_elo, elo_before, elo_after, moves, opening)
    values (u, res, opp, pr.elo, nr, mv, opening);
  return jsonb_build_object('elo', nr, 'delta', nr - pr.elo);
end $$;

-- Suppression du compte : supprime l'utilisateur et, par cascade, toutes ses données.
create function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'non connecté'; end if;
  insert into public.audit_log (user_id, event) values (auth.uid(), 'suppression_compte');
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.set_pseudo(text), public.start_game(), public.report_match(text,int,jsonb,text), public.delete_account() from public, anon;
grant execute on function public.set_pseudo(text), public.start_game(), public.report_match(text,int,jsonb,text), public.delete_account() to authenticated;

-- RESTE À ÉCRIRE (nécessite des comptes que je n'ai pas) :
--  * fonction serveur « webhook paiement » (clé service) : vérifie la signature du prestataire, insère dans purchases
--    (la contrainte unique évite les doubles), met profiles.pass à jour, journalise.
--  * fonction serveur « vérification AdMob » : valide la récompense, insère dans ad_rewards, incrémente daily_usage.rewards.
