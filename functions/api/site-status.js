/**
 * Cloudflare Pages Function — /api/site-status  (guru only; behind sign-in)
 *
 * What the Website tab shows about the real jarinwadiwalla.com:
 *   - substack: recent posts from the Substack feed (the blog page on the
 *     site is built from this feed at deploy time)
 *   - blogUpToDate: whether the live /blog page already lists the newest post
 *   - links (?links=1): whether the homepage and its outbound links respond
 */

import { jsonResponse, errorResponse } from "../lib/response.js";

const SITE = "https://jarinwadiwalla.com";
const SUBSTACK_URL = "https://jarinwadiwalla.substack.com";

const LINKS = [
  { label: "Home", url: `${SITE}/` },
  { label: "About", url: `${SITE}/about` },
  { label: "Blog", url: `${SITE}/blog` },
  { label: "Connect", url: `${SITE}/connect` },
  { label: "Sound (Casa de OM)", url: "https://casadeom.com/sound/" },
  { label: "Community classes (Casa de OM)", url: "https://casadeom.com/classes/" },
  { label: "Montessori for Adolescents", url: "https://montessoriforadolescents.com" },
  { label: "Substack", url: SUBSTACK_URL },
  { label: "Instagram @casadeom", url: "https://www.instagram.com/casadeom" },
];

function decode(str = "") {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
    .trim();
}

function tag(block, name) {
  const m = block.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]) : "";
}

async function getSubstack() {
  const res = await fetch(`${SUBSTACK_URL}/feed`, { headers: { "User-Agent": "jarinwadiwalla.com guru" } });
  if (!res.ok) throw new Error(`Substack feed ${res.status}`);
  const xml = await res.text();
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
  return items.slice(0, 30).map((block) => {
    const enclosure = block.match(/<enclosure[^>]*url="([^"]+)"/);
    const pub = tag(block, "pubDate");
    return {
      title: tag(block, "title"),
      link: tag(block, "link"),
      date: pub ? new Date(pub).toISOString() : null,
      subtitle: tag(block, "description").replace(/<[^>]+>/g, "").slice(0, 200),
      image: enclosure ? enclosure[1] : null,
    };
  });
}

async function checkLink({ label, url }) {
  const started = Date.now();
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: { "User-Agent": "Mozilla/5.0 (jarinwadiwalla.com link check)" },
      signal: AbortSignal.timeout(10000),
    });
    // Some sites (Instagram) refuse automated checks; that's not "broken".
    const state = res.ok ? "ok" : [401, 403, 429].includes(res.status) ? "blocked" : "broken";
    return { label, url, status: res.status, state, ms: Date.now() - started };
  } catch (e) {
    return { label, url, status: 0, state: "broken", error: String(e.message || e), ms: Date.now() - started };
  }
}

export async function onRequestGet(context) {
  const wantLinks = new URL(context.request.url).searchParams.get("links") === "1";
  const out = { checkedAt: new Date().toISOString() };

  try {
    out.substack = await getSubstack();
  } catch (e) {
    out.substack = [];
    out.substackError = String(e.message || e);
  }

  // Is the newest Substack post already on the live blog page?
  const newest = out.substack[0];
  if (newest && newest.link) {
    try {
      const page = await fetch(`${SITE}/blog`, { headers: { "Cache-Control": "no-cache" } }).then((r) => r.text());
      const slug = newest.link.replace(/\/+$/, "").split("/").pop();
      out.blogUpToDate = page.includes(newest.link) || (slug ? page.includes(slug) : false);
    } catch {
      out.blogUpToDate = null;
    }
  }

  if (wantLinks) out.links = await Promise.all(LINKS.map(checkLink));

  return jsonResponse(out);
}

export async function onRequestPost() {
  return errorResponse("Not supported.", 405);
}
