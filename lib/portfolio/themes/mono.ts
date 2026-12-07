import { SITE_URL } from '@/lib/site';
import {
  esc,
  aboutParagraphs,
  contactEntries,
  ratingDots,
  brandedFooter,
  referenceList,
  type ThemeRenderArgs,
} from './shared';

/**
 * Theme "Mono" — an editorial serif layout led by an oversized stacked display
 * name. A two-column body carries the narrative (about / experience / projects
 * / references) on the left and a framed portrait plus contact / dot-rated
 * skills / tools / languages / interests on the right, closed by a giant muted
 * "PORTFOLIO" wordmark along the bottom rule.
 *
 * Palette is the original Mono token set (warm ivory field, ink text, brass
 * accent, Georgia serif with a Helvetica label face) — unchanged from the
 * pre-redesign theme. Literal hex is required because this CSS also ships
 * inside the standalone HTML export.
 *
 * Rating signature: filled/unfilled dots. With no user ratings the Skills block
 * falls back to the AI skill list as inline serif chips; the portrait, tools,
 * languages and interests blocks drop out cleanly when absent, and a fully
 * empty right column collapses the body to a single column.
 */

export const monoCss = `
:root{--bg:#faf8f4;--ink:#1c1c1c;--muted:#5c5c5c;--rule:#e2ded6;--accent:#8a6d3b}
.pf{min-height:100vh;margin:0;font-family:Georgia,'Times New Roman',serif;background:var(--bg);color:var(--ink);line-height:1.7}
.pf *{box-sizing:border-box}
.wrap{max-width:1000px;margin:0 auto;padding:64px 28px 0}

/* ---- oversized name header ---- */
.head{border-bottom:2px solid var(--ink);padding-bottom:24px}
.head h1{margin:0;font-size:80px;line-height:.92;font-weight:400;letter-spacing:-1px}
.head h1 span{display:block}
.head .role{margin:18px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;letter-spacing:2.5px;text-transform:uppercase;color:var(--accent)}

/* ---- two-column body ---- */
.body{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:52px;padding:40px 0 20px}
.body.single{grid-template-columns:1fr}
section{padding:0 0 30px}section:last-child{padding-bottom:0}
h2{margin:0 0 16px;font-family:Helvetica,Arial,sans-serif;font-size:12px;letter-spacing:2.5px;text-transform:uppercase;color:var(--accent)}
.about p{margin:0 0 12px}.about p:last-child{margin:0}
.item{padding:0 0 20px}.item:last-child{padding-bottom:0}
.item h3{margin:0;font-size:18px;font-weight:600}
.item .sub{font-family:Helvetica,Arial,sans-serif;color:var(--muted);font-size:12px;letter-spacing:.5px;margin:3px 0 7px;text-transform:uppercase}
.item p{margin:0;color:var(--muted);font-size:15px}
.portrait{width:100%;aspect-ratio:4/5;object-fit:cover;filter:grayscale(28%);margin-bottom:26px;display:block}

/* ---- dot ratings ---- */
.rate{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid var(--rule)}
.rate:last-child{border-bottom:0}
.rate-name{font-family:Helvetica,Arial,sans-serif;font-size:13px;color:var(--ink)}
.dots{display:inline-flex;gap:5px;flex:none}
.dot{width:9px;height:9px;border-radius:50%;background:var(--rule)}
.dot.on{background:var(--accent)}
.chips{display:flex;flex-wrap:wrap;gap:6px 16px;font-family:Helvetica,Arial,sans-serif;font-size:14px}
.chip::after{content:' ·';color:var(--rule)}.chip:last-child::after{content:''}
.plainlist{display:flex;flex-direction:column;gap:8px;font-family:Helvetica,Arial,sans-serif;font-size:14px}
.plainlist div{display:flex;justify-content:space-between;gap:10px}
.plainlist em{font-style:normal;color:var(--muted)}
.pills{display:flex;flex-wrap:wrap;gap:8px}
.pill{font-family:Helvetica,Arial,sans-serif;border:1px solid var(--rule);border-radius:999px;padding:4px 13px;font-size:12.5px;color:var(--muted)}
.contact{display:flex;flex-direction:column;gap:8px;font-family:Helvetica,Arial,sans-serif;font-size:14px}
.contact a{color:var(--accent);text-decoration:none;word-break:break-word}
.contact span{color:var(--muted)}
.refs{display:flex;flex-direction:column;gap:13px}
.ref{display:flex;flex-direction:column;gap:1px;font-size:14px}
.ref span{font-family:Helvetica,Arial,sans-serif;color:var(--muted);font-size:12.5px}

/* ---- oversized closing wordmark ---- */
.mark{border-top:2px solid var(--ink);text-align:right;padding:16px 0 40px;font-size:92px;line-height:1;font-weight:400;letter-spacing:-1px;color:var(--rule)}

footer{padding:26px;text-align:center;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:var(--muted)}
footer a{color:var(--accent);text-decoration:none;font-weight:600}

@media (max-width:820px){
  .head h1{font-size:50px}
  .body,.body.single{grid-template-columns:1fr;gap:0}
  .portrait{max-width:320px}
  .mark{font-size:52px}
}`;

