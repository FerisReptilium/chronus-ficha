-- Receive character row UPDATE events in authenticated player sessions.
-- The client still fetches the row through RLS before applying a new revision.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'characters'
  ) then
    execute 'alter publication supabase_realtime add table public.characters';
  end if;
end
$$;
