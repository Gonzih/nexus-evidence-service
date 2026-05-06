/**
 * nexus-evidence-service
 *
 * Immutable Evidence Ladder storage for the Convergence Pipeline.
 * Append-only. Each entry records one step in the query resolution chain.
 *
 * Steps: QUERY → DECOMPOSE → MODEL_EXECUTE → CONSENSUS → VERIFY → CONCLUDE
 *
 * Role in pipeline: STEP 4 — receives entries from convergence-service
 * after each pipeline stage completes. Never modifies or deletes.
 *
 * Routes:
 *   POST /evidence                      — append a new entry
 *   GET  /evidence/:query_id            — full Evidence Ladder
 *   GET  /evidence/:query_id/export     — JSON audit export
 *   GET  /health                        — liveness check
 */

import express from 'express';
import { evidenceRouter } from './routes/evidence.js';
import { pool, runMigrations, healthCheck } from './lib/db.js';

const app = express();
const PORT = parseInt(process.env.PORT ?? '3002', 10);

app.use(express.json({ limit: '10mb' }));

app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

app.get('/health', async (_req, res) => {
  const db = await healthCheck();
  return res.status(db ? 200 : 503).json({
    status: db ? 'ok' : 'degraded',
    service: 'nexus-evidence-service',
    version: '0.1.0',
    db,
  });
});

app.use('/evidence', evidenceRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

async function main() {
  if (process.env.DATABASE_URL) {
    try {
      await runMigrations();
    } catch (err) {
      console.warn('[main] migrations skipped:', (err as Error).message);
    }
  } else {
    console.warn('[main] DATABASE_URL not set — running without persistence');
  }

  app.listen(PORT, () => {
    console.log(`[nexus-evidence-service] listening on :${PORT}`);
    console.log(`  POST /evidence`);
    console.log(`  GET  /evidence/:query_id`);
    console.log(`  GET  /evidence/:query_id/export`);
    console.log(`  GET  /health`);
  });
}

main().catch((err) => {
  console.error('[fatal]', err);
  pool.end();
  process.exit(1);
});
