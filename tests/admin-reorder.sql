-- Run against a disposable PostgreSQL instance with the portfolio tables/RLS
-- and atomic_admin_reorder migration installed. All test data is rolled back.
\set ON_ERROR_STOP on
begin;
insert into public.projects(id, sort_order) values
('00000000-0000-0000-0000-000000000001', 0),
('00000000-0000-0000-0000-000000000002', 0),
('00000000-0000-0000-0000-000000000003', 2);

set local role authenticated;
select set_config('request.jwt.claims', '{"app_metadata":{"portfolio_admin":true}}', true);
do $$
declare
  original uuid[] := array['00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003']::uuid[];
  desired uuid[] := array[original[3], original[1], original[2]];
  actual uuid[];
begin
  perform public.reorder_portfolio_rows('projects', desired, original);
  select array_agg(id order by sort_order,id) into actual from public.projects;
  assert actual = desired, 'valid reorder did not apply';
  assert (select array_agg(sort_order order by sort_order) from public.projects) = array[0,1,2], 'order is not contiguous';
  begin
    perform public.reorder_portfolio_rows('projects', original, original);
    raise exception 'stale list accepted';
  exception when serialization_failure then null; end;
  begin
    perform public.reorder_portfolio_rows('projects', array[original[1],original[1],original[2]], desired);
    raise exception 'duplicate IDs accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.reorder_portfolio_rows('projects', array[original[1],original[2],'00000000-0000-0000-0000-000000000099'::uuid], desired);
    raise exception 'unknown ID accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.reorder_portfolio_rows('settings', original, desired);
    raise exception 'disallowed table accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.reorder_portfolio_rows('projects; drop table public.projects', original, desired);
    raise exception 'SQL identifier injection accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.reorder_portfolio_rows('projects', null, desired);
    raise exception 'null order accepted';
  exception when invalid_parameter_value then null; end;
  select array_agg(id order by sort_order,id) into actual from public.projects;
  assert actual = desired, 'rejected request changed rows';
end $$;

-- Client-editable claims must not grant access.
select set_config('request.jwt.claims', '{"user_metadata":{"portfolio_admin":true}}', true);
do $$ begin
  begin
    perform public.reorder_portfolio_rows('projects', '{}'::uuid[], '{}'::uuid[]);
    raise exception 'non-admin accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin
    perform public.reorder_portfolio_rows('projects', '{}'::uuid[], '{}'::uuid[]);
    raise exception 'anonymous call accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Even a failure during the UPDATE must roll back every earlier row change.
create function public.test_reorder_failure() returns trigger language plpgsql as $$
begin
  if new.sort_order = 1 then raise exception 'forced row failure' using errcode = '23514'; end if;
  return new;
end $$;
create trigger test_reorder_failure before update on public.projects for each row execute function public.test_reorder_failure();
set local role authenticated;
select set_config('request.jwt.claims', '{"app_metadata":{"portfolio_admin":true}}', true);
do $$
declare
  original uuid[];
  before_rows jsonb;
begin
  select array_agg(id order by sort_order,id), jsonb_agg(to_jsonb(p) order by id) into original, before_rows from public.projects p;
  begin
    perform public.reorder_portfolio_rows('projects', array[original[3],original[2],original[1]], original);
    raise exception 'forced update failure did not fire';
  exception when check_violation then null; end;
  assert before_rows = (select jsonb_agg(to_jsonb(p) order by id) from public.projects p), 'partial reorder leaked through rollback';
end $$;
reset role;
rollback;
\echo PASS: valid ordering, stale snapshots, invalid inputs, authorization, injection rejection and atomic rollback
