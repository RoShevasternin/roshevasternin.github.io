// npm run build — src/ → index.html, brand/ (the brand page, brand.json, the kit zip), 404.html, robots.txt, sitemap.xml, and one small
// words file per language for each page (lang/<id>.json, brand/lang/<id>.json): what GitHub Pages serves at https://lewydo.com/ (our own domain
// since 06.11.2026, the CNAME file; the old https://roshevasternin.github.io/ answers with a redirect here). The games live next door, each on
// its own subdomain — https://orbitdash.lewydo.com/, https://cubepix.lewydo.com/ (src/games.json): other origins than this page.
// English is written into the pages themselves (search engines, no JavaScript); every other language (src/langs.json — our games'
// languages) is fetched by the page when the visitor needs it (src/lang-boot.js, src/lang.js). The build is deterministic
// (no dates, no randomness): the same sources → the same files.
//   npm run build            warns about missing translations (English is shown there; the press page's words — one line with the languages)
//   npm run build -- --strict   fails on them instead (what npm test runs)
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { brandJson, zip, kitFiles, beatGraph, codeParts, dlCards } from './brand.mjs';

const ROOT = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8'), json = (p) => JSON.parse(read(p));
const SITE = 'https://lewydo.com/', HOST = new URL(SITE).host, YEAR = 2026;
// the studio's mail (owner 06.11.2026, the domain's own, forwarded to the owner's inbox): hello@ — partnerships, licensing, press, anything,
// shown here ({{mail}}, JSON-LD, brand.json); support@lewydo.com — the players of our games and privacy (the games' own pages and policies);
// dev@lewydo.com — developer accounts and APIs, never shown
const MAIL = 'hello@lewydo.com';
// the «Support» block's donation pages (owner 16–17.11.2026, studio standard docs/process/donations.md): the monobank jar — the main green
// button, once; Patreon (published 17.11.2026, tiers $3 / $5 / $10) — the quieter one beside it, monthly. Only pages that really take money.
const JAR = 'https://send.monobank.ua/jar/73KdUqjNhC', PATREON = 'https://www.patreon.com/cw/lewydo/membership';
// crypto donations (owner 16.11.2026, studio standard docs/process/donations.md): USDT on TRON (TRC-20) — the studio's donation-only wallet,
// the same address byte for byte on all three sites; the QR is the owner's own, from his wallet app (decodes to exactly this address).
// The build refuses a mistyped address (TRON base58check: 25 bytes, 0x41, double-SHA-256 checksum) or a missing QR.
const USDT = 'TSD5GNPX2tdAZcQYrm3yEmvQCweE6cC9jY', USDT_QR = 'assets/support/usdt-trc20-qr.webp';
{ const A = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'; let n = 0n;
  for (const c of USDT) { const i = A.indexOf(c); if (i < 0) n = -1n; if (n >= 0n) n = n * 58n + BigInt(i); }
  const b = n < 0n ? Buffer.alloc(0) : Buffer.from(n.toString(16).padStart(50, '0'), 'hex'), h = (x) => createHash('sha256').update(x).digest();
  if (b.length !== 25 || b[0] !== 0x41 || !h(h(b.subarray(0, 21))).subarray(0, 4).equals(b.subarray(21))) { console.error(`✗ ${USDT}: not a valid TRON address`); process.exit(1); }
  if (!existsSync(new URL(USDT_QR, ROOT))) { console.error(`✗ ${USDT_QR}: the QR of the crypto address is missing`); process.exit(1); } }
