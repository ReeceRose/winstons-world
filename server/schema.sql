create table if not exists players (
  id bigint generated always as identity primary key,
  -- A hash of the player's ID. The ID itself is never stored or sent back.
  id_hash bytea not null unique,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists runs (
  id uuid primary key default gen_random_uuid(),
  -- An id from src/leaderboard/games.ts. New games need no change here.
  game text not null,
  seed int not null,
  rules_version int not null,
  -- How the run starts. Each game decides what the number means.
  setup int not null,
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  -- Set once, when the score is saved.
  used_at timestamptz,
  id_hash bytea,
  inputs_hash bytea,
  score int,
  detail int
);
create index if not exists runs_issued on runs (issued_at);

-- One row per player on each board. A board is a game and a period: 'all', or a UTC day such as '2026-12-29'.
create table if not exists bests (
  game text not null,
  period text not null,
  player_id bigint not null references players on delete cascade,
  score int not null,
  -- The game's second number, from the same run. For Long Dog Run, Winston's length in cm.
  detail int not null,
  achieved_at timestamptz not null default now(),
  primary key (game, period, player_id)
);
create index if not exists bests_board on bests (game, period, score desc, achieved_at, player_id);

-- How often each game has been started, by anyone. Nothing about who.
create table if not exists plays (
  game text primary key,
  count bigint not null
);

-- What each of a player's devices has earned, ever, and the outfits it knows of. Treats left are earned less spent.
create table if not exists treats (
  -- The same hash as in players, but a player needn't be on a board.
  id_hash bytea not null,
  device text not null,
  earned int not null,
  owned jsonb not null,
  primary key (id_hash, device)
);

-- Keys hold a hash of the IP address that changes every day, never the address.
create table if not exists rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null,
  primary key (key, window_start)
);
