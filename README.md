# nexus-evidence-service

Immutable Evidence Ladder storage for the [Balanced Intelligence Convergence Pipeline](https://github.com/Gonzih/nexus-protocols).

**Role in pipeline: STEP 4 (and all steps)** — receives entries from nexus-convergence-service after each pipeline stage completes.

## Core principle

The Evidence Ladder is the audit backbone of the Convergence Pipeline. Every step that produces a claim — from raw query to final answer — is recorded here. **Append-only. No mutations. No deletions.**

## The Ladder

```
QUERY          — original query submitted by user
DECOMPOSE      — how the query was broken down for fan-out
MODEL_EXECUTE  — one entry per model response (success or failure)
CONSENSUS      — agreement score, stability classification
VERIFY         — compliance check result on model outputs
CONCLUDE       — final synthesized answer with provenance
```

## Routes

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/evidence` | Append a new entry to the ladder |
| `GET` | `/evidence/:query_id` | Get full Evidence Ladder for a query |
| `GET` | `/evidence/:query_id/export` | JSON export for audit (downloadable) |
| `GET` | `/health` | Service liveness check |

### POST /evidence

```json
{
  "query_id": "uuid",
  "step": "MODEL_EXECUTE",
  "actor": "gpt-4o",
  "content": "The Earth orbits the Sun...",
  "confidence": 0.85,
  "metadata": { "latency_ms": 423 }
}
```

### GET /evidence/:query_id

```json
{
  "query_id": "uuid",
  "entry_count": 8,
  "ladder": [
    { "step": "QUERY", "step_order": 0, "actor": "system", "content": "...", "created_at": "..." },
    { "step": "MODEL_EXECUTE", "step_order": 2, "actor": "gpt-4o", "content": "...", "confidence": 0.85 },
    ...
  ]
}
```

## Environment

```bash
DATABASE_URL=postgresql://...
PORT=3002
```

## Development

```bash
npm ci
npm run dev
npm test
npm run build
```

## Deploy (Railway)

```bash
railway up
```
