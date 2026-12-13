
CREATE TABLE wishes (
  id TEXT PRIMARY KEY NOT NULL,
  visitor_id TEXT NOT NULL CHECK (length(visitor_id) BETWEEN 1 AND 18),
  message TEXT NOT NULL CHECK (length(message) BETWEEN 1 AND 72),
  created_at INTEGER NOT NULL
);

CREATE INDEX wishes_recent ON wishes (created_at DESC, id DESC);