const G = json('src/games.json'), CP = json('src/cubepix.json'), LANGS = json('src/langs.json'), NAMES = json('src/langnames.json');
const OD = json('src/orbitdash.json');   // рівні Orbit Dash — знімок із сайту гри (tools/orbitdash-snapshot.mjs)
// 27.11.2026 (owner: «прибрати про хеловін»): the live phone walks only the game's MAIN and SPECIAL levels — the snapshot keeps every collection
// (col), but holiday ones (halloween and any future holiday) never reach this page; no holiday card either
const ODLV = (OD.levels || []).filter((l) => l.col === 'main' || l.col === 'special');
const IDS = LANGS.map((L) => L.id), RTL = LANGS.filter((L) => L.dir === 'rtl').map((L) => L.id);
// no Russian, anywhere (owner 13–14.10.2026): not a language of ours — the lists end with the row «Россия, останови войну в Украине» instead
if (IDS.includes('ru') || readdirSync(new URL('src/i18n/', ROOT)).includes('ru.json')) { console.error('✗ Russian is never a language of Lewydo (CLAUDE.md, «Мови»)'); process.exit(1); }
for (const f of readdirSync(new URL('src/i18n/', ROOT))) if (!IDS.includes(f.replace(/\.json$/, ''))) { console.error(`✗ src/i18n/${f}: not in src/langs.json`); process.exit(1); }
// the words, one file per language (src/i18n/<id>.json): site — the main page, brand — the brand page, press — the press page (/press/),
// cubepix — the CubePix supplement
const I18N = Object.fromEntries(IDS.map((L) => { try { return [L, json(`src/i18n/${L}.json`)]; } catch (e) { return [L, {}]; } }));
const SS = Object.fromEntries(IDS.map((L) => [L, I18N[L].site || {}])), BS = Object.fromEntries(IDS.map((L) => [L, I18N[L].brand || {}]));
const PS = Object.fromEntries(IDS.map((L) => [L, I18N[L].press || {}]));
const STOP = { flag: '<img src="/assets/flags/ru-stained.svg" alt="" width="28" height="21" loading="lazy" decoding="async">', text: 'Россия, останови войну в Украине' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ── words: the site's own (src/i18n/<id>.json → site, brand) + CubePix's own (src/cubepix.json, as cp:…) ──
const problems = [], notes = [], S = {}, PICS = {};
const forms = (v) => (typeof v === 'object' ? Object.values(v) : [v]);
const marks = (x) => [(x.match(/`/g) || []).length, (x.match(/\]\(/g) || []).length, (x.match(/\*\*/g) || []).length].join();
// the press page's words (→ press.…): a language may not have them yet — then its body is English (PEN[L], the page marks it lang="en"),
// and the build says so in one line with the languages (PMISS); --strict fails on it, like on any other missing word
const PMISS = [], PEN = {};
for (const L of IDS) {
  S[L] = {};
  for (const [k, en] of Object.entries(SS.en)) {
    const v = SS[L]?.[k];
    if (v == null) { problems.push(`${L}: «${k}» is missing (English is shown)`); S[L][k] = en; continue; }
    if ((typeof en === 'object') !== (typeof v === 'object')) problems.push(`${L}: «${k}» must be ${typeof en === 'object' ? 'plural forms {one, …, other}' : 'a plain string'}`);
    if (typeof v === 'object' && v.other == null) problems.push(`${L}: «${k}» has no «other» form`);
    if (typeof en === 'object' && forms(v).some((f) => !f.includes('{n}'))) problems.push(`${L}: «${k}» lost its {n}`);
    if (forms(v).some((f) => !String(f).trim())) problems.push(`${L}: «${k}» is empty`);
    S[L][k] = v;
  }
  for (const k of Object.keys(SS[L] || {})) if (!(k in SS.en)) problems.push(`${L}: «${k}» is not an English key`);
  // CubePix's words: the CubePix site's own (the snapshot) → our supplement for a language it does not speak yet → a problem
  const snap = CP.S[L], sup = I18N[L].cubepix || {};
  if (snap && (sup.S || sup.pics)) notes.push(`${L}: the CubePix site speaks it now — its supplement (src/i18n/${L}.json → cubepix) is no longer used; delete it`);
  for (const [k, en] of Object.entries(CP.S.en)) {
    const v = snap?.[k] ?? sup.S?.[k];
    if (v == null) { problems.push(`${L}: CubePix «${k}» is neither on the CubePix site nor in the supplement (src/i18n/${L}.json → cubepix.S)`); S[L]['cp:' + k] = en; continue; }
    // the game's words may say a small number as a word (ar «يوم واحد», he «יומיים» — «one day», «two days»): {n} is a must in «other» only
    if ((typeof en === 'object') !== (typeof v === 'object') || (typeof v === 'object' && (v.other == null || !String(v.other).includes('{n}')))) problems.push(`${L}: CubePix «${k}» must be plural forms {one, …, other}, «other» with {n}`);
    if (forms(v).some((f) => !String(f).trim())) problems.push(`${L}: CubePix «${k}» is empty`);
    S[L]['cp:' + k] = v;
  }
  for (const k of Object.keys(sup.S || {})) if (!(k in CP.S.en)) problems.push(`${L}: CubePix supplement «${k}» is not a key of src/cubepix.json`);
  PICS[L] = Object.fromEntries(Object.keys(CP.pics).map((p) => { const v = CP.pics[p][L] ?? sup.pics?.[p];
    if (!v || !v.n) { problems.push(`${L}: the painting «${p}» has no name (src/i18n/${L}.json → cubepix.pics)`); return [p, CP.pics[p].en]; }
    if (p === CP.puzzle && !v.f) problems.push(`${L}: the puzzle «${p}» has no fun fact (cubepix.pics.${p}.f)`);
    return [p, v]; }));
  // the brand page's own words (src/brand-strings.json) → b.…
  for (const [k, en] of Object.entries(BS.en)) {
    const v = BS[L]?.[k];
    if (v == null || !String(v).trim()) { problems.push(`${L}: brand «${k}» is missing (English is shown)`); S[L]['b.' + k] = en; continue; }
    if (marks(v) !== marks(en)) problems.push(`${L}: brand «${k}» lost some code marks, [link](…) or **bold**`);
    S[L]['b.' + k] = v;
  }
  for (const k of Object.keys(BS[L] || {})) if (!(k in BS.en)) problems.push(`${L}: brand «${k}» is not an English key`);
  // the press page's own words (src/i18n/<id>.json → press) → press.…
  const miss = [];
  for (const [k, en] of Object.entries(PS.en)) {
    const v = PS[L]?.[k];
    if (v == null || !String(v).trim()) { miss.push(k); S[L]['press.' + k] = en; continue; }
    if (marks(v) !== marks(en)) problems.push(`${L}: press «${k}» lost some code marks, [link](…) or **bold**`);
    if (en.includes('{n}') && !v.includes('{n}')) problems.push(`${L}: press «${k}» lost its {n}`);
    S[L]['press.' + k] = v;
  }
  for (const k of Object.keys(PS[L] || {})) if (!(k in PS.en)) problems.push(`${L}: press «${k}» is not an English key`);
  PEN[L] = L !== 'en' && miss.length === Object.keys(PS.en).length;
  if (miss.length) PMISS.push(PEN[L] ? L : `${L} (${miss.length} of ${Object.keys(PS.en).length}: ${miss.join(', ')})`);
}
// one line, not a line per word: the press page's words are translated after the page itself (src/i18n/<id>.json → press)
if (PMISS.length) problems.push(`press: the press page's words (src/i18n/<id>.json → press) are missing in ${PMISS.length} languages, English is shown there: ${PMISS.join(', ')}`);
// French typography: a no-break space before : ; ! ? » and after « (the game's own French does the same)
const nb = (s) => s.replace(/ ([:;!?»])/g, ' $1').replace(/« /g, '« ');
for (const [k, v] of Object.entries(S.fr)) if (!k.startsWith('cp:')) S.fr[k] = typeof v === 'string' ? nb(v) : Object.fromEntries(Object.entries(v).map(([f, s]) => [f, nb(s)]));
// a dash never starts a line: it holds on to the word before it (every language)
const dash = (s) => s.replace(/ ([—–]) /g, '\u00a0$1 ');
for (const L of IDS) for (const [k, v] of Object.entries(S[L])) if (!k.startsWith('cp:')) S[L][k] = typeof v === 'string' ? dash(v) : Object.fromEntries(Object.entries(v).map(([f, x]) => [f, dash(x)]));
for (const L of IDS) if (!NAMES[L]) problems.push(`${L}: no language names (src/langnames.json)`);
if (notes.length) console.log('· ' + notes.join('\n· '));
if (problems.length) { console.warn('⚠ ' + problems.join('\n⚠ ')); if (process.argv.includes('--strict')) process.exit(1); }

// ── the pieces ──
// the Lewydo mark: the games' own pictures (brand/kit, WebP copies for the web) in the brand kit's composition — never redrawn
// (W — the WebP copies the pages show; P — the @3x PNG originals, for the kit pictures npm run kit makes)
const art = (fmt) => {
  const K = `/brand/kit/${fmt}/`, x = '.' + fmt;
  const aura = `<img class="lw-aura" src="${K}brand_back${x}" alt="" width="208" height="208">`;      // the splash's two waves of light
  const logo = (id, waves) => `<span class="lw-logo"${id ? ` id="${id}"` : ''}>${waves ? aura + aura : ''}<img class="lw-back" src="${K}brand_back${x}" alt="" width="208" height="208">` +
    `<img class="lw-front" src="${K}brand_front${x}" alt="" width="140" height="140"></span>`;
  const name = `<img class="lw-name" src="${K}lewydo${x}" alt="" width="208" height="74">`;
  const lockup = (id, cls) => `<span class="lw-lockup${cls ? ' ' + cls : ''}"${id ? ` id="${id}"` : ''} role="img" aria-label="Lewydo — Love What You Do">${logo('', /lw-splash/.test(cls || ''))}${name}` +
    `<img class="lw-slogan" src="${K}slogan${x}" alt="" width="208" height="19"><img class="lw-line" src="${K}brand_line${x}" alt="" width="146" height="1"></span>`;
  return { logo, lockup, sig: (id) => `<span class="lw-sig">${logo(id)}${name}</span>` };
};
const W = art('webp'), P = art('png');
const logo = W.logo, mark = W.logo(), lockup = W.lockup(), sig = W.sig();
const go = '<svg class="lw-go" viewBox="0 0 5 8" aria-hidden="true"><path d="M1 1l3 3-3 3" fill="none" stroke="#9DF5C2" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const brandCss = read('brand/kit/code/web/lewydo-brand.css');
// languages, the same on both pages: the boot script (<head>), the picker and the words (src/lang.js), the CSS (src/lang.css)
const langCss = read('src/lang.css'), langFonts = langCss.slice(langCss.indexOf("/* the scripts' own fonts"));
const langBoot = (base, v) => '<script>' + read('src/lang-boot.js').replace(/^\/\/.*\n/gm, '').replace('__BOOT__', () => JSON.stringify({ ids: IDS, rtl: RTL, base, v })) + '</script>';
const langJs = read('src/lang.js');
const gpIcon = '<svg class="gp" viewBox="0 0 24 24" aria-hidden="true"><path fill="#00D7FE" d="M3.6 1.8 13.6 12 3.6 22.2c-.4-.2-.6-.6-.6-1.1V2.9c0-.5.2-.9.6-1.1z"/>' +
  '<path fill="#FFCE00" d="m17 8.6 3.3 1.9c.9.5.9 1.8 0 2.4L17 15.4 13.6 12z"/><path fill="#FF3A44" d="M17 15.4 5 22.3c-.5.3-1 .2-1.4 0L13.6 12z"/><path fill="#00F076" d="M3.6 1.8c.4-.2.9-.3 1.4 0l12 6.8L13.6 12z"/></svg>';
// the store buttons (owner 10.11.2026: «quality buttons that tell at a glance which is the App Store and which is Google Play»; the studio rule
// docs/ux/store-badges.md): the stores' OFFICIAL marks — Google Play's four-colour triangle (the same as on the Orbit Dash site) and Apple's apple, white
// (Apple's guidelines link to the App Store only by its badge; the Apple logo inside the badge is allowed). No made-up icons. The CubePix world keeps gpIcon.
const gpMark = '<svg class="gp" viewBox="0 0 28 30" aria-hidden="true"><path fill="#00d7fe" d="M1.2.6C.9.9.7 1.4.7 2v26c0 .6.2 1.1.5 1.4l.1.1L15.9 15v-.3L1.3.5z"/>' +
  '<path fill="#ffce00" d="M20.8 19.9 15.9 15v-.3l4.9-4.9.1.1 5.8 3.3c1.7.9 1.7 2.5 0 3.4l-5.8 3.3z"/><path fill="#ff3a44" d="M20.9 19.8 15.9 14.8 1.2 29.5c.5.6 1.4.6 2.4.1l17.3-9.8"/>' +
  '<path fill="#00f076" d="M20.9 9.9 3.6.1C2.6-.5 1.7-.4 1.2.2l14.7 14.6z"/></svg>';
const asIcon = '<svg class="gp apple" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014' +
  '-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325' +
  ' 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83' +
  '-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>';
// a store button's inside: the mark, then two lines — the small one translated (gp.get / as.top), the store's name never; the space keeps the words apart for readers
const gpIn = `${gpMark}<span class="sb"><small data-t="gp.get"></small> <b>Google Play</b></span>`;
const asIn = `${asIcon}<span class="sb"><small data-t="as.top"></small> <b>App Store</b></span>`;
const ICONS = {
  insta: 'M12 2.2c3.2 0 3.6 0 4.9.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.7.1 4.9s0 3.6-.1 4.9c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.3.1-1.7.1-4.9.1s-3.6 0-4.9-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.9c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 1.8c-3.1 0-3.5 0-4.8.1-1.1.1-1.5.2-1.8.3-.5.2-.8.4-1.1.7-.3.3-.5.6-.7 1.1-.1.3-.3.7-.3 1.8-.1 1.3-.1 1.7-.1 4.8s0 3.5.1 4.8c.1 1.1.2 1.5.3 1.8.2.5.4.8.7 1.1.3.3.6.5 1.1.7.3.1.7.3 1.8.3 1.3.1 1.7.1 4.8.1s3.5 0 4.8-.1c1.1-.1 1.5-.2 1.8-.3.5-.2.8-.4 1.1-.7.3-.3.5-.6.7-1.1.1-.3.3-.7.3-1.8.1-1.3.1-1.7.1-4.8s0-3.5-.1-4.8c-.1-1.1-.2-1.5-.3-1.8-.2-.5-.4-.8-.7-1.1-.3-.3-.6-.5-1.1-.7-.3-.1-.7-.3-1.8-.3-1.3-.1-1.7-.1-4.8-.1zm0 3.1a4.9 4.9 0 1 1 0 9.8 4.9 4.9 0 0 1 0-9.8zm0 1.8a3.1 3.1 0 1 0 0 6.2 3.1 3.1 0 0 0 0-6.2zm5.1-2.9a1.1 1.1 0 1 1 0 2.3 1.1 1.1 0 0 1 0-2.3z',
  tg: 'M21.9 4.6c.3-1.2-.7-1.8-1.6-1.4L2.8 10.1c-1.1.4-1.1 1.1-.2 1.4l4.5 1.4 10.4-6.6c.5-.3.9-.1.6.2l-8.4 7.6-.3 4.6c.5 0 .7-.2 1-.5l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.8l3-14.1z',
  link: 'M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z',   // a link page (the first streamer's, in the story)
  heart: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',   // «♥ Support» (docs/process/donations.md)
  more: 'M5 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm7 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm7 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',   // «•••» in the header (src/more.css)
  press: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm4 18H6V4h7v5h5v11zM8 12h8v2H8v-2zm0 4h8v2H8v-2z',   // «Press kit» (/press/)
  dl: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',   // a download (/press/)
  patreon: 'M15.39 2.3a6.6 6.6 0 1 0 0 13.2 6.6 6.6 0 0 0 0-13.2zM2.6 21.7h3.6V2.3H2.6z',   // the Patreon mark — its button in the «Support» block
  copy: 'M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z',   // «Copy» of the crypto address
  mail: 'M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z',
  twitch: 'M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0 1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143-3.428 3.428h-3.43l-3 3v-3H6.857V1.714h13.714z',   // the Twitch glitch (Simple Icons, CC0) — the story's first-Twitch entry
  tiktok: 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z',
  youtube: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z',
  discord: 'M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z',
  x: 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z',
  facebook: 'M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z',
};
// Lewydo's own pages (owner 03.10.2026: «the brand's networks»; Discord — 09.10.2026; YouTube is Vlad's channel @veldan1202, where he posts about Lewydo's games)
const SOCIAL = [['tiktok', 'TikTok', 'https://www.tiktok.com/@lewydo_game'], ['insta', 'Instagram', 'https://www.instagram.com/lewydo_game/'],
  ['youtube', 'YouTube', 'https://www.youtube.com/channel/UCn2SbibS30OyiUPHBFhvFpw'], ['facebook', 'Facebook', 'https://www.facebook.com/profile.php?id=61594969776517'],
  ['discord', 'Discord', 'https://discord.gg/Krkk8bAqDF'],   // the studio's server, «general» — one permanent invite for every site (owner 06.11.2026)
  ['x', 'X', 'https://x.com/lewydo_game']];   // the studio's X (owner 14.10.2026)
// ct — the «Contact» section's row: its Discord is counted (data-ct, src/stats.js — owner 17.11.2026: «how many tapped, on which site, from which countries»)
const social = (cls, ct) => SOCIAL.map(([i, n, u]) => `<a class="${cls}" href="${u}" target="_blank" rel="noopener" aria-label="Lewydo — ${n}"${ct && i === 'discord' ? ' data-ct="discord"' : ''}>${ico(i)}<span>${n}</span></a>`).join('');
const ico = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
// the heart as Vlad's Kotlin (src/heart.kt), lightly coloured
const escT = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const hl = (line) => line.replace(/(\/\/.*$)|("[^"]*")|\b(package|object|const|val|fun|return)\b|(\b0x[0-9A-F]+\b|\b\d+(?:\.\d+)?f?\b)|\b([a-zA-Z_]\w*)(?=\()|([^/"\w]+|\w+|.)/g,
  (m, com, str, kw, num, fn) => (com ? `<span class="c">${escT(com)}</span>` : str ? `<span class="s">${escT(str)}</span>` : kw ? `<span class="k">${kw}</span>`
    : num ? `<span class="n">${num}</span>` : fn ? `<span class="f">${fn}</span>` : escT(m)));
const kt = read('src/heart.kt').trimEnd().split('\n'), code = [...kt, '', ...kt].map(hl).join('\n');   // twice, so it fills the whole heart
const card = (g) => `<article class="gcard${g.wide ? ' wide' : ''} rv" id="game-${g.id}" style="--c:${g.color}">` +
  `<div class="ban"${g.bg ? ` style="background-color:${g.bg}"` : ''}><img src="${g.banner}" alt="" width="800" height="391" loading="lazy" decoding="async"${g.fit ? ` style="object-fit:${g.fit}"` : ''}></div>` +
  `<img class="ico" src="${g.icon}" alt="" width="64" height="64" loading="lazy" decoding="async">` +
  `<div class="body"><span class="genre" data-t="game.${g.id}.genre"></span><h3>${esc(g.name)}</h3><p data-t="game.${g.id}.d"></p>` +
  `<div class="gb"><a class="btn btn-sm" href="${g.play}" rel="noopener">${gpIcon}<span>Google Play</span></a>${g.appStore ? `<a class="btn btn-sm" href="${g.appStore}" rel="noopener">${asIcon}<span>App Store</span></a>` : ''}</div></div><i class="shine"></i></article>`;
const ogGames = [G.cubepix.icon, G.orbitdash.icon, G.cubepix3d.icon, ...G.more.map((g) => g.icon)].map((s) => `<img src="${s}" alt="" width="74" height="74">`).join('');

const SB = G.more.find((g) => g.id === 'spaceball');   // Space Ball's store links — its card and its entry in the story
const counts = { people: 2, games: 3 + G.more.length, langs: IDS.length, pics: CP.counts.pics, floors: CP.counts.floors, cpLangs: CP.counts.langs };
const SMAIN = Object.fromEntries(IDS.map((L) => [L, Object.fromEntries(Object.entries(S[L]).filter(([k]) => !k.startsWith('b.') && !k.startsWith('press.')))]));   // the brand and press pages' words stay on their pages
const enPics = Object.fromEntries(Object.keys(CP.pics).map((p) => [p, CP.pics[p].en]));
// Orbit Dash's cards (src/orbitdash.json → events) that can show at all: a window switched off (on: false) builds nothing
const ODEV = Object.fromEntries(Object.entries(OD.events || {}).filter(([, e]) => e && e.on !== false));
const DATA = { langs: LANGS, base: '/lang/', S: { en: SMAIN.en }, stop: STOP, cpLangs: Object.keys(CP.S), counts,
  cp: { hero: CP.hero, puzzle: CP.puzzle, art: CP.art, pics: enPics, events: CP.events || {} }, od: ODLV, odEvents: ODEV, since: G.since };
// the live «time since» timers (src/index.html, «since»): the studio, Orbit Dash, CubePix — their start days live in src/games.json → since
// (where each one comes from — _since); a real calendar day each, and every page element [data-since] names one of them
for (const id of ['studio', 'orbitdash', 'cubepix', 'cubepix3d']) { const v = (G.since || {})[id], m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''), d = m && new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
  if (!d || d.getUTCDate() !== +m[3] || d.getUTCMonth() !== m[2] - 1) { console.error(`✗ src/games.json → since.${id}: «${v}» is not a yyyy-mm-dd day`); process.exit(1); } }
for (const id of read('src/index.html').match(/data-since="\w+"/g) || []) if (!(id.slice(12, -1) in G.since)) { console.error(`✗ src/index.html: ${id} — no such date in src/games.json → since`); process.exit(1); }
// a CubePix holiday (its site's own dates and words, src/cubepix.json → events): a card in the CubePix world, shown by the page only
// while the holiday is on (the visitor's clock, like the game) → the holiday on the CubePix site; its picture — assets/games/cubepix-<event>.webp
// an Orbit Dash holiday (src/orbitdash.json → events; none now — Halloween 2026 was removed on 1.12.2026; words — od.ev_<event>,
// od.evText_<event>, od.evLeft): a card in the Orbit Dash world, shown only while the holiday is on (the visitor's clock, like the game)
// → the whole game in the browser, where the holiday already is; its picture — assets/games/orbitdash-<event>.webp (the game's Play event art)
// An update card (kind: "update", owner 22.11.2026 — Orbit Dash 4.0.0, update4; 27.11.2026 — 5.0.0, update5 …): the same window {from, to}, no «days left»; the game's
// update art — assets/games/orbitdash-<event>.webp (480 × 270; -1280.webp for sharp screens) and, if there, its Lottie animation
// assets/games/orbitdash-<event>.json (played by lottie-web from this site, assets/vendor/, only on screen; less motion — the picture);
// → the game's site (game.site), and «youtube»: "<11-character video id>" adds a «Watch on YouTube» link (od.yt) — one line of data.
// A window switched off (on: false — the game's site ended its holiday) builds no card at all.
for (const [ev, e] of Object.entries(ODEV)) {
  if (e.youtube != null && !/^[\w-]{11}$/.test(e.youtube)) problems.push(`src/orbitdash.json → events.${ev}.youtube: «${e.youtube}» is not a YouTube video id`);
  for (const k of ['od.ev_' + ev, 'od.evText_' + ev, ...(e.kind === 'update' ? ['game.site', 'od.yt'] : ['od.evLeft'])])
    if (!(k in SS.en)) problems.push(`en: the Orbit Dash ${e.kind === 'update' ? 'update' : 'holiday'} «${ev}» needs the words «${k}» (src/i18n/*.json → site)`);
}
// [WINTER] the season's window (src/games.json → winter): two real days, from ≤ to — or no season at all
if (G.winter) { const ok = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''), d = m && new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); return !!d && d.getUTCDate() === +m[3]; };
  if (!ok(G.winter.from) || !ok(G.winter.to) || G.winter.from > G.winter.to) problems.push(`src/games.json → winter: «${G.winter.from}…${G.winter.to}» is not a window of two days`); }
