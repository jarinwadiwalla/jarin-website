/**
 * Cloudflare Pages Middleware — runs on every request.
 *
 * 1. CORS: short-circuits OPTIONS preflight and adds CORS headers.
 * 2. Access gate: the guru dashboard and its API are private. A request to
 *    /guru or /api must carry a valid Cloudflare Access token for the
 *    wadiwalla team (the sign-in in front of jarin-website.pages.dev/guru),
 *    verified against the team's public signing keys. A few public
 *    endpoints are let through: the newsletter unsubscribe link, the
 *    website contact form, and blog images used on public pages.
 *
 *    /guru on any host without a valid sign-in is sent to the protected
 *    address, where Cloudflare Access asks you to log in.
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const ACCESS_TEAM = "https://wadiwalla.cloudflareaccess.com";
const GURU_HOME = "https://jarin-website.pages.dev/guru/";

// Paths anyone may call (exact match, or prefix when it ends with "/").
const PUBLIC_API = ["/api/unsubscribe", "/api/contact", "/api/blog-image/"];

function isPublicApi(path) {
  return PUBLIC_API.some((p) => (p.endsWith("/") ? path.startsWith(p) : path === p));
}

function isLocal(hostname) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

// ── Access token verification ──

let certsCache = { keys: null, fetchedAt: 0 };

async function getSigningKeys() {
  const now = Date.now();
  if (certsCache.keys && now - certsCache.fetchedAt < 60 * 60 * 1000) return certsCache.keys;
  const res = await fetch(`${ACCESS_TEAM}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error(`certs ${res.status}`);
  const { keys } = await res.json();
  certsCache = { keys: keys || [], fetchedAt: now };
  return certsCache.keys;
}

function b64urlToBytes(s) {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function b64urlToJson(s) {
  return JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));
}

function readToken(request) {
  const header = request.headers.get("Cf-Access-Jwt-Assertion");
  if (header) return header;
  const cookie = request.headers.get("Cookie") || "";
  const m = cookie.match(/(?:^|;\s*)CF_Authorization=([^;]+)/);
  return m ? m[1] : null;
}

async function hasValidAccessToken(request) {
  const token = readToken(request);
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const header = b64urlToJson(parts[0]);
    const payload = b64urlToJson(parts[1]);
    if (header.alg !== "RS256") return false;

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.iss !== ACCESS_TEAM) return false;
    if (!payload.exp || payload.exp < nowSec) return false;
    if (payload.nbf && payload.nbf > nowSec + 60) return false;

    let keys = await getSigningKeys();
    let jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) {
      // Keys rotate; refetch once before giving up.
      certsCache.fetchedAt = 0;
      keys = await getSigningKeys();
      jwk = keys.find((k) => k.kid === header.kid);
      if (!jwk) return false;
    }
    const key = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"]
    );
    return await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      b64urlToBytes(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
    );
  } catch {
    return false;
  }
}

async function accessGate(context) {
  const url = new URL(context.request.url);
  const path = url.pathname;
  const isApi = path === "/api" || path.startsWith("/api/");
  const isGuru = path === "/guru" || path.startsWith("/guru/");

  if ((!isApi && !isGuru) || isLocal(url.hostname)) return context.next();

  const verified = await hasValidAccessToken(context.request);
  // Public endpoints can still tell whether guru (signed in) is calling,
  // e.g. /api/contact lists messages only for a signed-in caller.
  context.data = context.data || {};
  context.data.accessVerified = verified;

  if (isApi && isPublicApi(path)) return context.next();
  if (verified) return context.next();

  // Other hosts (jarinwadiwalla.com, preview URLs) go to the protected
  // address. On that address itself Cloudflare Access already handles login,
  // so a missing token here means something is off: don't loop.
  if (isGuru && url.origin !== new URL(GURU_HOME).origin) return Response.redirect(GURU_HOME, 302);
  if (isGuru) return new Response("Sign in required.", { status: 403 });
  return new Response(JSON.stringify({ error: "Sign in required." }), {
    status: 401,
    headers: { "Content-Type": "application/json" },
  });
}

async function corsMiddleware(context) {
  if (context.request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  const response = await context.next();
  const newResponse = new Response(response.body, response);
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    newResponse.headers.set(key, value);
  }
  return newResponse;
}

export const onRequest = [corsMiddleware, accessGate];
