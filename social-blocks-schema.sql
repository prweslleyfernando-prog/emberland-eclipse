CREATE TABLE social_blocks (
 owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 target TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 PRIMARY KEY(owner,target),
 CHECK(owner<>target)
);
CREATE INDEX social_blocks_target ON social_blocks(target,owner);
