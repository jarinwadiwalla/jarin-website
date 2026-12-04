/**
 * Cloudflare Pages Function — /api/blood-markers
 *
 * Blood/hormone marker tracking CRUD.
 * Each row stores one marker reading (marker name + value) for a given date.
 *
 * Environment bindings required:
 *   - SITE_DB (D1 database)
 */

import { jsonResponse, errorResponse } from "../lib/response.js";

function generateId() {
  return String(Date.now()) + "-" + Math.random().toString(36).slice(2, 6);
}

// Additive migration: textValue holds word results (Negative, AB+, Clear…).
// For those rows `value` is 0 because that column is NOT NULL.
let textColumnChecked = false;
async function ensureTextColumn(db) {
  if (textColumnChecked) return;
  const { results } = await db.prepare("PRAGMA table_info(blood_markers)").all();
  if (!results.some((c) => c.name === "textValue")) {
    await db.exec("ALTER TABLE blood_markers ADD COLUMN textValue TEXT DEFAULT '';");
  }
  textColumnChecked = true;
}

export async function onRequestGet(context) {
  await ensureTextColumn(context.env.SITE_DB);
  const { results } = await context.env.SITE_DB.prepare(
    "SELECT * FROM blood_markers ORDER BY date DESC, marker ASC"
  ).all();
  return jsonResponse({ markers: results });
}

export async function onRequestPost(context) {
  const { env } = context;
  let body;
  try { body = await context.request.json(); } catch { return errorResponse("Invalid JSON", 400); }

  const now = new Date().toISOString();
  const date = body.date || now.split("T")[0];
  const notes = body.notes || "";

  // Accept { date, entries: [{ marker, value } | { marker, text }] } for a
  // whole report. Replaces whatever was saved for that date.
  if (Array.isArray(body.entries)) {
    await ensureTextColumn(env.SITE_DB);
    const rows = [];
    for (const entry of body.entries) {
      if (!entry.marker) continue;
      const text = typeof entry.text === "string" ? entry.text.trim().slice(0, 100) : "";
      if (text) {
        rows.push([entry.marker, 0, text]);
        continue;
      }
      if (entry.value === undefined || entry.value === null || entry.value === "") continue;
      const val = parseFloat(entry.value);
      if (isNaN(val)) continue;
      rows.push([entry.marker, val, ""]);
    }
    const stmts = [env.SITE_DB.prepare("DELETE FROM blood_markers WHERE date = ?").bind(date)];
    for (const [marker, val, text] of rows) {
      stmts.push(
        env.SITE_DB.prepare(
          `INSERT INTO blood_markers (id, date, marker, value, textValue, notes, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(generateId(), date, marker, val, text, notes, now, now)
      );
    }
    await env.SITE_DB.batch(stmts);
    return jsonResponse({ ok: true, saved: rows.length });
  }

  return errorResponse("entries array is required", 400);
}

export async function onRequestDelete(context) {
  const { env } = context;
  let body;
  try { body = await context.request.json(); } catch { return errorResponse("Invalid JSON", 400); }

  if (body.date) {
    await env.SITE_DB.prepare("DELETE FROM blood_markers WHERE date = ?").bind(body.date).run();
    return jsonResponse({ ok: true });
  }
  if (body.id) {
    await env.SITE_DB.prepare("DELETE FROM blood_markers WHERE id = ?").bind(body.id).run();
    return jsonResponse({ ok: true });
  }

  return errorResponse("date or id is required", 400);
}
