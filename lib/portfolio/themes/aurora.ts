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
 * Theme "Aurora" (the "classic" CV layout) — a light two-column résumé: a
 * portrait sitting on a gradient colour-block accent beside a bold
 * "Hello, I'm [Name]" intro, then a left rail of rated skills / tools /
 * languages beside a right column of profile + experience + projects, and a
 * full-width bottom band for interests, references and contact links.
 *
 * Palette is the original Aurora token set (light slate field, white panels,
 * blue→indigo gradient accent) — unchanged from the pre-redesign theme. Literal
 * hex is required because this CSS also ships inside the standalone HTML export.
 *
 * Rating signature: horizontal bars. With no user ratings the Skills block
 * falls back to the AI skill list as chips, so the left rail is never empty;
 * the tools/languages blocks and the whole bottom band drop out cleanly when
 * their data is absent.
 */

export const auroraCss = `
:root{--bg:#f6f8fc;--panel:#ffffff;--ink:#16213a;--muted:#5a6a85;--accent:#2e6dc5;--accent-2:#5b4bc4;--chip:#e8f0fb;--rule:#edf1f7}
.pf{min-height:100vh;margin:0;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background:var(--bg);color:var(--ink);line-height:1.6}
.pf *{box-sizing:border-box}
.wrap{max-width:1020px;margin:0 auto;padding:44px 24px 8px}

/* ---- hello hero ---- */
.hero{display:grid;grid-template-columns:auto minmax(0,1fr);gap:40px;align-items:center}
.pfoto{position:relative;width:172px;height:198px;flex:none}
.pfoto::before{content:'';position:absolute;left:16px;top:16px;right:-16px;bottom:-16px;border-radius:18px;background:linear-gradient(135deg,var(--accent) 0%,var(--accent-2) 100%)}
.pfoto img{position:relative;z-index:1;width:172px;height:198px;object-fit:cover;border-radius:18px;box-shadow:0 12px 30px rgba(22,33,58,.18)}
.hero.nophoto{grid-template-columns:1fr}
.hello{margin:0;font-size:14px;letter-spacing:3px;text-transform:uppercase;color:var(--accent);font-weight:600}
.hero h1{margin:6px 0 10px;font-size:42px;line-height:1.06;font-weight:800}
.hero .role{margin:0;color:var(--muted);font-size:16px;max-width:48ch}

/* ---- two-column body ---- */
.body{display:grid;grid-template-columns:290px minmax(0,1fr);gap:30px;margin-top:38px}
.body.norail{grid-template-columns:1fr}
.card{background:var(--panel);border-radius:16px;padding:24px;box-shadow:0 1px 4px rgba(22,33,58,.08)}
.card+.card{margin-top:20px}
h2{margin:0 0 15px;font-size:13px;letter-spacing:2px;text-transform:uppercase;color:var(--accent)}

/* ---- skill / tool bars ---- */
.rate{margin-bottom:13px}.rate:last-child{margin-bottom:0}
.rate-name{display:block;font-size:13.5px;margin-bottom:6px;color:var(--ink)}
.rate-track{display:block;height:8px;border-radius:5px;background:var(--chip);overflow:hidden}
.rate-fill{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,var(--accent),var(--accent-2))}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{background:var(--chip);color:var(--accent);border-radius:999px;padding:5px 14px;font-size:13px;font-weight:500}
.plainlist{display:flex;flex-direction:column;gap:9px;font-size:14px}
.plainlist div{display:flex;justify-content:space-between;gap:10px}
.plainlist em{font-style:normal;color:var(--muted)}

/* ---- profile / experience / projects ---- */
.about p{margin:0 0 12px;color:var(--muted)}.about p:last-child{margin:0}
.item{padding:15px 0;border-bottom:1px solid var(--rule)}.item:first-of-type{padding-top:0}.item:last-child{border-bottom:0;padding-bottom:0}
.item h3{margin:0;font-size:16px}
.item .sub{color:var(--accent);font-size:13px;margin:3px 0 7px;font-weight:600}
.item p{margin:0;color:var(--muted);font-size:14px}

/* ---- bottom band ---- */
.bottom{margin-top:30px;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:20px}
.pills{display:flex;flex-wrap:wrap;gap:8px}
.pill{background:var(--chip);color:var(--accent);border-radius:999px;padding:5px 14px;font-size:13px}
.refs{display:flex;flex-direction:column;gap:13px}
.ref{display:flex;flex-direction:column;gap:1px;font-size:14px}
.ref span{color:var(--muted);font-size:13px}
.ref-contact{font-variant-numeric:tabular-nums}
.contact{display:flex;flex-direction:column;gap:9px;font-size:14px}
.contact a{color:var(--accent);text-decoration:none;word-break:break-word}
.contact a:hover{text-decoration:underline}
.contact span{color:var(--muted)}

footer{padding:26px;text-align:center;font-size:12px;color:var(--muted)}
footer a{color:var(--accent);text-decoration:none;font-weight:600}

@media (max-width:820px){
  .hero{grid-template-columns:1fr;gap:26px;text-align:center;justify-items:center}
  .pfoto::before{right:0;left:10px}
  .body,.body.norail{grid-template-columns:1fr}
}`;

