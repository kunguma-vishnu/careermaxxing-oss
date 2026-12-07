import { SITE_URL } from '@/lib/site';
import {
  esc,
  aboutParagraphs,
  contactEntries,
  ratingPips,
  brandedFooter,
  hobbyPills,
  referenceList,
  type ThemeRenderArgs,
} from './shared';

/**
 * Theme "Spotlight" — an oversized display-serif name against a tilted,
 * matted portrait frame, over a two-column body: about / skills / languages /
 * interests on the left, experience / projects / tools / contact on the right.
 *
 * Palette is bespoke to this theme and deliberately NOT the app's design
 * tokens: warm gallery cream above, espresso below, burnt-orange primary with
 * an ochre secondary. The name uses a system display-serif stack in italic —
 * no webfont, since this markup also ships as a standalone HTML file with no
 * network access.
 *
 * Degradation: every block is individually guarded, and skills fall back from
 * rated pip rows to plain pill tags, so the left column is never empty.
 */

export const spotlightCss = `
:root{--band:#F2EDE4;--band-ink:#221C17;--band-muted:#6B5C50;--body:#191411;--ink:#F5F0EA;--muted:#A2938A;--accent:#E2653F;--accent-2:#D9A441;--rule:#3A2E26}
.pf{min-height:100vh;margin:0;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background:var(--body);color:var(--ink);line-height:1.62}
.pf *{box-sizing:border-box}

/* ---- header band ---- */
.band{background:var(--band);color:var(--band-ink);padding:56px 24px 0}
.band-in{max-width:1000px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:40px;align-items:end}
.band h1{margin:0;font-family:'Iowan Old Style','Palatino Linotype',Palatino,'Book Antiqua',Georgia,serif;font-style:italic;font-size:66px;line-height:.95;font-weight:700;letter-spacing:-1.5px}
.band h1 span{display:block}
.band h1 span:nth-child(2){color:var(--accent)}
.band .role{margin:0 0 48px;font-size:15.5px;color:var(--band-muted);max-width:34ch;letter-spacing:.2px}
/* top margin clears the italic serif's descenders, which otherwise cross it */
.band .rule{width:64px;height:3px;background:var(--accent-2);margin:22px 0 20px;border-radius:2px}
.frame{position:relative;justify-self:end;margin:0 0 -60px;background:#FFFDF9;padding:14px 14px 52px;box-shadow:0 26px 54px rgba(34,28,23,.28),0 2px 6px rgba(34,28,23,.14);transform:rotate(-3deg);transition:transform .3s ease}
.frame:hover{transform:rotate(-1deg)}
.frame img{display:block;width:290px;height:312px;object-fit:cover}
.frame figcaption{position:absolute;left:0;right:0;bottom:17px;text-align:center;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#8A7A6C}
.band.nophoto .band-in{grid-template-columns:1fr}

/* ---- body ---- */
.body{max-width:1000px;margin:0 auto;padding:84px 24px 52px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.12fr);gap:46px}
.body.single{grid-template-columns:1fr}
section{margin-bottom:36px}
section:last-child{margin-bottom:0}
h2{margin:0 0 17px;font-family:'Iowan Old Style','Palatino Linotype',Palatino,'Book Antiqua',Georgia,serif;font-size:26px;font-weight:700;letter-spacing:-.2px}
h2::after{content:'';display:block;width:40px;height:3px;margin-top:9px;background:var(--accent);border-radius:2px}
.about p{margin:0 0 12px;color:#D6C9BE;font-size:14.5px}

.entry{margin-bottom:24px}
.entry:last-child{margin-bottom:0}
.entry-head{display:inline-block;border:1px solid var(--rule);border-radius:999px;padding:6px 17px;font-size:13.5px;font-weight:600;color:var(--ink)}
.entry-head em{font-style:normal;color:var(--accent-2)}
.entry p{margin:10px 0 0;color:#D6C9BE;font-size:14px}
.entry .sub{margin:9px 0 0;color:var(--muted);font-size:12.5px;letter-spacing:.4px;text-transform:uppercase}

.tags{display:flex;flex-wrap:wrap;gap:9px}
.tag{border:1px solid var(--rule);background:rgba(226,101,63,.1);color:#F0C9B8;border-radius:999px;padding:6px 15px;font-size:13px}
.rate{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:8px 0;border-bottom:1px solid rgba(58,46,38,.85)}
.rate:last-child{border-bottom:0}
.rate-name{font-size:14px;color:var(--ink)}
.pips{display:inline-flex;gap:5px;flex:none}
.pip{width:17px;height:6px;border-radius:3px;background:rgba(214,201,190,.2)}
.pip.on{background:var(--accent-2)}
.pills{display:flex;flex-wrap:wrap;gap:9px}
.pill{border:1px dashed var(--rule);color:#D6C9BE;border-radius:999px;padding:5px 15px;font-size:13px}
.contact{display:flex;flex-direction:column;gap:9px;font-size:14px}
.contact a{color:var(--accent);text-decoration:none;word-break:break-word}
.contact a:hover{text-decoration:underline}
.contact span{color:#D6C9BE}
.refs{display:flex;flex-direction:column;gap:13px}
.ref{display:flex;flex-direction:column;gap:1px;font-size:13.5px;border-left:2px solid var(--accent);padding-left:13px}
.ref span{color:var(--muted);font-size:13px}

footer{padding:28px;text-align:center;font-size:12px;color:var(--muted);border-top:1px solid rgba(58,46,38,.7)}
footer a{color:var(--accent-2);text-decoration:none;font-weight:600}

@media (max-width:880px){
  .band{padding-top:42px}
  .band-in{grid-template-columns:1fr;gap:26px}
  .band h1{font-size:44px}
  .band .role{margin-bottom:28px}
  .frame{justify-self:start;margin-bottom:-44px;transform:rotate(-2deg)}
  .frame img{width:100%;max-width:270px;height:auto}
  .body{grid-template-columns:1fr;gap:0;padding-top:72px}
}
@media (max-width:520px){
  .band h1{font-size:35px}
}`;

