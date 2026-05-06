/**
 * POST /evidence        — create an evidence entry (append-only)
 * GET  /evidence/:query_id         — get full Evidence Ladder for a query
 * GET  /evidence/:query_id/export  — JSON export for audit
 *
 * OpenAPI:
 * paths:
 *   /evidence:
 *     post:
 *       summary: Append a new entry to the Evidence Ladder
 *       requestBody:
 *         required: true
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [query_id, step, actor, content]
 *               properties:
 *                 query_id:
 *                   type: string
 *                   format: uuid
 *                 step:
 *                   type: string
 *                   enum: [QUERY, DECOMPOSE, MODEL_EXECUTE, CONSENSUS, VERIFY, CONCLUDE]
 *                 actor:
 *                   type: string
 *                 content:
 *                   type: string
 *                 confidence:
 *                   type: number
 *                   minimum: 0
 *                   maximum: 1
 *                 metadata:
 *                   type: object
 */

import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { pool } from '../lib/db.js';

export const evidenceRouter = Router();

const EVIDENCE_STEPS = ['QUERY', 'DECOMPOSE', 'MODEL_EXECUTE', 'CONSENSUS', 'VERIFY', 'CONCLUDE'] as const;
const STEP_ORDER: Record<string, number> = {
  QUERY: 0,
  DECOMPOSE: 1,
  MODEL_EXECUTE: 2,
  CONSENSUS: 3,
  VERIFY: 4,
  CONCLUDE: 5,
};

const EvidenceEntrySchema = z.object({
  query_id: z.string().uuid(),
  step: z.enum(EVIDENCE_STEPS),
  actor: z.string().min(1).max(255),
  content: z.string().min(1),
  confidence: z.number().min(0).max(1).optional(),
  metadata: z.record(z.unknown()).optional(),
});

// POST /evidence — append entry
evidenceRouter.post('/', async (req, res) => {
  try {
    const body = EvidenceEntrySchema.safeParse(req.body);
    if (!body.success) {
      return res.status(400).json({ error: 'Invalid request', details: body.error.issues });
    }

    const { query_id, step, actor, content, confidence, metadata } = body.data;
    const id = uuidv4();
    const step_order = STEP_ORDER[step];

    const result = await pool.query(
      `INSERT INTO evidence_entries (id, query_id, step, step_order, actor, content, confidence, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [id, query_id, step, step_order, actor, content, confidence ?? null, JSON.stringify(metadata ?? {})]
    );

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('[evidence] POST error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /evidence/:query_id — full ladder
evidenceRouter.get('/:query_id', async (req, res) => {
  try {
    const { query_id } = req.params;
    const result = await pool.query(
      `SELECT * FROM evidence_entries WHERE query_id = $1 ORDER BY step_order ASC, created_at ASC`,
      [query_id]
    );

    return res.json({
      query_id,
      entry_count: result.rows.length,
      ladder: result.rows,
    });
  } catch (err) {
    console.error('[evidence] GET error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /evidence/:query_id/export — audit export
evidenceRouter.get('/:query_id/export', async (req, res) => {
  try {
    const { query_id } = req.params;
    const result = await pool.query(
      `SELECT * FROM evidence_entries WHERE query_id = $1 ORDER BY step_order ASC, created_at ASC`,
      [query_id]
    );

    const exportData = {
      exported_at: new Date().toISOString(),
      query_id,
      entry_count: result.rows.length,
      service: 'nexus-evidence-service',
      version: '0.1.0',
      steps: EVIDENCE_STEPS,
      ladder: result.rows.map((row) => ({
        id: row.id,
        step: row.step,
        step_order: row.step_order,
        actor: row.actor,
        content: row.content,
        confidence: row.confidence,
        metadata: row.metadata,
        created_at: row.created_at,
      })),
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="evidence-${query_id}.json"`);
    return res.json(exportData);
  } catch (err) {
    console.error('[evidence] export error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});
