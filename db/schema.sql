-- Court & Gym database schema. Safe to run more than once.

-- One row per connected Hevy account. Tokens are encrypted (AES-256-GCM)
-- with a key derived from SESSION_SECRET; the database never sees them in clear.
CREATE TABLE IF NOT EXISTS users (
  id              text PRIMARY KEY,           -- Hevy user_id
  username        text,
  access_token    text NOT NULL,
  refresh_token   text NOT NULL,
  expires_at      timestamptz NOT NULL,
  time_zone       text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- Upcoming (and past) matches the person tells us about.
CREATE TABLE IF NOT EXISTS matches (
  user_id    text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day        date NOT NULL,
  note       text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day)
);

-- Session type set in Court & Gym for workouts logged directly in Hevy.
-- Kept here instead of editing the Hevy workout (PUT replaces the whole workout).
CREATE TABLE IF NOT EXISTS session_types (
  user_id    text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workout_id text NOT NULL,
  type       text NOT NULL CHECK (type IN ('match', 'practice', 'lesson', 'serves')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, workout_id)
);

-- Webhook deliveries, so retries of the same workout are processed once.
CREATE TABLE IF NOT EXISTS webhook_events (
  user_id      text NOT NULL,
  workout_id   text NOT NULL,
  received_at  timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  result       text,
  PRIMARY KEY (user_id, workout_id)
);

-- Tennis S&C routines we created in Hevy. The snapshot is the normal (not
-- lightened) version, so the full routine can be restored after a match.
CREATE TABLE IF NOT EXISTS routines (
  user_id    text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('full', 'short')),
  routine_id text NOT NULL,
  mode       text NOT NULL DEFAULT 'normal' CHECK (mode IN ('normal', 'light')),
  snapshot   jsonb NOT NULL,
  paused     boolean NOT NULL DEFAULT false,  -- rearranged in Hevy: leave it alone
  syncing_at timestamptz,                     -- one update at a time
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind)
);
