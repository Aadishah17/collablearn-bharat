CREATE TABLE IF NOT EXISTS members (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL UNIQUE REFERENCES guests(id) ON DELETE CASCADE,
 name TEXT NOT NULL, email TEXT COLLATE NOCASE NOT NULL UNIQUE,
 password TEXT, google TEXT UNIQUE, bio TEXT NOT NULL DEFAULT '', photo TEXT,
 role TEXT NOT NULL DEFAULT 'learner' CHECK(role IN ('learner','instructor','admin','owner')),
 verified INTEGER NOT NULL DEFAULT 0, blocked INTEGER NOT NULL DEFAULT 0,
 listed INTEGER NOT NULL DEFAULT 0, allowMessages INTEGER NOT NULL DEFAULT 0,
 proUntil INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS signins (
 digest TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 issued INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS member_signins ON signins(member);
CREATE INDEX IF NOT EXISTS signins_expiry ON signins(expires);
CREATE TABLE IF NOT EXISTS preferences (
 id INTEGER PRIMARY KEY CHECK(id=1), platform TEXT NOT NULL DEFAULT 'CollabLearn Bharat',
 maintenance INTEGER NOT NULL DEFAULT 0, passwordLength INTEGER NOT NULL DEFAULT 12
);
INSERT OR IGNORE INTO preferences(id) VALUES (1);

CREATE TABLE IF NOT EXISTS roadmaps (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
 created INTEGER NOT NULL, plan TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS roadmap_owner ON roadmaps(owner,created DESC);

CREATE TABLE IF NOT EXISTS modules(
 id TEXT PRIMARY KEY, author TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 title TEXT NOT NULL, summary TEXT NOT NULL, category TEXT NOT NULL, tags TEXT NOT NULL, content TEXT NOT NULL, source TEXT NOT NULL,
 visibility TEXT NOT NULL CHECK(visibility IN ('private','link','public')), revision INTEGER NOT NULL DEFAULT 1, updated INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS authored_modules ON modules(author,updated DESC);
CREATE TABLE IF NOT EXISTS read_chapters(
 owner TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE, course TEXT NOT NULL, chapter INTEGER NOT NULL,
 completed INTEGER NOT NULL, PRIMARY KEY(owner,course,chapter)
);
CREATE TRIGGER IF NOT EXISTS deleted_module AFTER DELETE ON modules
BEGIN DELETE FROM read_chapters WHERE course=OLD.id; END;
