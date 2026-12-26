create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null
    check (char_length(display_name) between 2 and 24)
    check (display_name !~ '[[:cntrl:]]'),
  created_at timestamptz not null default now()
);

create table public.daily_runs (
  user_id uuid not null references public.profiles (id) on delete cascade,
  challenge_date date not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  duration_seconds integer check (duration_seconds between 0 and 86400),
  score smallint check (score between 0 and 10),
  answers smallint[],
  primary key (user_id, challenge_date),
  check (
    (completed_at is null and duration_seconds is null and score is null and answers is null)
    or
    (completed_at is not null and duration_seconds is not null and score is not null
      and answers is not null and cardinality(answers) = 10)
  )
);

create index daily_runs_leaderboard_idx
  on public.daily_runs (challenge_date, score desc, duration_seconds asc, completed_at asc)
  where completed_at is not null;

grant select on public.profiles to service_role;
grant select, insert, update on public.daily_runs to service_role;

alter table public.profiles enable row level security;
alter table public.daily_runs enable row level security;

create function public.handle_new_daily_player()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_name text;
begin
  requested_name := left(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 24);
  if char_length(requested_name) < 2 or requested_name ~ '[[:cntrl:]]' then
    requested_name := 'Player-' || left(new.id::text, 6);
  end if;

  insert into public.profiles (id, display_name)
  values (new.id, requested_name)
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created_daily_player
  after insert on auth.users
  for each row execute procedure public.handle_new_daily_player();

insert into public.profiles (id, display_name)
select id, 'Player-' || left(id::text, 6)
from auth.users
on conflict (id) do nothing;
