/**
 * Cloudflare Pages Function — /api/sex
 *
 * Intimacy log CRUD. A row is either one day (period 'day', usually count 1)
 * or a backfilled monthly total (period 'month', date = YYYY-MM-01, count N).
 * Older rows also hold selfOrgasms / partnerOrgasms; those columns are kept
 * and never overwritten, but the guru no longer shows or sets them.
 *
 * Environment bindings required:
 *   - SITE_DB (D1 database)
 */

import { jsonResponse, errorResponse } from "../lib/response.js";

function generateId() {
  return String(Date.now()) + "-" + Math.random().toString(36).slice(2, 6);
}

// Self-healing migration — runs once per request and is a no-op after the
// first invocation against a given D1, so we don't depend on a manual
// wrangler d1 execute for first-time deploys.
async function ensureSexTable(db) {
  await db.exec(
    "CREATE TABLE IF NOT EXISTS sex_log (id TEXT PRIMARY KEY, date TEXT NOT NULL, selfOrgasms INTEGER DEFAULT 0, partnerOrgasms INTEGER DEFAULT 0, notes TEXT DEFAULT '', createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL);"
  );
  await db.exec("CREATE INDEX IF NOT EXISTS idx_sex_log_date ON sex_log(date);");
  if (!columnsChecked) {
    const { results } = await db.prepare("PRAGMA table_info(sex_log)").all();
    const have = new Set(results.map((c) => c.name));
    // Additive only: existing rows become one 'day' entry each.
    if (!have.has("count")) await db.exec("ALTER TABLE sex_log ADD COLUMN count INTEGER DEFAULT 1;");
    if (!have.has("period")) await db.exec("ALTER TABLE sex_log ADD COLUMN period TEXT DEFAULT 'day';");
    columnsChecked = true;
  }
}

let columnsChecked = false;

function rowCount(r) {
  const n = parseInt(r.count, 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

function clampTimes(v) {
  const n = parseInt(v, 10);
  if (isNaN(n) || n < 1) return 1;
  if (n > 99) return 99;
  return n;
}

export async function onRequestGet(context) {
  const { env } = context;
  await ensureSexTable(env.SITE_DB);
  const { results } = await env.SITE_DB.prepare(
    "SELECT * FROM sex_log ORDER BY date DESC, createdAt DESC"
  ).all();

  // Stats
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const weekStr = weekStart.toISOString().split("T")[0];
  const monthStr = monthStart.toISOString().split("T")[0];

  const sum = (rows) => rows.reduce((s, r) => s + rowCount(r), 0);
  const thisWeek = sum(results.filter((r) => r.period !== "month" && r.date >= weekStr));
  const thisMonth = sum(results.filter((r) => r.date >= monthStr));

  return jsonResponse({
    entries: results,
    stats: {
      total: sum(results),
      thisWeek,
      thisMonth,
      last: results[0]?.date || null,
    },
  });
}

export async function onRequestPost(context) {
  const { env } = context;
  await ensureSexTable(env.SITE_DB);
  let body;
  try { body = await context.request.json(); } catch { return errorResponse("Invalid JSON", 400); }

  const now = new Date().toISOString();
  const period = body.period === "month" ? "month" : "day";
  let date = body.date || now.split("T")[0];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return errorResponse("date must be YYYY-MM-DD", 400);
  if (period === "month") date = date.slice(0, 7) + "-01";
  const count = clampTimes(body.count);
  const notes = (body.notes || "").toString().slice(0, 4000);

  if (body.id) {
    // Update existing entry. Preserve createdAt.
    const existing = await env.SITE_DB.prepare("SELECT createdAt FROM sex_log WHERE id = ?")
      .bind(body.id).first();
    if (!existing) return errorResponse("Entry not found", 404);
    await env.SITE_DB.prepare(
      `UPDATE sex_log SET date = ?, period = ?, count = ?, notes = ?, updatedAt = ?
       WHERE id = ?`
    ).bind(date, period, count, notes, now, body.id).run();
    return jsonResponse({ ok: true, id: body.id });
  }

  const id = generateId();
  await env.SITE_DB.prepare(
    `INSERT INTO sex_log (id, date, period, count, notes, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, date, period, count, notes, now, now).run();

  return jsonResponse({ ok: true, id });
}

export async function onRequestDelete(context) {
  const { env } = context;
  await ensureSexTable(env.SITE_DB);
  let body;
  try { body = await context.request.json(); } catch { return errorResponse("Invalid JSON", 400); }

  if (!body.id) return errorResponse("id is required", 400);
  await env.SITE_DB.prepare("DELETE FROM sex_log WHERE id = ?").bind(body.id).run();
  return jsonResponse({ ok: true });
}