// every link to a game carries its mark (docs/process/install-source.md) and the page's language: each game is its own origin
// (orbitdash.lewydo.com, cubepix.lewydo.com), so the visitor's choice here (localStorage lewydo:lang) is not theirs to read — the link says it.
// Written here as English (the page before its script runs); src/lang.js sets the visitor's language on every [data-lang-link="od|cp"].
// Only hrefs: `site` also builds picture addresses. The privacy pages: the language, no mark
const gameLink = (path, mark) => path + '?' + [mark, 'lang=en'].filter(Boolean).join('&').replace(/&/g, '&amp;');
const odLink = (path) => gameLink(path, G.orbitdash.mark), cpLink = (path) => gameLink(path, G.cubepix.mark), c3Link = (path) => gameLink(path, G.cubepix3d.mark);
const odUpdate = (ev, e) => { const pic = `assets/games/orbitdash-${ev}`, has = (f) => existsSync(new URL(f, ROOT));
  return `<div class="od-ev od-up" data-ev="${ev}" hidden><figure class="od-up-fig">` +
    (has(pic + '.webp') ? `<img src="/${pic}.webp"${has(pic + '-1280.webp') ? ` srcset="/${pic}.webp 480w, /${pic}-1280.webp 1280w" sizes="(max-width:600px) 100vw, 560px"` : ''} alt="" width="480" height="270" loading="lazy" decoding="async">` : '') +
    (has(pic + '.json') ? `<span class="od-up-lot" data-lottie="/${pic}.json" aria-hidden="true"></span>` : '') +
    `</figure><span class="od-ev-tx"><b data-t="od.ev_${ev}"></b><span data-t="od.evText_${ev}"></span><span class="od-up-go">` +
    `<a href="${odLink(G.orbitdash.site)}" data-lang-link="od"><span data-t="game.site"></span> →</a>` +
    (e.youtube ? (has(pic + '-yt.webp')
      // 6.0 (owner 13.12.2026): the YouTube link carries the video's own cover (this site's copy, assets/games/orbitdash-<event>-yt.webp, 320 × 180) —
      // still only a link: no player, nothing from YouTube is fetched on this page
      ? `<a class="od-up-yt" href="https://www.youtube.com/watch?v=${e.youtube}" rel="noopener"><span class="od-up-yt-pic"><img src="/${pic}-yt.webp" alt="" width="320" height="180" loading="lazy" decoding="async"><i aria-hidden="true"></i></span><span data-t="od.yt"></span> →</a>`
      : `<a href="https://www.youtube.com/watch?v=${e.youtube}" rel="noopener"><span aria-hidden="true">▶</span> <span data-t="od.yt"></span></a>`) : '') +
    `</span></span></div>`; };
