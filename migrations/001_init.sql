-- nexus-evidence-service: initial schema

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TYPE evidence_step AS ENUM (
  'QUERY',
  'DECOMPOSE',
  'MODEL_EXECUTE',
  'CONSENSUS',
  'VERIFY',
  'CONCLUDE'
);

CREATE TABLE evidence_entries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  query_id UUID NOT NULL,
  step evidence_step NOT NULL,
  step_order INTEGER NOT NULL,
  actor VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  confidence FLOAT CHECK (confidence >= 0 AND confidence <= 1),
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Append-only: no UPDATE or DELETE allowed
-- Enforced via application logic and this partial index for ordering
CREATE INDEX idx_evidence_query_id ON evidence_entries(query_id, step_order ASC);
CREATE INDEX idx_evidence_step ON evidence_entries(step);
CREATE INDEX idx_evidence_created_at ON evidence_entries(created_at DESC);
