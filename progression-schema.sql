CREATE TABLE accounts (
 id TEXT PRIMARY KEY,
 username TEXT NOT NULL UNIQUE,
 email TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE TABLE profiles (
 account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 display_name TEXT NOT NULL,
 title TEXT,
 emblem TEXT
);
CREATE TABLE sessions (
 digest TEXT PRIMARY KEY,
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_expires ON sessions(expires_at);
CREATE TABLE experience (
 account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 xp INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE matches (
 id TEXT PRIMARY KEY,
 mode INTEGER NOT NULL,
 kind TEXT NOT NULL,
 played_with_bots INTEGER NOT NULL,
 competitive INTEGER NOT NULL,
 completed_at INTEGER NOT NULL
);
CREATE TABLE match_results (
 match_id TEXT NOT NULL REFERENCES matches(id),
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 rank INTEGER NOT NULL,
 field INTEGER NOT NULL,
 won INTEGER NOT NULL,
 deaths INTEGER NOT NULL,
 kills INTEGER NOT NULL,
 survival INTEGER NOT NULL,
 damage REAL NOT NULL,
 healing REAL NOT NULL,
 revives INTEGER NOT NULL,
 guardians INTEGER NOT NULL,
 events INTEGER NOT NULL,
 weapons TEXT NOT NULL,
 xp INTEGER NOT NULL,
 rating_delta INTEGER,
 PRIMARY KEY(match_id,account_id)
);
CREATE INDEX results_account ON match_results(account_id,match_id);
CREATE TABLE statistics (
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 mode INTEGER NOT NULL,
 category TEXT NOT NULL,
 played INTEGER NOT NULL,
 wins INTEGER NOT NULL,
 kills INTEGER NOT NULL,
 deaths INTEGER NOT NULL,
 survival INTEGER NOT NULL,
 damage REAL NOT NULL,
 healing REAL NOT NULL,
 revives INTEGER NOT NULL,
 guardians INTEGER NOT NULL,
 events INTEGER NOT NULL,
 best INTEGER NOT NULL,
 weapons TEXT NOT NULL,
 PRIMARY KEY(account_id,mode,category)
);
CREATE TABLE achievements (
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 achievement TEXT NOT NULL,
 progress INTEGER NOT NULL,
 unlocked_at INTEGER,
 PRIMARY KEY(account_id,achievement)
);
CREATE TABLE competitive (
 season TEXT NOT NULL,
 mode INTEGER NOT NULL,
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 rating INTEGER NOT NULL,
 played INTEGER NOT NULL,
 PRIMARY KEY(season,mode,account_id)
);
CREATE INDEX competitive_position ON competitive(season,mode,rating DESC,account_id);
CREATE TABLE cosmetic_entitlements (
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 slot TEXT NOT NULL,
 item TEXT NOT NULL,
 source TEXT NOT NULL,
 granted_at INTEGER NOT NULL,
 PRIMARY KEY(account_id,slot,item)
);
CREATE TABLE cosmetic_equipment (
 account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 appearance TEXT NOT NULL
);