const odEvents = Object.entries(ODEV).map(([ev, e]) => { if (e.kind === 'update') return odUpdate(ev, e); const pic = `assets/games/orbitdash-${ev}.webp`;
  return `<a class="od-ev" href="${odLink(G.orbitdash.demo)}" data-lang-link="od" data-ev="${ev}" hidden>` +
    (existsSync(new URL(pic, ROOT)) ? `<img src="/${pic}" alt="" width="480" height="270" loading="lazy" decoding="async">` : '') +
    `<span class="od-ev-tx"><b data-t="od.ev_${ev}"></b><span data-t="od.evText_${ev}"></span>` +
    `<em><span class="od-ev-left"></span> · <span data-t="od.browser"></span> →</em></span></a>`; }).join('\n');
// a CubePix update (src/cubepix.json → events.<id>, kind "update", from the CubePix site's update section): the card of an Orbit Dash update
// (od-up) in CubePix's colours — the store event's picture assets/games/cubepix-<id>.webp (+ -1280) and its Lottie (.json), the CubePix site's
// words (cp:ev_<id>, cp:evText_<id>), → its update section, and the YouTube Short when there is one; shown by the page from / to, no «days left»
const cpUpdate = (ev, e) => { const pic = `assets/games/cubepix-${ev}`, has = (f) => existsSync(new URL(f, ROOT));
  if (e.youtube != null && !/^[\w-]{11}$/.test(e.youtube)) problems.push(`src/cubepix.json → events.${ev}.youtube: «${e.youtube}» is not a YouTube video id`);
  return `<div class="od-ev od-up cp-up" data-cp-ev="${ev}" hidden><figure class="od-up-fig">` +
    (has(pic + '.webp') ? `<img src="/${pic}.webp"${has(pic + '-1280.webp') ? ` srcset="/${pic}.webp 480w, /${pic}-1280.webp 1280w" sizes="(max-width:600px) 100vw, 560px"` : ''} alt="" width="480" height="270" loading="lazy" decoding="async">` : '') +
    (has(pic + '.json') ? `<span class="od-up-lot" data-lottie="/${pic}.json" aria-hidden="true"></span>` : '') +
    `</figure><span class="od-ev-tx"><b><span lang="en">CubePix ${e.ver || ''}</span> · <span data-t="cp:ev_${ev}"></span></b><span data-t="cp:evText_${ev}"></span><span class="od-up-go">` +
    `<a href="${cpLink(G.cubepix.site)}#update" data-lang-link="cp"><span data-t="game.site"></span> →</a>` +
    (e.youtube ? `<a class="od-up-yt" href="https://www.youtube.com/watch?v=${e.youtube}" rel="noopener">` + (has('assets/games/cubepix-video.webp') ? `<span class="od-up-yt-pic" aria-hidden="true"><img src="/assets/games/cubepix-video.webp" alt="" width="640" height="360" loading="lazy" decoding="async"><i></i></span>` : `<span aria-hidden="true">▶</span> `) + `<span data-t="od.yt"></span></a>` : '') +
    `</span></span></div>`; };
