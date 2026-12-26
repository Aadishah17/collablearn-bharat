CREATE TABLE IF NOT EXISTS guests(id TEXT PRIMARY KEY, profile TEXT,expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS tickets(
  id TEXT PRIMARY KEY, guest TEXT REFERENCES guests(id) ON DELETE CASCADE,
  concept TEXT NOT NULL, variant INTEGER NOT NULL, created INTEGER NOT NULL,
  probe TEXT NOT NULL DEFAULT 'core' CHECK(probe IN ('core','pointer')));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS attempts(
  ticket TEXT PRIMARY KEY REFERENCES tickets(id) ON DELETE CASCADE,
  decision INTEGER NOT NULL, calculation INTEGER NOT NULL, time INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS by_guest ON tickets(guest,concept);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS challenges(
  id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  concept TEXT NOT NULL, variant INTEGER NOT NULL, language TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS responses(
  challenge TEXT REFERENCES challenges(id) ON DELETE CASCADE,
  guest TEXT REFERENCES guests(id) ON DELETE CASCADE,
  choice INTEGER NOT NULL, value INTEGER NOT NULL, shared_text TEXT,
  PRIMARY KEY(challenge,guest));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS challenges_by_owner ON challenges(owner,concept);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS responses_by_guest ON responses(guest);
