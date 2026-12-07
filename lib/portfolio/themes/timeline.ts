import { SITE_URL } from '@/lib/site';
import {
  esc,
  aboutParagraphs,
  contactEntries,
  ratingBar,
  brandedFooter,
  hobbyPills,
  referenceList,
  type ThemeRenderArgs,
} from './shared';

/**
 * Theme "Timeline" — ink-plum panels, twin vertical timelines, and giant
 * rotated section labels standing between the two columns.
 *
 * Palette is bespoke to this theme and deliberately NOT the app's design
 * tokens: a portfolio represents the candidate's personal brand, not the
 * product's chrome, so it carries its own identity (deep plum field, mulberry
 * gradient panels, hot-coral primary, mint secondary). Literal hex is required
 * because this CSS also ships inside the standalone HTML export.
 *
 * Degradation: the ratings panel falls back to plain skill chips when the user
 * entered no ratings; a single populated rail goes full width with its label
 * beside it; the footer row collapses to one card, or disappears entirely.
 */

export const timelineCss = `
:root{--bg:#120F1A;--panel-a:#1D1729;--panel-b:#3A1D3F;--panel-c:#4A2044;--rule:#3A2E4D;--ink:#F2ECF7;--muted:#A99CBD;--accent:#FF5D8F;--accent-2:#4FD8C4}
.pf{min-height:100vh;margin:0;font-family:'Segoe UI',-apple-system,Roboto,Helvetica,Arial,sans-serif;background:var(--bg);color:var(--ink);line-height:1.6}
.pf *{box-sizing:border-box}
.wrap{max-width:1060px;margin:0 auto;padding:44px 24px 56px}

/* ---- identity header ---- */
.idrow{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:34px;align-items:start;padding-bottom:34px}
.idcard{display:flex;gap:22px;align-items:flex-start}
.idcard img{width:122px;height:122px;flex:none;border-radius:50%;object-fit:cover;border:3px solid var(--accent);box-shadow:0 0 0 6px rgba(255,93,143,.12)}
.idname{margin:0;font-size:33px;font-weight:700;letter-spacing:7px;text-transform:uppercase;line-height:1.15}
.idname span{display:block;color:var(--accent)}
.idrole{margin:10px 0 16px;color:var(--muted);font-size:15px}
.idmeta{display:flex;flex-direction:column;gap:6px;font-size:13px;margin:0}
.idmeta div{display:flex;gap:12px}
.idmeta dt{color:var(--accent-2);min-width:56px;font-weight:600;letter-spacing:.5px}
.idmeta dd{margin:0;color:var(--muted);word-break:break-word}
.idmeta a{color:var(--muted);text-decoration:none}
.idmeta a:hover{color:var(--ink)}
.aboutcol{border-left:1px solid var(--rule);padding-left:34px}
.aboutcol h2{margin:0 0 13px;font-size:14px;letter-spacing:4px;text-transform:uppercase;color:var(--accent-2)}
.aboutcol p{margin:0 0 11px;color:var(--muted);font-size:14px}

/* ---- shared panel ---- */
.panel{background:linear-gradient(118deg,var(--panel-a) 0%,var(--panel-b) 58%,var(--panel-c) 100%);border:1px solid rgba(255,255,255,.13);border-radius:15px;padding:32px 30px;margin-top:24px}
.panel-title{margin:0 0 26px;text-align:center;font-size:27px;letter-spacing:7px;text-transform:uppercase;font-weight:800}
.panel-title span{border-bottom:3px solid var(--accent);padding-bottom:7px}

/* ---- twin timelines with rotated labels between them ---- */
.rails{display:grid;grid-template-columns:minmax(0,1fr) auto auto minmax(0,1fr);gap:0 22px;align-items:stretch}
.rails.one{grid-template-columns:minmax(0,1fr) auto}
.vlabel{writing-mode:vertical-rl;text-orientation:mixed;align-self:center;justify-self:center;margin:0;padding:0 4px;font-size:46px;font-weight:800;letter-spacing:7px;text-transform:uppercase;line-height:1;color:#fff}
.vlabel-b{color:rgba(255,255,255,.88)}
.rail{position:relative;padding-left:22px;border-left:1px solid rgba(255,255,255,.22)}
.node{position:relative;padding:0 0 24px 0}
.node:last-child{padding-bottom:0}
.node::before{content:'';position:absolute;left:-27px;top:7px;width:9px;height:9px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 4px rgba(255,93,143,.2)}
.tag{display:inline-block;background:rgba(79,216,196,.14);border:1px solid rgba(79,216,196,.5);color:#9FF0E3;border-radius:5px;padding:2px 10px;font-size:11px;letter-spacing:.5px}
.node h3{margin:8px 0 2px;font-size:16.5px;font-weight:700}
.node .sub{margin:0 0 7px;color:var(--accent-2);font-size:12.5px;letter-spacing:.3px}
.node p{margin:0;color:#CDBFDE;font-size:13.5px}

/* ---- ratings ---- */
.ratecols{display:grid;grid-template-columns:1fr 1fr;gap:34px}
.ratecol h3{margin:0 0 15px;font-size:12px;letter-spacing:4px;text-transform:uppercase;color:var(--accent-2)}
.rate{display:grid;grid-template-columns:minmax(0,1fr) 128px;gap:12px;align-items:center;margin-bottom:11px}
.rate-name{font-size:13.5px;color:var(--ink)}
.rate-track{height:9px;border-radius:5px;background:rgba(255,255,255,.12);overflow:hidden}
.rate-fill{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,var(--accent-2),var(--accent))}
.chips{display:flex;flex-wrap:wrap;gap:9px;justify-content:center}
.chip{border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.05);border-radius:999px;padding:6px 15px;font-size:13px}

/* ---- footer row ---- */
.tworow{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:24px}
.tworow.single{grid-template-columns:1fr}
.block+.block{margin-top:26px}
.block h3{margin:0 0 14px;text-align:center;font-size:18px;letter-spacing:5px;text-transform:uppercase}
.pills{display:flex;flex-wrap:wrap;gap:9px;justify-content:center}
.pill{border:1px solid rgba(79,216,196,.45);background:rgba(79,216,196,.1);color:#9FF0E3;border-radius:999px;padding:5px 15px;font-size:13px}
.langs{max-width:340px;margin:0 auto}
.contact{display:flex;flex-wrap:wrap;gap:10px 18px;justify-content:center;font-size:14px}
.contact a{color:var(--accent);text-decoration:none}
.contact a:hover{text-decoration:underline}
.contact span{color:#CDBFDE}
.refs{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:15px;text-align:center}
.ref{display:flex;flex-direction:column;gap:2px;font-size:13px}
.ref strong{font-size:14px}
.ref span{color:var(--muted)}
.ref-contact{font-variant-numeric:tabular-nums}

footer{padding:28px;text-align:center;font-size:12px;color:var(--muted)}
footer a{color:var(--accent);text-decoration:none;font-weight:600}

@media (max-width:860px){
  .idrow{grid-template-columns:1fr;gap:26px}
  .aboutcol{border-left:0;border-top:1px solid var(--rule);padding-left:0;padding-top:24px}
  .rails,.rails.one{grid-template-columns:1fr;gap:0}
  /* stack each rotated label back to a normal heading above its own rail */
  .vlabel{writing-mode:horizontal-tb;font-size:22px;letter-spacing:5px;justify-self:start;margin:0 0 14px;color:var(--accent-2)}
  .vlabel-a{order:1}.rail-a{order:2}.vlabel-b{order:3;margin-top:28px}.rail-b{order:4}
  .ratecols,.tworow{grid-template-columns:1fr}
  .rate{grid-template-columns:minmax(0,1fr) 92px}
  .panel{padding:24px 20px}
}
@media (max-width:520px){
  .idcard{flex-direction:column}
  .idname{font-size:26px;letter-spacing:5px}
  .panel-title{font-size:22px;letter-spacing:5px}
}`;