/** Contact links as a vertical list, shared by the bottom band. */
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

export function renderAuroraBody(args: ThemeRenderArgs): string {
  const { c, photoUrl, branded, extras } = args;

  // ---- left rail: rated skills/tools (bars) + languages ----
  const skillBars = (extras.skill_ratings ?? []).map((r) => ratingBar(r.name, r.rating)).join('');
  const skillChips = (c.skills ?? []).map((s) => `<span class="chip">${esc(s)}</span>`).join('');
  const skillsInner = skillBars || (skillChips ? `<div class="chips">${skillChips}</div>` : '');
  const toolBars = (extras.tool_ratings ?? []).map((r) => ratingBar(r.name, r.rating)).join('');
  const langs = (extras.languages ?? [])
    .map((l) => `<div><span>${esc(l.name)}</span><em>${esc(l.proficiency)}</em></div>`)
    .join('');

  const card = (title: string, inner: string) =>
    inner ? `<div class="card"><h2>${esc(title)}</h2>${inner}</div>` : '';

  const rail = [
    card('Skills', skillsInner),
    card('Tools', toolBars),
    card('Languages', langs ? `<div class="plainlist">${langs}</div>` : ''),
  ]
    .filter(Boolean)
    .join('');

  // ---- right column: profile + experience + projects ----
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
  const main = [
    card('Profile', `<div class="about">${aboutParagraphs(c.about)}</div>`),
    exp ? `<div class="card"><h2>Work Experience</h2>${exp}</div>` : '',
    projects ? `<div class="card"><h2>Projects</h2>${projects}</div>` : '',
  ]
    .filter(Boolean)
    .join('');

  // ---- bottom band: interests + references + contact ----
  const hobbies = (extras.hobbies ?? []).map((h) => `<span class="pill">${esc(h)}</span>`).join('');
  const bottom = [
    card('Interests', hobbies ? `<div class="pills">${hobbies}</div>` : ''),
    card('References', referenceList(extras)),
    card('Contact', contactBlock(args)),
  ]
    .filter(Boolean)
    .join('');

  return `
<div class="pf">
  <div class="wrap">
    <div class="hero${photoUrl ? '' : ' nophoto'}">
      ${photoUrl ? `<div class="pfoto"><img src="${esc(photoUrl)}" alt="${esc(c.name)}" /></div>` : ''}
      <div>
        <p class="hello">Hello, I'm</p>
        <h1>${esc(c.name)}</h1>
        ${c.headline ? `<p class="role">${esc(c.headline)}</p>` : ''}
      </div>
    </div>
    <div class="body${rail ? '' : ' norail'}">
      ${rail ? `<div class="rail">${rail}</div>` : ''}
      <div class="main">${main}</div>
    </div>
    ${bottom ? `<div class="bottom">${bottom}</div>` : ''}
  </div>
  ${brandedFooter(branded, SITE_URL)}
</div>`;
}
