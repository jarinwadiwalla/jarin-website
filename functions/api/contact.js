/**
 * Cloudflare Pages Function — /api/contact
 *
 * Public endpoint behind the contact form on /connect.
 *   POST (JSON or form-encoded): first-name, last-name, email, phone, message
 *   GET  (guru only — the middleware requires sign-in for GET): list messages
 *
 * Every message is saved to the contact_messages table first, then emailed
 * through Resend to CONTACT_EMAIL (or ADMIN_EMAIL) with Reply-To set to the
 * sender, so replying from your inbox goes straight to them. The recipient
 * address lives in Cloudflare settings, not in this public repository.
 *
 * Spam guards: a hidden "company" field that people never fill in, and at
 * most 5 messages per hour from one connection.
 *
 * Environment bindings:
 *   - SITE_DB (D1)
 *   - RESEND_API_KEY (secret)
 *   - CONTACT_EMAIL or ADMIN_EMAIL (secret — where messages are sent)
 */

import { jsonResponse, errorResponse } from "../lib/response.js";

async function ensureTable(db) {
  await db.exec(
    "CREATE TABLE IF NOT EXISTS contact_messages (id TEXT PRIMARY KEY, firstName TEXT, lastName TEXT, email TEXT NOT NULL, phone TEXT DEFAULT '', message TEXT DEFAULT '', ipHash TEXT DEFAULT '', emailed INTEGER DEFAULT 0, status TEXT DEFAULT 'new', createdAt TEXT NOT NULL);"
  );
  await db.exec("CREATE INDEX IF NOT EXISTS idx_contact_created ON contact_messages(createdAt);");
}

function clean(v, max) {
  return String(v ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function readBody(request) {
  const type = request.headers.get("Content-Type") || "";
  if (type.includes("application/json")) return { data: await request.json(), isForm: false };
  const form = await request.formData();
  return { data: Object.fromEntries(form.entries()), isForm: true };
}

function formRedirect(request, status) {
  const back = new URL("/connect", request.url);
  back.searchParams.set("sent", status);
  return Response.redirect(back.toString(), 303);
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let parsed;
  try {
    parsed = await readBody(request);
  } catch {
    return errorResponse("Could not read the form.", 400);
  }
  const { data, isForm } = parsed;
  const reply = (ok, msg, code) =>
    isForm ? formRedirect(request, ok ? "1" : "0") : ok ? jsonResponse({ ok: true }) : errorResponse(msg, code);

  // Honeypot: real visitors never see or fill this field.
  if (clean(data.company, 200)) return reply(true);

  const firstName = clean(data["first-name"] ?? data.firstName, 100);
  const lastName = clean(data["last-name"] ?? data.lastName, 100);
  const email = clean(data.email, 200);
  const phone = clean(data.phone, 50);
  const message = clean(data.message, 5000);

  if (!firstName || !lastName) return reply(false, "Please add your first and last name.", 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(false, "Please add a valid email address.", 400);

  await ensureTable(env.SITE_DB);

  const ip = request.headers.get("CF-Connecting-IP") || "";
  const ipHash = ip ? (await sha256(ip + "|jarin-contact")).slice(0, 32) : "";
  if (ipHash) {
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const row = await env.SITE_DB.prepare(
      "SELECT COUNT(*) AS n FROM contact_messages WHERE ipHash = ? AND createdAt >= ?"
    ).bind(ipHash, hourAgo).first();
    if (row && row.n >= 5) return reply(false, "Too many messages — please try again later.", 429);
  }

  const id = String(Date.now()) + "-" + Math.random().toString(36).slice(2, 6);
  const now = new Date().toISOString();
  await env.SITE_DB.prepare(
    "INSERT INTO contact_messages (id, firstName, lastName, email, phone, message, ipHash, emailed, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'new', ?)"
  ).bind(id, firstName, lastName, email, phone, message, ipHash, now).run();

  const to = env.CONTACT_EMAIL || env.ADMIN_EMAIL;
  if (env.RESEND_API_KEY && to) {
    const name = `${firstName} ${lastName}`;
    const html = `
      <div style="font-family:Georgia,serif;max-width:560px;color:#3d2e26;">
        <p style="font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#a18072;margin:0 0 12px;">New message from jarinwadiwalla.com</p>
        <p style="margin:0 0 4px;"><strong>${escapeHtml(name)}</strong></p>
        <p style="margin:0 0 4px;"><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></p>
        ${phone ? `<p style="margin:0 0 4px;">${escapeHtml(phone)}</p>` : ""}
        <div style="margin:18px 0;padding:16px 18px;background:#fdf8f6;border-left:3px solid #bfa094;white-space:pre-wrap;font-family:Arial,sans-serif;font-size:15px;line-height:1.55;">${escapeHtml(message || "(no message)")}</div>
        <p style="font-size:12px;color:#a18072;">Reply to this email to answer ${escapeHtml(firstName)} directly.</p>
      </div>`;
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "Jarin's website <contact@jarinwadiwalla.com>",
          to: [to],
          reply_to: email,
          subject: `New message from ${name}`,
          html,
          text: `${name}\n${email}${phone ? "\n" + phone : ""}\n\n${message || "(no message)"}`,
        }),
      });
      if (res.ok) {
        await env.SITE_DB.prepare("UPDATE contact_messages SET emailed = 1 WHERE id = ?").bind(id).run();
      }
    } catch {
      // Saved in the database either way; guru shows it.
    }
  }

  return reply(true);
}

// Listing is for guru. The middleware lets /api/contact through without
// sign-in so the form can POST, so check the sign-in here for reads.
export async function onRequestGet(context) {
  const { request, env } = context;
  const host = new URL(request.url).hostname;
  const local = host === "localhost" || host === "127.0.0.1";
  if (!local && !context.data?.accessVerified) return errorResponse("Sign in required.", 401);
  await ensureTable(env.SITE_DB);
  const { results } = await env.SITE_DB.prepare(
    "SELECT id, firstName, lastName, email, phone, message, emailed, status, createdAt FROM contact_messages ORDER BY createdAt DESC LIMIT 200"
  ).all();
  return jsonResponse({ messages: results });
}

export async function onRequestPatch(context) {
  const { request, env } = context;
  const host = new URL(request.url).hostname;
  const local = host === "localhost" || host === "127.0.0.1";
  if (!local && !context.data?.accessVerified) return errorResponse("Sign in required.", 401);
  const body = await request.json().catch(() => ({}));
  if (!body.id || !["new", "replied", "archived"].includes(body.status)) return errorResponse("id and status required.", 400);
  await ensureTable(env.SITE_DB);
  await env.SITE_DB.prepare("UPDATE contact_messages SET status = ? WHERE id = ?").bind(body.status, body.id).run();
  return jsonResponse({ ok: true });
}