/** Stack each word of the name on its own line for the giant display header. */
function nameLines(name: string): string {
  const parts = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return esc(name);
  return parts.map((w) => `<span>${esc(w)}</span>`).join('');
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

export function renderMonoBody(args: ThemeRenderArgs): string {
  const { c, photoUrl, branded, extras } = args;

  const sec = (title: string, inner: string) =>
    inner ? `<section><h2>${esc(title)}</h2>${inner}</section>` : '';

  // ---- left column: narrative ----
  const exp = (c.experience ?? [])
    .map(
      (e) =>
        `<div class="item"><h3>${esc(e.role)}</h3><div class="sub">${esc(e.company)}${
          e.dates ? ` · ${esc(e.dates)}` : ''
        }</div><p>${esc(e.summary)}</p></div>`
    )
    .join('');
  const projects = (c.projects ?? [])
    .map(
      (p) =>
        `<div class="item"><h3>${esc(p.name)}</h3>${
          p.tech ? `<div class="sub">${esc(p.tech)}</div>` : ''
        }<p>${esc(p.description)}</p></div>`
    )
    .join('');
  const left = [
    sec('About', `<div class="about">${aboutParagraphs(c.about)}</div>`),
    sec('Experience', exp),
    sec('Projects', projects),
    sec('References', referenceList(extras)),
  ]
    .filter(Boolean)
    .join('');

  // ---- right column: portrait + contact + dot ratings ----
  const skillDots = (extras.skill_ratings ?? []).map((r) => ratingDots(r.name, r.rating)).join('');
  const skillChips = (c.skills ?? []).map((s) => `<span class="chip">${esc(s)}</span>`).join('');
  const skillsInner = skillDots || (skillChips ? `<div class="chips">${skillChips}</div>` : '');
  const toolDots = (extras.tool_ratings ?? []).map((r) => ratingDots(r.name, r.rating)).join('');
  const langs = (extras.languages ?? [])
    .map((l) => `<div><span>${esc(l.name)}</span><em>${esc(l.proficiency)}</em></div>`)
    .join('');
  const hobbies = (extras.hobbies ?? []).map((h) => `<span class="pill">${esc(h)}</span>`).join('');
  const right = [
    photoUrl ? `<img class="portrait" src="${esc(photoUrl)}" alt="${esc(c.name)}" />` : '',
    sec('Contact', contactBlock(args)),
    sec('Skills', skillsInner),
    sec('Tools', toolDots),
    sec('Languages', langs ? `<div class="plainlist">${langs}</div>` : ''),
    sec('Interests', hobbies ? `<div class="pills">${hobbies}</div>` : ''),
  ]
    .filter(Boolean)
    .join('');

  const bodyClass = left && right ? 'body' : 'body single';

  return `
<div class="pf">
  <div class="wrap">
    <div class="head">
      <h1>${nameLines(c.name)}</h1>
      ${c.headline ? `<p class="role">${esc(c.headline)}</p>` : ''}
    </div>
    <div class="${bodyClass}">
      ${left ? `<div>${left}</div>` : ''}
      ${right ? `<div>${right}</div>` : ''}
    </div>
    <div class="mark">Portfolio</div>
  </div>
  ${brandedFooter(branded, SITE_URL)}
</div>`;
}
