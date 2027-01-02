-- Up Migration
CREATE TABLE saved_queries (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  workspace_id BIGINT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  title VARCHAR(100) NOT NULL,
  sql_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX saved_queries_workspace_idx
  ON saved_queries (workspace_id, updated_at DESC);

-- Down Migration
DROP TABLE saved_queries;