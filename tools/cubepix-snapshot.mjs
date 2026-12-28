// CubePix on the studio site: its paintings (the live reveal), their names in every language, its counts, its words
// and its pixel logo — all taken from the game's own public site, so the studio site says what the game says.
//   node tools/cubepix-snapshot.mjs <a clone of github.com/RoShevasternin/Game-CubePix>/index.html   → src/cubepix.json
// Run it again when CubePix changes in a way the studio site should show (new counts, words, languages); npm run build after.
// A language of the studio site that the CubePix site does not speak yet takes these words from its own supplement
// (src/i18n/<lang>.json → cubepix): this snapshot never touches it, and once CubePix speaks that language its own words win.
import { readFileSync, writeFileSync } from 'node:fs';

const src = process.argv[2];
if (!src) { console.error('✗ node tools/cubepix-snapshot.mjs <Game-CubePix clone>/index.html'); process.exit(1); }
const html = readFileSync(src, 'utf8');
const D = JSON.parse(html.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/)[1]);

// the logo: the game's new look (28.12.2026) wears its painted wordmark — a picture (assets/games/cubepix-logo.webp, from the CubePix site's assets/look/logo.webp)
const logo = '<img class="cp-logo" src="/assets/games/cubepix-logo.webp" alt="CubePix" width="720" height="144">';

const KEYS = { tagline: 'g:menu.tagline', lead: 'hero.lead', play: 'cta.play', soon: 'cta.gpSoon',
  pics: 'chip.pics', floors: 'chip.floors', langs: 'chip.langs', free: 'chip.free', layer: 'g:game.layer', revealed: 'g:game.revealed',
  about: 'g:set.aboutText', thanks: 'g:set.aboutThanks', site: 'g:set.site', games: 'g:set.games', fact: 'g:fact.tag', how: 'how.1.d',
  demo: 'hero.demo', aboutTitle: 'g:set.about',
  pixTitle: 'pix.title', pixName: 'pix.name.d', pixHi: 'pix.say.hi' };   // Pix, the game's mascot (its site's «Meet Pix»)
// holidays (owner 29.10.2026: «add the Halloween event to the site»): the CubePix site's own (D.events — the game's LIVE dates and
// floor); the studio site shows a card for one while it is on, in the CubePix site's words: its name, its text, «N days left»
const EVENTS = Object.fromEntries(Object.entries(D.events || {}).map(([ev, e]) => [ev, { from: e.from, to: e.to, on: e.on }]));
if (Object.keys(EVENTS).length) KEYS.evLeft = 'g:event.left';
for (const ev of Object.keys(EVENTS)) if (EVENTS[ev].kind !== 'update') { KEYS['ev_' + ev] = 'g:ev.' + ev; KEYS['evText_' + ev] = 'event.' + ev + '.d'; }
// how the whole game dresses up for the holiday (its site's event.<event>.dress, 29.10.2026 — every screen themed), when the site has it
// the update (owner 22.11.2026: «що б про оновлення знали на сайтах ігор і на сайті студії в сегментах про певну гру»): the CubePix
// site's own update section (D.update — site.json → update: version, from / to, its YouTube Short) → an update card in the CubePix world,
// like Orbit Dash's: the store event's picture and Lottie (assets/games/cubepix-update.*), its words — the CubePix site's upd.title / upd.d
if (D.update && D.update.from) { EVENTS.update = { from: D.update.from, to: D.update.to, kind: 'update', ver: D.update.ver, youtube: D.update.youtube || null, short: D.update.short || null };
  KEYS.ev_update = 'upd.title'; KEYS.evText_update = 'upd.d'; }
for (const ev of Object.keys(EVENTS)) if (EVENTS[ev].kind !== 'update' && D.S.en && D.S.en['event.' + ev + '.dress']) KEYS['evDress_' + ev] = 'event.' + ev + '.dress';
const S = Object.fromEntries(Object.keys(D.S).map((L) => [L, Object.fromEntries(Object.entries(KEYS).map(([k, g]) => [k, D.S[L][g]]))]));
for (const o of Object.values(S)) for (const k of Object.keys(o)) if (k.startsWith('evText_') && o[k]) o[k] = o[k].split('\n\n')[0];   // the card tells the news in one paragraph; the whole story is on the CubePix site
const hero = D.hero, puzzle = D.how;                                   // the showcase paintings; the small picture to play
const out = {
  _about: 'Made by tools/cubepix-snapshot.mjs from the CubePix site (github.com/RoShevasternin/Game-CubePix). Do not edit by hand.',
  counts: { pics: D.counts.pics, floors: D.counts.floors, langs: D.counts.langs },
  hero, puzzle,
  art: Object.fromEntries([...hero, puzzle].map((k) => [k, { w: D.art[k].w, h: D.art[k].h, rows: D.art[k].rows, pal: D.art[k].pal }])),
  pics: Object.fromEntries([...hero, puzzle].map((k) => [k, Object.fromEntries(Object.entries(D.pics[k].t).map(([L, t]) =>
    [L, k === puzzle ? { n: t.n, a: t.a, y: t.y, f: t.f } : { n: t.n, a: t.a, y: t.y }]))])),
  events: EVENTS, S, logo,
};
writeFileSync(new URL('../src/cubepix.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(`✓ src/cubepix.json: ${hero.length} paintings, ${Object.keys(S).length} languages, logo ${logo.length} chars`);
