-- Local development only. Passwords match .env.example.
-- inkfish_owner is the Docker superuser created by POSTGRES_USER and is used for migrations.
-- inkfish_app is the application role. It is not a superuser and cannot bypass row-level security.

CREATE ROLE inkfish_app LOGIN PASSWORD 'change-me' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;

GRANT CONNECT ON DATABASE inkfish TO inkfish_app;
GRANT USAGE ON SCHEMA public TO inkfish_app;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO inkfish_app;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO inkfish_app;

CREATE EXTENSION IF NOT EXISTS vector;
