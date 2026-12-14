begin;

create table alpaca_protocol.applications (
  player_id uuid primary key references alpaca_protocol.claims (player_id),
  display_name text not null check (char_length(display_name) between 1 and 32),
  submitted_at timestamptz not null default now(),
  rejected_at timestamptz
);

alter table alpaca_protocol.applications enable row level security;
revoke all on table alpaca_protocol.applications from public, anon, authenticated, service_role;

create index discovery_review_queue on alpaca_protocol.applications (submitted_at, player_id)
  where rejected_at is null;

-- Require an application for future Hall entries while retaining existing tickets.
alter table alpaca_protocol.hall add constraint hall_requires_application
  foreign key (player_id) references alpaca_protocol.applications (player_id) not valid;

create or replace function alpaca_protocol.issue(proof text)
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

  -- A processed claim keeps its token so the participant can check its status.
  if not found then
    return (select token from alpaca_protocol.claims where player_id = player);
  end if;
  if (select count(*) from alpaca_protocol.hall) >= 10 then
    raise exception 'All ten tickets have been claimed.';
  end if;
  return claim.token;
end;
$$;

create or replace function alpaca_protocol.redeem(claim_token uuid, requested_name text)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  claim alpaca_protocol.claims%rowtype;
  clean_name text := btrim(requested_name);
  slot integer;
  rejected boolean;
begin
  if clean_name is null or char_length(clean_name) not between 1 and 32
     or clean_name ~ '[[:cntrl:]]' then
    raise exception 'Enter a display name between 1 and 32 characters.';
  end if;

  select * into claim from alpaca_protocol.claims where token = claim_token for update;
  if not found then
    raise exception 'This claim token is invalid.';
  end if;

  select ticket into slot from alpaca_protocol.hall where player_id = claim.player_id;
  if found then return slot; end if;

  select rejected_at is not null into rejected
    from alpaca_protocol.applications where player_id = claim.player_id;
  if found then return case when rejected then -1 else 0 end; end if;

  if claim.expires_at <= now() then
    raise exception 'This claim token has expired. Return to the decoder.';
  end if;
  if claim.used_at is not null then
    raise exception 'This claim token has already been used.';
  end if;
  if (select count(*) from alpaca_protocol.hall) >= 10 then
    raise exception 'All ten tickets have been claimed.';
  end if;

  insert into alpaca_protocol.applications (player_id, display_name) values (claim.player_id, clean_name);
  update alpaca_protocol.claims set used_at = now() where player_id = claim.player_id;
  return 0;
end;
$$;

create function public.discovery_review_queue()
returns table (player_id uuid, display_name text, submitted_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(auth.jwt() -> 'app_metadata' @> '{"portfolio_admin":true}'::jsonb, false)
     or coalesce(auth.jwt() ->> 'is_anonymous', 'false') <> 'false' then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  return query select a.player_id, a.display_name, a.submitted_at
    from alpaca_protocol.applications a
    where a.rejected_at is null
      and not exists (select 1 from alpaca_protocol.hall h where h.player_id = a.player_id)
    order by a.submitted_at, a.player_id limit 50;
end;
$$;

create function public.review_discovery_application(applicant uuid, approve boolean)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  application alpaca_protocol.applications%rowtype;
  slot integer;
begin
  if auth.uid() is null or not coalesce(auth.jwt() -> 'app_metadata' @> '{"portfolio_admin":true}'::jsonb, false)
     or coalesce(auth.jwt() ->> 'is_anonymous', 'false') <> 'false' then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if approve is null then raise exception 'Choose approve or reject.'; end if;

  select * into application from alpaca_protocol.applications where player_id = applicant for update;
  if not found then raise exception 'This application does not exist.'; end if;

  select ticket into slot from alpaca_protocol.hall where player_id = applicant;
  if found then
    if approve then return slot; end if;
    raise exception 'This application has already been approved.';
  end if;
  if application.rejected_at is not null then
    if not approve then return 0; end if;
    raise exception 'This application has already been rejected.';
  end if;
  if not approve then
    update alpaca_protocol.applications set rejected_at = now() where player_id = applicant;
    return 0;
  end if;

  perform pg_advisory_xact_lock(81347, 10);
  select candidate into slot from generate_series(1, 10) as candidate
    where not exists (select 1 from alpaca_protocol.hall where ticket = candidate)
    order by candidate limit 1;
  if slot is null then raise exception 'All ten tickets have been claimed.'; end if;

  insert into alpaca_protocol.hall (ticket, player_id, display_name)
    values (slot, applicant, application.display_name);
  return slot;
end;
$$;

revoke execute on function public.discovery_review_queue(), public.review_discovery_application(uuid, boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.discovery_review_queue(), public.review_discovery_application(uuid, boolean)
  to authenticated;

commit;
