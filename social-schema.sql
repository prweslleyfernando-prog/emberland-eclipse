CREATE TABLE friendships (
 a TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 b TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 requester TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 accepted INTEGER NOT NULL DEFAULT 0 CHECK (accepted IN (0,1)),
 created_at INTEGER NOT NULL,
 PRIMARY KEY(a,b),
 CHECK(a<b AND requester IN (a,b))
);
CREATE INDEX friendships_peer ON friendships(b,a);
CREATE TABLE match_attendees (
 match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 PRIMARY KEY(match_id,account_id)
);
CREATE INDEX attendance_account ON match_attendees(account_id,match_id);
INSERT INTO match_attendees SELECT match_id,account_id FROM match_results;
