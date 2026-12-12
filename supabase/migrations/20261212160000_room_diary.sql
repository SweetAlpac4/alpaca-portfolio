begin;
-- Only the explicitly published diary is public. Existing admin-only writes remain intact.
create policy room_diary_public_read on public.settings
  for select to anon, authenticated using (key = 'room_diary');
commit;
