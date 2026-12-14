-- Run with psql against an empty, disposable PostgreSQL database.
\set ON_ERROR_STOP on

create role anon;
create role authenticated;
create schema auth;
create schema storage;
grant usage on schema auth, storage to anon, authenticated;

create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
create function storage.allow_any_operation(operations text[]) returns boolean language sql stable as $$
  select current_setting('storage.operation', true) = any (operations)
$$;

create table public.profile (avatar_url text);
create table public.experiences (logo_url text);
create table public.projects (image_url text, published boolean);
create table public.achievements (certificate_url text, thumbnail_url text, published boolean);
grant select on public.profile, public.experiences, public.projects, public.achievements to anon, authenticated;

create table storage.buckets (id text primary key, public boolean);
create table storage.objects (bucket_id text, name text);
grant select on storage.objects to anon, authenticated;
alter table storage.objects enable row level security;
create policy media_public_read on storage.objects for select using (bucket_id = 'media');

insert into storage.buckets values ('media', true);
insert into storage.objects values
  ('media', 'avatar.webp'), ('media', 'logo.webp'), ('media', 'published.webp'),
  ('media', 'certificate.webp'), ('media', 'thumb.webp'), ('media', 'draft.webp'),
  ('media', 'draft-cert.webp'), ('media', 'orphan.webp'), ('other', 'published.webp');
insert into public.profile values ('/portfolio-media/avatar.webp');
insert into public.experiences values ('/portfolio-media/logo.webp');
insert into public.projects values
  ('https://fbtbklusxysvfhqvgmlo.supabase.co/storage/v1/object/public/media/published.webp', true),
  ('/portfolio-media/draft.webp', false),
  ('https://different.example/storage/v1/object/public/media/orphan.webp', true);
insert into public.achievements values
  ('/portfolio-media/certificate.webp', '/portfolio-media/thumb.webp', true),
  ('/portfolio-media/draft-cert.webp', null, false);

\ir ../supabase/migrations/20261214220000_private_portfolio_media.sql

do $$
begin
  if (select public from storage.buckets where id = 'media') then
    raise exception 'The media bucket must be private';
  end if;
end $$;

set role anon;
set storage.operation = 'object.get_authenticated';
do $$
begin
  if (select array_agg(name order by name) from storage.objects)
      is distinct from array['avatar.webp', 'certificate.webp', 'logo.webp', 'published.webp', 'thumb.webp'] then
    raise exception 'Only objects used by published content should be downloadable';
  end if;
end $$;

set storage.operation = 'object.list';
do $$
begin
  if exists (select from storage.objects) then raise exception 'Anonymous listing must return no files'; end if;
end $$;

set storage.operation = 'object.sign';
do $$
begin
  if exists (select from storage.objects) then raise exception 'Anonymous signing must return no files'; end if;
end $$;
reset role;

update public.projects set published = false where published;
set role authenticated;
set request.jwt.claims = '{"is_anonymous":true}';
set storage.operation = 'object.get_authenticated';
do $$
begin
  if exists (select from storage.objects where name in ('published.webp', 'draft.webp')) then
    raise exception 'Unpublished images must disappear for non-admin accounts';
  end if;
end $$;

set request.jwt.claims = '{"app_metadata":{"portfolio_admin":true}}';
set storage.operation = 'object.list';
do $$
begin
  if (select count(*) from storage.objects) <> 8 then
    raise exception 'Admin must retain access to the media bucket';
  end if;
end $$;
reset role;