const cpEvents = Object.keys(CP.events || {}).sort((a, b) => (CP.events[b].kind === 'update') - (CP.events[a].kind === 'update')).map((ev) => { if (CP.events[ev].kind === 'update') return cpUpdate(ev, CP.events[ev]); const pic = `assets/games/cubepix-${ev}.webp`;
  return `<a class="cp-ev" href="${cpLink(G.cubepix.site)}#event" data-lang-link="cp" data-ev="${ev}" hidden>` +
    (existsSync(new URL(pic, ROOT)) ? `<img src="/${pic}" alt="" width="480" height="270" loading="lazy" decoding="async">` : '') +
    `<span class="cp-ev-tx"><b data-t="cp:ev_${ev}"></b><span data-t="cp:evText_${ev}"></span>` +
    (CP.S.en && CP.S.en['evDress_' + ev] ? `<span class="cp-ev-dress" data-t="cp:evDress_${ev}"></span>` : '') + `<em><span class="cp-ev-left"></span> →</em></span></a>`; }).join('\n');
// one words file per language and page — the page fetches the visitor's (English rides in the page itself)
const langFiles = (dir, make) => { mkdirSync(new URL(dir, ROOT), { recursive: true });
  for (const f of readdirSync(new URL(dir, ROOT))) if (!IDS.includes(f.replace(/\.json$/, ''))) rmSync(new URL(dir + f, ROOT));
  // returns the files' version (?v= on every fetch): Pages keeps a words file for 10 minutes, so a new entry would show in English
  // to whoever had the old file (10.11.2026, the «online» story card on ?lang=uk) — a new version is a new URL
  const h = createHash('sha1'); for (const L of IDS) { const j = JSON.stringify(make(L)); h.update(j); writeFileSync(new URL(`${dir}${L}.json`, ROOT), j); }
  return h.digest('hex').slice(0, 10); };
DATA.v = langFiles('lang/', (L) => ({ S: SMAIN[L], pics: PICS[L], names: NAMES[L] }));
const ld = { '@context': 'https://schema.org', '@type': 'Organization', name: 'Lewydo', slogan: 'Love What You Do', url: SITE, logo: SITE + 'assets/icon-512.png', email: MAIL,
  founder: [{ '@type': 'Person', name: 'Vlad' }, { '@type': 'Person', name: 'Liliia' }], foundingLocation: 'Poltava region, Ukraine',
  sameAs: [G.devPage, ...SOCIAL.map(([, , u]) => u)] };

// the record from our games (CubePix's pixel vinyl, with the Lewydo green on its label) — the site's music button (src/music.html)
const VINYL = (() => { const pal = { d: '#151833', g: '#2b3061', s: '#525a9c', l: '#3DDC84', h: '#070816' }; let r = '';
  for (let y = 0; y < 16; y++) { let row = ''; for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5);
      row += d > 7.7 ? '.' : d < 1.2 ? 'h' : d < 3.4 ? 'l' : (Math.abs(d - 5.1) < .42 || Math.abs(d - 6.7) < .36) ? 'g' : (x < y + 1 && x + y < 12 && d > 4.2) ? 's' : 'd'; }
    for (let x = 0; x < 16;) { const c = row[x]; let x2 = x + 1; while (x2 < 16 && row[x2] === c) x2++; if (c !== '.') r += `<rect x="${x}" y="${y}" width="${x2 - x}" height="1" fill="${pal[c]}"/>`; x = x2; } }
  return `<svg class="vinyl" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`; })();
