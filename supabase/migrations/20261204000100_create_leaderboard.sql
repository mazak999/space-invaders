create table public.leaderboard_scores (
  sequence bigint generated always as identity primary key,
  submission_id uuid not null unique,
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 24),
  score integer not null check (score between 1 and 1000000),
  submitted_at timestamptz not null default now(),
  player_id uuid references auth.users(id) on delete set null
);

create index leaderboard_ranking
  on public.leaderboard_scores (difficulty, score desc, sequence);

create table public.leaderboard_rate_limits (
  submitter text not null,
  bucket timestamptz not null,
  attempts integer not null,
  primary key (submitter, bucket)
);

alter table public.leaderboard_scores enable row level security;
alter table public.leaderboard_rate_limits enable row level security;
revoke all on public.leaderboard_scores, public.leaderboard_rate_limits from public, anon, authenticated;
grant select on public.leaderboard_scores to service_role;

create function public.submit_leaderboard_score(
  p_id uuid, p_difficulty text, p_name text, p_score integer, p_submitter text
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  window_start timestamptz := date_trunc('minute', now());
  used integer;
  previous public.leaderboard_scores%rowtype;
begin
  if p_id is null or p_difficulty is null or p_difficulty not in ('easy', 'medium', 'hard')
     or p_name is null or p_name <> btrim(p_name) or char_length(p_name) not between 1 and 24
     or p_score is null or p_score not between 1 and 1000000
     or p_submitter is null or p_submitter !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid score submission' using errcode = '22023';
  end if;

  insert into public.leaderboard_rate_limits (submitter, bucket, attempts)
    values (p_submitter, window_start, 1)
    on conflict (submitter, bucket) do update
      set attempts = leaderboard_rate_limits.attempts + 1
      where leaderboard_rate_limits.attempts < 12
    returning attempts into used;
  if used is null then return 'rate_limited'; end if;

  delete from public.leaderboard_rate_limits where bucket < window_start - interval '1 hour';

  -- Serialize ranking checks within a difficulty and retries of the same submission.
  perform pg_advisory_xact_lock(1449273, hashtext(p_id::text));
  perform pg_advisory_xact_lock(1449274, hashtext(p_difficulty));
  select * into previous from public.leaderboard_scores where submission_id = p_id;
  if found then
    if previous.difficulty = p_difficulty and previous.name = p_name and previous.score = p_score then
      return 'saved';
    end if;
    return 'conflict';
  end if;

  if exists (
    select 1 from public.leaderboard_scores
    where difficulty = p_difficulty and score >= p_score offset 9 limit 1
  ) then
    return 'below_cutoff';
  end if;

  insert into public.leaderboard_scores (submission_id, difficulty, name, score)
    values (p_id, p_difficulty, p_name, p_score);
  return 'saved';
end;
$$;

revoke all on function public.submit_leaderboard_score(uuid, text, text, integer, text)
  from public, anon, authenticated;
grant execute on function public.submit_leaderboard_score(uuid, text, text, integer, text)
  to service_role;