/** Split "Firstname Rest Of Name" onto two lines, the second in the accent. */
function nameLines(name: string): string {
  const parts = String(name ?? '').trim().split(/\s+/);
  if (parts.length < 2) return esc(name);
  const first = parts.shift()!;
  return `${esc(first)}<span>${esc(parts.join(' '))}</span>`;
}

export function renderTimelineBody({ c, photoUrl, branded, extras }: ThemeRenderArgs): string {
  const contacts = contactEntries(c);
  const meta = contacts.length
    ? `<dl class="idmeta">${contacts
        .map(
          (i) =>
            `<div><dt>${i.url?.startsWith('mailto:') ? 'Email' : i.url ? 'Link' : 'Phone'}</dt><dd>${
              i.url
                ? `<a href="${esc(i.url)}"${i.url.startsWith('mailto:') ? '' : ' target="_blank" rel="noreferrer"'}>${esc(i.label)}</a>`
                : esc(i.label)
            }</dd></div>`
        )
        .join('')}</dl>`
    : '';

  const expNodes = (c.experience ?? [])
    .map(
      (e) =>
        `<div class="node">${e.dates ? `<span class="tag">${esc(e.dates)}</span>` : ''}<h3>${esc(
          e.role
        )}</h3><p class="sub">${esc(e.company)}</p><p>${esc(e.summary)}</p></div>`
    )
    .join('');
  const projNodes = (c.projects ?? [])
    .map(
      (p) =>
        `<div class="node">${p.tech ? `<span class="tag">${esc(p.tech)}</span>` : ''}<h3>${esc(
          p.name
        )}</h3><p>${esc(p.description)}</p></div>`
    )
    .join('');

  // The twin rails, each with its giant rotated label standing beside it, are
  // the theme's signature. Source order is [rail A][label A][label B][rail B]
  // so the labels meet back-to-back down the middle on desktop; the mobile
  // breakpoint re-orders them into label-above-rail pairs.
  const railParts: string[] = [];
  if (expNodes) {
    railParts.push(`<div class="rail rail-a">${expNodes}</div>`);
    railParts.push(`<p class="vlabel vlabel-a">Experience</p>`);
  }
  if (projNodes) {
    // With both rails present the second label sits inside the middle pair;
    // with only projects present it behaves exactly like the first.
    railParts.push(`<p class="vlabel vlabel-b">Projects</p>`);
    railParts.push(`<div class="rail rail-b">${projNodes}</div>`);
  }
  const railCount = (expNodes ? 1 : 0) + (projNodes ? 1 : 0);
  // A lone rail keeps its label but drops to a two-track grid, so nothing
  // stretches across an empty column.
  const railsPanel = railCount
    ? `<div class="panel"><div class="rails${railCount === 1 ? ' one' : ''}">${
        railCount === 1 && projNodes && !expNodes
          ? `<div class="rail rail-a">${projNodes}</div><p class="vlabel vlabel-a">Projects</p>`
          : railParts.join('')
      }</div></div>`
    : '';

  // Ratings panel: user-entered ratings when they exist, otherwise the
  // AI-generated skill list as chips, so the panel never vanishes for the
  // (majority) portfolios with no extras.
  const skillRates = (extras.skill_ratings ?? []).map((r) => ratingBar(r.name, r.rating)).join('');
  const toolRates = (extras.tool_ratings ?? []).map((r) => ratingBar(r.name, r.rating)).join('');
  const rateCols = [
    skillRates ? `<div class="ratecol"><h3>Professional</h3>${skillRates}</div>` : '',
    toolRates ? `<div class="ratecol"><h3>Tools &amp; software</h3>${toolRates}</div>` : '',
  ].filter(Boolean);
  const chips = (c.skills ?? []).map((s) => `<span class="chip">${esc(s)}</span>`).join('');
  const skillsInner = rateCols.length
    ? `<div class="ratecols"${rateCols.length === 1 ? ' style="grid-template-columns:1fr"' : ''}>${rateCols.join('')}</div>`
    : chips
      ? `<div class="chips">${chips}</div>`
      : '';
  const skillsPanel = skillsInner
    ? `<div class="panel"><h2 class="panel-title"><span>Skills</span></h2>${skillsInner}</div>`
    : '';

  const hobbies = hobbyPills(extras);
  const langs = (extras.languages ?? []).length
    ? `<div class="langs">${(extras.languages ?? [])
        .map(
          (l) =>
            `<div class="rate"><span class="rate-name">${esc(l.name)}</span><span class="rate-name" style="text-align:right;color:#A99CBD">${esc(
              l.proficiency
            )}</span></div>`
        )
        .join('')}</div>`
    : '';
  const leftBlocks = [
    hobbies ? `<div class="block"><h3>Hobbies</h3>${hobbies}</div>` : '',
    langs ? `<div class="block"><h3>Languages</h3>${langs}</div>` : '',
  ]
    .filter(Boolean)
    .join('');

  const contactHtml = contacts.length
    ? `<div class="contact">${contacts
        .map((i) =>
          i.url
            ? `<a href="${esc(i.url)}"${i.url.startsWith('mailto:') ? '' : ' target="_blank" rel="noreferrer"'}>${esc(i.label)}</a>`
            : `<span>${esc(i.label)}</span>`
        )
        .join('')}</div>`
    : '';
  const refs = referenceList(extras);
  const rightBlocks = [
    contactHtml ? `<div class="block"><h3>Contact</h3>${contactHtml}</div>` : '',
    refs ? `<div class="block"><h3>References</h3>${refs}</div>` : '',
  ]
    .filter(Boolean)
    .join('');

  // Two cards side by side only when both halves have content; one alone goes
  // full width, and neither means no row at all.
  const bottomRow =
    leftBlocks && rightBlocks
      ? `<div class="tworow"><div class="panel">${leftBlocks}</div><div class="panel">${rightBlocks}</div></div>`
      : leftBlocks || rightBlocks
        ? `<div class="tworow single"><div class="panel">${leftBlocks || rightBlocks}</div></div>`
        : '';

  return `
<div class="pf">
  <div class="wrap">
    <div class="idrow">
      <div class="idcard">
        ${photoUrl ? `<img src="${esc(photoUrl)}" alt="${esc(c.name)}" />` : ''}
        <div>
          <h1 class="idname">${nameLines(c.name)}</h1>
          ${c.headline ? `<p class="idrole">${esc(c.headline)}</p>` : ''}
          ${meta}
        </div>
      </div>
      <div class="aboutcol"><h2>About me</h2>${aboutParagraphs(c.about)}</div>
    </div>
    ${railsPanel}
    ${skillsPanel}
    ${bottomRow}
  </div>
  ${brandedFooter(branded, SITE_URL)}
</div>`;
}