const fill = (html) => {
  html = html
    // our anonymous visit counter (owner 12.11.2026, src/stats.js): one beacon to stats.lewydo.com per page — {{stats:<page kind>}}
    .replace(/\{\{stats:(home|privacy|press|other)\}\}/g, (m, p) => '<script>' + read('src/stats.js').replace(/\{\{page\}\}/g, p) + '</script>')
    .replace('{{music}}', () => read('src/music.html'))
    // the paper plane to the contacts (owner 17.11.2026, src/plane.html): the main page glides to its #contact, the others link to /#contact
    .replace(/\{\{plane:(here|home)\}\}/g, (m, w) => read('src/plane.html').replace('{{planeHref}}', w === 'here' ? 'href="#contact"' : 'href="/#contact" data-lang-link')).replace('{{moreCss}}', () => read('src/more.css')).replace('{{moreJs}}', () => read('src/more.js')).replace(/\{\{vinyl\}\}/g, () => VINYL)
    .replace(/\{\{brandCss\}\}/g, () => brandCss).replace(/\{\{lockup\}\}/g, lockup).replace(/\{\{mark\}\}/g, mark).replace(/\{\{mark:(\w+)\}\}/g, (m, id) => logo(id))
    .replace(/\{\{lockup:(\w+)\}\}/g, (m, id) => W.lockup(id)).replace(/\{\{splash:(\w+)\}\}/g, (m, id) => W.lockup(id, 'lw-splash'))
    .replace(/\{\{png:lockup\}\}/g, () => P.lockup()).replace(/\{\{png:sig\}\}/g, () => P.sig()).replace(/\{\{sig:(\w+)\}\}/g, (m, id) => W.sig(id))
    .replace(/<!--cp-as-->([\s\S]*?)<!--\/cp-as-->/g, (m, b) => (G.cubepix.appStore ? b : ''))   // CubePix's App Store badge only once it is there
    .replace(/\{\{sig\}\}/g, sig).replace(/\{\{go\}\}/g, go).replace(/\{\{gpIcon\}\}/g, gpIcon).replace(/\{\{asIcon\}\}/g, asIcon).replace(/\{\{gpIn\}\}/g, gpIn).replace(/\{\{asIn\}\}/g, asIn).replace(/\{\{ico:(\w+)\}\}/g, (m, n) => ico(n))
    .replace(/\{\{jar\}\}/g, JAR).replace(/\{\{patreon\}\}/g, PATREON).replace(/\{\{usdt\}\}/g, USDT).replace(/\{\{usdtQr\}\}/g, '/' + USDT_QR)
    .replace(/\{\{social:(\w+)(:ct)?\}\}/g, (m, cls, ct) => social(cls, !!ct)).replace('{{code}}', () => code).replace('{{games}}', () => G.more.map(card).join('\n')).replace('{{ogGames}}', () => ogGames).replace('{{cp.logo}}', () => CP.logo).replace('{{cp.events}}', () => cpEvents).replace('{{od.events}}', () => odEvents)
    // the trail chips: names as the game writes them (never translated); a Cyrillic one (ЛАСТІВКА, 6.0) says its own language
    .replace('{{od.trails}}', () => G.orbitdash.trails.map(([n, r]) => `<li class="${r}"${/[\u0400-\u04ff]/.test(n) ? ' lang="uk"' : ''}>${n}</li>`).join(''))
    // the DAILY month (6.0): 31 days — the claimed ones lit, ORB days in their colours (SILVER and GOLD every week, DIAMOND on the last day), today ringed
    .replace('{{od.calendar}}', () => '<span class="od-cal">' + Array.from({ length: 31 }, (_, i) => { const d = i + 1;
      const c = d === 31 ? 'd' : d % 7 === 0 ? 'g' : d % 7 === 3 ? 's' : d < 13 ? 'y' : ''; return `<i${c || d === 13 ? ` class="${[c, d === 13 ? 't' : ''].filter(Boolean).join(' ')}"` : ''}></i>`; }).join('') + '</span>')
    .replace('{{od.trailsAria}}', () => esc(G.orbitdash.trails.map(([n]) => n).join(', ')))
    .replace(/\{\{(url|sb\.play|sb\.appstore|host|mail|year|devPage|cp\.site|cp\.demo|cp\.privacy|cp\.icon|cp\.play|cp\.appstore|cp\.version|od\.site|od\.web|od\.embed|od\.poster|od\.play|od\.appstore|od\.privacy|od\.icon|od\.version|c3\.site|c3\.privacy|c3\.icon|c3\.youtube)\}\}/g, (m, k) => ({
      url: SITE, host: HOST, mail: MAIL, year: YEAR, devPage: G.devPage, 'cp.site': cpLink(G.cubepix.site), 'cp.demo': cpLink(G.cubepix.demo), 'cp.privacy': gameLink(G.cubepix.privacy), 'cp.icon': G.cubepix.icon, 'cp.play': G.cubepix.play, 'cp.appstore': G.cubepix.appStore || '', 'cp.version': G.cubepix.version,
      'od.site': odLink(G.orbitdash.site), 'od.web': odLink(G.orbitdash.demo), 'od.embed': G.orbitdash.embed, 'od.poster': G.orbitdash.poster,
      'c3.site': c3Link(G.cubepix3d.site), 'c3.privacy': G.cubepix3d.privacy, 'c3.icon': G.cubepix3d.icon, 'c3.youtube': G.cubepix3d.youtube,
      'sb.play': SB.play, 'sb.appstore': SB.appStore, 'od.play': G.orbitdash.play, 'od.appstore': G.orbitdash.appStore, 'od.privacy': gameLink(G.orbitdash.privacy), 'od.icon': G.orbitdash.icon, 'od.version': G.orbitdash.version }[k]))
    .replace(/\{\{langCss\}\}/g, () => langCss).replace('{{langFonts}}', () => langFonts).replace('{{langJs}}', () => langJs)
    .replace('{{hreflang}}', () => [...IDS.map((L) => `<link rel="alternate" hreflang="${L}" href="${SITE}?lang=${L}">`), `<link rel="alternate" hreflang="x-default" href="${SITE}">`].join('\n'))
    .replace('{{ldjson}}', () => JSON.stringify(ld).replace(/</g, '\\u003c'))
    .replace('{{DATA}}', () => JSON.stringify(DATA).replace(/</g, '\\u003c'));
  const PR = new Intl.PluralRules('en');
  const tx = (k, n) => { let v = S.en[k]; if (v && typeof v === 'object') v = v[PR.select(n ?? 0)] ?? v.other; if (v == null) throw new Error('no string ' + k); return v; };
  const fmt = (v, n) => esc(String(v).replace(/\{n\}/g, n ?? '')).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => `<a href="${u}"${/^https?:/.test(u) ? ' rel="noopener"' : ''}>${t}</a>`);
  html = html.replace(/(<(\w+)[^>]*\sdata-t="([^"]+)"[^>]*>)(<\/\2>)/g, (m, open, tag, k, close) => {
    const nv = (open.match(/\sdata-n="(\w+)"/) || [])[1]; return open + fmt(tx(k, nv ? counts[nv] : undefined), nv ? counts[nv] : undefined) + close; });
  html = html.replace(/\sdata-ta="([\w-]+):([^"]+)"/g, (m, attr, k) => ` ${attr}="${fmt(tx(k))}"${m}`);
  const left = html.match(/\{\{[^}]*\}\}/); if (left) throw new Error('unfilled ' + left[0]);
  return html;
};
const out = (p, s) => writeFileSync(new URL(p, ROOT), s);
out('index.html', fill(read('src/index.html').replace('{{langBoot}}', () => langBoot('/lang/', DATA.v))
  // [WINTER] the winter season on the main page (owner 13.12.2026): its window (src/games.json → winter, both days inclusive) for the <head>
  // switch, the look (src/winter.css) and the decor (src/winter.js). The /brand/ and /press/ pages are the standard — never dressed up
  .replace('{{winter.season}}', () => JSON.stringify(G.winter || null))
  .replace('{{winterCss}}', () => read('src/winter.css')).replace('{{cpLookCss}}', () => read('src/cubepix-look.css')).replace('{{winterJs}}', () => read('src/winter.js'))));
// the privacy page (English, like the games' policies): what lewydo.com itself does — only the visit counter
out('privacy.html', fill(read('src/privacy.html')));
const NF = Object.fromEntries(IDS.map((L) => [L, Object.fromEntries(['nf.title', 'nf.text', 'nf.home', 'contact.mail'].map((k) => [k, S[L][k]]))]));
out('404.html', fill(read('src/404.html').replace('{{lockup404}}', lockup).replace('{{DATA404}}', JSON.stringify({ S: NF, rtl: RTL }).replace(/</g, '\\u003c'))));
// the brand page (/brand/, English): the standard with the kit itself — brand.json and the zip are made from brand/kit/ (tools/brand.mjs)
const BJ = JSON.stringify(brandJson({ SITE, YEAR, G, S, IDS, MAIL }), null, 1) + '\n', ZIP = zip(kitFiles(BJ)), bcode = codeParts();
out('brand/brand.json', BJ); out('brand/lewydo-brand-kit.zip', ZIP);
const BKEYS = ['skip', 'lang.title', 'lang.search', 'lang.none', 'lang.stop', 'say.btn', 'say.spell', 'say.aria', 'music.fav', 'music.label', 'music.close', 'music.hint', 'music.thanks', 'nav.label', 'foot.press', 'contact.mail', ...Object.keys(BS.en).map((k) => 'b.' + k)];
const bWords = (L) => Object.fromEntries(BKEYS.map((k) => [k, S[L][k]]));
// About us in every language rides in the page (its own language picker shows any of them): the games' own words
const BDATA = { langs: LANGS, base: '/brand/lang/', S: { en: bWords('en') }, stop: STOP,
  about: Object.fromEntries(IDS.map((L) => [L, { title: S[L]['cp:aboutTitle'], text: S[L]['cp:about'], thanks: S[L]['cp:thanks'], site: S[L]['cp:site'], games: S[L]['cp:games'] }])) };
BDATA.v = langFiles('brand/lang/', (L) => ({ S: bWords(L), names: NAMES[L] }));
out('brand/index.html', fill(read('src/brand.html').replace('{{langBoot}}', () => langBoot('/brand/lang/', BDATA.v))
  .replace('{{langOptions}}', () => LANGS.map((L) => `<option value="${L.id}"${L.id === 'en' ? ' selected' : ''}>${esc(L.name)}</option>`).join(''))
  .replace('{{beatGraph}}', () => beatGraph()).replace('{{codeTabs}}', () => bcode.tabs).replace('{{codePanes}}', () => bcode.panes)
  .replace('{{dlCards}}', () => dlCards({ W })).replace(/\{\{zipMb\}\}/g, () => (ZIP.length / 1048576).toFixed(1))
  .replace('{{DATA}}', () => JSON.stringify(BDATA).replace(/</g, '\\u003c'))
  .replace('{{hreflangBrand}}', () => [...IDS.map((L) => `<link rel="alternate" hreflang="${L}" href="${SITE}brand/?lang=${L}">`), `<link rel="alternate" hreflang="x-default" href="${SITE}brand/">`].join('\n'))));
