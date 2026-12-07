import { SITE_URL } from '@/lib/site';
import {
  esc,
  aboutParagraphs,
  contactEntries,
  ratingBar,
  brandedFooter,
  referenceList,
  type ThemeRenderArgs,
} from './shared';

/**
 * Theme "Slate" — a dark, technical layout led by a header band pairing a bold
 * stacked name block with a large, lightly desaturated portrait. The body runs
 * two columns (about me + bar-rated skills + contact on the left; year-marked
 * experience + projects on the right), then a full-width strip for tools,
 * languages, interests and references.
 *
 * Palette is the original Slate token set (deep navy field, panel navy, bright
 * blue accent, monospace label face) — unchanged from the pre-redesign theme.
 * Literal hex is required because this CSS also ships inside the standalone HTML
 * export.
 *
 * Rating signature: horizontal bars. With no user ratings the Skills block
 * falls back to the AI skill list as monospace chips; the portrait, right
 * column and every strip block drop out cleanly when their data is absent.
 */

export const slateCss = `
:root{--bg:#0f1420;--panel:#171e2e;--ink:#e8ecf4;--muted:#93a0b8;--accent:#4da3ff;--rule:#232c40}
.pf{min-height:100vh;margin:0;font-family:'Segoe UI',-apple-system,Roboto,Helvetica,Arial,sans-serif;background:var(--bg);color:var(--ink);line-height:1.65}
.pf *{box-sizing:border-box}

/* ---- header band ---- */
.head{background:linear-gradient(180deg,var(--panel) 0%,var(--bg) 100%);border-bottom:1px solid var(--rule)}
.head-in{max-width:1020px;margin:0 auto;padding:54px 24px 46px;display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:38px;align-items:center}
.head.nophoto .head-in{grid-template-columns:1fr}
.head h1{margin:0;font-size:52px;line-height:1.02;font-weight:800;letter-spacing:-1px}
.head h1 span{display:block}
.head .role{margin:18px 0 0;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;letter-spacing:5px;text-transform:uppercase;color:var(--accent)}
.hphoto{width:300px;height:344px;object-fit:cover;border-radius:14px;border:1px solid var(--rule);filter:grayscale(30%) contrast(1.05);box-shadow:0 20px 44px rgba(0,0,0,.4)}

/* ---- two-column body ---- */
.body{max-width:1020px;margin:0 auto;padding:36px 24px 22px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:30px}
.body.single{grid-template-columns:1fr}
.card{background:var(--panel);border:1px solid var(--rule);border-radius:12px;padding:24px}
.card+.card{margin-top:20px}
h2{margin:0 0 15px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:var(--accent)}
.about p{margin:0 0 12px;color:var(--muted)}.about p:last-child{margin:0}

/* ---- skill bars ---- */
.rate{margin-bottom:13px}.rate:last-child{margin-bottom:0}
.rate-name{display:block;font-size:13.5px;margin-bottom:6px}
.rate-track{display:block;height:8px;border-radius:5px;background:var(--rule);overflow:hidden}
.rate-fill{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,#3f7fd6,var(--accent))}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{border:1px solid var(--rule);color:var(--ink);border-radius:6px;padding:4px 12px;font-size:13px;font-family:ui-monospace,Menlo,Consolas,monospace}

/* ---- year-marked experience ---- */
.xp{display:grid;grid-template-columns:92px minmax(0,1fr);gap:16px;padding:16px 0;border-bottom:1px solid var(--rule)}
.xp:first-of-type{padding-top:0}.xp:last-child{border-bottom:0;padding-bottom:0}
.xp .yr{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;color:var(--accent);padding-top:2px;word-break:break-word}
.xp h3{margin:0;font-size:16px}
.xp .sub{color:var(--muted);font-size:13px;margin:2px 0 6px}
.xp p{margin:0;color:var(--muted);font-size:14px}

/* ---- shared blocks ---- */
.plainlist{display:flex;flex-direction:column;gap:9px;font-size:14px}
.plainlist div{display:flex;justify-content:space-between;gap:10px}
.plainlist em{font-style:normal;color:var(--muted)}
.pills{display:flex;flex-wrap:wrap;gap:8px}
.pill{border:1px solid var(--rule);color:var(--muted);border-radius:999px;padding:4px 13px;font-size:12.5px}
.contact{display:flex;flex-direction:column;gap:9px;font-size:14px}
.contact a{color:var(--accent);text-decoration:none;word-break:break-word}
.contact a:hover{text-decoration:underline}
.contact span{color:var(--muted)}
.refs{display:flex;flex-direction:column;gap:13px}
.ref{display:flex;flex-direction:column;gap:1px;font-size:14px}
.ref span{color:var(--muted);font-size:12.5px}
.ref-contact{font-variant-numeric:tabular-nums}

/* ---- lower strip ---- */
.strip{max-width:1020px;margin:0 auto;padding:0 24px 30px;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:20px}

footer{padding:26px;text-align:center;font-size:12px;color:var(--muted)}
footer a{color:var(--accent);text-decoration:none;font-weight:600}

@media (max-width:820px){
  .head-in{grid-template-columns:1fr;gap:26px}
  .head h1{font-size:38px}
  .hphoto{width:100%;height:auto;max-width:280px}
  .body,.body.single{grid-template-columns:1fr}
}`;

