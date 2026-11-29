begin;

-- One RPC = one transaction. Keep caller permissions and existing admin RLS.
create or replace function public.reorder_portfolio_rows(
  entity text,
  ordered_ids uuid[],
  expected_ids uuid[]
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_ids uuid[];
begin
  if not coalesce(auth.jwt() -> 'app_metadata' @> '{"portfolio_admin":true}'::jsonb, false) then
    raise exception 'Portfolio admin access required' using errcode = '42501';
  end if;
  if entity is null or entity not in ('projects', 'achievements', 'skills', 'experiences', 'socials') then
    raise exception 'This table cannot be reordered' using errcode = '22023';
  end if;
  if ordered_ids is null or expected_ids is null
     or cardinality(ordered_ids) = 0 or cardinality(ordered_ids) > 10000
     or array_ndims(ordered_ids) <> 1 or array_ndims(expected_ids) <> 1
     or cardinality(ordered_ids) <> cardinality(expected_ids)
     or exists (select 1 from unnest(ordered_ids) id where id is null)
     or (select count(distinct id) from unnest(ordered_ids) id) <> cardinality(ordered_ids) then
    raise exception 'Invalid row order' using errcode = '22023';
  end if;

  -- Serialize reorder, insert and delete operations before comparing the snapshot.
  execute format('lock table public.%I in share row exclusive mode', entity);
  execute format('select coalesce(array_agg(id order by sort_order, id), array[]::uuid[]) from public.%I', entity)
    into current_ids;
  if current_ids is distinct from expected_ids then
    raise exception 'The list changed. Refresh it before reordering.' using errcode = '40001';
  end if;
  if not (ordered_ids @> current_ids and current_ids @> ordered_ids) then
    raise exception 'Row order must contain exactly the existing rows' using errcode = '22023';
  end if;
  execute format(
    'update public.%I as target set sort_order = (proposed.position - 1)::integer
     from unnest($1) with ordinality as proposed(id, position)
     where target.id = proposed.id', entity)
    using ordered_ids;
end;
$$;

revoke all on function public.reorder_portfolio_rows(text, uuid[], uuid[]) from public, anon;
grant execute on function public.reorder_portfolio_rows(text, uuid[], uuid[]) to authenticated;

commit;