// ── the press page (/press/; owner 17.11.2026, the studio rule docs/process/press-kit.md, like orbitdash.lewydo.com/press/) ──
// Every language of the site (owner 17.11.2026: «the press page has to be in every language too»), like the brand page: English rides in the
// page (search engines), every other language is /press/lang/<id>.json. The page's own words — src/i18n/<id>.json → press (press.…); the rest is
// what the site already says in every language — About us (cp:about), the story (story.*), the games (od.tag / od.lead, CubePix's tagline / lead),
// the store buttons (gp.get, as.top), «Copy» (support.copy). A language without press words shows them in English (its <main lang="en">).
// The fact sheet in the zip (fact-sheet.txt) stays English — for the press — and is made from the same English words.
// The previews are press/thumb/<id>.webp (tools/webp.py <png> press/thumb/<id>.webp <width> 90); the full files are the kit's own
// (/brand/kit/png/…), and the zip (fact-sheet.txt + logo/) is made here, deterministic like the brand kit's.
const PRESS_ZIP = 'lewydo-press-kit.zip';
const pressFail = (m) => { console.error('✗ press: ' + m); process.exit(1); };
const PE = PS.en, ABOUT_EN = S.en['cp:about'], WHO = 'a two-person indie game studio from Ukraine';
if (!ABOUT_EN.includes(WHO) || !/Vlad codes, Lilya designs/.test(ABOUT_EN)) pressFail(`About us no longer says «${WHO}» / «Vlad codes, Lilya designs» — update the fact sheet (src/i18n/*.json → press.fact.whoV, press.fact.teamV)`);
if (PE['fact.whoV'] !== WHO[0].toUpperCase() + WHO.slice(1)) pressFail(`press.fact.whoV (src/i18n/en.json) must say what About us says: «${WHO}»`);
if (PE['fact.basedV'] !== ld.foundingLocation) pressFail(`press.fact.basedV (src/i18n/en.json) must be the JSON-LD's foundingLocation «${ld.foundingLocation}»`);
const plain = (s) => String(s).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\u00a0/g, ' ');
// the first sentence — of any script: . ! ? before a space or the end; 。！？ (Chinese, Japanese), । ॥ (Devanagari, Bengali), ؟ ۔ (Arabic, Urdu),
// ። (Ethiopic), ။ (Burmese) end one wherever they are; Thai has no full stop — then the whole lead
const first = (s) => String(s).match(/^.*?(?:[.!?](?=\s|$)|[。！？।॥؟۔።။])/)?.[0] || s;
const storeUrl = { play: (u) => `https://play.google.com/store/apps/details?id=${new URL(u).searchParams.get('id')}`, as: (u) => { const x = new URL(u); return x.origin + x.pathname; } };
// the games, in the order of the site: their own words (every language), the platforms by where they are, the press kit next to the site
const PGAMES = [
  { id: 'orbitdash', name: 'Orbit Dash', g: G.orbitdash, link: odLink, ll: 'od', color: '#00E5FF', tagK: 'od.tag', leadK: 'od.lead' },
  { id: 'cubepix', name: 'CubePix', g: G.cubepix, link: cpLink, ll: 'cp', color: '#B07CFF', tagK: 'cp:tagline', leadK: 'cp:lead' },
].map((x) => ({ ...x, tag: S.en[x.tagK], line: first(S.en[x.leadK]), plat: [x.g.play && 'Android', x.g.appStore && 'iPhone & iPad', x.g.demo && 'web browser'].filter(Boolean) }));
for (const x of PGAMES) for (const k of ['site', 'play', 'icon']) if (!x.g[k]) pressFail(`${x.name}: no «${k}» in src/games.json`);
// words the page makes from the site's own, per language (not in src/i18n — nothing to translate): the description, each game's first sentence
for (const L of IDS) { S[L]['pk.desc'] = `${S[L]['press.desc']} ${S[L]['cp:about']}`; for (const x of PGAMES) S[L]['pk.line.' + x.id] = first(S[L][x.leadK]); }
// a platform: Android is a name; «iPhone & iPad» and «web browser» are words (press.plat.…)
const PLAT = { 'iPhone & iPad': 'press.plat.ios', 'web browser': 'press.plat.web' };
const platHtml = (list) => list.map((p) => (PLAT[p] ? `<span data-t="${PLAT[p]}"></span>` : `<span translate="no">${esc(p)}</span>`)).join(' · ');
const LANG_ALL = CP.counts.langs === IDS.length;   // the games and the site speak the same languages (Orbit Dash's are src/langs.json)
const PLATS = [...new Set(PGAMES.flatMap((x) => x.plat))];
// the fact sheet: [key (press.fact.<key> — the label), the English value (fact-sheet.txt), the value on the page (every language)]
const FACTS = [
  ['studio', 'Lewydo', '<span translate="no">Lewydo</span>'], ['who', PE['fact.whoV'], '@fact.whoV'], ['founded', S.en['story.brand.when'], '@story.brand.when'],
  ['based', ld.foundingLocation, '@fact.basedV'], ['team', PE['fact.teamV'], '@fact.teamV'],
  ['games', PGAMES.map((x) => x.name).join(', '), PGAMES.map((x) => `<a href="#${x.id}" translate="no">${x.name}</a>`).join(', ')],
  ['platforms', PLATS.join(', ').replace(/^./, (c) => c.toUpperCase()), platHtml(PLATS)],
  ...(LANG_ALL ? [['langs', PE['fact.langsV'].replace(/\{n\}/g, IDS.length), '@fact.langsV']] : []),
  ['slogan', 'Love What You Do', '<span translate="no">Love What You Do</span>'], ['website', HOST, `<a href="/" data-lang-link dir="ltr">${HOST}</a>`],
  ['contact', MAIL, `<span class="pk-mail"><code id="pkMail" translate="no" dir="ltr">${MAIL}</code><button class="btn btn-line btn-sm pk-copy" type="button" data-copy="${MAIL}">${ico('copy')}<span data-t="support.copy"></span></button></span>` +
    '<span class="sr" id="pkCopied" role="status" aria-live="polite"></span>']];
const factHtml = FACTS.map(([k, , h]) => `<dt data-t="press.fact.${k}"></dt>` + (h[0] === '@' ? `<dd data-t="${h.startsWith('@fact.') ? 'press.' : ''}${h.slice(1)}"${k === 'langs' ? ' data-n="langs"' : ''}></dd>`
  : `<dd${k === 'platforms' ? ' class="pk-plats"' : ''}>${h}</dd>`)).join('');
// the story, as the site tells it (only what is already there): its milestones
const MS = ['1', '2', '3', 'brand', 'imc', 'idea', 'od', 'l10n', 'web', 'next', 'iosfirst', 'online'];   // [17.11.2026] + idea: CubePix під час служби в ЗСУ (власник: «так, додай»)
for (const k of MS) for (const f of ['when', 't']) if (!S.en[`story.${k}.${f}`]) pressFail(`the story has no «story.${k}.${f}» (src/i18n/en.json) — update MS`);
const msHtml = MS.map((k) => `<li><time data-t="story.${k}.when"></time><span data-t="story.${k}.t"></span></li>`).join('');
const aboutHtml = '<p class="lead" data-t="cp:about"></p><p data-t="story.brand.d"></p><p data-t="story.3.d"></p>' +
  '<p><b data-t="story.idea.t"></b><br><span data-t="story.idea.d"></span></p>';
const gpIn2 = `${gpMark}<span class="sb"><small data-t="gp.get"></small> <b>Google Play</b></span>`, asIn2 = `${asIcon}<span class="sb"><small class="as-top" data-t="as.top"></small> <b>App Store</b></span>`;
const gamesHtml = PGAMES.map((x) => `<li class="pk-game panel" id="${x.id}" style="--c:${x.color}"><div class="pk-gt"><img src="${x.g.icon}" alt="" width="64" height="64" loading="lazy" decoding="async">` +
  `<div><h3 translate="no">${x.name}</h3><small data-t="${x.tagK}"></small></div></div><p data-t="pk.line.${x.id}"></p><p class="pk-plat">${platHtml(x.plat)}</p>` +
  `<div class="pk-links"><a class="btn btn-green btn-sm" href="${x.link(x.g.site + 'press/')}" data-lang-link="${x.ll}">${ico('press')}<span data-t="foot.press"></span></a>` +
  `<a class="btn btn-line btn-sm" href="${x.link(x.g.site)}" data-lang-link="${x.ll}"><span dir="ltr">${new URL(x.g.site).host}</span></a>` +
  `<span class="stores"><a class="btn btn-sm store" href="${esc(x.g.play)}" rel="noopener">${gpIn2}</a>` +
  (x.g.appStore ? `<a class="btn btn-sm store as" href="${esc(x.g.appStore)}" rel="noopener">${asIn2}</a>` : '') + '</span></div></li>').join('');
