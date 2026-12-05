create table public.jukebox_work_presence (
  singleton boolean primary key default true check (singleton),
  active_until timestamptz not null default '-infinity'
);

alter table public.jukebox_work_presence enable row level security;
revoke all on table public.jukebox_work_presence from public, anon, authenticated, service_role;
grant select, update on table public.jukebox_work_presence to service_role;

insert into public.jukebox_work_presence (singleton) values (true);