function nameBlock(name: string): string {
  const parts = String(name ?? '').trim().split(/\s+/);
  if (parts.length < 2) return `<span>${esc(name)}</span>`;
  const first = parts.shift()!;
  return `<span>${esc(first)}</span><span>${esc(parts.join(' '))}</span>`;
}

export function renderSpotlightBody({ c, photoUrl, branded, extras }: ThemeRenderArgs): string {
  const about = aboutParagraphs(c.about);

  const skillRates = (extras.skill_ratings ?? []).map((r) => ratingPips(r.name, r.rating)).join('');
  const toolRates = (extras.tool_ratings ?? []).map((r) => ratingPips(r.name, r.rating)).join('');
  const skillTags = (c.skills ?? []).map((s) => `<span class="tag">${esc(s)}</span>`).join('');
  // Rated skills when the user supplied them, otherwise the AI skill list as
  // pill tags — the left column always has a Skills block.
  const skillsInner = skillRates || (skillTags ? `<div class="tags">${skillTags}</div>` : '');

  const langs = (extras.languages ?? [])
    .map(
      (l) =>
        `<div class="rate"><span class="rate-name">${esc(l.name)}</span><span class="rate-name" style="color:#A2938A">${esc(
          l.proficiency
        )}</span></div>`
    )
    .join('');
  const hobbies = hobbyPills(extras);

  const exp = (c.experience ?? [])
    .map(
      (e) =>
        `<div class="entry"><span class="entry-head">${esc(e.role)}${
          e.dates ? ` <em>· ${esc(e.dates)}</em>` : ''
        }</span><p class="sub">${esc(e.company)}</p><p>${esc(e.summary)}</p></div>`
    )
    .join('');
  const projects = (c.projects ?? [])
    .map(
      (p) =>
        `<div class="entry"><span class="entry-head">${esc(p.name)}</span>${
          p.tech ? `<p class="sub">${esc(p.tech)}</p>` : ''
        }<p>${esc(p.description)}</p></div>`
    )
    .join('');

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
  const refs = referenceList(extras);

  const sec = (title: string, inner: string) =>
    inner ? `<section><h2>${esc(title)}</h2>${inner}</section>` : '';

  const left = [
    about ? `<section class="about"><h2>About me</h2>${about}</section>` : '',
    sec('Skills', skillsInner),
    sec('Languages', langs),
    sec('Interests', hobbies),
  ]
    .filter(Boolean)
    .join('');
  const right = [
    sec('Experience', exp),
    sec('Projects', projects),
    // sec() escapes its title, so pass the literal ampersand, not an entity.
    sec('Tools & software', toolRates),
    sec('Contact', contactHtml),
    sec('References', refs),
  ]
    .filter(Boolean)
    .join('');

  // If one column has nothing at all, the other takes the full width instead
  // of leaving a visibly empty half.
  const bodyClass = left && right ? 'body' : 'body single';

  return `
<div class="pf">
  <div class="band${photoUrl ? '' : ' nophoto'}">
    <div class="band-in">
      <div>
        <h1>${nameBlock(c.name)}</h1>
        ${c.headline ? `<div class="rule"></div><p class="role">${esc(c.headline)}</p>` : ''}
      </div>
      ${
        photoUrl
          ? `<figure class="frame"><img src="${esc(photoUrl)}" alt="${esc(c.name)}" /><figcaption>${esc(
              c.name
            )}</figcaption></figure>`
          : ''
      }
    </div>
  </div>
  <div class="${bodyClass}">
    ${left ? `<div>${left}</div>` : ''}
    ${right ? `<div>${right}</div>` : ''}
  </div>
  ${brandedFooter(branded, SITE_URL)}
</div>`;
}
