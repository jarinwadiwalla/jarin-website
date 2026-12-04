// ==================== WEBSITE TAB ====================
// About the real jarinwadiwalla.com: messages from the contact form, writing
// on Substack (which feeds the site's blog page), and a check that the
// homepage and its outbound links work.

let siteMessages = [];
let siteStatus = null;
let siteShowArchived = false;

function siteDaysAgo(iso) {
    if (!iso) return null;
    const d = new Date(iso); d.setHours(0, 0, 0, 0);
    const t = new Date(); t.setHours(0, 0, 0, 0);
    return Math.round((t - d) / 86400000);
}

function siteAgoLabel(days) {
    if (days === null) return '—';
    if (days === 0) return 'today';
    if (days === 1) return 'yesterday';
    if (days < 60) return `${days} days ago`;
    return `${Math.round(days / 30)} months ago`;
}

async function loadWebsiteOverview() {
    const root = document.getElementById('siteRoot');
    if (root && !siteStatus) root.innerHTML = '<div class="empty-state" style="padding:40px;text-align:center;">Loading…</div>';
    const [msgs, status] = await Promise.all([
        apiFetch('/api/contact').catch(() => ({ messages: [] })),
        apiFetch('/api/site-status').catch(() => null),
    ]);
    siteMessages = msgs.messages || [];
    siteStatus = status || { substack: [], substackError: 'Could not reach Substack.' };
    renderWebsiteOverview();
}

async function siteCheckLinks() {
    const btn = document.getElementById('siteLinkBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Checking…'; }
    try {
        const res = await apiFetch('/api/site-status?links=1');
        siteStatus = { ...siteStatus, ...res };
    } catch (e) {}
    renderWebsiteOverview();
}

async function siteSetMessageStatus(id, status) {
    try {
        await apiFetch('/api/contact', { method: 'PATCH', body: JSON.stringify({ id, status }) });
        const m = siteMessages.find(x => x.id === id);
        if (m) m.status = status;
        renderWebsiteOverview();
    } catch (e) {}
}

function siteToggleArchived() {
    siteShowArchived = !siteShowArchived;
    renderWebsiteOverview();
}