/** First word on line one, the rest on line two — a bold two-line name block. */
function nameLines(name: string): string {
  const parts = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return `<span>${esc(name)}</span>`;
  const first = parts.shift()!;
  return `<span>${esc(first)}</span><span>${esc(parts.join(' '))}</span>`;
}

function contactBlock(args: ThemeRenderArgs): string {
  const items = contactEntries(args.c);
  if (!items.length) return '';
  return `<div class="contact">${items
    .map((i) =>
      i.url
        ? `<a href="${esc(i.url)}"${i.url.startsWith('mailto:') ? '' : ' target="_blank" rel="noreferrer"'}>${esc(i.label)}</a>`
        : `<span>${esc(i.label)}</span>`
    )
    .join('')}</div>`;
}

export function renderSlateBody(args: ThemeRenderArgs): string {
  const { c, photoUrl, branded, extras } = args;

  const card = (title: string, inner: string) =>
    inner ? `<div class="card"><h2>${esc(title)}</h2>${inner}</div>` : '';

  // ---- left column: about + skills + contact ----
  const skillBars = (extras.skill_ratings ?? []).map((r) => ratingBar(r.name, r.rating)).join('');
  const skillChips = (c.skills ?? []).map((s) => `<span class="chip">${esc(s)}</span>`).join('');
  const skillsInner = skillBars || (skillChips ? `<div class="chips">${skillChips}</div>` : '');
  const left = [
    card('About me', `<div class="about">${aboutParagraphs(c.about)}</div>`),
    card('Skills', skillsInner),
    card('Contact', contactBlock(args)),
  ]
    .filter(Boolean)
    .join('');

  // ---- right column: year-marked experience + projects ----
  const exp = (c.experience ?? [])
    .map(
      (e) =>
        `<div class="xp"><span class="yr">${esc(e.dates || '—')}</span><div><h3>${esc(
          e.role
        )}</h3><div class="sub">${esc(e.company)}</div><p>${esc(e.summary)}</p></div></div>`
    )
    .join('');
  const projects = (c.projects ?? [])
    .map(
      (p) =>
        `<div class="xp"><span class="yr">${p.tech ? esc(p.tech) : '—'}</span><div><h3>${esc(
          p.name
        )}</h3><p>${esc(p.description)}</p></div></div>`
    )
    .join('');
  const right = [
    exp ? `<div class="card"><h2>Experience</h2>${exp}</div>` : '',
    projects ? `<div class="card"><h2>Projects</h2>${projects}</div>` : '',
  ]
    .filter(Boolean)
    .join('');

  const bodyClass = left && right ? 'body' : 'body single';

  // ---- lower strip: tools + languages + interests + references ----
  const toolBars = (extras.tool_ratings ?? []).map((r) => ratingBar(r.name, r.rating)).join('');
  const langs = (extras.languages ?? [])
    .map((l) => `<div><span>${esc(l.name)}</span><em>${esc(l.proficiency)}</em></div>`)
    .join('');
  const hobbies = (extras.hobbies ?? []).map((h) => `<span class="pill">${esc(h)}</span>`).join('');
  const strip = [
    card('Tools', toolBars),
    card('Languages', langs ? `<div class="plainlist">${langs}</div>` : ''),
    card('Interests', hobbies ? `<div class="pills">${hobbies}</div>` : ''),
    card('References', referenceList(extras)),
  ]
    .filter(Boolean)
    .join('');

  return `
<div class="pf">
  <div class="head${photoUrl ? '' : ' nophoto'}">
    <div class="head-in">
      <div>
        <h1>${nameLines(c.name)}</h1>
        ${c.headline ? `<p class="role">${esc(c.headline)}</p>` : ''}
      </div>
      ${photoUrl ? `<img class="hphoto" src="${esc(photoUrl)}" alt="${esc(c.name)}" />` : ''}
    </div>
  </div>
  <div class="${bodyClass}">
    ${left ? `<div class="col-left">${left}</div>` : ''}
    ${right ? `<div class="col-right">${right}</div>` : ''}
  </div>
  ${strip ? `<div class="strip">${strip}</div>` : ''}
  ${brandedFooter(branded, SITE_URL)}
</div>`;
}
