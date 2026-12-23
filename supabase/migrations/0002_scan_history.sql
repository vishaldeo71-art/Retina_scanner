-- Metadata is read independently of large image payloads. Existing owner RLS applies.
alter table public.scans
  add column if not exists result jsonb,
  add column if not exists image_data text,
  add column if not exists heatmap_data text;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, delete on public.scans to authenticated;
notify pgrst, 'reload schema';