function renderWebsiteOverview() {
    const root = document.getElementById('siteRoot');
    if (!root) return;
    const posts = (siteStatus && siteStatus.substack) || [];
    const newest = posts[0];
    const daysSince = newest ? siteDaysAgo(newest.date) : null;
    const year = new Date().getFullYear();
    const postsThisYear = posts.filter(p => p.date && new Date(p.date).getFullYear() === year).length;
    const newMsgs = siteMessages.filter(m => m.status === 'new');

    let html = '';

    // ── At a glance ──
    html += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:20px;">';
    html += `<div class="stat-card"><div class="label">New messages</div><div class="value">${newMsgs.length}</div></div>`;
    html += `<div class="stat-card"><div class="label">Last Substack post</div><div class="value" style="font-size:22px;">${siteAgoLabel(daysSince)}</div></div>`;
    html += `<div class="stat-card"><div class="label">Posts in ${year}</div><div class="value">${postsThisYear}</div></div>`;
    html += '</div>';

    // ── Messages ──
    const visible = siteMessages.filter(m => siteShowArchived ? true : m.status !== 'archived');
    html += '<div class="card">';
    html += '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">';
    html += '<h2 style="margin:0;">Messages</h2>';
    html += `<button class="btn btn-secondary btn-sm" onclick="siteToggleArchived()">${siteShowArchived ? 'Hide archived' : 'Show archived'}</button>`;
    html += '</div>';
    html += '<p style="font-size:13px;color:var(--gray-500);margin:-4px 0 14px;">From the contact form on <a href="https://jarinwadiwalla.com/connect" target="_blank" rel="noopener">jarinwadiwalla.com/connect</a>. Each one is also emailed to you.</p>';
    if (!visible.length) {
        html += '<div class="empty-state" style="padding:18px;text-align:center;">No messages yet.</div>';
    } else {
        for (const m of visible) {
            const when = new Date(m.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
            const name = `${m.firstName || ''} ${m.lastName || ''}`.trim();
            const subject = encodeURIComponent('Re: your message');
            const badge = m.status === 'new'
                ? '<span style="font-size:10px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#fff;background:var(--primary);border-radius:999px;padding:2px 8px;">New</span>'
                : m.status === 'replied'
                    ? '<span style="font-size:10px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--primary);background:var(--light);border-radius:999px;padding:2px 8px;">Replied</span>'
                    : '<span style="font-size:10px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--gray-500);background:var(--gray-100);border-radius:999px;padding:2px 8px;">Archived</span>';
            html += `<div style="border:1px solid var(--gray-200);border-radius:12px;padding:12px 14px;margin-bottom:10px;background:${m.status === 'new' ? 'var(--white)' : 'var(--gray-50)'};">`;
            html += '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline;">';
            html += `<div><strong>${escapeHtml(name)}</strong> ${badge}<div style="font-size:12px;color:var(--gray-500);">${escapeHtml(m.email)}${m.phone ? ' · ' + escapeHtml(m.phone) : ''}</div></div>`;
            html += `<span style="font-size:12px;color:var(--gray-400);">${when}${m.emailed ? '' : ' · not emailed'}</span>`;
            html += '</div>';
            if (m.message) html += `<div style="font-size:14px;white-space:pre-wrap;margin:8px 0 10px;">${escapeHtml(m.message)}</div>`;
            html += '<div style="display:flex;gap:6px;flex-wrap:wrap;">';
            html += `<a class="btn btn-primary btn-sm" href="mailto:${encodeURIComponent(m.email)}?subject=${subject}" onclick="siteSetMessageStatus('${m.id}','replied')">Reply</a>`;
            if (m.status !== 'archived') html += `<button class="btn btn-secondary btn-sm" onclick="siteSetMessageStatus('${m.id}','archived')">Archive</button>`;
            else html += `<button class="btn btn-secondary btn-sm" onclick="siteSetMessageStatus('${m.id}','new')">Move back</button>`;
            html += '</div></div>';
        }
    }
    html += '</div>';

    // ── Writing on Substack ──
    html += '<div class="card">';
    html += '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">';
    html += '<h2 style="margin:0;">Writing</h2>';
    html += '<div style="display:flex;gap:6px;"><a class="btn btn-primary btn-sm" href="https://jarinwadiwalla.substack.com/publish/post" target="_blank" rel="noopener">New post</a><a class="btn btn-secondary btn-sm" href="https://jarinwadiwalla.substack.com/publish/posts" target="_blank" rel="noopener">Drafts</a></div>';
    html += '</div>';
    if (siteStatus && siteStatus.substackError) {
        html += `<p style="font-size:13px;color:#b4443a;">${escapeHtml(siteStatus.substackError)}</p>`;
    }
    if (siteStatus && siteStatus.blogUpToDate === false) {
        html += '<div style="background:#fbf3e4;border:1px solid #ecd9b0;border-radius:10px;padding:10px 12px;font-size:13px;margin-bottom:12px;">Your newest post isn\'t on <a href="https://jarinwadiwalla.com/blog" target="_blank" rel="noopener">your blog page</a> yet. The blog page picks up new posts each time the website is redeployed.</div>';
    } else if (siteStatus && siteStatus.blogUpToDate === true) {
        html += '<div style="font-size:13px;color:#3f7d5c;margin-bottom:12px;">Your blog page is showing your newest post.</div>';
    }
    if (posts.length) {
        // Posts per month, last 12 months
        const counts = [];
        const now = new Date();
        for (let i = 11; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
            counts.push({ key, label: d.toLocaleDateString('en-US', { month: 'short' }), n: posts.filter(p => p.date && p.date.slice(0, 7) === key).length });
        }
        const max = Math.max(1, ...counts.map(c => c.n));
        html += '<div style="display:grid;grid-template-columns:repeat(12,1fr);gap:4px;align-items:end;height:70px;margin:6px 0 4px;">';
        for (const c of counts) {
            const h = c.n ? Math.max(8, (c.n / max) * 60) : 2;
            html += `<div title="${c.label}: ${c.n} post${c.n === 1 ? '' : 's'}" style="height:${h}px;background:${c.n ? 'var(--primary)' : 'var(--gray-200)'};border-radius:4px 4px 2px 2px;opacity:${c.n ? 0.85 : 1};"></div>`;
        }
        html += '</div>';
        html += '<div style="display:grid;grid-template-columns:repeat(12,1fr);gap:4px;font-size:10px;color:var(--gray-400);text-align:center;margin-bottom:14px;">';
        html += counts.map(c => `<div>${c.label}</div>`).join('');
        html += '</div>';

        for (const p of posts.slice(0, 8)) {
            const d = p.date ? new Date(p.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
            html += `<a href="${escapeHtml(p.link)}" target="_blank" rel="noopener" style="display:flex;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid var(--gray-100);color:inherit;text-decoration:none;">`;
            if (p.image) html += `<img src="${escapeHtml(p.image)}" alt="" loading="lazy" style="width:56px;height:40px;object-fit:cover;border-radius:6px;flex-shrink:0;">`;
            html += `<div style="min-width:0;"><div style="font-weight:600;font-size:14px;">${escapeHtml(p.title)}</div><div style="font-size:12px;color:var(--gray-500);">${d}</div></div></a>`;
        }
    } else if (siteStatus && !siteStatus.substackError) {
        html += '<div class="empty-state" style="padding:18px;text-align:center;">No posts found on Substack.</div>';
    }
    html += '</div>';

    // ── Links ──
    html += '<div class="card">';
    html += '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">';
    html += '<h2 style="margin:0;">Site & links</h2>';
    html += '<button id="siteLinkBtn" class="btn btn-secondary btn-sm" onclick="siteCheckLinks()">Check links</button>';
    html += '</div>';
    const links = siteStatus && siteStatus.links;
    if (!links) {
        html += '<p style="font-size:13px;color:var(--gray-500);margin:0;">Checks your pages and the links on your homepage (Casa de OM, Montessori for Adolescents, Substack, Instagram).</p>';
    } else {
        const broken = links.filter(l => l.state === 'broken').length;
        html += `<p style="font-size:13px;margin:0 0 8px;color:${broken ? '#b4443a' : '#3f7d5c'};">${broken ? `${broken} link${broken === 1 ? '' : 's'} not working` : 'All links working'} · checked ${new Date(siteStatus.checkedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</p>`;
        for (const l of links) {
            const icon = l.state === 'ok' ? '<span style="color:#3f7d5c;">●</span>' : l.state === 'blocked' ? '<span style="color:var(--gray-400);" title="This site doesn\'t allow automated checks">○</span>' : '<span style="color:#b4443a;">●</span>';
            const note = l.state === 'blocked' ? "can't be checked automatically" : l.state === 'broken' ? (l.status ? `error ${l.status}` : 'no response') : `${l.ms} ms`;
            html += `<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--gray-100);font-size:13px;"><div>${icon} <a href="${escapeHtml(l.url)}" target="_blank" rel="noopener">${escapeHtml(l.label)}</a></div><div style="color:var(--gray-500);white-space:nowrap;">${note}</div></div>`;
        }
    }
    html += '</div>';

    root.innerHTML = html;
}
