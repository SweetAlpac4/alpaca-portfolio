-- Run with psql against an empty, disposable PostgreSQL database.
\set ON_ERROR_STOP on

create role anon;
create role authenticated;
create role service_role;
create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
create function auth.uid() returns uuid language sql stable as $$
  select (auth.jwt() ->> 'sub')::uuid
$$;

\ir ../supabase/migrations/20261204000000_alpaca_protocol.sql

insert into alpaca_protocol.claims (player_id, token, expires_at, used_at) values
  ('00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', now() + interval '1 day', now()),
  ('00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', now() + interval '1 day', null),
  ('00000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', now() + interval '1 day', null);
insert into alpaca_protocol.hall (ticket, player_id, display_name)
  values (1, '00000000-0000-0000-0000-000000000001', 'Existing discoverer');

\ir ../supabase/migrations/20261214210000_moderate_discovery.sql

set role anon;
do $$
begin
  if public.redeem_discovery_claim('10000000-0000-0000-0000-000000000002', 'Pending name') <> 0
     or public.redeem_discovery_claim('10000000-0000-0000-0000-000000000002', 'Different name') <> 0
     or public.redeem_discovery_claim('10000000-0000-0000-0000-000000000003', 'Declined name') <> 0 then
    raise exception 'Eligible submissions should remain pending';
  end if;
  if (select array_agg(display_name) from public.discovery_hall()) is distinct from array['Existing discoverer'] then
    raise exception 'Submissions must leave existing Hall entries and capacity intact';
  end if;
end $$;
reset role;

set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000002","is_anonymous":true}';
do $$
begin
  begin
    perform public.discovery_review_queue();
    raise exception 'Anonymous identity read the review queue';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.review_discovery_application('00000000-0000-0000-0000-000000000002', true);
    raise exception 'Anonymous identity assigned a ticket';
  exception when insufficient_privilege then null;
  end;
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000009","is_anonymous":false,"app_metadata":{"portfolio_admin":true}}';
do $$
declare
  approved uuid := '00000000-0000-0000-0000-000000000002';
  declined uuid := '00000000-0000-0000-0000-000000000003';
begin
  if (select count(*) from public.discovery_review_queue()) <> 2 then
    raise exception 'Admin should see both pending applications';
  end if;
  if public.review_discovery_application(approved, true) <> 2
     or public.review_discovery_application(approved, true) <> 2
     or public.review_discovery_application(declined, false) <> 0 then
    raise exception 'Review decisions did not return the expected result';
  end if;
  if exists (select from public.discovery_review_queue()) then
    raise exception 'Reviewed applications remain in the queue';
  end if;
end $$;
reset role;

set role anon;
do $$
begin
  if public.redeem_discovery_claim('10000000-0000-0000-0000-000000000002', 'Pending name') <> 2
     or public.redeem_discovery_claim('10000000-0000-0000-0000-000000000003', 'Declined name') <> -1 then
    raise exception 'The claim token did not return the saved decision';
  end if;
  if (select array_agg(display_name order by ticket) from public.discovery_hall())
     is distinct from array['Existing discoverer', 'Pending name'] then
    raise exception 'The Hall must show only the original and approved names';
  end if;
end $$;
reset role;
