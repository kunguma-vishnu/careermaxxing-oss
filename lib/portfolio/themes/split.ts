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
 * Theme "Split" — a three-column layout on a deep forest field: a left rail
 * (contact, dot-rated skills and tools, languages, interests), an ivory card
 * genuinely floating above the field with the circular portrait, name, role
 * bar, about text and skillset list, and a right rail holding the experience
 * timeline with year markers, then projects and references.
 *
 * Palette is bespoke to this theme and deliberately NOT the app's design
 * tokens: deep forest field, warm ivory card, clay accent. Ratings are dots
 * (filled/unfilled), never numerals or bars — the signature separating this
 * theme from "Timeline".
 *
 * Degradation: each rail block is guarded independently, and when the left
 * rail would be completely empty the grid collapses to two columns rather than
 * reserving dead space.
 */

export const splitCss = `
:root{--field:#123A31;--field-2:#0C2A23;--card:#FCFAF5;--card-ink:#1B2420;--card-muted:#4A5A53;--inv:#E8F0EC;--muted:#8FAFA4;--accent:#D98E5A;--accent-soft:rgba(217,142,90,.3);--rule:rgba(232,240,236,.16)}
.pf{min-height:100vh;margin:0;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background:var(--field);color:var(--inv);line-height:1.6}
.pf *{box-sizing:border-box}
/* a soft vignette behind the card so the elevation reads as depth, not a
   second flat background colour sitting next to the rails */
/* top padding must clear the portrait, which is pulled up out of the card by
   its negative margin and would otherwise be cropped by the page edge */
.stage{background:radial-gradient(120% 70% at 50% 0%,#17453A 0%,var(--field) 42%,var(--field-2) 100%);padding:58px 0 40px}
.grid{max-width:1120px;margin:0 auto;display:grid;grid-template-columns:262px minmax(0,1fr) minmax(0,1fr);gap:0 30px;align-items:stretch}
.grid.norail{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}

/* ---- rails ---- */
.rail{padding:36px 4px 48px}
.rail h2{margin:0 0 17px;font-size:12.5px;letter-spacing:4px;text-transform:uppercase;font-weight:700;color:#fff}
.rail h2::after{content:'';display:block;width:26px;height:2px;margin-top:8px;background:var(--accent);border-radius:2px}
.rail section{margin-bottom:38px}
.rail section:last-child{margin-bottom:0}
.rail-left{padding-left:24px}
.rail-right{padding-right:24px}

/* ---- floating centre card ---- */
.centre{position:relative;z-index:2;background:var(--card);color:var(--card-ink);padding:0 34px 48px;margin:34px 0;border-radius:3px;box-shadow:0 44px 90px -20px rgba(0,0,0,.62),0 18px 36px -12px rgba(0,0,0,.42),0 0 0 1px rgba(255,255,255,.06)}
.portrait-wrap{width:196px;height:196px;margin:-46px auto 0;border-radius:50%;overflow:hidden;background:#EFEAE0;box-shadow:0 0 0 9px var(--card),0 16px 30px -8px rgba(0,0,0,.45)}
.portrait-wrap img{width:100%;height:100%;object-fit:cover;object-position:top center}
.centre.nophoto{padding-top:44px}
.centre h1{margin:28px 0 0;text-align:center;font-size:29px;font-weight:600;letter-spacing:8px;text-transform:uppercase;line-height:1.2}
.rolebar{margin:20px 0 26px;background:var(--field-2);color:#fff;text-align:center;padding:12px;font-size:12px;letter-spacing:4px;text-transform:uppercase}
.centre .about p{margin:0 0 12px;color:var(--card-muted);font-size:14px}
.skillset-bar{margin:32px 0 20px;background:var(--field-2);color:#fff;text-align:center;padding:12px;font-size:12px;letter-spacing:4px;text-transform:uppercase}
.skillset{margin:0;padding-left:20px;color:var(--card-muted);font-size:14px}
.skillset li{margin-bottom:7px}
.skillset li::marker{color:var(--accent)}

/* ---- dot ratings ---- */
.rate{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}
.rate-name{font-size:13.5px;color:var(--inv)}
.dots{display:inline-flex;gap:5px;flex:none}
.dot{width:11px;height:11px;border-radius:50%;background:var(--accent-soft)}
.dot.on{background:var(--accent)}

/* ---- contact / languages / interests ---- */
.contact{display:flex;flex-direction:column;gap:10px;font-size:13.5px}
.contact a{color:var(--inv);text-decoration:none;word-break:break-word}
.contact a:hover{color:var(--accent)}
.contact span{color:var(--inv)}
.plainlist{display:flex;flex-direction:column;gap:8px;font-size:13.5px}
.plainlist div{display:flex;justify-content:space-between;gap:10px}
.plainlist em{font-style:normal;color:var(--muted)}
.pills{display:flex;flex-wrap:wrap;gap:7px}
.pill{border:1px solid var(--rule);border-radius:999px;padding:4px 13px;font-size:12.5px;color:var(--inv)}

/* ---- right-rail timeline ---- */
.tl-item{position:relative;padding:0 0 28px 22px;border-left:1px solid var(--rule)}
.tl-item:last-child{padding-bottom:0;border-left-color:transparent}
.tl-item::before{content:'';position:absolute;left:-5px;top:8px;width:9px;height:9px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 4px rgba(217,142,90,.22)}
.tl-year{display:block;font-size:19px;font-weight:700;color:#fff;letter-spacing:.5px}
.tl-role{display:block;margin:4px 0 8px;font-size:12px;letter-spacing:2.5px;text-transform:uppercase;color:var(--accent)}
.tl-item p{margin:0;color:#C3D6CE;font-size:13.5px}
.refs{display:flex;flex-direction:column;gap:13px}
.ref{display:flex;flex-direction:column;gap:1px;font-size:13.5px}
.ref span{color:var(--muted);font-size:13px}

footer{padding:26px;text-align:center;font-size:12px;color:var(--muted);background:var(--field-2)}
footer a{color:var(--accent);text-decoration:none;font-weight:600}

@media (max-width:940px){
  .grid,.grid.norail{grid-template-columns:1fr;gap:0}
  .rail{padding:34px 24px}
  .rail-left,.rail-right{padding-left:24px;padding-right:24px}
  .centre{padding:0 24px 34px;margin:44px 18px 10px;order:-1}
  .centre h1{font-size:24px;letter-spacing:6px}
}`;

