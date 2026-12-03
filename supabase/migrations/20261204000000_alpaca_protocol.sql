begin;

create schema alpaca_protocol;
revoke all on schema alpaca_protocol from public, anon, authenticated;

create table alpaca_protocol.claims (
  player_id uuid primary key,
  token uuid not null unique default gen_random_uuid(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create table alpaca_protocol.hall (
  ticket integer primary key check (ticket between 1 and 10),
  player_id uuid not null unique references alpaca_protocol.claims (player_id),
  display_name text not null check (char_length(display_name) between 1 and 32)
);

alter table alpaca_protocol.claims enable row level security;
alter table alpaca_protocol.hall enable row level security;

create function alpaca_protocol.issue(proof text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  player uuid := auth.uid();
  claim alpaca_protocol.claims%rowtype;
begin
  if player is null or not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Open Ref Manager to start your discovery session.';
  end if;
  if proof is null or proof !~ '^[0-9a-f]{64}$'
     or encode(sha256(convert_to(proof, 'UTF8')), 'hex') <> '2ddb8196523511ef6837af5eab2c8bfde986be61bd4cdb7906920dbcb1764b6e' then
    raise exception 'The signal does not resolve.';
  end if;

  insert into alpaca_protocol.claims as existing (player_id, expires_at)
    values (player, now() + interval '24 hours')
    on conflict (player_id) do update set
      token = case when existing.expires_at <= now() then gen_random_uuid() else existing.token end,
      expires_at = greatest(existing.expires_at, now() + interval '24 hours')
    where existing.used_at is null
    returning * into claim;

  if claim.token is null then
    raise exception 'This discovery session is already in the Hall.';
  end if;
  if (select count(*) from alpaca_protocol.hall) >= 10 then
    raise exception 'All ten tickets have been claimed.';
  end if;
  return claim.token;
end;
$$;

create function alpaca_protocol.redeem(claim_token uuid, requested_name text)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  claim alpaca_protocol.claims%rowtype;
  clean_name text := btrim(requested_name);
  slot integer;
begin
  if clean_name is null or char_length(clean_name) not between 1 and 32
     or clean_name ~ '[[:cntrl:]]' then
    raise exception 'Enter a display name between 1 and 32 characters.';
  end if;

  -- The token is the credential that travels from Ref Manager to the portfolio.
  select * into claim from alpaca_protocol.claims where token = claim_token for update;
  if not found then
    raise exception 'This claim token is invalid.';
  end if;
  if claim.used_at is not null then
    raise exception 'This discovery session is already in the Hall.';
  end if;
  if claim.expires_at <= now() then
    raise exception 'This claim token has expired. Return to the decoder.';
  end if;

  perform pg_advisory_xact_lock(81347, 10);
  select candidate into slot from generate_series(1, 10) as candidate
  where not exists (select 1 from alpaca_protocol.hall where ticket = candidate)
  order by candidate limit 1;

  if slot is null then
    raise exception 'All ten tickets have been claimed.';
  end if;
  insert into alpaca_protocol.hall (ticket, player_id, display_name) values (slot, claim.player_id, clean_name);
  update alpaca_protocol.claims set used_at = now() where player_id = claim.player_id;
  return slot;
end;
$$;

create function alpaca_protocol.hall_entries()
returns table (ticket integer, display_name text)
language sql stable security definer set search_path = ''
as $$ select ticket, display_name from alpaca_protocol.hall order by ticket $$;

create function public.issue_discovery_claim(proof text)
returns uuid language sql set search_path = ''
as $$ select alpaca_protocol.issue(proof) $$;

create function public.redeem_discovery_claim(claim_token uuid, requested_name text)
returns integer language sql set search_path = ''
as $$ select alpaca_protocol.redeem(claim_token, requested_name) $$;

create function public.discovery_hall()
returns table (ticket integer, display_name text)
language sql stable set search_path = ''
as $$ select * from alpaca_protocol.hall_entries() $$;

revoke execute on function alpaca_protocol.issue(text), alpaca_protocol.redeem(uuid, text),
  public.issue_discovery_claim(text), public.redeem_discovery_claim(uuid, text)
  from public, anon, authenticated;
revoke execute on function alpaca_protocol.hall_entries(), public.discovery_hall() from public, anon, authenticated;
grant usage on schema alpaca_protocol to anon, authenticated;
grant execute on function alpaca_protocol.issue(text), public.issue_discovery_claim(text) to authenticated;
grant execute on function alpaca_protocol.redeem(uuid, text), public.redeem_discovery_claim(uuid, text)
  to anon, authenticated;
grant execute on function alpaca_protocol.hall_entries(), public.discovery_hall() to anon, authenticated;

commit;
