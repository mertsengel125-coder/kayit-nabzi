#!/bin/sh
set -eu
psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -v ON_ERROR_STOP=1 -v pass="$READER_PASSWORD" <<'SQL'
CREATE TABLE samples(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ts timestamptz NOT NULL DEFAULT clock_timestamp(),
  operation text NOT NULL CHECK(operation IN ('search','register')),
  duration_ms double precision NOT NULL CHECK(duration_ms >= 0),
  status integer NOT NULL CHECK(status BETWEEN 100 AND 599)
);
CREATE INDEX samples_range ON samples (operation, ts);
CREATE ROLE observer LOGIN PASSWORD :'pass' CONNECTION LIMIT 8;
ALTER ROLE observer SET statement_timeout TO '5s';
GRANT USAGE ON SCHEMA public TO observer;
GRANT SELECT ON samples TO observer;
SQL