export function renderSplitBody({ c, photoUrl, branded, extras }: ThemeRenderArgs): string {
  // ---- left rail ----
  const contacts = contactEntries(c);
  const contactHtml = contacts.length
    ? `<div class="contact">${contacts
        .map((i) =>
          i.url
            ? `<a href="${esc(i.url)}"${i.url.startsWith('mailto:') ? '' : ' target="_blank" rel="noreferrer"'}>${esc(i.label)}</a>`
            : `<span>${esc(i.label)}</span>`
        )
        .join('')}</div>`
    : '';

  // Dot ratings are the theme's signature; with no user ratings the rail shows
  // nothing here and the centre card's skillset list carries the skills
  // instead, so no half-empty rating block ever appears.
  const skillDots = (extras.skill_ratings ?? []).map((r) => ratingDots(r.name, r.rating)).join('');
  const toolDots = (extras.tool_ratings ?? []).map((r) => ratingDots(r.name, r.rating)).join('');
  const langs = (extras.languages ?? [])
    .map((l) => `<div><span>${esc(l.name)}</span><em>${esc(l.proficiency)}</em></div>`)
    .join('');
  const hobbies = (extras.hobbies ?? []).map((h) => `<span class="pill">${esc(h)}</span>`).join('');

  const sec = (title: string, inner: string) =>
    inner ? `<section><h2>${esc(title)}</h2>${inner}</section>` : '';

  const leftRail = [
    sec('Contact', contactHtml),
    sec('Skills', skillDots),
    sec('Tools', toolDots),
    sec('Languages', langs ? `<div class="plainlist">${langs}</div>` : ''),
    sec('Interests', hobbies ? `<div class="pills">${hobbies}</div>` : ''),
  ]
    .filter(Boolean)
    .join('');

  // ---- right rail ----
  const exp = (c.experience ?? [])
    .map(
      (e) =>
        `<div class="tl-item"><span class="tl-year">${esc(e.dates || e.company)}</span><span class="tl-role">${esc(
          e.role
        )}${e.dates ? ` · ${esc(e.company)}` : ''}</span><p>${esc(e.summary)}</p></div>`
    )
    .join('');
  const projects = (c.projects ?? [])
    .map(
      (p) =>
        `<div class="tl-item"><span class="tl-year">${esc(p.name)}</span>${
          p.tech ? `<span class="tl-role">${esc(p.tech)}</span>` : ''
        }<p>${esc(p.description)}</p></div>`
    )
    .join('');
  const rightRail = [
    sec('Experience', exp),
    sec('Projects', projects),
    sec('References', referenceList(extras)),
  ]
    .filter(Boolean)
    .join('');

  // ---- centre ----
  const skillset = (c.skills ?? []).map((s) => `<li>${esc(s)}</li>`).join('');
  const centre = `
    <div class="centre${photoUrl ? '' : ' nophoto'}">
      ${
        photoUrl
          ? `<div class="portrait-wrap"><img src="${esc(photoUrl)}" alt="${esc(c.name)}" /></div>`
          : ''
      }
      <h1>${esc(c.name)}</h1>
      ${c.headline ? `<div class="rolebar">${esc(c.headline)}</div>` : ''}
      <div class="about">${aboutParagraphs(c.about)}</div>
      ${skillset ? `<div class="skillset-bar">Skillset</div><ul class="skillset">${skillset}</ul>` : ''}
    </div>`;

  return `
<div class="pf">
  <div class="stage">
    <div class="grid${leftRail ? '' : ' norail'}">
      ${leftRail ? `<div class="rail rail-left">${leftRail}</div>` : ''}
      ${centre}
      ${rightRail ? `<div class="rail rail-right">${rightRail}</div>` : '<div class="rail rail-right"></div>'}
    </div>
  </div>
  ${brandedFooter(branded, SITE_URL)}
</div>`;
}