// the logo: the kit's own PNGs (the owner's exports from Figma), each a tile — preview, name (press.…), size, weight, download
const PTILES = [['avatar', 'tile.avatar', 'cover'], ['lockup', 'tile.lockup'], ['lewydo', 'tile.wordmark'], ['brand_front', 'tile.heart'], ['slogan', 'fact.slogan'], ['pill', 'tile.pill']];
const pngWH = (p) => { const b = readFileSync(new URL(p, ROOT)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const human = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
const zipName = (id) => `lewydo-${{ lewydo: 'wordmark', brand_front: 'heart' }[id] || id}.png`;
for (const [id] of PTILES) for (const f of [`brand/kit/png/${id}.png`, `press/thumb/${id}.webp`]) if (!existsSync(new URL(f, ROOT))) pressFail(`${f} is missing`);
// the preview link reads «<name> full size», the download «<name> PNG» (aria-labelledby: the words of the page's language)
const tilesHtml = PTILES.map(([id, key, cls]) => { const p = `brand/kit/png/${id}.png`, [w, h] = pngWH(p), n = readFileSync(new URL(p, ROOT)).length;
  return `<li class="pk-tile${cls ? ' ' + cls : ''}"><a class="im" href="/${p}" target="_blank" rel="noopener" aria-labelledby="pkT-${id} pkFull"><img src="/press/thumb/${id}.webp" alt="" loading="lazy" decoding="async"></a>` +
    `<div class="pk-cap"><div><b id="pkT-${id}" data-t="press.${key}"></b><small dir="ltr">${w}×${h} · ${human(n)}</small></div>` +
    `<a class="pk-dl" href="/${p}" download="${zipName(id)}" aria-labelledby="pkT-${id} pkD-${id}">${ico('dl')}<span id="pkD-${id}">PNG</span></a></div></li>`; }).join('');
// the fact sheet as text — the zip's first file, English (for the press): the same facts, the story, the games with their links, the files, the terms
const factTxt = ['LEWYDO — PRESS KIT', SITE + 'press/', '', 'FACT SHEET', ...FACTS.map(([k, v]) => `${PE['fact.' + k]}: ${v}`), `Brand kit: ${SITE}brand/`, '',
  'ABOUT THE STUDIO', ABOUT_EN, plain(S.en['story.brand.d']), plain(S.en['story.3.d']), `${plain(S.en['story.idea.t'])}. ${plain(S.en['story.idea.d'])}`, '',
  'MILESTONES', ...MS.map((k) => `${plain(S.en[`story.${k}.when`])} — ${plain(S.en[`story.${k}.t`])}`), '',
  'GAMES', ...PGAMES.flatMap((x) => [`${x.name} — ${x.tag}`, `  ${x.line}`, `  Platforms: ${x.plat.join(', ')}`, `  Press kit: ${x.g.site}press/`, `  Website: ${x.g.site}`,
    `  Google Play: ${storeUrl.play(x.g.play)}`, ...(x.g.appStore ? [`  App Store: ${storeUrl.as(x.g.appStore)}`] : []), ...(x.g.demo ? [`  Play in the browser: ${x.g.demo}`] : []), '']),
  'LOGO FILES (logo/)', ...PTILES.map(([id, key]) => `${zipName(id)} — ${PE[key]}, ${pngWH(`brand/kit/png/${id}.png`).join('×')} px, ${id === 'avatar' ? 'PNG' : 'transparent PNG'}`), '',
  'USING THESE MATERIALS', 'You may use them in articles, reviews, videos, streams and social posts about Lewydo and our games, and resize the pictures to fit.',
  "Please don't redraw, recolour or stretch the logo, and don't use it to suggest an official partnership.", '',
  'FOLLOW LEWYDO', ...SOCIAL.map(([, n, u]) => `${n}: ${u}`), '', `Press contact: ${MAIL}`, ''].join('\n');
const PZIP = zip([['fact-sheet.txt', Buffer.from(factTxt)], ...PTILES.map(([id]) => [`logo/${zipName(id)}`, readFileSync(new URL(`brand/kit/png/${id}.png`, ROOT))])]
  .map(([n, b]) => ['lewydo-press-kit/' + n, b]));
out('press/' + PRESS_ZIP, PZIP);
const pressHtml = read('src/press.html')
  .replace('{{pk.facts}}', () => factHtml).replace('{{pk.about}}', () => aboutHtml)
  .replace('{{pk.milestones}}', () => msHtml).replace('{{pk.games}}', () => gamesHtml).replace('{{pk.tiles}}', () => tilesHtml)
  .replace(/\{\{pk\.zip\}\}/g, PRESS_ZIP).replace(/\{\{pk\.zipSize\}\}/g, () => human(PZIP.length)).replace(/\{\{pk\.kitSize\}\}/g, () => human(ZIP.length));
// the words file of each language: the header, the languages and the footer (the site's) + every word the page shows — read from the page itself
// (data-t, data-ta), so a new word on the page can't be forgotten here — + the ones its script says («Copied ✓»); bodyEn — no press words yet
const PKEYS = [...new Set(['skip', 'lang.title', 'lang.search', 'lang.none', 'lang.stop', 'support.copied', 'contact.mail',
  ...[...pressHtml.matchAll(/\sdata-t="([^"]+)"/g)].map((m) => m[1]), ...[...pressHtml.matchAll(/\sdata-ta="[\w-]+:([^"]+)"/g)].map((m) => m[1])])];
for (const k of PKEYS) if (S.en[k] == null) pressFail(`the page says «${k}», but no language has that word (src/i18n/en.json)`);
const pWords = (L) => Object.fromEntries(PKEYS.map((k) => [k, S[L][k]]));
const PDATA = { langs: LANGS, base: '/press/lang/', S: { en: pWords('en') }, stop: STOP, cpLangs: Object.keys(CP.S), counts: { langs: IDS.length } };
PDATA.v = langFiles('press/lang/', (L) => ({ S: pWords(L), names: NAMES[L], ...(PEN[L] ? { bodyEn: true } : {}) }));
out('press/index.html', fill(pressHtml.replace('{{langBoot}}', () => langBoot('/press/lang/', PDATA.v))
  .replace(/\{\{pk\.ogDesc\}\}/g, () => esc(S.en['pk.desc']))
  .replace('{{DATA}}', () => JSON.stringify(PDATA).replace(/</g, '\\u003c'))
  .replace('{{hreflangPress}}', () => [...IDS.map((L) => `<link rel="alternate" hreflang="${L}" href="${SITE}press/?lang=${L}">`), `<link rel="alternate" hreflang="x-default" href="${SITE}press/">`].join('\n'))));
out('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
// this host's pages only: a sitemap lists the URLs of its own host — the games' pages are in their own sites' sitemaps (orbitdash.lewydo.com,
// cubepix.lewydo.com), since 06.11.2026 they are other hosts. Like /brand/, /press/ is one URL: its languages are its hreflang links (?lang=)
const pages = ['', 'brand/', 'press/'];
out('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  pages.map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join('\n') + '\n</urlset>\n');
const kb = (p) => Math.round(read(p).length / 1024);
console.log(`✓ index.html ${kb('index.html')} KB · lang/ · brand/ (index.html ${kb('brand/index.html')} KB, lang/, brand.json, lewydo-brand-kit.zip ${Math.round(ZIP.length / 1024)} KB) · press/ (index.html ${kb("press/index.html")} KB, lang/, ${PRESS_ZIP} ${Math.round(PZIP.length / 1024)} KB) · 404.html · robots.txt · sitemap.xml — ${IDS.length} languages${problems.length ? `, ${problems.length} translation problems (see above)` : ''}`);
