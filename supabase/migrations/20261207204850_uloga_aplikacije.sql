CREATE ROLE maraton_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
GRANT USAGE ON SCHEMA maratontrener TO maraton_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA maratontrener TO maraton_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA maratontrener TO maraton_app;

DO $$
DECLARE
  tabela text;
BEGIN
  FOREACH tabela IN ARRAY ARRAY['korisnici', 'sesije', 'planovi', 'treninzi', 'oporavak', 'postavke_dnevnika']
  LOOP
    EXECUTE format(
      'CREATE POLICY pristup_servera ON maratontrener.%I TO maraton_app USING (true) WITH CHECK (true)',
      tabela
    );
  END LOOP;
END
$$;
