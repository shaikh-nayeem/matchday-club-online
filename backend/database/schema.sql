CREATE TABLE IF NOT EXISTS users (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 name varchar(80) NOT NULL, email varchar(180) NOT NULL UNIQUE,
 password_hash text NOT NULL, role text NOT NULL DEFAULT 'member' CHECK(role IN ('admin','member')),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','suspended','removed')),
 bio varchar(500) NOT NULL DEFAULT '', session_version integer NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sports (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name varchar(60) NOT NULL UNIQUE,
 scoring text NOT NULL CHECK(scoring IN ('football','cricket','generic')), active boolean NOT NULL DEFAULT true
);
INSERT INTO sports(name,scoring) VALUES ('Football','football'),('Cricket','cricket') ON CONFLICT(name) DO NOTHING;
CREATE TABLE IF NOT EXISTS teams (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, sport_id integer NOT NULL REFERENCES sports(id),
 name varchar(80) NOT NULL, description varchar(500) NOT NULL DEFAULT '',
 deleted_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS team_names ON teams(sport_id,lower(name)) WHERE deleted_at IS NULL;
CREATE TABLE IF NOT EXISTS team_members (
 team_id integer NOT NULL REFERENCES teams(id), user_id integer NOT NULL REFERENCES users(id),
 PRIMARY KEY(team_id,user_id)
);
CREATE TABLE IF NOT EXISTS matches (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, sport_id integer NOT NULL REFERENCES sports(id),
 home_team_id integer NOT NULL REFERENCES teams(id), away_team_id integer NOT NULL REFERENCES teams(id),
 starts_at timestamptz NOT NULL, venue varchar(180) NOT NULL, format varchar(80) NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','live','completed','postponed','cancelled')),
 home_score varchar(60) NOT NULL DEFAULT '', away_score varchar(60) NOT NULL DEFAULT '',
 notes varchar(1000) NOT NULL DEFAULT '', deleted_at timestamptz, CHECK(home_team_id<>away_team_id)
);
CREATE TABLE IF NOT EXISTS attendance (
 match_id integer NOT NULL REFERENCES matches(id), user_id integer NOT NULL REFERENCES users(id),
 answer text NOT NULL CHECK(answer IN ('going','maybe','not_going')), PRIMARY KEY(match_id,user_id)
);
CREATE TABLE IF NOT EXISTS announcements (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, title varchar(140) NOT NULL,
 body varchar(3000) NOT NULL, author_id integer NOT NULL REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz
);
CREATE TABLE IF NOT EXISTS media (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, owner_id integer NOT NULL REFERENCES users(id),
 match_id integer REFERENCES matches(id), caption varchar(180) NOT NULL,
 filename text NOT NULL UNIQUE, mime text NOT NULL, size integer NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz
);
CREATE TABLE IF NOT EXISTS settings (
 id integer PRIMARY KEY CHECK(id=1), club_name varchar(80) NOT NULL DEFAULT 'Matchday Club',
 tagline varchar(180) NOT NULL DEFAULT 'Good friends. Great games.',
 registration_open boolean NOT NULL DEFAULT true
);
INSERT INTO settings(id) VALUES(1) ON CONFLICT(id) DO NOTHING;
CREATE TABLE IF NOT EXISTS chat_messages (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 user_id integer NOT NULL REFERENCES users(id),
 body varchar(2000) NOT NULL DEFAULT '',
 attachment_name text, attachment_mime text,
 attachment_original varchar(180), attachment_size integer,
 created_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS chat_messages_created ON chat_messages(created_at DESC);
ALTER TABLE sports ADD COLUMN IF NOT EXISTS created_by integer REFERENCES users(id);
ALTER TABLE teams ADD COLUMN IF NOT EXISTS created_by integer REFERENCES users(id);
ALTER TABLE matches ADD COLUMN IF NOT EXISTS created_by integer REFERENCES users(id);
ALTER TABLE sports ADD COLUMN IF NOT EXISTS created_by integer REFERENCES users(id);
ALTER TABLE teams ADD COLUMN IF NOT EXISTS created_by integer REFERENCES users(id);
ALTER TABLE matches ADD COLUMN IF NOT EXISTS created_by integer REFERENCES users(id);
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_name text;
