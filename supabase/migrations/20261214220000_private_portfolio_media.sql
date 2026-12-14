begin;

drop policy if exists media_public_read on storage.objects;

create policy media_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'media' and (select auth.jwt()) -> 'app_metadata' @> '{"portfolio_admin":true}'::jsonb);

-- The current origin also matches images saved by the original uploader.
-- New uploads store /portfolio-media/<object name> as their database reference.
create policy media_published_download on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'media'
    and (select storage.allow_any_operation(array['object.get_authenticated', 'object.get_authenticated_info']))
    and exists (
      select 1
      from (values
        ('/portfolio-media/' || objects.name),
        ('https://fbtbklusxysvfhqvgmlo.supabase.co/storage/v1/object/public/media/' || objects.name)
      ) as media(url)
      where exists (select 1 from public.profile where avatar_url = media.url)
         or exists (select 1 from public.experiences where logo_url = media.url)
         or exists (select 1 from public.projects where published and image_url = media.url)
         or exists (select 1 from public.achievements where published and (certificate_url = media.url or thumbnail_url = media.url))
    )
  );

update storage.buckets set public = false where id = 'media';

commit;
