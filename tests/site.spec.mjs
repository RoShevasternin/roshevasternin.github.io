// npm test — the built site (npm run build first; npm test does it): languages, the heart, both mini-games, links, no third party,
// and the brand page (/brand/): its splash, About us in every language, every download, brand.json, the kit zip, the sound and «How to say it».
import { test, expect } from '@playwright/test';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const LANGS = JSON.parse(readFileSync(new URL('../src/langs.json', import.meta.url), 'utf8')).map((L) => L.id);
const RTL = ['ar', 'he', 'fa', 'ur', 'ps'];
const STOP_RU = 'Россия, останови войну в Украине';
// our visit counter (owner 12.11.2026, src/stats.js): the one message that may leave the page — a POST to stats.lewydo.com/h; it is
// answered here (never reaches the real counter) and collected in `hits`, so «asks no third party for anything» still holds for the rest
const STATS = 'https://stats.lewydo.com/h';
const watch = (page) => { const errs = [], ext = new Set(), hits = [];
  page.route(STATS, (r) => r.fulfill({ status: 204 })).catch(() => {});
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (r.url() === STATS && r.method() === 'POST') { hits.push(JSON.parse(r.postData() || 'null')); return; }
    if (u.protocol.startsWith('http') && u.hostname !== 'localhost') ext.add(u.origin); });
  return { errs, ext, hits }; };

// Orbit Dash's block shows the game itself: its site's play/embed.html (the prototype + a director) — since 06.11.2026 on its own origin,
// https://orbitdash.lewydo.com/, not under the studio's. tests/serve.mjs mirrors that: the studio on SITE_PORT, the game's site on the next
// port (OD_PORT), and the pages it serves name the game by that local address (OD below; the files on disk keep the real one — tested too).
// npm test speaks to a stand-in that answers the same messages by the same rules; with OD_SITE=<a build of the Orbit Dash site> the real game answers.
const REAL_OD = !!process.env.OD_SITE;
const SITE_PORT = +(process.env.SITE_PORT || 5190), OD = `http://localhost:${+(process.env.OD_PORT || SITE_PORT + 1)}`;
const OD_REAL = 'https://orbitdash.lewydo.com', CP = 'https://cubepix.lewydo.com', MARK = 'utm_source=lewydo&utm_medium=studio_site';
const ROOT = new URL('../', import.meta.url), disk = (p) => readFileSync(new URL(p, ROOT), 'utf8');
// Orbit Dash's cards (src/orbitdash.json → events): the update card (update666 — 6.6.6, 21.12.2026; update6 — 6.0.0, update5 — 5.0.0, update4 — 4.0.0 before it)
const ODEVENTS = JSON.parse(disk('src/orbitdash.json')).events || {};
// CubePix's holiday window (src/cubepix.json → events; on: false — the owner switched it off, 22.11.2026: «хеловін … прибрати»)
const CPEVENTS = JSON.parse(disk('src/cubepix.json')).events || {}, CP_HW_ON = !!CPEVENTS.halloween && CPEVENTS.halloween.on !== false;

test('speaks the visitor’s language, switches to any of ours, remembers it, and asks no third party for anything', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'pt-BR' });
  const page = await ctx.newPage(), w = watch(page);
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt');                                   // the device's language
  await page.locator('#langBtn').click();
  await expect(page.locator('#langMenu button')).toHaveCount(LANGS.length);
  await expect(page.locator('#langMenu button').last()).toHaveAttribute('data-lang', 'km');            // the game's order: Latin, then the other scripts
  await page.locator('#langMenu button[data-lang="uk"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  expect(page.url()).toContain('lang=uk');
  await expect(page.locator('.stats li').first()).toHaveText(/^2\s*людини$/);                         // a plural form, never «{n}»
  await expect(page.locator('.chap.cp .ctas a.px-dark')).toHaveAttribute('href', `${CP}/?${MARK}&lang=uk`);   // CubePix opens in the same language (its own origin: the link says it)
  await expect(page.locator('.pix-meet')).toHaveAttribute('href', `${CP}/?${MARK}&lang=uk#pix`);                // …and «Meet Pix» at his section
  await expect(page.locator('.pix-meet .pix-hi')).toHaveText('Привіт! Я Pix.');                                 // the mascot says hi in the visitor's language
  await expect(page.locator('.tl-i.pix h3')).toHaveText('Народився Pix');                                       // the day he was invented, in the story
  await page.goto('./');                                                                              // remembered
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(page.locator('.stats li').nth(2)).toHaveText(new RegExp(`^${LANGS.length}\\s*мов`));      // all our languages
  await page.locator('#langBtn').click();                                                             // the list: find by the name in the page's language…
  await page.locator('#langFind').fill('німецька');
  await expect(page.locator('#langMenu button:visible')).toHaveCount(1);
  await expect(page.locator('#langMenu button:visible')).toHaveAttribute('data-lang', 'de');
  await page.locator('#langFind').fill('japanese');                                                   // …in English…
  await expect(page.locator('#langMenu button:visible')).toHaveAttribute('data-lang', 'ja');
  await page.locator('#langFind').fill('');
  await expect(page.locator('#langMenu button[data-lang="de"] small')).toHaveText('німецька');        // each language says what it is, in the page's language
  expect(w.errs).toEqual([]);
  expect([...w.ext]).toEqual([]);
  await ctx.close();
});

// no Russian, anywhere (owner 13–14.10.2026): not a language of ours; every language list ends with the row of Russia — the flag
// stained with blood, «Россия, останови войну в Украине» and, under it, the same in the visitor's language; not chosen, not a link
test('no Russian: a Russian device gets English, and every list ends with «Россия, останови войну в Украине» — not a language', async ({ browser, request }) => {
  const ctx = await browser.newContext({ locale: 'ru-RU' });
  const page = await ctx.newPage(), w = watch(page);
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.goto('./?lang=ru');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect((await request.get('./lang/ru.json')).status()).toBe(404);
  expect(await page.locator('link[hreflang="ru"]').count()).toBe(0);
  for (const [path, L, own] of [['./?lang=uk', 'uk', 'Росіє, припини війну в Україні'], ['./brand/?lang=en', 'en', 'Russia, stop the war in Ukraine']]) {
    await page.goto(path);
    await page.locator('#langBtn').click();
    await expect(page.locator('#langMenu button[data-lang="ru"]')).toHaveCount(0);
    const stop = page.locator('#langStop');
    await expect(stop).toBeVisible();
    await expect(stop.locator('b')).toHaveText(STOP_RU);
    await expect(stop.locator('small')).toHaveText(own);
    await expect(stop.locator('img')).toHaveAttribute('src', '/assets/flags/ru-stained.svg');
    expect(await stop.evaluate((e) => !!e.closest('[role="listbox"]') || !!e.querySelector('a,button,[role="option"]'))).toBe(false);   // not a language, not a link
    const last = await page.locator('#langMenu .lang-scroll').evaluate((e) => [...e.children].filter((c) => !c.hidden).pop().id);
    expect(last, path).toBe('langStop');                                                              // the very end of the list
    await stop.click(); await expect(page.locator('html')).toHaveAttribute('lang', L);               // a tap changes nothing
  }
  expect(w.errs).toEqual([]);
  expect([...w.ext]).toEqual([]);
  await ctx.close();
});

// right to left (ar, he, fa, ur, ps): the page mirrors, the Lewydo mark and the games' pictures keep their sides
test('right to left: Arabic and Hebrew mirror the page and keep the mark, the paintings and the phone as they are', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const w = watch(page);
  for (const L of ['ar', 'he']) {
    await page.goto(`./?lang=${L}`);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', L);
    const lb = await page.locator('#langBtn').boundingBox(), home = await page.locator('.top .home').boundingBox();
    expect(lb.x, L).toBeLessThan(home.x);                                                            // the language button moved to the left, the mark to the right
    expect(await page.locator('.top .lw-sig').evaluate((e) => getComputedStyle(e).direction)).toBe('ltr');
    expect(await page.locator('#cpStage .thumbs').evaluate((e) => getComputedStyle(e).direction)).toBe('ltr');
    await expect(page.locator('html')).toHaveAttribute('data-words', L);
    if (L === 'ar') expect(await page.locator('.eyebrow').first().evaluate((e) => getComputedStyle(e).letterSpacing)).toBe('normal');   // Arabic letters stay joined
  }
  await page.goto('./?lang=en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  expect(w.errs).toEqual([]);
});

test('every language fills every text, and nothing scrolls sideways on a small phone', async ({ page }) => {
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 320, height: 700 });
  for (const L of LANGS) {
    await page.goto(`./?lang=${L}`);
    await expect(page.locator('html')).toHaveAttribute('lang', L);
    await expect(page.locator('html')).toHaveAttribute('dir', RTL.includes(L) ? 'rtl' : 'ltr');
    await expect(page.locator('html')).toHaveAttribute('data-words', L);                             // its words arrived (lang/<id>.json)
    const bad = await page.evaluate(() => [...document.querySelectorAll('[data-t]')].filter((e) => !e.closest('#og,#kit') && (!e.textContent.trim() || /\{\w+\}/.test(e.textContent))).map((e) => e.dataset.t));
    expect(bad, L).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), L).toBeLessThanOrEqual(320);
  }
});

test('the pixels become the Lewydo heart; tap it and they fly again', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const w = watch(page);
  await page.goto('./?lang=en');
  await expect(page.locator('#top')).toHaveClass(/\blit\b/, { timeout: 6000 });                      // the heart landed
  await expect(page.locator('#top .lw-lockup .lw-logo')).toHaveClass(/lw-beating/);                   // and beat once
  await page.locator('#heartBtn').click();
  await expect(page.locator('#top')).not.toHaveClass(/\blit\b/);
  await expect(page.locator('#top')).toHaveClass(/\blit\b/, { timeout: 4000 });
  expect(w.errs).toEqual([]);
});

test('both games show themselves right on the page: CubePix plays, Orbit Dash is the game itself', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const w = watch(page);
  await page.goto('./?lang=en');
  await page.locator('#cubepix').scrollIntoViewIfNeeded();
  await expect(page.locator('#cpLayer')).toHaveText(/LAYER \d+ \/ \d+/i);                              // a painting reveals itself
  const cur = () => page.locator('#cpThumbs .thumb[aria-current="true"]').getAttribute('data-i');
  await expect(page.locator('#cpThumbs .thumb')).toHaveCount(4);                                      // the paintings themselves, not little squares
  await expect.poll(cur).toBe('0');
  await page.locator('#cpNext').click(); await expect.poll(cur).toBe('1');                               // big arrows on the frame
  await page.locator('#cpPrev').click(); await page.locator('#cpPrev').click(); await expect.poll(cur).toBe('3');
  await page.locator('#cpThumbs .thumb').nth(2).click(); await expect.poll(cur).toBe('2');               // a tap on a picture
  let m = null;                                                                                       // a swipe across the painting —
  for (let i = 0, b; i < 40; i++) {                                                                   // once the page stopped scrolling
    b = { ...(await page.locator('#cpStage .mat').boundingBox()), s: await page.evaluate(() => scrollY) }; if (m && b.x === m.x && b.y === m.y && b.s === m.s) break; m = b; await page.waitForTimeout(100); }   // the painting is sticky: the page may still move under it
  await page.mouse.move(m.x + m.width * .8, m.y + m.height / 2); await page.mouse.down();
  await page.mouse.move(m.x + m.width * .2, m.y + m.height / 2, { steps: 8 }); await page.mouse.up();
  await expect.poll(cur).toBe('3');
  await page.locator('#cpTry').click();                                                                // CubePix: the little puzzle
  await expect(page.locator('#pzHint')).toBeVisible();
  for (let i = 0; i < 300 && !(await page.locator('#pzDone').isVisible()); i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(10); }
  await expect(page.locator('#pzDone')).toBeVisible();
  await expect(page.locator('#cpName')).toHaveText('Strawberry');
  await expect(page.locator('#pzFact')).not.toBeEmpty();
  await page.locator('#cpBack').click();
  await expect(page.locator('#cpTry')).toBeVisible();
  const L = JSON.parse(readFileSync(new URL('../src/orbitdash.json', import.meta.url), 'utf8')).levels;
  // 27.11.2026 (owner: «прибрати кучу кнопок під екраном і прибрати про хеловін»): no level pills, no holiday card — the arrows walk
  // the game's MAIN and SPECIAL levels only (the snapshot still carries the holiday ones, the page never shows them)
  const LV = L.filter((l) => l.col === 'main' || l.col === 'special'), ids = LV.map((l) => l.id);
  // 6.0 (13.12.2026): no SPECIAL tab in the game any more — HYPNOTIC and ABRACADABRA are MAIN; the 28 MAIN levels (6.6.6) walk, the Christmas and Halloween ones never do
  expect(L.filter((l) => l.col === 'special')).toEqual([]);
  expect(ids).toEqual(expect.arrayContaining(['hypnotic', 'abracadabra', 'sirocco', 'sonar', 'icebreaker'])); expect(ids).toHaveLength(28);
  expect(L.some((l) => l.col === 'halloween')).toBe(true); expect(L.filter((l) => l.col === 'christmas').map((l) => l.id)).toContain('krampus');
  await page.locator('#orbitdash').scrollIntoViewIfNeeded();                                        // the game loads when you get to it
  await expect(page.locator('#orbitdash .od-pill, #odPills, #orbitdash .od-hol, #orbitdash [data-od-level]')).toHaveCount(0);
  await expect(page.locator('#orbitdash [data-t="od.levels"]')).not.toBeEmpty();                   // «this is the real game…» stays
  await expect(page.locator('#odScreen iframe')).toHaveAttribute('src', `${OD}/play/embed.html?lang=en`);   // the game's own origin; the page's language
  await expect(page.locator('#odScreen iframe')).toHaveAttribute('allow', 'autoplay; web-share; clipboard-write');   // the game's SHARE button inside the frame
  await expect(page.locator('#odScreen')).toHaveClass(/\bready\b/, { timeout: 30_000 });
  const game = () => page.frame({ url: /embed\.html/ });
  const level = () => REAL_OD ? game().evaluate(() => { const i = window.__orbitDev.current.beatInfo(); return i && i.id; })
    : game().evaluate(() => { const l = got.filter((m) => m.od === 'level').pop(); return l ? l.id : undefined; });
  const tap = () => game().evaluate((real) => real ? (document.querySelector('#odx .tap span') || {}).textContent
    : (got.filter((m) => m.od === 'labels').pop() || {}).tap, REAL_OD).catch(() => null);
  await expect.poll(tap, { timeout: 15_000 }).toBe('TAP TO PLAY');                                  // the words in the frame — the page's language
  const now = page.locator('#odNow');                                                              // a screen reader hears the level the arrows picked
  await page.locator('#odNext').click();                                                           // the arrows walk through the levels
  await expect(now).not.toBeEmpty();
  const t1 = await now.textContent(), first = LV.find((l) => l.name === t1);
  expect(first, 'the arrows picked a MAIN / SPECIAL level').toBeTruthy();
  await expect.poll(level, { timeout: 15_000 }).toBe(first.id);
  const k = ids.indexOf(first.id);
  await page.locator('#odNext').click();
  await expect(now).toHaveText(LV[(k + 1) % LV.length].name);
  await expect.poll(level, { timeout: 15_000 }).toBe(LV[(k + 1) % LV.length].id);
  await page.locator('#odPrev').click();
  await expect(now).toHaveText(first.name);
  await expect.poll(level, { timeout: 15_000 }).toBe(first.id);
  const seen = new Set();                                                                          // a full lap: every level, never a holiday one
  for (let i = 0; i < LV.length; i++) { await page.locator('#odNext').click(); seen.add(await now.textContent()); }
  expect([...seen].sort()).toEqual(LV.map((l) => l.name).sort());
  await expect(page.locator('.od a.btn-cyan')).toHaveAttribute('href', `${OD}/play/?${MARK}&lang=en`);   // the whole game in the browser comes first, as with CubePix
  await expect(page.locator('.od .ctas a[href*="com.lewydo.orbitdash"]')).toHaveCount(1);          // Google Play right after it
  const as = page.locator('.od .ctas a.od-as');                                                    // …and the App Store next to it (since 10.11.2026)
  await expect(as).toHaveAttribute('href', 'https://apps.apple.com/app/apple-store/id6824944395?pt=129589688&ct=studio_site&mt=8');  // App Store Connect campaign: studio_site + provider token (12.11.2026)
  await expect(as).toHaveText('Download on the App Store');
  expect(await page.locator('.od .ctas a').evaluateAll((a) => a.map((e) => e.getAttribute('href').includes('apps.apple.com')))).toEqual([false, false, true, false]);
  expect(w.errs).toEqual([]);
});

// owner 10.11.2026 (the studio rule docs/ux/store-badges.md): «quality buttons that tell at a glance which is the App Store and which is Google Play» —
// the stores' official marks and names, two lines (the small one translated), a pair of one width and height (≥ 48), Google Play → App Store,
// on iPhone / iPad the App Store first, a column on a phone, 320 px without sideways scroll; the story's store links — the same buttons
test('the store buttons: official marks, «GET IT ON Google Play» / «Download on the App Store», one size, ordered by the device, a column on a phone', async ({ browser }) => {
  const UA = { iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1',
    ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Safari/605.1.15',
    android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36' };
  const html = disk('index.html');
  const pair = html.match(/<div class="stores">(<a class="btn od-line[\s\S]*?)<\/div>/);   // Orbit Dash's pair (CubePix's world has its own, below)
  // CubePix's world (10.11.2026): the same official marks in its pixel frame; its App Store badge only once src/games.json → cubepix.appStore is set
  const cpPair = html.match(/<div class="stores">(<a class="btn store cp-store[\s\S]*?)<\/div>/);
  expect(cpPair, 'CubePix has its pair').not.toBeNull();
  expect(cpPair[1]).toContain('<path fill="#00d7fe" d="M1.2.6C');
  expect(cpPair[1].includes('cp-as')).toBe(!!JSON.parse(readFileSync('src/games.json', 'utf8')).cubepix.appStore);
  expect(pair, 'the built page has the pair').not.toBeNull();
  expect(pair[1].indexOf('od-gp')).toBeLessThan(pair[1].indexOf('od-as'));                                      // without JS: Google Play, then the App Store
  expect(pair[1]).toContain('<path fill="#fff" d="M12.152 6.896c');                                               // Apple's apple, white
  expect(pair[1]).toContain('<path fill="#00d7fe" d="M1.2.6C');                                                  // Google Play's four-colour triangle
  expect(html).not.toContain('<rect x="5" y="1" width="14" height="22"');                                       // the old made-up phone glyph is gone
  const boxes = (page, sel) => page.locator(sel).evaluateAll((a) => a.map((e) => { const r = e.getBoundingClientRect();
    return { cls: e.className, x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, over: e.scrollWidth > e.clientWidth + 1, text: e.textContent.replace(/\s+/g, ' ').trim() }; }));
  for (const [who, ua, width, touch, os] of [['desktop', null, 1440, false, 'desktop'], ['iPhone', UA.iphone, 390, true, 'ios'], ['iPad', UA.ipad, 820, true, 'ios'],
    ['Android', UA.android, 390, true, 'android'], ['Android 320', UA.android, 320, true, 'android']]) {
    for (const lang of who === 'Android 320' ? ['uk', 'de', 'ar', 'ta'] : ['en']) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, ...(ua ? { userAgent: ua } : {}), hasTouch: touch, isMobile: touch && width < 600 });
      if (who === 'iPad') await ctx.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }));
      const page = await ctx.newPage(), w = watch(page), tag = `${who} ${lang}`;
      await page.goto(`./?lang=${lang}`);
      await expect(page.locator('html')).toHaveAttribute('data-words', lang);
      await expect(page.locator('html')).toHaveAttribute('data-os', os);
      const b = await boxes(page, '#orbitdash .stores a');
      expect(b.length, tag).toBe(2);
      const [gp, as] = [b.find((x) => /od-gp/.test(x.cls)), b.find((x) => /od-as/.test(x.cls))];
      if (lang === 'en') { expect(gp.text, tag).toBe('Get it on Google Play'); expect(as.text, tag).toBe('Download on the App Store'); }   // on screen «GET IT ON» (CSS caps)
      expect(Math.abs(gp.w - as.w), tag).toBeLessThan(1); expect(Math.abs(gp.h - as.h), tag).toBeLessThan(1); expect(gp.h, tag).toBeGreaterThanOrEqual(48);
      const first = os === 'ios' ? as : gp, second = os === 'ios' ? gp : as;
      if (width >= 600) { expect(Math.abs(first.y - second.y), tag).toBeLessThan(1); expect(second.x, tag).toBeGreaterThan(first.x); }   // one row (en, ltr)
      else {
        expect(second.y, tag).toBeGreaterThanOrEqual(first.y + first.h - 1);                                     // a column, the device's store on top
        const play = (await boxes(page, '#orbitdash .ctas .btn-cyan'))[0];
        expect(gp.w, tag).toBeGreaterThanOrEqual(play.w - 1);                                                     // never smaller than «Play in your browser»
      }
      expect(b.every((x) => !x.over && x.x >= 0 && x.r <= width + .5), tag).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), tag).toBe(true);
      expect(w.errs, tag).toEqual([]);
      await ctx.close();
    }
  }
  // the story's store links: the same official buttons (the App Store on «our first game on iPhone», Google Play on «Orbit Dash goes online»)
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('./?lang=en#first-ios');
  await expect(page.locator('html')).toHaveAttribute('data-words', 'en');
  await expect(page.locator('#first-ios .tl-links a.tl-store')).toHaveText('Download on the App Store');
  await expect(page.locator('#first-ios .tl-links a.tl-store svg.apple')).toHaveCount(1);
  await expect(page.locator('#first-online .tl-links a.tl-store')).toHaveText('Get it on Google Play');
  await expect(page.locator('#first-online .tl-links a.tl-store')).toHaveAttribute('href', /^https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.lewydo\.orbitdash&referrer=/);
  await ctx.close();
});

// a CubePix update (owner 22.11.2026: «на сайт студії орбіт даш додав івент а ти чому не додав на сайт студії в розділ про гру»): the card
// in the CubePix world from the CubePix site's update section — its picture and Lottie, its words, its site and its YouTube Short; gone after `to`
test('a CubePix update: its card in the CubePix world while it lasts — picture, words, the game site, YouTube', async ({ page }) => {
  const e = (JSON.parse(disk('src/cubepix.json')).events || {}).update;
  test.skip(!e, 'no CubePix update in src/cubepix.json');
  const w = watch(page);
  await page.clock.setFixedTime(new Date(`${e.from}T12:00:00`));                                    // inside its window (4.0.0: 10.12.2026 → 10.01.2027)
  await page.goto('./?lang=uk');
  const card = page.locator('.cp-up[data-cp-ev="update"]');
  await expect(card).toBeVisible();
  await expect(card.locator('b')).toContainText(`CubePix ${e.ver}`);
  await expect(card.locator('b')).toContainText(JSON.parse(disk('src/cubepix.json')).S.uk.ev_update);   // the CubePix site's own title (its upd.title)
  await expect(card.locator('.od-up-fig img').first()).toHaveAttribute('src', '/assets/games/cubepix-update.webp');
  await expect(card.locator('a').first()).toHaveAttribute('href', `${CP}/?${MARK}&lang=uk#update`);
  await expect(card.locator(`a[href="https://www.youtube.com/watch?v=${e.youtube}"]`)).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.clock.setFixedTime(new Date(`${e.to}T23:59:59`).getTime() + 2000);
  await page.reload();
  await expect(card).toBeHidden();
  expect(w.errs).toEqual([]);
});

// a CubePix holiday the owner switched off (src/cubepix.json → events.<id>.on: false): no card even on its dates
test('a CubePix holiday switched off: no card even on its dates', async ({ page }) => {
  test.skip(CP_HW_ON, 'CubePix Halloween is on');
  await page.clock.setFixedTime(new Date('2026-11-25T12:00:00'));
  await page.goto('./?lang=uk');
  await expect(page.locator('.cp-ev[data-ev="halloween"]')).toBeHidden();
});

// owner 29.10.2026: CubePix's Halloween on the studio site too — a card in its world while the holiday is on (the CubePix site's dates
// and words), leading to the holiday on the CubePix site; the day after it ends, the card is gone by itself
test('a CubePix holiday: its card shows only while it is on, in the visitor’s language, and leads to it on the CubePix site', async ({ page }) => {
  test.skip(!CP_HW_ON, 'CubePix Halloween is switched off (src/cubepix.json → events.halloween.on: false)');
  const w = watch(page);
  await page.clock.setFixedTime(new Date('2026-10-29T12:00:00'));
  await page.goto('./?lang=uk');
  const card = page.locator('.cp-ev[data-ev="halloween"]');
  await expect(card).toBeVisible();
  await expect(card.locator('b')).toHaveText('Хелловін у музеї!');
  await expect(card).toContainText('30 листопада');
  await expect(card.locator('.cp-ev-left')).toHaveText('ще 33 дні');
  await expect(card).toHaveAttribute('href', `${CP}/?${MARK}&lang=uk#event`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.clock.setFixedTime(new Date('2026-12-01T00:00:01'));
  await page.reload();
  await expect(card).toBeHidden();
  expect(w.errs).toEqual([]);
  expect([...w.ext]).toEqual([]);
});

// owner 01.12.2026 («поприбирати хеловінську тему… щоб все чистенько було»): Halloween 2026 is gone from lewydo.com — the code, the words and
// the picture. On any day, even one inside the old window and with the old switch ?halloween=1, there is no festive page (no html.halloween,
// no pill, no decor) and no Halloween card in the Orbit Dash world. The next holiday — new code. (CubePix's own holiday card is its site's.)
test('no Halloween theme at all: no festive page, no pill, no decor, no Orbit Dash Halloween card, even with ?halloween=1', async ({ page }) => {
  for (const f of ['src/halloween.css', 'src/halloween.js', 'assets/games/orbitdash-halloween.webp']) expect(existsSync(new URL(f, ROOT)), f).toBe(false);
  expect(ODEVENTS.halloween).toBeUndefined();
  for (const k of ['hw.pill', 'od.ev_halloween', 'od.evText_halloween']) expect(disk('lang/en.json').includes(`"${k}"`), k).toBe(false);
  const w = watch(page), html = page.locator('html');
  await page.clock.setFixedTime(new Date('2026-10-31T12:00:00'));
  for (const q of ['lang=uk', 'lang=uk&halloween=1', 'lang=en&halloween=1&today=2026-10-31']) {
    await page.goto('./?' + q);
    await expect(page.locator('#orbitdash .od-title')).toBeVisible();
    await expect(html, q).not.toHaveClass(/\bhalloween\b/);
    expect(await page.locator('.hw-pill, .hw, [class*="hw-"]').count(), q).toBe(0);
    expect(await page.locator('.od-ev[data-ev="halloween"]').count(), q).toBe(0);
  }
  expect(w.errs).toEqual([]);
  expect([...w.ext]).toEqual([]);
});

// owner 22.11.2026 («зробить про нове оновлення і теж лотті на сайт»; 27.11.2026 — 5.0.0, «тепер так будемо про оновлення розказувати»): the Orbit
// Dash update card (now 6.6.6, no Lottie — a still, as on the game's site) in its world while its window is on (src/orbitdash.json → events.update666, kind "update"): the game's covers (a Lottie, when a card has one, is fetched only when
// the card comes near, playing only on screen), the visitor's words, → the game's site with our mark; less motion — the picture, no player;
// a phone and right to left — nothing scrolls sideways; the day after the window — gone by itself; YouTube only if the data names a video
test('the Orbit Dash 6.6.6 update card: its window, the visitor’s words, a still picture without a Lottie, less motion, phone and RTL', async ({ browser }) => {
  const U = ODEVENTS.update666;
  test.skip(!U, 'no update666 window');
  expect(ODEVENTS.update6, 'the old 6.0 card is gone (owner 27.11.2026: the old event goes when the new one comes)').toBeUndefined();
  for (const f of ['orbitdash-update6.webp', 'orbitdash-update6-1280.webp', 'orbitdash-update6-yt.webp', 'orbitdash-update6.json', 'orbitdash-update666.json']) expect(existsSync(new URL('assets/games/' + f, ROOT)), f).toBe(false);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage(), w = watch(page), lottie = [];
  page.on('request', (r) => { if (/lottie|orbitdash-update666\.json/.test(r.url())) lottie.push(r.url()); });
  await page.clock.setFixedTime(new Date(U.from + 'T12:00:00'));
  await page.goto('./?lang=uk');
  const card = page.locator('.od-ev[data-ev="update666"]');
  await expect(card).toBeAttached(); await expect(card).not.toHaveAttribute('hidden', /.*/);
  expect(lottie, 'nothing is fetched before the card comes near').toEqual([]);
  await card.scrollIntoViewIfNeeded();
  await expect(card).toBeVisible();
  await expect(card.locator('b')).toHaveText("Orbit Dash 6.6.6: дев'ять нових рівнів, тепер у 3D");
  for (const t of ['ROBOT SYMPHONY', 'ORBIT DASH', 'PHONK NIGHT', 'ULTRASHOCK', '36 рівнях']) await expect(card).toContainText(t);
  await expect(card.locator('.od-up-go a').first()).toHaveAttribute('href', `${OD}/?${MARK}&lang=uk`);
  await expect(card.locator('.od-up-go a').first()).toContainText('Сайт гри');
  await expect(card.locator('.od-up-go a')).toHaveCount(U.youtube ? 2 : 1);
  if (U.youtube) await expect(card.locator('.od-up-go a').nth(1)).toHaveAttribute('href', `https://www.youtube.com/watch?v=${U.youtube}`);
  if (U.youtube) await expect(card.locator('.od-up-yt img')).toHaveAttribute('src', '/assets/games/orbitdash-update666-yt.webp');   // the cover is our copy — a link, no player
  await expect(card.locator('.od-up-lot')).toHaveCount(0);                                            // a still, no animation
  await expect.poll(() => card.locator('.od-up-fig img').evaluate((i) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
  expect(lottie.every((u) => new URL(u).hostname === 'localhost'), lottie.join(' ')).toBe(true);       // this site's own copies
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const box = await card.boundingBox(); expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(390);
  await expect(page.locator('#orbitdash .od-ver')).toHaveText('6.6.6');
  // owner 22.11.2026: no od.new paragraph repeating the card — the update card comes first, above the trail chips (the HALLOWEEN card is gone, 27.11.2026)
  await expect(page.locator('#orbitdash [data-t="od.new"]')).toHaveCount(0);
  await expect(page.locator('#orbitdash .od-trails li')).toHaveCount(37);   // 36 trails of the game (6.6.6) + GARLAND, the season's gift
  const order = await page.evaluate(() => ['.od-ev[data-ev="update666"]', '.od-tr'].map((q) => document.querySelector('#orbitdash ' + q)?.getBoundingClientRect().top ?? -1));
  expect(order[0] >= 0 && order[0] < order[1], order.join(' ')).toBe(true);
  for (const L of ['ar', 'he']) {                                                                    // right to left
    await page.goto(`./?lang=${L}`); await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await card.scrollIntoViewIfNeeded(); await expect(card).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), L).toBeLessThanOrEqual(390);
  }
  await page.clock.setFixedTime(new Date(U.to + 'T23:00:00'));                                       // the last evening — still on
  await page.goto('./?lang=en'); await expect(card).not.toHaveAttribute('hidden', /.*/);
  const after = new Date(U.to + 'T12:00:00'); after.setDate(after.getDate() + 1);
  await page.clock.setFixedTime(after);                                                               // the day after — gone by itself
  await page.reload(); await expect(card).toBeHidden();
  expect(w.errs).toEqual([]);
  expect([...w.ext]).toEqual([]);
  await ctx.close();
  // less motion: the picture, and the player is never fetched
  const rm = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const p2 = await rm.newPage(), w2 = watch(p2), got = [];
  p2.on('request', (r) => { if (/lottie|orbitdash-update666\.json/.test(r.url())) got.push(r.url()); });
  await p2.clock.setFixedTime(new Date(U.from + 'T12:00:00'));
  await p2.goto('./?lang=en');
  const c2 = p2.locator('.od-ev[data-ev="update666"]'); await c2.scrollIntoViewIfNeeded();
  await expect(c2.locator('.od-up-fig img')).toBeVisible();
  await expect.poll(() => c2.locator('.od-up-fig img').evaluate((i) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
  await p2.waitForTimeout(800);
  expect(got).toEqual([]); expect(await c2.locator('.od-up-lot svg').count()).toBe(0);
  expect(w2.errs).toEqual([]);
  await rm.close();
});

// [WINTER] owner 13.12.2026 («зроби в зимово-різдвяній тематиці»): the main page dresses for winter inside src/games.json → winter (the games' own
// Christmas, to 20.02.2027) — snow behind the page, a string of lights over the first screen, a drift on its floor and the pill «Christmas in our
// games · until Feb 20» → the games; the visitor's own date, both days inclusive, gone by itself the day after; ?winter=0 | 1 to check; never on
// ?og (the brand picture) or /brand/; the Lewydo sign untouched; nothing takes a tap; less motion — all still; no sideways scroll, RTL too
test('the winter season: in its window only, snow and lights behind the words, the pill to the games, still with less motion', async ({ browser }) => {
  const W = JSON.parse(disk('src/games.json')).winter;
  expect(W && W.from <= '2026-12-13' && W.to).toBe('2027-02-20');
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await ctx.newPage(), w = watch(page), html = page.locator('html');
  await page.clock.setFixedTime(new Date(W.from + 'T09:00:00'));
  await page.goto('./?lang=uk');
  await expect(html).toHaveClass(/\bwinter\b/);
  await expect(page.locator('.wn-snow i')).toHaveCount(3);
  await expect(page.locator('#top .wn-lights')).toHaveCount(1);
  for (const q of ['.wn-snow', '.wn-lights', '.wn-drift']) {
    await expect(page.locator(q)).toHaveAttribute('aria-hidden', 'true');
    expect(await page.locator(q).evaluate((e) => getComputedStyle(e).pointerEvents), q).toBe('none'); }
  const pill = page.locator('#top .xm-pill');
  await expect(pill).toBeVisible();
  await expect(pill).toHaveText('Різдво в наших іграх · до 20 лют.');
  await expect(pill).toHaveAttribute('href', '#worlds');
  expect(await page.locator('.lw-lockup .wn, .lw-lockup + .wn').count()).toBe(0);                    // nothing on the sign
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  for (const L of ['ar', 'he']) { await page.goto(`./?lang=${L}`); await expect(html).toHaveClass(/\bwinter\b/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), L).toBeLessThanOrEqual(360); }
  await page.clock.setFixedTime(new Date(W.to + 'T23:30:00'));                                       // the last evening — still on
  await page.goto('./?lang=en'); await expect(html).toHaveClass(/\bwinter\b/);
  await expect(pill).toHaveText('Christmas in our games · until Feb 20');
  const after = new Date(W.to + 'T12:00:00'); after.setDate(after.getDate() + 1);
  await page.clock.setFixedTime(after);                                                               // the day after — gone by itself
  await page.reload(); await expect(html).not.toHaveClass(/\bwinter\b/);
  await expect(pill).toBeHidden(); expect(await page.locator('.wn-snow, .wn-lights').count()).toBe(0);
  await page.goto('./?lang=en&winter=1'); await expect(html).toHaveClass(/\bwinter\b/);              // the switch, to check out of season
  await page.clock.setFixedTime(new Date('2026-12-24T12:00:00'));
  for (const q of ['winter=0', 'og']) { await page.goto('./?lang=en&' + q); await expect(html, q).not.toHaveClass(/\bwinter\b/); }
  await page.goto('./brand/?lang=en'); await expect(html).not.toHaveClass(/\bwinter\b/);             // the brand page is the standard
  expect(w.errs).toEqual([]);
  expect([...w.ext]).toEqual([]);
  await ctx.close();
  // less motion: the snow stands, the lights stay lit
  const rm = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const p2 = await rm.newPage();
  await p2.clock.setFixedTime(new Date('2026-12-24T12:00:00'));
  await p2.goto('./?lang=en');
  for (const q of ['.wn-snow i.c', '.wn-lights .glow.a']) expect(await p2.locator(q).evaluate((e) => getComputedStyle(e).animationName), q).toBe('none');
  await rm.close();
});

// Orbit Dash 6.0 in its world (owner 13.12.2026: «онови секцію про гру… можеш додати Бліпа… може ORBS додай»): ORBS, the DAILY month and the
// menu records in the game's own words, 36 trails + the season's GARLAND, the Christmas icon, and Blip in his costume — a tap: he hops and
// says his next line from the game; every language fits a phone
test('Orbit Dash 6.0: ORBS, DAILY, records, the gift, the Christmas icon and Blip, who answers a tap', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 700 } });
  const page = await ctx.newPage(), w = watch(page);
  await page.goto('./?lang=uk');
  const od = page.locator('#orbitdash');
  await expect(od.locator('.chap-lead')).toContainText('36 рівнів'); await expect(od.locator('.chap-lead')).toContainText('36 хвостів');
  await expect(od.locator('.od-f b')).toHaveText(['БЕЗКОШТОВНІ ORBS', 'ЩОДНЯ ТЕПЕР — МІСЯЦЬ', 'МУЗИКА МЕНЮ']);
  await expect(od.locator('.od-cal i')).toHaveCount(31);
  await expect(od.locator('.od-trails li').last()).toHaveText('GARLAND');
  await expect(od.locator('.od-trails li[lang="uk"]')).toHaveText('ЛАСТІВКА');
  await expect(od.locator('.od-gift')).toContainText('NOEL + GARLAND + MERRY');
  await expect(page.locator('.jump a[href="#orbitdash"] img')).toHaveAttribute('src', '/assets/games/orbitdash-icon-christmas.webp');
  const blip = od.locator('#blipBtn'), say = od.locator('#blipSay');
  await expect(blip).toHaveAttribute('aria-label', 'Торкнись Бліпа');
  await expect(od.locator('.blip-tx b')).toHaveText('ЗНАЙОМСЯ: БЛІП, ТВІЙ ГІД');
  await expect(od.locator('.blip-tx a')).toHaveAttribute('href', `${OD}/?${MARK}&lang=uk#blip`);
  await blip.scrollIntoViewIfNeeded(); await expect(say).toHaveText('Пс-с… торкнись мене!');
  await blip.click(); await expect(say).toHaveText('Блі!');
  await blip.click(); await expect(say).not.toHaveText('Блі!');
  await page.goto('./?lang=en'); await blip.scrollIntoViewIfNeeded(); await blip.click(); await expect(say).toHaveText('Bli!');
  for (const L of ['de', 'ta', 'ar', 'my', 'fil']) { await page.goto(`./?lang=${L}`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), L).toBeLessThanOrEqual(320);
    const box = await od.locator('.od-feat').boundingBox(); expect(box.x + box.width, L).toBeLessThanOrEqual(320); }
  expect(w.errs).toEqual([]);
  expect([...w.ext]).toEqual([]);
  await ctx.close();
});

test('the pages around it: 404, robots, sitemap, app-ads.txt for AdMob', async ({ page, request }) => {
  const r404 = await request.get('./no-such-room');
  expect(r404.status()).toBe(404);
  await page.goto('./no-such-room');
  await expect(page.locator('.lw-lockup')).toBeVisible();
  await expect(page.locator('a[href="/"]')).toBeVisible();
  expect(await (await request.get('./app-ads.txt')).text()).toContain('pub-4052300465234748');        // AdMob reads it: never lose it
  expect(await (await request.get('./app-ads.txt')).text()).toContain('unity.com, 157539800, DIRECT, 96cabb5fbdde37a7');  // Unity Ads (mediation via AdMob)
  expect(await (await request.get('./googlea91a80ac974455de.html')).text()).toContain('google-site-verification');  // Search Console → Play Console: never lose it
  expect(await (await request.get('./')).text()).toContain('FbnCfBUOkfR84lwfaDQwOJiyQXAwnK5tVhmtCYK-Seo');               // the backup: meta tag on the home page
  expect(await (await request.get('./robots.txt')).text()).toContain('sitemap.xml');
  const map = [...(await (await request.get('./sitemap.xml')).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(map).toEqual(['https://lewydo.com/', 'https://lewydo.com/brand/', 'https://lewydo.com/press/']);   // one URL a page: their languages are hreflang links                    // this host only: the games' pages are in their own sites' maps
  expect(await (await request.get('./robots.txt')).text()).toContain('Sitemap: https://lewydo.com/sitemap.xml');
  expect(await (await request.get('./CNAME')).text()).toBe('lewydo.com\n');                        // the domain: GitHub Pages reads it from the branch
  for (const f of ['assets/og.png', 'assets/favicon.png', 'assets/icon-180.png', 'logo.png', 'banner.png', 'brand.png'])
    expect((await request.get('./' + f)).status(), f).toBe(200);
});

test('the brand page: the splash, About us in every language, every download, brand.json and the kit zip', async ({ page, request }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const w = watch(page);
  await page.goto('./?lang=en');
  await expect(page.locator('.foot-links a[href="/brand/"]')).toHaveText('Brand');                   // the site links to it
  await page.goto('./brand/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');                                  // the visitor's language (here English)
  await expect(page.locator('#heroLock')).toHaveClass(/lw-splash/);                                  // the splash plays at once
  await page.locator('#abLang').selectOption('uk');                                                  // About us, the games' own words
  await expect(page.locator('#abTitle')).toHaveText('Про нас');
  await expect(page.locator('#abText')).toContainText('Влад');
  await expect(page.locator('#abText')).not.toContainText('Дякуємо');                                // the thank-you is not the paragraph's end…
  await expect(page.locator('#abThanks')).toHaveText('Дякуємо, що граєте!');                          // …but its own last line
  await page.locator('.tabs button', { hasText: 'BrandScreen.kt' }).click();                         // the code, file by file
  await expect(page.locator('pre.src:visible')).toContainText('class BrandScreen');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const links = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[download], .tabs button')].map((a) => a.getAttribute('href') || a.dataset.file))].filter((h) => h && h !== '#'));
  expect(links.length).toBeGreaterThan(20);
  for (const h of links) expect((await request.get('.' + h)).status(), h).toBe(200);
  const B = await (await request.get('./brand/brand.json')).json();
  expect(B.slogan).toBe('Love What You Do');
  expect(Object.keys(B.about.texts)).toEqual(LANGS);                                                 // every language of ours, in the list's order
  for (const [L, A] of Object.entries(B.about.texts)) { expect(A.thanks, L).toBeTruthy(); expect(A.text, L).not.toContain(A.thanks); }
  expect(B.about.layout.thanks.rule).toMatch(/own last line/);
  for (const u of [...Object.values(B.images).flatMap((i) => [i.png, i.webp]), B.atlas.atlas, B.atlas.png, ...Object.values(B.code).map((c) => c.url)])
    expect((await request.get(u.replace('https://lewydo.com/', './'))).status(), u).toBe(200);
  expect(B.pronunciation.ipa).toBe('/lɛv.waɪ.doʊ/');                                                 // how to say it
  expect(Object.keys(B.sound.files)).toEqual(['wav']);                                                // the Lewydo sound: one WAV, nothing else
  for (const u of Object.values(B.sound.files)) {
    const r = await request.get(u.replace('https://lewydo.com/', './'));
    expect(r.status(), u).toBe(200); const wav = await r.body();
    expect(wav.length, u).toBe(B.sound.file.bytes); expect(createHash('sha256').update(wav).digest('hex'), u).toBe(B.sound.file.sha256);
    expect(wav.subarray(0, 4).toString() + wav.subarray(8, 16).toString(), u).toBe('RIFFWAVEfmt ');
    expect([wav.readUInt16LE(20), wav.readUInt16LE(22), wav.readUInt32LE(24), wav.readUInt16LE(34)], u).toEqual([1, 2, 48000, 16]); // PCM, stereo, 48 kHz, 16-bit
  }
  for (const x of ['ogg', 'mp3']) expect((await request.get(`./brand/kit/sound/lewydo-heartbeat.${x}`)).status(), x).toBe(404);
  const zip = await (await request.get('./brand/lewydo-brand-kit.zip')).body();
  expect(zip.subarray(0, 2).toString()).toBe('PK');
  expect(w.errs).toEqual([]);
  expect([...w.ext]).toEqual([]);
});

test('«How to say it»: both pages say Lev-why-do in the device’s voice, and the brand page plays the Lewydo sound', async ({ page }) => {
  await page.addInitScript(() => { window.__said = [];                                                // a stand-in voice that remembers what it said
    Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, getVoices: () => [], speak: (u) => window.__said.push(u.text) } }); });
  const w = watch(page);
  await page.goto('./?lang=uk');
  await expect(page.locator('#studio [data-say]')).toContainText('Як вимовляти');
  await expect(page.locator('#studio .say-spell')).toHaveText('Лев-вай-до');
  await page.locator('#studio [data-say]').click();
  expect(await page.evaluate(() => window.__said)).toEqual(['Lev, why, doe']);
  await page.goto('./brand/?lang=en');
  await page.locator('.spell [data-say]').click();
  expect(await page.evaluate(() => window.__said)).toEqual(['Lev, why, doe']);
  await expect(page.locator('#sound .notes i')).toHaveCount(2);                                       // lub · dub — the heart only
  await page.locator('#sndGo').click();
  await expect(page.locator('#sound .notes i.on').first()).toBeAttached({ timeout: 3000 });           // the hearts light up on the beats
  expect(w.errs).toEqual([]);
});

test('the brand page speaks all our languages, fills every text and never scrolls sideways', async ({ page }) => {
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 320, height: 700 });
  const w = watch(page);
  for (const L of LANGS) {
    await page.goto(`./brand/?lang=${L}`);
    await expect(page.locator('html')).toHaveAttribute('lang', L);
    await expect(page.locator('html')).toHaveAttribute('data-words', L);                             // its words arrived (brand/lang/<id>.json)
    const bad = await page.evaluate(() => [...document.querySelectorAll('[data-t]')].filter((e) => !e.textContent.trim()).map((e) => e.dataset.t));
    expect(bad, L).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), L).toBeLessThanOrEqual(320);
  }
  await page.goto('./brand/?lang=uk');
  await expect(page.locator('#abTitle')).toHaveText('Про нас');                                      // About us follows the page's language
  await page.locator('#langBtn').click(); await page.locator('#langMenu button[data-lang="de"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await page.goto('./?lang=');                                                                        // the site remembers it too
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  expect(w.errs).toEqual([]);
});

// the brand standard (owner 03.10.2026): «Thank you for playing!» — About us' own last line, centred, ONE line in every language
test('About us: the thank-you is one centred line under the text in every language, on the brand page and on the site', async ({ page }) => {
  test.setTimeout(300_000);
  const w = watch(page);
  await page.goto('./brand/?lang=en');
  for (const L of LANGS) {
    await page.locator('#abLang').selectOption(L);
    const r = await page.locator('#abThanks').evaluate((e) => { const b = e.getBoundingClientRect(), c = e.parentElement.getBoundingClientRect(), t = document.createRange();
      t.selectNodeContents(e); const tb = t.getBoundingClientRect();
      return { lines: Math.round(e.offsetHeight / parseFloat(getComputedStyle(e).lineHeight)), fits: e.scrollWidth <= e.clientWidth + 1, off: Math.abs((tb.left + tb.right) / 2 - (c.left + c.right) / 2),
        gap: document.getElementById('abSite').getBoundingClientRect().top - b.bottom }; });
    expect(r.lines, L).toBe(1); expect(r.fits, L).toBe(true); expect(r.off, L).toBeLessThan(3); expect(r.gap, L).toBeGreaterThan(5);   // and clear of the button
  }
  await page.goto('./?lang=uk');
  await expect(page.locator('#studio .sub.thanks')).toHaveText('Дякуємо, що граєте!');
  await expect(page.locator('#studio .sub').first()).not.toContainText('Дякуємо');
  expect(w.errs).toEqual([]);
});

// Vlad's favourite song (owner 03.10.2026; he chose «only the song, through YouTube»): it isn't ours, so it is never a file on the
// site — YouTube's own player, asked for only when the record is tapped, in sight while it plays (≥ 200 × 200), credited and linked
test('Vlad’s favourite song: the record opens YouTube’s own player only on a tap — credited, linked, on and off', async ({ page }) => {
  const w = watch(page);
  await page.route(/youtube|ytimg|googlevideo/, (r) => r.abort());                                   // offline here: what matters is what the page asks for, and when
  await page.goto('./?lang=uk');
  const fab = page.locator('#muFab'), card = page.locator('#muCard');
  await expect(fab).toHaveAttribute('aria-label', /^Улюблена пісня Влада: sombr\s—\s12 to 12$/);
  await expect(page.locator('#muHint')).toBeVisible({ timeout: 5000 });                               // the first visit: whose song it is
  expect([...w.ext]).toEqual([]);                                                                     // nothing from YouTube until the tap
  await expect(page.locator('#muPlayer iframe')).toHaveCount(0);
  await fab.click();
  await expect(card).toBeVisible();
  await expect(page.locator('#muHint')).toBeHidden();
  await expect(fab).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#muPlayer iframe')).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\/cZgUiR31m-Y\?autoplay=1/);
  await card.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));                // measured at rest: mid-entrance the transform gives 199.9999…
  const b = await page.locator('#muPlayer').boundingBox();
  expect(b.width).toBeGreaterThanOrEqual(200); expect(b.height).toBeGreaterThanOrEqual(200);          // YouTube's rule: the player in sight, at least 200 × 200
  await expect(card).toContainText('Улюблена пісня Влада');
  await expect(card).toContainText(/sombr\s—\s12 to 12/);
  await expect(page.locator('.mu-song')).toHaveAttribute('href', 'https://www.youtube.com/watch?v=cZgUiR31m-Y');     // thanks to the author: his video
  await expect(page.locator('.mu-song')).toHaveAttribute('title', 'Дякуємо, sombr! Кліп на YouTube');
  expect(b.width).toBeLessThanOrEqual(201); expect(b.height).toBeLessThanOrEqual(201);              // …and no bigger: the smallest YouTube allows
  await expect(page.locator('.foot-music a')).toHaveAttribute('href', 'https://www.youtube.com/watch?v=cZgUiR31m-Y'); // the credit stays in the footer
  await fab.click();                                                                                  // off
  await expect(card).toBeHidden(); await expect(fab).toHaveAttribute('aria-pressed', 'false');
  await fab.click(); await expect(card).toBeVisible();                                                // on again
  await page.keyboard.press('Escape'); await expect(card).toBeHidden();                               // Esc — off
  await page.setViewportSize({ width: 320, height: 640 });                                            // the smallest phone: still ≥ 200 × 200, nothing sideways
  await page.goto('./?lang=uk');
  await fab.click();
  await card.evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));                 // measured after its slide-in, not mid-move
  const s = await page.locator('#muPlayer').boundingBox();
  expect(s.width).toBeGreaterThanOrEqual(200); expect(s.height).toBeGreaterThanOrEqual(200);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.locator('#muX').click(); await expect(card).toBeHidden();
  await page.goto('./brand/?lang=en');                                                                // the brand page has it too
  await expect(page.locator('#muFab')).toHaveAttribute('aria-label', /^Vlad’s favourite song: sombr\s—\s12 to 12$/);
  await expect(page.locator('#muHint')).toBeHidden();                                                 // the word by the record — once
  expect(w.errs.filter((e) => !/Failed to load resource|ERR_FAILED/.test(e))).toEqual([]);
});

// support the developer (owner 16.11.2026, docs/process/donations.md — text A): the block right before the contacts, the monobank jar — the main
// green button — in a new tab, and beside it Patreon, monthly (published 17.11.2026), the quieter one, in a new tab too; nothing that does not take
// money yet (Ko-fi, PayPal), no card number; on a phone the two buttons stand one under the other, the same width, inside the card; «♥ Support» in the header on every phone
// (the heart alone under 360 px) and a pill in the footer, both to #support; nothing sideways, RTL too
test('support the developer: the block before the contacts, the monobank jar and Patreon in a new tab, crypto (USDT TRC-20, copy, QR), the header and footer pills; 320 px; RTL', async ({ browser }) => {
  const JAR = 'https://send.monobank.ua/jar/73KdUqjNhC', PATREON = 'https://www.patreon.com/cw/lewydo/membership';
  const USDT = 'TSD5GNPX2tdAZcQYrm3yEmvQCweE6cC9jY';                                 // the studio's USDT (TRC-20) wallet — identical on every site
  expect(createHash('md5').update(readFileSync(new URL('assets/support/usdt-trc20-qr.webp', ROOT))).digest('hex').length).toBe(32);   // the QR is there
  for (const [lang, width] of [['en', 1440], ['uk', 390], ['de', 360], ['ar', 390], ['ta', 320], ['es', 430], ['ar', 320], ['ar', 1280]]) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 } }), page = await ctx.newPage(), w = watch(page), tag = `${lang} ${width}`;
    await page.goto(`./?lang=${lang}`);
    await expect(page.locator('html')).toHaveAttribute('data-words', lang);
    expect(await page.evaluate(() => document.querySelector('#support').nextElementSibling?.id), tag).toBe('contact');
    await expect(page.locator('#support .ctas a'), tag).toHaveCount(2);
    for (const [k, u, t] of [['jar', JAR, 'support.donate'], ['patreon', PATREON, 'support.patreon']]) {
      const a = page.locator(`#support .ctas a[data-sup="${k}"]`);
      await expect(a, tag).toHaveAttribute('href', u); await expect(a, tag).toHaveAttribute('target', '_blank'); await expect(a, tag).toHaveAttribute('rel', 'noopener');
      await expect(a.locator('span'), tag).toHaveAttribute('data-t', t); await expect(a, tag).toHaveText(/\S/);
    }
    if (lang === 'en') await expect(page.locator('#support .ctas a[data-sup="patreon"]')).toHaveText('Monthly on Patreon');
    if (lang === 'uk') await expect(page.locator('#support .ctas a[data-sup="patreon"]')).toHaveText('Щомісяця на Patreon');
    expect(await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.href).filter((h) => /patreon|ko-fi|paypal|buymeacoffee/i.test(h))), tag).toEqual([PATREON]);
    await page.locator('#support .ctas').scrollIntoViewIfNeeded();
    const cta = await page.evaluate(() => { const b = (s) => document.querySelector(s).getBoundingClientRect(), c = b('.support-card'), j = b('#support [data-sup="jar"]'), p = b('#support [data-sup="patreon"]');
      const one = (r) => r.top === j.top ? 'row' : 'col';
      return { in: [j, p].every((r) => r.left >= c.left - .5 && r.right <= c.right + .5), lay: one(p), same: Math.round(j.width) === Math.round(p.width),
        first: p.top > j.top + 1 || (getComputedStyle(document.documentElement).direction === 'rtl' ? j.left > p.left : j.left < p.left) }; });
    expect(cta, tag).toEqual(width <= 600 ? { in: true, lay: 'col', same: true, first: true } : { in: true, lay: 'row', same: cta.same, first: true });   // the jar first (RTL — on the right)
    expect(await page.locator('#support').textContent(), tag).not.toMatch(/\d{4}\s?\d{4}\s?\d{4}\s?\d{4}/);   // never a card number
    await expect(page.locator('#support .support-goes li'), tag).toHaveCount(2);
    // crypto (owner 16.11.2026, docs/process/donations.md): the one address, byte for byte; «Copy»; the owner's QR; nothing overflows
    await expect(page.locator('#usdtAddr'), tag).toHaveText(USDT);
    await expect(page.locator('#support .crypto .chip'), tag).toHaveText('USDT · TRC-20');
    await expect(page.locator('#usdtCopy'), tag).toHaveAttribute('aria-label', /\S/);
    await expect(page.locator('#support .crypto-qr img'), tag).toHaveAttribute('src', '/assets/support/usdt-trc20-qr.webp');
    await expect(page.locator('#support .crypto-warn'), tag).toContainText('TRC-20');
    await page.locator('#support .crypto').scrollIntoViewIfNeeded();
    await expect.poll(() => page.locator('#support .crypto-qr img').evaluate((i) => i.complete && i.naturalWidth), tag).toBe(480);   // the owner's QR, whole
    expect(await page.evaluate(() => { const c = document.querySelector('.support-card').getBoundingClientRect(), bad = [];
      for (const e of document.querySelectorAll('.crypto, .crypto *')) { const r = e.getBoundingClientRect(); if (r.width && (r.left < c.left - .5 || r.right > c.right + .5)) bad.push(e.className || e.tagName); }
      const code = document.querySelector('#usdtAddr'); if (code.scrollWidth > code.clientWidth + 1) bad.push('address scrolls');
      return bad; }), tag).toEqual([]);
    for (const k of ['.top .top-support', '.foot .support-pill']) await expect(page.locator(k), tag).toHaveAttribute('href', '#support');
    await page.evaluate(() => window.scrollTo(0, 3000)); await page.waitForTimeout(200);    // the header's signature is in: pill, sign and language button side by side
    const r = await page.evaluate(() => { const b = (s) => document.querySelector(s).getBoundingClientRect(), p = b('.top-support'), l = b('#langBtn'), h = b('.top .home');
      const hit = (a, c) => a.left < c.right - .5 && c.left < a.right - .5;
      return { vis: p.width > 0 && getComputedStyle(document.querySelector('.top-support')).visibility === 'visible', hit: hit(p, l) || hit(p, h), in: p.left >= 0 && p.right <= innerWidth,
        word: getComputedStyle(document.querySelector('.top-support span')).display !== 'none', sw: document.documentElement.scrollWidth }; });
    expect(r, tag).toEqual({ vis: true, hit: false, in: true, word: width >= 360, sw: width });
    await expect(page.locator('.top-support'), tag).toHaveAttribute('aria-label', /Lewydo/);
    if (lang === 'en') {                                                                             // «Copy» → the clipboard holds the address, «Copied ✓», then back
      await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
      await page.locator('#usdtCopy').click();
      await expect(page.locator('#usdtCopy')).toHaveText('Copied ✓');
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(USDT);
      await expect(page.locator('#usdtCopy')).toHaveText('Copy', { timeout: 4000 });
    }
    await page.locator('.top-support').click();
    await expect.poll(() => page.evaluate(() => Math.round(document.querySelector('#support').getBoundingClientRect().top)), tag).toBeLessThan(140);
    expect(w.errs, tag).toEqual([]);
    expect([...w.ext], tag).toEqual([]);
    await ctx.close();
  }
});

// the contacts (owner 03.10.2026): the work Telegram, Lewydo's own pages; and the brand page says how every Lewydo game is made
test('contacts: the work Telegram and Lewydo\'s own pages, first names only; the brand page and brand.json say «prototype first»', async ({ page, request }) => {
  const w = watch(page);
  await page.goto('./?lang=uk');
  const hrefs = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')));
  expect(hrefs.filter((h) => h.startsWith('https://t.me/'))).toEqual(['https://t.me/vlad_libgdx', 'https://t.me/vlad_libgdx']);   // Vlad's card and the contacts
  for (const u of ['https://www.tiktok.com/@lewydo_game', 'https://www.instagram.com/lewydo_game/', 'https://www.youtube.com/channel/UCn2SbibS30OyiUPHBFhvFpw',
    'https://www.facebook.com/profile.php?id=61594969776517', 'https://discord.gg/Krkk8bAqDF', 'https://x.com/lewydo_game']) {
    await expect(page.locator(`.social a[href="${u}"]`)).toHaveCount(1);
    await expect(page.locator(`.foot-social a[href="${u}"]`)).toHaveCount(1);
  }
  await expect(page.locator('.social-h')).toHaveText('Lewydo в соцмережах');
  const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  expect(ld.sameAs).toContain('https://www.tiktok.com/@lewydo_game');
  // first names only, no surnames (owner 06.10.2026)
  await expect(page.locator('[data-t="p.lilya.who"]')).toHaveText('Лілія, веб- і UX/UI-дизайнерка');
  expect(ld.founder.map((f) => f.name)).toEqual(['Vlad', 'Liliia']);
  await page.goto('./brand/?lang=uk');
  await expect(page.locator('#work h2')).toHaveText('Спершу прототип, потім гра');
  await expect(page.locator('#work .flow li')).toHaveCount(3);
  await expect(page.locator('#promptText')).toContainText('prototype first');
  const B = await (await request.get('./brand/brand.json')).json();
  expect(B.workflow.rule).toBe('Prototype first, then the game');
  expect(B.socials.telegram).toBe('https://t.me/vlad_libgdx');
  expect(B.socials.discord).toBe('https://discord.gg/Krkk8bAqDF');
  expect(B.socials.x).toBe('https://x.com/lewydo_game');
  expect(B.font.name).toMatch(/^Nunito Black 54 \/ 74/); expect(B.font.slogan).toMatch(/^Nunito 14 \/ 19/);   // round numbers
  expect(w.errs).toEqual([]);
});

// the paper plane to the contacts (owner 17.11.2026: «a little plane on every site that scrolls to the section with the contacts», src/plane.html):
// a round button right above the music record (the same corner on a page without it), named «Write to us» in the page's language; on the main
// page a tap glides to #contact, its title takes the focus and the address says #contact; it steps aside while the contacts are on screen and
// while the footer's links are under it; /brand/, /press/ and 404 lead to /#contact; never over the record, the header or off the screen; RTL —
// the record's corner, the plane flying the way the page reads
const planeAt = (page) => page.evaluate(() => { const f = document.getElementById('ctPlane'), m = document.getElementById('muFab'), r = f.getBoundingClientRect(), q = m && m.getBoundingClientRect();
  const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const head = [...document.querySelectorAll('.top a, .top button')].filter((e) => e.getClientRects().length).some((e) => hit(r, e.getBoundingClientRect()));
  const under = [...document.querySelectorAll('main a, main button, footer a, footer button')].filter((e) => !e.closest('#mu') && e.getClientRects().length && getComputedStyle(e).visibility === 'visible'
    && hit(r, e.getBoundingClientRect())).map((e) => (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 30));
  const ic = f.querySelector('.cp-ico').getBoundingClientRect(), lab = f.querySelector('.cp-t');
  return { r: { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }, ic: { l: ic.left, r: ic.right, w: ic.width }, word: lab && getComputedStyle(lab).opacity !== '0' ? lab.textContent : '', m: q && { l: q.left, r: q.right, t: q.top }, off: f.classList.contains('off'), head, under, vw: innerWidth, vh: innerHeight,
    on: getComputedStyle(f).visibility === 'visible', flip: getComputedStyle(f.querySelector('svg')).transform }; });
// scrolled until the plane is out (it steps aside while a button is under it): the place where a visitor would tap it
const planeOut = async (page) => { for (let i = 0; i < 40; i++) { if (!(await page.locator('#ctPlane').evaluate((f) => f.classList.contains('off')))) return;
  await page.evaluate(() => window.scrollBy({ top: 120, behavior: 'instant' })); await page.waitForTimeout(80); } throw new Error('the plane never came out'); };
test('the paper plane: above the record, «Write to us» in the page’s language, glides to the contacts, steps aside; other pages lead to /#contact; 320 / 390 / 1280; RTL', async ({ browser }) => {
  test.setTimeout(240_000);
  const NAME = { en: 'Write to us', uk: 'Написати нам', ar: 'راسلنا' };
  for (const [lang, width] of [['en', 1280], ['uk', 390], ['en', 320], ['ar', 390], ['ar', 320]]) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 } }), page = await ctx.newPage(), w = watch(page), tag = `${lang} ${width}`;
    await page.goto(`./?lang=${lang}`);
    await expect(page.locator('html')).toHaveAttribute('data-words', lang);
    const fab = page.locator('#ctPlane');
    await expect(fab, tag).toHaveAttribute('aria-label', NAME[lang]); await expect(fab, tag).toHaveAttribute('title', NAME[lang]);
    await expect(page.locator('#mu > #ctPlane'), tag).toHaveCount(1);                                  // in the record's column
    await expect(page.locator('#muHint'), tag).toBeVisible({ timeout: 5000 });                          // the first visit: the word by the record is out —
    let p = await planeAt(page);
    if (!p.off) expect(p.under, tag).toEqual([]);                                                    // out — then over no button of the page
    await planeOut(page); p = await planeAt(page);
    expect(p.on && !p.off, tag).toBe(true); expect(p.under, tag).toEqual([]);
    // [17.11.2026] власник: кнопка з підписом (пігулка 50 px, кружок 38 px зі стандартним літачком) — не голий кружок
    expect(p.r.h, tag).toBeGreaterThanOrEqual(48); expect(p.r.h, tag).toBeLessThanOrEqual(52); expect(p.ic.w, tag).toBeGreaterThanOrEqual(36);
    expect(p.r.l >= 0 && p.r.r <= p.vw && p.r.b <= p.vh, tag).toBe(true);                             // on the screen
    expect(p.r.b, tag).toBeLessThan(p.m.t);                                                          // above the record, never over it
    expect(Math.abs(p.r.r - p.m.r), tag).toBeLessThan(6);                                              // its edge in line with the record's
    expect(p.m.r, tag).toBeGreaterThan(p.vw - 80);                                                   // the record's corner — the right one, RTL too
    expect(p.head, tag).toBe(false);
    expect(Math.sign(+((p.flip.match(/matrix\(([-\d.]+)/) || [0, 1])[1])), tag).toBe(RTL.includes(lang) ? -1 : 1);   // RTL: it flies the way the page reads (дзеркально); +1 px зсуву — оптичний центр значка
    await fab.click();                                                                                // — a tap on the plane still lands (nothing moves under the finger)
    await expect(page.locator('#muHint'), tag).toBeHidden();
    await expect.poll(() => page.evaluate(() => Math.round(document.getElementById('contact').getBoundingClientRect().top)), tag).toBeLessThanOrEqual(74);
    expect(new URL(page.url()).hash, tag).toBe('#contact');
    if (lang !== 'en') expect(new URL(page.url()).searchParams.get('lang'), tag).toBe(lang);
    expect(await page.evaluate(() => document.activeElement === document.querySelector('#contact h2')), tag).toBe(true);   // its title takes the focus
    await expect(fab, tag).toHaveClass(/\boff\b/);                                                   // the contacts on screen: it steps aside
    await expect.poll(async () => (await planeAt(page)).on, tag).toBe(false);                      // faded out (then not even in the tab order)
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await planeOut(page);                                                                            // and comes back
    expect(w.errs, tag).toEqual([]); expect([...w.ext], tag).toEqual([]);
    await ctx.close();
  }
  // reduced motion: at once
  { const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, reducedMotion: 'reduce' }), page = await ctx.newPage();
    await page.goto('./?lang=en'); await planeOut(page); await page.locator('#ctPlane').click();   // out of season the hero's buttons sit under it at the top — it steps aside there
    expect(await page.evaluate(() => Math.round(document.getElementById('contact').getBoundingClientRect().top))).toBeLessThanOrEqual(74);
    await ctx.close(); }
  // the other pages: a link to the main page's contacts, in the page's language; the plane never sits on the footer's links
  for (const [path, lang, width] of [['brand/', 'uk', 390], ['press/', 'en', 320], ['press/', 'ar', 1280], ['brand/', 'en', 1280], ['no-such-room/', 'en', 390]]) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 } }), page = await ctx.newPage(), w = watch(page), tag = `${path} ${lang} ${width}`;
    await page.goto(`./${path}?lang=${lang}`);
    const fab = page.locator('#ctPlane');
    await expect(fab, tag).toHaveAttribute('href', lang === 'en' || path === 'no-such-room/' ? '/#contact' : `/?lang=${lang}#contact`);
    if (path !== 'no-such-room/') await expect(fab, tag).toHaveAttribute('aria-label', NAME[lang]);
    let p = await planeAt(page);
    if (!p.off) expect(p.under, tag).toEqual([]);
    await planeOut(page); p = await planeAt(page);
    expect(p.on && !p.off, tag).toBe(true); expect(p.under, tag).toEqual([]);
    expect(p.r.l >= 0 && p.r.r <= p.vw && p.r.b <= p.vh, tag).toBe(true);
    if (p.m) { expect(p.r.b, tag).toBeLessThan(p.m.t); expect(Math.abs(p.r.r - p.m.r), tag).toBeLessThan(6); }
    expect(p.head, tag).toBe(false);
    if (path !== 'no-such-room/') {                                                                  // the page's end: the footer's links stay free
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })); await page.waitForTimeout(400);
      expect(await page.evaluate(() => { const f = document.getElementById('ctPlane'); if (f.classList.contains('off')) return [];
        const r = f.getBoundingClientRect(); return [...document.querySelectorAll('footer a, footer button')].filter((e) => { const b = e.getBoundingClientRect();
          return b.width && r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom; }).map((e) => e.textContent.trim()); }), tag).toEqual([]);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })); await planeOut(page);
    }
    await fab.click();
    await page.waitForURL(/\/(\?lang=\w+)?#contact$/);
    expect(new URL(page.url()).pathname, tag).toBe('/');
    await expect.poll(() => page.evaluate(() => { const r = document.getElementById('contact').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }), tag).toBe(true);   // the contacts in sight
    expect(await page.evaluate(() => document.activeElement === document.querySelector('#contact h2')), tag).toBe(true);
    expect(w.errs.filter((e) => !/status of 404/.test(e)), tag).toEqual([]); expect([...w.ext], tag).toEqual([]);
    await ctx.close();
  }
});

// «Write to us» is mailto: — on a computer without a mail app it did nothing (owner 17.11.2026: «it has to do something»). Under the buttons —
// the address itself with «Copy»; and a tap on «Write to us» always answers: the address is copied («Copied ✓»), its line glows, the focus is on it
test('the contacts’ address: hello@lewydo.com with «Copy», and «Write to us» always answers — copies, glows, keeps mailto; 320 / 1280; RTL', async ({ browser }) => {
  for (const [lang, width] of [['en', 1280], ['uk', 320], ['ar', 390]]) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 } }), page = await ctx.newPage(), w = watch(page), tag = `${lang} ${width}`;
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(`./?lang=${lang}`);
    await expect(page.locator('html')).toHaveAttribute('data-words', lang);
    const code = page.locator('#contact .ct-mail code'), copy = page.locator('#ctCopy'), write = page.locator('#ctWrite');
    await expect(code, tag).toHaveText('hello@lewydo.com'); await expect(code, tag).toHaveAttribute('dir', 'ltr');
    await expect(write, tag).toHaveAttribute('href', 'mailto:hello@lewydo.com');                     // the mail app still opens wherever there is one
    await page.locator('#contact .ct-mail').scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => { const c = document.querySelector('.contact-card').getBoundingClientRect();
      return [...document.querySelectorAll('.ct-mail, .ct-mail *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < c.left - .5 || r.right > c.right + .5); }).length; }), tag).toBe(0);
    await copy.click();
    await expect(copy, tag).toHaveText(/✓$/);
    expect(await page.evaluate(() => navigator.clipboard.readText()), tag).toBe('hello@lewydo.com');
    await expect(copy, tag).not.toHaveText(/✓$/, { timeout: 4000 });
    await page.evaluate(() => navigator.clipboard.writeText('—'));
    // after the page's own handlers: did they cancel mailto? (they must not) — then the test cancels it: its browser has no mail app to open
    await page.evaluate(() => document.addEventListener('click', (e) => { if (e.target.closest('#ctWrite')) { window.__mailKept = !e.defaultPrevented; e.preventDefault(); } }));
    await write.click();
    expect(await page.evaluate(() => window.__mailKept), tag).toBe(true);
    await expect(copy, tag).toHaveText(/✓$/);                                                        // «Copied ✓»
    expect(await page.evaluate(() => navigator.clipboard.readText()), tag).toBe('hello@lewydo.com');
    await expect(code, tag).toHaveClass(/\blit\b/);                                                   // the address glows…
    expect(await page.evaluate(() => document.activeElement === document.getElementById('ctMail')), tag).toBe(true);   // …and has the focus
    await expect(code, tag).not.toHaveClass(/\blit\b/, { timeout: 4000 });
    expect(w.errs, tag).toEqual([]); expect([...w.ext], tag).toEqual([]);
    await ctx.close();
  }
});

test('the story: the first streamer to play our game live (22.10.2026) — our own clip, loaded only when needed; the thank-you; his links', async ({ page, request }) => {
  const w = watch(page), media = [];
  page.on('request', (r) => { if (/\/assets\/story\/(?!(?:(?:twitch|ios|apple-mark|million)\.svg|(?:space-ball|pix-new)\.webp))/.test(r.url())) media.push(new URL(r.url()).pathname); });   // the small vector marks of the dots and dates (apple-mark — 07.12); space-ball.webp and pix-new.webp — the small dots of the 20.12 and 27.12 entries (7 and 9 KB), on the first screen by design; twitch.svg — the dots of the 03.11 and 10.11 entries (1 KB vectors, like the other dots), not media
  await page.goto('./?lang=uk');
  const li = page.locator('#first-live');
  await expect(li.locator('h3')).toHaveText('Orbit Dash у прямому ефірі TikTok');
  await expect(li.locator('.tl-thanks p')).toHaveText('Дякую, Андрію, що ти мій перший блогер, який провів прямий ефір, граючи в мою гру. Дуже тобі дякую!');
  await expect(li.locator('.tl-thanks footer')).toHaveText('— Veldan, засновник Lewydo');
  await expect(li.locator('.tl-links a[href="https://www.tiktok.com/@malcev_ua"]')).toHaveText('@malcev_ua');
  await expect(li.locator('.tl-links a[href="https://choko.link/abbie"]')).toHaveText('choko.link/abbie');
  const v = li.locator('video');
  await expect(v).toHaveAttribute('preload', 'none'); await expect(v).toHaveAttribute('controls', '');
  expect(await v.evaluate((e) => e.autoplay || e.muted)).toBe(false);                               // never plays by itself
  await expect(v.locator('source')).toHaveAttribute('src', '/assets/story/first-live.mp4');         // our own file, no embed
  await expect(v).toHaveAttribute('aria-label', /Андрій грає в Orbit Dash/);
  expect(media).toEqual([]);                                                                         // nothing of it on the first screen
  await page.click('#tlAll');                                                                       // 31.10: the story folds after 3 — show it all
  await li.scrollIntoViewIfNeeded();
  await li.locator('.tl-tog').click();                                                              // 29.10: the story is cards — open this one
  await expect.poll(() => v.evaluate((e) => e.getAttribute('poster'))).toBe('/assets/story/first-live.jpg');
  expect(media.filter((m) => m.endsWith('.mp4'))).toEqual([]);                                       // the poster only, until it is played
  const mp4 = await request.get('./assets/story/first-live.mp4'), jpg = await request.get('./assets/story/first-live.jpg');
  expect(mp4.status()).toBe(200); expect(jpg.status()).toBe(200);
  expect((await mp4.body()).length).toBeLessThan(8 * 1024 * 1024);                                   // small enough for a phone
  await expect(v).toHaveAttribute('width', '720'); await expect(v).toHaveAttribute('height', '1280');   // the clip is vertical (9:16)
  expect(await v.evaluate((e) => { const r = e.getBoundingClientRect(); return Math.round(r.height / r.width * 100); })).toBe(178);
  expect([...w.ext]).toEqual([]);
  expect(w.errs).toEqual([]);
});

// 03.11.2026 — Vlad’s first day on Twitch (viewers 6yJ7b and morghet_vlr played Orbit Dash): Twitch’s emblem (our own SVG) is the dot on the line and the thumbnail,
// the thank-you carries the founder’s sign, two channel buttons; the nicks stay Latin (isolated in RTL); nothing scrolls sideways; no third party
test('the story: first time on Twitch (03.11.2026) — the emblem on the line, the thank-you, two channel links; nicks stay Latin; RTL; 320 px', async ({ browser, request }) => {
  const svg = await request.get('./assets/story/twitch.svg'); expect(svg.status()).toBe(200);
  const src = await svg.text(); expect(src).toContain('#9146FF'); expect(src).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);      // Twitch purple; no outside reference
  for (const [lang, width, title] of [['uk', 390, 'Вперше на Twitch'], ['en', 1440, 'First time on Twitch'], ['ar', 390, 'للمرة الأولى على Twitch'], ['uk', 320, 'Вперше на Twitch']]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 } });
    const page = await ctx.newPage(), w = watch(page), tag = `${lang} ${width}`;
    await page.goto(`./?lang=${lang}#first-twitch`);
    await expect(page.locator('html')).toHaveAttribute('data-words', lang);
    const li = page.locator('#first-twitch');
    await expect(li).toHaveClass(/\bopen\b/); await expect(li).toHaveClass(/\btwitch\b/);
    await expect(li.locator('h3')).toHaveText(title);
    await expect(li.locator('.tl-when')).toHaveText('03 · 11 · 2026');
    expect(await li.locator('.tl-pad > p').innerText(), tag).toContain('Orbit Dash');
    for (const n of ['6yJ7b', 'morghet_vlr']) { expect(await li.locator('.tl-pad > p').innerText(), tag).toContain(n); expect(await li.locator('.tl-thanks p').innerText(), tag).toContain(n); }
    await expect(li.locator('.tl-thanks footer')).toHaveText(await page.locator('#first-live .tl-thanks footer').innerText());   // the same sign as the other thank-yous
    const links = li.locator('.tl-links a');
    await expect(links).toHaveCount(2);
    await expect(links.nth(0)).toHaveAttribute('href', 'https://www.twitch.tv/6yj7b'); await expect(links.nth(0)).toHaveText('6yJ7b');
    await expect(links.nth(1)).toHaveAttribute('href', 'https://www.twitch.tv/morghet_vlr'); await expect(links.nth(1)).toHaveText('morghet_vlr');
    for (let i = 0; i < 2; i++) { await expect(links.nth(i).locator('span')).toHaveAttribute('dir', 'ltr'); await expect(links.nth(i).locator('svg')).toHaveCount(1); }
    if (RTL.includes(lang)) {                                                                             // Latin nicks inside right-to-left text are isolated (LRI … PDI)
      for (const n of ['6yJ7b', 'morghet_vlr']) expect(await li.locator('.tl-thanks p').innerText(), tag).toContain(`\u2066${n}\u2069`);
    }
    // the emblem is the dot (a background of ::before, no circle) and the card’s thumbnail
    expect(await li.evaluate((e) => getComputedStyle(e, '::before').backgroundImage), tag).toContain('/assets/story/twitch.svg');
    const th = li.locator('.tl-thumb'); await expect(th).toHaveAttribute('src', '/assets/story/twitch.svg');
    await expect.poll(() => th.evaluate((e) => e.complete && e.naturalWidth > 0), tag).toBe(true);
    // the dot is 32 px and its centre is where the others’ are (37.5 px under the entry’s top — the fold’s DOT)
    const dot = await li.evaluate((e) => { const c = getComputedStyle(e, '::before'); return { w: parseFloat(c.width), h: parseFloat(c.height), top: parseFloat(c.top) }; });
    expect(dot.w, tag).toBe(32); expect(Math.abs(dot.top + dot.h / 2 - 37.5), tag).toBeLessThanOrEqual(.5);
    // …and on the line itself, across it (10.11.2026, owner: at ≥ 900 px the online dot sat 4.5 px off — the wide layout had no rule for it)
    const off = await li.evaluate((e) => { const c = getComputedStyle(e, '::before'), tl = e.closest('.tl'), l = getComputedStyle(tl, '::before');
      const dx = e.getBoundingClientRect().left + parseFloat(c.left) + parseFloat(c.marginLeft) + parseFloat(c.width) / 2;
      const lx = tl.getBoundingClientRect().left + parseFloat(l.left) + parseFloat(l.marginLeft) + parseFloat(l.width) / 2; return dx - lx; });
    expect(Math.abs(off), tag).toBeLessThanOrEqual(.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), tag).toBeLessThanOrEqual(width);
    expect([...w.ext], tag).toEqual([]);
    expect(w.errs, tag).toEqual([]);
    await ctx.close();
  }
});

// 10.11.2026 — Orbit Dash is out on the App Store: the studio's first game on iPhone (13 days after #app-store, 28.10). 07.12.2026 (owner):
// Apple's white apple — the mark of the site's App Store badge — on our dark dot is the dot and the thumbnail, on the line, centred, at 390 and at
// 1440 (the wide layout needs its own rule: the online dot sat 4.5 px off there), and the white apple by the date (was an iOS pill); the card glows
// silver; the App Store (bare, no ct/pt) and the browser game; it stands before #first-online (the same day, earlier); RTL; 320 px; no third party
test('the story: our first game on iPhone (10.11.2026) — the apple on the line and by the date, the App Store and the browser game; RTL; 320 px', async ({ browser, request }) => {
  const svg = await request.get('./assets/story/ios.svg'); expect(svg.status()).toBe(200);
  const src = await svg.text(); expect(src).toContain('viewBox="0 0 32 32"'); expect(src).toContain('#FFFFFF'); expect(src).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);
  const mark = await request.get('./assets/story/apple-mark.svg'); expect(mark.status()).toBe(200); expect(await mark.text()).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);
  for (const [lang, width, title] of [['uk', 390, 'Наша перша гра на iPhone'], ['en', 1440, 'Our first game on iPhone'], ['uk', 1440, 'Наша перша гра на iPhone'], ['ar', 390, 'أول لعبة لنا على iPhone'], ['he', 1440, 'המשחק הראשון שלנו ל-iPhone'], ['ta', 320, 'iPhone-இல் எங்கள் முதல் கேம்'], ['uk', 320, 'Наша перша гра на iPhone']]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 } });
    const page = await ctx.newPage(), w = watch(page), tag = `${lang} ${width}`;
    await page.goto(`./?lang=${lang}#first-ios`);
    await expect(page.locator('html')).toHaveAttribute('data-words', lang);
    const li = page.locator('#first-ios');
    await expect(li).toHaveClass(/\bopen\b/); await expect(li).toHaveClass(/\biosfirst\b/);
    expect(await li.evaluate((e) => e.nextElementSibling?.id), tag).toBe('first-online');                // the same day, earlier
    await expect(li.locator('h3')).toHaveText(title);
    await expect(li.locator('.tl-when')).toHaveText('10 · 11 · 2026');
    expect(await li.locator('.tl-when').evaluate((e) => getComputedStyle(e, '::after').backgroundImage), tag).toContain('/assets/story/apple-mark.svg');
    const d = await li.locator('.tl-pad > p').innerText();
    for (const k of ['Orbit Dash', 'App Store', 'iPhone', 'iPad', '82', '13']) expect(d, tag).toContain(k);
    expect(d, tag).not.toMatch(/VERSUS|3\.0/);                                                           // online on iPhone comes with an update — no promises, no dates
    const links = li.locator('.tl-links a');
    await expect(links).toHaveCount(2);
    expect(await links.nth(0).getAttribute('href'), tag).toBe('https://apps.apple.com/app/apple-store/id6824944395?pt=129589688&ct=studio_site&mt=8');  // campaign studio_site + provider token (12.11.2026)
    expect((await links.nth(0).textContent()).trim(), tag).toBe((await page.locator('#orbitdash .ctas a.od-as').textContent()).trim());   // the world's App Store words
    expect(await links.nth(1).getAttribute('href'), tag).toMatch(new RegExp(`/play/\\?utm_source=lewydo&utm_medium=studio_site.*lang=${lang}`));
    expect((await links.nth(1).textContent()).trim(), tag).toBe((await page.locator('#orbitdash .ctas .btn-cyan').textContent()).trim());
    // the emblem is the dot (32 px, centred like the others) and the thumbnail
    expect(await li.evaluate((e) => getComputedStyle(e, '::before').backgroundImage), tag).toContain('/assets/story/ios.svg');
    const th = li.locator('.tl-thumb'); await expect(th).toHaveAttribute('src', '/assets/story/ios.svg');
    await expect.poll(() => th.evaluate((e) => e.complete && e.naturalWidth > 0), tag).toBe(true);
    const dot = await li.evaluate((e) => { const c = getComputedStyle(e, '::before'); return { w: parseFloat(c.width), h: parseFloat(c.height), top: parseFloat(c.top) }; });
    expect(dot.w, tag).toBe(32); expect(Math.abs(dot.top + dot.h / 2 - 37.5), tag).toBeLessThanOrEqual(.5);
    // …and on the line itself, across it — measured on screen, so RTL and either side at ≥ 900 px count too
    const off = await li.evaluate((e) => { const c = getComputedStyle(e, '::before'), tl = e.closest('.tl'), l = getComputedStyle(tl, '::before');
      const r = e.getBoundingClientRect(), lr = tl.getBoundingClientRect();
      const dx = (c.left !== 'auto' ? r.left + parseFloat(c.left) : r.right - parseFloat(c.right) - parseFloat(c.width)) + parseFloat(c.marginLeft) + parseFloat(c.width) / 2;
      const lx = (l.left !== 'auto' ? lr.left + parseFloat(l.left) : lr.right - parseFloat(l.right) - parseFloat(l.width)) + parseFloat(l.marginLeft) + parseFloat(l.width) / 2; return dx - lx; });
    expect(Math.abs(off), tag).toBeLessThanOrEqual(.5);
    expect(await li.locator('.tl-card').evaluate((e) => getComputedStyle(e).boxShadow), tag).toContain('214, 228, 255');   // the open card's silver edge
    for (const el of await li.locator('.tl-head, .tl-pad > p, .tl-links a').all()) {                      // nothing spills out of the card
      const [r, c] = await Promise.all([el.boundingBox(), li.locator('.tl-card').boundingBox()]);
      expect(r.x >= c.x - 1 && r.x + r.width <= c.x + c.width + 1, tag).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth), tag).toBeLessThanOrEqual(width);
    expect([...w.ext], tag).toEqual([]);
    expect(w.errs, tag).toEqual([]);
    await ctx.close();
  }
});

// 10.11.2026 — a milestone: Orbit Dash 3.0, the studio's first game with an online mode (VERSUS LIVE). Our own emblem (two linked orbits and a live
// signal) is the dot and the thumbnail; the card glows cyan, the date carries an ONLINE badge; Google Play and the browser game, marked and in the page's language;
// nothing on Apple (no iPhone version yet); the nick stays Latin (isolated in RTL); nothing scrolls sideways; no third party
test('the story: Orbit Dash goes online (10.11.2026) — the milestone emblem, the glowing card, Google Play and the browser game; RTL; 320 px', async ({ browser, request }) => {
  // 07.12.2026 (owner: «поприбирай іконки пунктів — тут звичайні пункти»): the usual green dot, no thumbnail
  for (const [lang, width, title] of [['uk', 390, 'Orbit Dash виходить в онлайн'], ['en', 1440, 'Orbit Dash goes online'], ['ar', 390, 'Orbit Dash يدخل عالم الأونلاين'], ['ta', 320, 'Orbit Dash இப்போது ஆன்லைனில்'], ['uk', 320, 'Orbit Dash виходить в онлайн']]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 } });
    const page = await ctx.newPage(), w = watch(page), tag = `${lang} ${width}`;
    await page.goto(`./?lang=${lang}#first-online`);
    await expect(page.locator('html')).toHaveAttribute('data-words', lang);
    const li = page.locator('#first-online');
    await expect(li).toHaveClass(/\bopen\b/); await expect(li).toHaveClass(/\bversus\b/);
    await expect(li.locator('h3')).toHaveText(title);
    await expect(li.locator('.tl-when')).toHaveText('10 · 11 · 2026');
    expect(await li.locator('.tl-when').evaluate((e) => getComputedStyle(e, '::after').content), tag).toBe('"ONLINE"');
    const d = await li.locator('.tl-pad > p').innerText();
    for (const k of ['Orbit Dash 3.0', 'VERSUS LIVE', 'Google Play', '6yJ7b']) expect(d, tag).toContain(k);
    expect(d, tag).not.toMatch(/App Store|iPhone|iOS/);                                                   // no iPhone version yet — never promised
    if (RTL.includes(lang)) expect(d, tag).toContain('\u20666yJ7b\u2069');
    const links = li.locator('.tl-links a');
    await expect(links).toHaveCount(2);
    expect(await links.nth(0).getAttribute('href'), tag).toMatch(/^https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.lewydo\.orbitdash.*utm_source%3Dlewydo/);
    expect(await links.nth(1).getAttribute('href'), tag).toMatch(new RegExp(`/play/\\?utm_source=lewydo&utm_medium=studio_site.*lang=${lang}`));
    expect((await links.nth(1).textContent()).trim(), tag).toBe((await page.locator('#orbitdash .ctas .btn-cyan').textContent()).trim());   // «Play in browser» — the same words as the world's button
    // the usual dot (23 px, centred like the others), no thumbnail; the card has the only glowing edge on the line
    expect(await li.evaluate((e) => getComputedStyle(e, '::before').backgroundImage), tag).toBe('none');
    await expect(li.locator('.tl-thumb'), tag).toHaveCount(0);
    const dot = await li.evaluate((e) => { const c = getComputedStyle(e, '::before'); return { w: parseFloat(c.width), h: parseFloat(c.height), top: parseFloat(c.top) }; });
    expect(dot.w, tag).toBe(23); expect(Math.abs(dot.top + dot.h / 2 - 37.5), tag).toBeLessThanOrEqual(.5);
    // …and on the line itself, across it (10.11.2026, owner: at ≥ 900 px the online dot sat 4.5 px off — the wide layout had no rule for it)
    const off = await li.evaluate((e) => { const c = getComputedStyle(e, '::before'), tl = e.closest('.tl'), l = getComputedStyle(tl, '::before');
      const dx = e.getBoundingClientRect().left + parseFloat(c.left) + parseFloat(c.marginLeft) + parseFloat(c.width) / 2;
      const lx = tl.getBoundingClientRect().left + parseFloat(l.left) + parseFloat(l.marginLeft) + parseFloat(l.width) / 2; return dx - lx; });
    expect(Math.abs(off), tag).toBeLessThanOrEqual(.5);
    expect(await li.locator('.tl-card').evaluate((e) => getComputedStyle(e).boxShadow), tag).toContain('0, 229, 255');
    for (const el of await li.locator('.tl-head, .tl-pad > p, .tl-links a').all()) {                      // nothing spills out of the card
      const [r, c] = await Promise.all([el.boundingBox(), li.locator('.tl-card').boundingBox()]);
      expect(r.x >= c.x - 1 && r.x + r.width <= c.x + c.width + 1, tag).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth), tag).toBeLessThanOrEqual(width);
    expect([...w.ext], tag).toEqual([]);
    expect(w.errs, tag).toEqual([]);
    await ctx.close();
  }
});

// 17.11.2026 — our first video from a creator: FablessBridge (X) offered to make a video for Orbit Dash for free, and made it — «Orbit Dash in 30 seconds».
// The newest entry (after #first-online); our own film emblem is the dot and the thumbnail — on the line, centred, at 390 and 1440, either side, RTL;
// 29.11.2026 (owner): his two trailers — Orbit Dash and CubePix — in a reel that swipes sideways: our own posters, nothing from YouTube until a tap,
// then YouTube's own player for that very video; the game pills jump the reel and follow it; the X post and his profile — links only
// (nothing from x.com before a tap); the thank-you carries the founder's sign; the paper plane never sits on the card; 320 px
test('the story: our first video from a creator (17.11.2026) — the film emblem on the line, his two trailers in a sideways reel (YouTube on a tap), the X links; RTL; 320 px', async ({ browser, request }) => {
  test.setTimeout(180_000);
  // 07.12.2026 (owner: «поприбирай іконки пунктів — тут звичайні пункти»): the usual green dot, no thumbnail
  for (const f of ['fb-orbitdash', 'fb-cubepix']) { const r = await request.get(`./assets/story/${f}.webp`); expect(r.status()).toBe(200); expect((await r.body()).length).toBeLessThan(80 * 1024); }
  const TITLE = { uk: 'Перше відео про нашу гру від автора', en: 'Our first video from a creator' };
  for (const [lang, width] of [['uk', 390], ['en', 1440], ['uk', 1440], ['ar', 390], ['he', 1440], ['ta', 320], ['uk', 320]]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 } });
    const page = await ctx.newPage(), w = watch(page), tag = `${lang} ${width}`, media = [];
    await page.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>YouTube</title>' }));
    await page.goto(`./?lang=${lang}#first-video`);
    await expect(page.locator('html')).toHaveAttribute('data-words', lang);
    const li = page.locator('#first-video');
    await expect(li).toHaveClass(/\bopen\b/); await expect(li).toHaveClass(/\bfilm\b/);
    expect(await li.evaluate((e) => [e.previousElementSibling?.id, e.nextElementSibling?.id]), tag).toEqual(['first-online', 'million']);   // by date; #million (29.11) after it
    if (TITLE[lang]) await expect(li.locator('h3')).toHaveText(TITLE[lang]);
    await expect(li.locator('.tl-when')).toHaveText('17 · 11 · 2026');
    const d = await li.locator('.tl-pad > p').first().innerText(), d2 = await li.locator('.tl-pad > p').nth(1).innerText(), thanks = await li.locator('.tl-thanks p').innerText();
    for (const k of ['FablessBridge', 'Orbit Dash in 30 seconds', 'MOSSLIGHT', 'THE LAST TOCCATA']) expect(d, tag).toContain(k);
    expect(thanks, tag).toContain('FablessBridge'); expect(d2, tag).toContain('CubePix');
    if (RTL.includes(lang)) { expect(d, tag).toContain('⁦FablessBridge⁩'); expect(thanks, tag).toContain('⁦FablessBridge⁩'); }
    await expect(li.locator('.tl-thanks footer')).toHaveText(await page.locator('#first-live .tl-thanks footer').innerText());   // the same sign as the other thank-yous
    const links = li.locator('.tl-links a');
    await expect(links).toHaveCount(2);
    await expect(links.nth(0)).toHaveAttribute('href', 'https://x.com/FablessBridge/status/2122724243242910002');
    await expect(links.nth(1)).toHaveAttribute('href', 'https://x.com/FablessBridge'); await expect(links.nth(1)).toHaveText('@FablessBridge');
    await expect(links.nth(1).locator('span')).toHaveAttribute('dir', 'ltr');
    for (let i = 0; i < 2; i++) await expect(links.nth(i).locator('svg')).toHaveCount(1);
    // the reel: two 16:9 trailers, ours as posters; sideways inside the card, never the page
    const reel = li.locator('.tl-reel'), yt = reel.locator('.tl-yt'), pills = li.locator('.tl-reel-nav button');
    await expect(yt).toHaveCount(2); await expect(li.locator('video')).toHaveCount(0);
    await expect(yt.nth(0)).toHaveAttribute('data-yt', 'I9x4CkwxJ6A'); await expect(yt.nth(1)).toHaveAttribute('data-yt', 'UEJ5IWtvK1A');
    await expect(yt.nth(0).locator('> img')).toHaveAttribute('src', '/assets/story/fb-orbitdash.webp'); await expect(yt.nth(1).locator('> img')).toHaveAttribute('src', '/assets/story/fb-cubepix.webp');
    await expect(yt.nth(0).locator('button')).toHaveAttribute('aria-label', /FablessBridge/); await expect(yt.nth(1).locator('button')).toHaveAttribute('aria-label', /CubePix/);
    await expect(pills).toHaveCount(2); await expect(pills.nth(0)).toHaveText('Orbit Dash'); await expect(pills.nth(1)).toHaveText('CubePix');
    await expect(pills.nth(0)).toHaveAttribute('aria-current', 'true');
    expect(await yt.nth(0).evaluate((e) => { const r = e.getBoundingClientRect(); return Math.round(r.width / r.height * 100); }), tag).toBe(178);
    const [rb, cb] = await Promise.all([reel.boundingBox(), li.locator('.tl-card').boundingBox()]);
    expect(rb.x >= cb.x - 1 && rb.x + rb.width <= cb.x + cb.width + 1, tag).toBe(true);
    expect(await reel.evaluate((e) => e.scrollWidth > e.clientWidth + 20), tag).toBe(true);                  // the second one is off to the side, peeking
    const inside = (i) => page.evaluate((i) => { const r = document.querySelector('#fbReel').getBoundingClientRect(), f = document.querySelectorAll('#fbReel .tl-yt')[i].getBoundingClientRect();
      return f.left >= r.left - 1 && f.right <= r.right + 1; }, i);
    expect(await inside(0), tag).toBe(true); expect(await inside(1), tag).toBe(false);
    await pills.nth(1).click();                                                                         // the CubePix pill → the reel slides to it
    await expect.poll(() => inside(1), tag).toBe(true);
    await expect(pills.nth(1)).toHaveAttribute('aria-current', 'true'); await expect(pills.nth(0)).toHaveAttribute('aria-current', 'false');
    await pills.nth(0).click(); await expect.poll(() => inside(0), tag).toBe(true);
    expect([...w.ext], tag).toEqual([]);                                                                // nothing from YouTube yet
    // the usual dot (23 px, centred like the others), no thumbnail
    expect(await li.evaluate((e) => getComputedStyle(e, '::before').backgroundImage), tag).toBe('none');
    await expect(li.locator('.tl-thumb'), tag).toHaveCount(0);
    const dot = await li.evaluate((e) => { const c = getComputedStyle(e, '::before'); return { w: parseFloat(c.width), h: parseFloat(c.height), top: parseFloat(c.top) }; });
    expect(dot.w, tag).toBe(23); expect(Math.abs(dot.top + dot.h / 2 - 37.5), tag).toBeLessThanOrEqual(.5);
    const off = await li.evaluate((e) => { const c = getComputedStyle(e, '::before'), tl = e.closest('.tl'), l = getComputedStyle(tl, '::before');
      const r = e.getBoundingClientRect(), lr = tl.getBoundingClientRect();
      const dx = (c.left !== 'auto' ? r.left + parseFloat(c.left) : r.right - parseFloat(c.right) - parseFloat(c.width)) + parseFloat(c.marginLeft) + parseFloat(c.width) / 2;
      const lx = (l.left !== 'auto' ? lr.left + parseFloat(l.left) : lr.right - parseFloat(l.right) - parseFloat(l.width)) + parseFloat(l.marginLeft) + parseFloat(l.width) / 2; return dx - lx; });
    expect(Math.abs(off), tag).toBeLessThanOrEqual(.5);
    for (const el of await li.locator('.tl-head, .tl-pad > p, .tl-links a').all()) {                      // nothing spills out of the card
      const [r, c] = await Promise.all([el.boundingBox(), li.locator('.tl-card').boundingBox()]);
      expect(r.x >= c.x - 1 && r.x + r.width <= c.x + c.width + 1, tag).toBe(true);
    }
    // the paper plane («Write to us») never sits on the card's buttons or the video's controls
    await li.locator('.tl-links').scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
    expect(await page.evaluate(() => { const f = document.getElementById('ctPlane'); if (!f || f.classList.contains('off')) return [];
      const r = f.getBoundingClientRect(); return [...document.querySelectorAll('#first-video .tl-links a')].filter((e) => { const b = e.getBoundingClientRect();
        return r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom; }).map((e) => e.textContent.trim()); }), tag).toEqual([]);
    // a tap opens YouTube's own player for that very video — and still nothing from x.com
    await yt.nth(0).locator('button').click();
    await expect(yt.nth(0).locator('iframe')).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/I9x4CkwxJ6A?autoplay=1&rel=0&playsinline=1');
    await expect(yt.nth(1).locator('iframe')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), tag).toBeLessThanOrEqual(width);
    expect([...w.ext], tag).toEqual(['https://www.youtube-nocookie.com']);
    expect(w.errs.filter((e) => !/play\(\)|NotAllowedError|NotSupportedError/.test(e)), tag).toEqual([]);
    await ctx.close();
  }
});

// 29.11.2026 — a million views on TikTok (owner 29.11.2026: «набрало 1 млн за місяць… витратив я на це десь 30к грн»; «сьогоднішня дата»): our clip of
// THE LAST TOCCATA (posted 11.11). The newest entry (after #first-video); our own «1M» emblem is the dot and the thumbnail — on the line, centred,
// at 390 and 1440, either side, RTL; a 1M badge on the date; the clip is our own vertical file: no poster until the story is unfolded, nothing of the
// video until a tap; TikTok and YouTube — links only (nothing from either before a tap); the founder's sign; the paper plane never sits on the buttons; 320 px
test('the story: a million views on TikTok (29.11.2026) — the 1M emblem on the line, our own 9:16 clip on a tap, TikTok and YouTube links; RTL; 320 px', async ({ browser, request }) => {
  test.setTimeout(180_000);
  const svg = await request.get('./assets/story/million.svg'); expect(svg.status()).toBe(200);
  const src = await svg.text(); expect(src).toContain('viewBox="0 0 32 32"'); expect(src).toContain('#25F4EE'); expect(src).toContain('#FE2C55'); expect(src).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);
  const mp4 = await request.get('./assets/story/toccata-million.mp4'), jpg = await request.get('./assets/story/toccata-million.jpg');
  expect(mp4.status()).toBe(200); expect(jpg.status()).toBe(200); expect((await mp4.body()).length).toBeLessThan(14 * 1024 * 1024);
  const TITLE = { uk: 'Мільйон переглядів у TikTok', en: 'A million views on TikTok' };
  const MONEY = { uk: '30\u00a0000\u00a0грн', en: '30,000\u00a0UAH' };
  for (const [lang, width] of [['uk', 390], ['en', 1440], ['uk', 1440], ['ar', 390], ['he', 1440], ['ta', 320], ['uk', 320]]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 } });
    const page = await ctx.newPage(), w = watch(page), tag = `${lang} ${width}`, media = [];
    page.on('request', (r) => { if (/\/assets\/story\/toccata-million\./.test(r.url())) media.push(new URL(r.url()).pathname); });
    await page.goto(`./?lang=${lang}#million`);
    await expect(page.locator('html')).toHaveAttribute('data-words', lang);
    const li = page.locator('#million');
    await expect(li).toHaveClass(/\bopen\b/); await expect(li).toHaveClass(/\bmillion\b/);
    expect(await li.evaluate((e) => [e.previousElementSibling?.id, e.nextElementSibling?.id]), tag).toEqual(['first-video', 'space-ball']);   // by date; #space-ball (20.12) after it
    if (TITLE[lang]) await expect(li.locator('h3')).toHaveText(TITLE[lang]);
    await expect(li.locator('.tl-when')).toHaveText('29 · 11 · 2026');
    expect(await li.locator('.tl-when').evaluate((e) => getComputedStyle(e, '::after').content), tag).toBe('"1M"');
    const d = await li.locator('.tl-pad > p').innerText(), thanks = await li.locator('.tl-thanks p').innerText();
    for (const k of ['THE LAST TOCCATA', 'DEMON', lang === 'uk' ? 'грн' : 'UAH']) expect(d, tag).toContain(k);   // the views and what the promotion cost
    if (MONEY[lang]) expect(d, tag).toContain(MONEY[lang]);
    expect(thanks, tag).toContain('DEMON');
    if (RTL.includes(lang)) { expect(d, tag).toContain('⁦THE LAST TOCCATA⁩'); expect(thanks, tag).toContain('⁦DEMON⁩'); }
    await expect(li.locator('.tl-thanks footer')).toHaveText(await page.locator('#first-live .tl-thanks footer').innerText());   // the same sign as the other thank-yous
    const links = li.locator('.tl-links a');
    await expect(links).toHaveCount(2);
    await expect(links.nth(0)).toHaveAttribute('href', 'https://www.tiktok.com/@lewydo_game/video/7706895199229758740');
    await expect(links.nth(1)).toHaveAttribute('href', 'https://youtube.com/shorts/byGRUYK0C-g'); await expect(links.nth(1)).toHaveText('YouTube Shorts');
    await expect(links.nth(1).locator('span')).toHaveAttribute('dir', 'ltr');
    for (let i = 0; i < 2; i++) await expect(links.nth(i).locator('svg')).toHaveCount(1);
    // the clip: ours, 9:16, never by itself; the poster once unfolded, the video only on a tap
    const v = li.locator('video');
    await expect(v).toHaveAttribute('preload', 'none'); await expect(v).toHaveAttribute('controls', '');
    expect(await v.evaluate((e) => e.autoplay || e.muted), tag).toBe(false);
    await expect(v.locator('source')).toHaveAttribute('src', '/assets/story/toccata-million.mp4');
    await expect(v).toHaveAttribute('aria-label', /THE LAST TOCCATA/);
    await expect.poll(() => v.evaluate((e) => e.getAttribute('poster')), tag).toBe('/assets/story/toccata-million.jpg');
    expect(media.filter((m) => m.endsWith('.mp4')), tag).toEqual([]);
    expect(await v.evaluate((e) => { const r = e.getBoundingClientRect(); return Math.round(r.width / r.height * 100); }), tag).toBe(56);
    const [vb, cb] = await Promise.all([v.boundingBox(), li.locator('.tl-card').boundingBox()]);
    expect(vb.x >= cb.x - 1 && vb.x + vb.width <= cb.x + cb.width + 1, tag).toBe(true);
    // the emblem is the dot (32 px, centred like the others) and the thumbnail
    expect(await li.evaluate((e) => getComputedStyle(e, '::before').backgroundImage), tag).toContain('/assets/story/million.svg');
    const th = li.locator('.tl-thumb'); await expect(th).toHaveAttribute('src', '/assets/story/million.svg');
    await expect.poll(() => th.evaluate((e) => e.complete && e.naturalWidth > 0), tag).toBe(true);
    const dot = await li.evaluate((e) => { const c = getComputedStyle(e, '::before'); return { w: parseFloat(c.width), h: parseFloat(c.height), top: parseFloat(c.top) }; });
    expect(dot.w, tag).toBe(32); expect(Math.abs(dot.top + dot.h / 2 - 37.5), tag).toBeLessThanOrEqual(.5);
    const off = await li.evaluate((e) => { const c = getComputedStyle(e, '::before'), tl = e.closest('.tl'), l = getComputedStyle(tl, '::before');
      const r = e.getBoundingClientRect(), lr = tl.getBoundingClientRect();
      const dx = (c.left !== 'auto' ? r.left + parseFloat(c.left) : r.right - parseFloat(c.right) - parseFloat(c.width)) + parseFloat(c.marginLeft) + parseFloat(c.width) / 2;
      const lx = (l.left !== 'auto' ? lr.left + parseFloat(l.left) : lr.right - parseFloat(l.right) - parseFloat(l.width)) + parseFloat(l.marginLeft) + parseFloat(l.width) / 2; return dx - lx; });
    expect(Math.abs(off), tag).toBeLessThanOrEqual(.5);
    for (const el of await li.locator('.tl-head, .tl-pad > p, .tl-links a').all()) {                      // nothing spills out of the card
      const [r, c] = await Promise.all([el.boundingBox(), li.locator('.tl-card').boundingBox()]);
      expect(r.x >= c.x - 1 && r.x + r.width <= c.x + c.width + 1, tag).toBe(true);
    }
    // the paper plane («Write to us») never sits on the card's buttons
    await li.locator('.tl-links').scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
    expect(await page.evaluate(() => { const f = document.getElementById('ctPlane'); if (!f || f.classList.contains('off')) return [];
      const r = f.getBoundingClientRect(); return [...document.querySelectorAll('#million .tl-links a')].filter((e) => { const b = e.getBoundingClientRect();
        return r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom; }).map((e) => e.textContent.trim()); }), tag).toEqual([]);
    // a tap plays our own file — and still nothing from tiktok.com or youtube.com
    await v.evaluate((e) => { e.play().catch(() => {}); });
    await expect.poll(() => media.some((m) => m.endsWith('.mp4')), tag).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), tag).toBeLessThanOrEqual(width);
    expect([...w.ext], tag).toEqual([]);
    expect(w.errs.filter((e) => !/play\(\)|NotAllowedError|NotSupportedError/.test(e)), tag).toEqual([]);
    await ctx.close();
  }
});

// Space Ball (owner 20.12.2026): the story's entry and the wide card, first on the shelf — Google Play and the App Store in both
test('Space Ball: the story entry (20.12.2026) and the wide card — both stores, RTL, 320 px without sideways scroll', async ({ browser }) => {
  const GP = /^https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.rostislav\.spaceball&/, AS = /^https:\/\/apps\.apple\.com\/app\/apple-store\/id6848209613\?/;
  for (const [w, L] of [[1440, 'uk'], [768, 'de'], [390, 'ar'], [320, 'en']]) {
    const page = await browser.newPage({ viewport: { width: w, height: 900 } }), tag = `${w} ${L}`; await page.goto(`./?lang=${L}#space-ball`);
    const T = JSON.parse(readFileSync(new URL(`../src/i18n/${L}.json`, import.meta.url), 'utf8')).site;
    const li = page.locator('#space-ball'); await expect(li.locator('.tl-links'), tag).toBeVisible();
    expect(await li.evaluate((e) => [e.previousElementSibling?.id, e.nextElementSibling?.id]), tag).toEqual(['million', 'new-look']);   // by date
    await expect(li.locator('h3'), tag).toContainText(T['story.sb.t'].slice(12)); await expect(li, tag).toContainText(T['story.sb.d'].slice(-30));
    await expect(li.locator('a.tl-store').nth(0), tag).toHaveAttribute('href', GP); await expect(li.locator('a.tl-store').nth(1), tag).toHaveAttribute('href', AS);
    // the ball from the icon is the dot (36 px), centred on the line
    expect(await li.evaluate((e) => getComputedStyle(e, '::before').backgroundImage), tag).toContain('/assets/story/space-ball.webp');
    const off = await li.evaluate((e) => { const c = getComputedStyle(e, '::before'), tl = e.closest('.tl'), l = getComputedStyle(tl, '::before'), r = e.getBoundingClientRect(), lr = tl.getBoundingClientRect();
      const mid = (s, b) => (s.left !== 'auto' ? b.left + parseFloat(s.left) : b.right - parseFloat(s.right) - parseFloat(s.width)) + parseFloat(s.marginLeft) + parseFloat(s.width) / 2; return mid(c, r) - mid(l, lr); });
    expect(Math.abs(off), tag).toBeLessThanOrEqual(.5);
    const card = page.locator('.shelf .gcard').first(); await expect(card, tag).toHaveId('game-spaceball'); await card.scrollIntoViewIfNeeded();
    await expect(card.locator('p'), tag).toHaveText(T['game.spaceball.d']);
    await expect(card.locator('a').nth(0), tag).toHaveAttribute('href', GP); await expect(card.locator('a').nth(1), tag).toHaveAttribute('href', AS);
    const b = await card.boundingBox(), s = await page.locator('.shelf').boundingBox(); expect(Math.abs(b.width - s.width), tag).toBeLessThan(1.5);   // the whole row
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), tag).toBeLessThanOrEqual(0);
    await page.close();
  }
});

// CubePix in its new look (owner 27.12.2026: «ми повністю змінили візуальний стиль… пункт історії не кружок зелений, а новий піксик»): the newest
// entry; the new Pix is the dot (48 px, centred on the line) and the thumbnail; the owner's video «then and now» (YouTube's player only on a tap, 28.12) and the photo — ours, 4:3
test('the story: CubePix gets a whole new look (27.12.2026) — the new Pix on the line, the photo of both looks; RTL; 320 px', async ({ browser }) => {
  for (const [w, L] of [[1440, 'uk'], [768, 'de'], [390, 'ar'], [320, 'ta'], [320, 'en']]) {
    const page = await browser.newPage({ viewport: { width: w, height: 900 } }), tag = `${w} ${L}`; await page.goto(`./?lang=${L}#new-look`);
    const T = JSON.parse(readFileSync(new URL(`../src/i18n/${L}.json`, import.meta.url), 'utf8')).site;
    const li = page.locator('#new-look'), img = li.locator('.tl-photo img'); await expect(li, tag).toHaveClass(/\bopen\b/);
    expect(await li.evaluate((e) => [e.previousElementSibling?.id, !e.nextElementSibling]), tag).toEqual(['space-ball', true]);   // by date — the last
    await expect(li.locator('.tl-when'), tag).toHaveText('27 · 12 · 2026'); await expect(li.locator('h3'), tag).toContainText('CubePix');
    await expect(li, tag).toContainText(T['story.look.d'].slice(-30)); await expect(li, tag).toContainText(T['story.look.d2'].slice(-25));
    await img.scrollIntoViewIfNeeded(); await expect.poll(() => img.evaluate((e) => e.complete && e.naturalWidth), tag).toBe(1200);
    await expect(li.locator('figcaption'), tag).toContainText(T['story.look.photo'].slice(-15));
    const yt = li.locator('.tl-yt'), play = yt.locator('button'), vb = await yt.boundingBox(); await expect(play, tag).toHaveAttribute('aria-label', T['story.look.photo']);
    expect(vb.width / vb.height, tag).toBeCloseTo(16 / 9, 1); expect(Math.abs(vb.width - (await li.locator('.tl-reel').boundingBox()).width), tag).toBeLessThan(1);
    await yt.scrollIntoViewIfNeeded(); await expect.poll(() => yt.locator('> img').evaluate((e) => e.complete && e.naturalWidth), tag).toBe(960);
    if (process.env.PNG) await li.screenshot({ path: `${process.env.PNG}/look-${w}-${L}.png` });
    expect(await li.evaluate((e) => getComputedStyle(e, '::before').backgroundImage), tag).toContain('/assets/story/pix-new.webp');
    await expect(li.locator('.tl-thumb'), tag).toHaveAttribute('src', '/assets/story/pix-new.webp');
    await page.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '' }));
    await play.click(); await expect(yt.locator('iframe'), tag).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/2zwjL1G_En0\?/);
    const dot = await li.evaluate((e) => { const c = getComputedStyle(e, '::before'); return [parseFloat(c.width), parseFloat(c.top) + parseFloat(c.height) / 2]; });
    expect(dot, tag).toEqual([48, 37.5]);
    const off = await li.evaluate((e) => { const c = getComputedStyle(e, '::before'), tl = e.closest('.tl'), l = getComputedStyle(tl, '::before'), r = e.getBoundingClientRect(), lr = tl.getBoundingClientRect();
      const mid = (s, b) => (s.left !== 'auto' ? b.left + parseFloat(s.left) : b.right - parseFloat(s.right) - parseFloat(s.width)) + parseFloat(s.marginLeft) + parseFloat(s.width) / 2; return mid(c, r) - mid(l, lr); });
    expect(Math.abs(off), tag).toBeLessThanOrEqual(.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), tag).toBeLessThanOrEqual(0);
    await page.close();
  }
});

// 31.10.2026 (owner): «спочатку перші 3 частини, а потім по 1… або одразу все» — the story folds, and still scales as it grows
test('the story folds: the first 3, then one more at a time (under the finger) or all of it; collapse; links open their entry; RTL; 320 px; reduced motion', async ({ browser }) => {
  test.setTimeout(240_000);
  const LINKS = ['languages-82', 'first-live', 'web', 'first-sale', 'app-store', 'first-fan', 'first-twitch', 'first-ios', 'first-online', 'first-video', 'million', 'space-ball', 'new-look'];
  const vis = (page) => page.evaluate(() => [...document.querySelectorAll('#tl .tl-i')].filter((l) => !l.hidden).length);
  const focused = (page, i) => page.evaluate((i) => document.activeElement === document.querySelectorAll('#tl .tl-i')[i].querySelector('.tl-tog'), i);
  // the reveal's own animations (scripted; CSS transitions such as a dot lighting up don't count)
  const moving = (page) => page.evaluate(() => document.getAnimations().filter((a) => !(a instanceof CSSTransition) && !(a instanceof CSSAnimation) && a.playState === 'running' && a.effect?.target?.closest?.('#story')).length);
  for (const [width, height, rm] of [[390, 844], [1440, 900], [390, 844, 'reduce']]) {
    const tag = `${width}${rm ? ' reduce' : ''}`;
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: rm || 'no-preference' });
    const page = await ctx.newPage(), w = watch(page);
    await page.goto('./?lang=uk');
    await expect(page.locator('html')).toHaveAttribute('data-words', 'uk');
    const items = page.locator('#tl .tl-i'), N = await items.count(), one = page.locator('#tlOne'), all = page.locator('#tlAll');
    expect(N, tag).toBeGreaterThanOrEqual(16);
    // folded: the first 3 entries, the rest in the HTML (search engines) but hidden; the slot shows the next one's title
    expect(await vis(page), tag).toBe(3);
    expect(await page.locator('#tl .tl-i[hidden]').count(), tag).toBe(N - 3);
    await expect(all).toHaveText(`Показати всю історію · ще ${N - 3}`); await expect(all).toHaveAttribute('aria-expanded', 'false');
    await expect(one).toContainText('Показати ще одну'); await expect(one.locator('.tl-pt')).toHaveText(await items.nth(3).locator('h3').textContent());
    await expect(page.locator('#tlFold')).toBeHidden();
    // one more: exactly one appears, takes the focus, and the button stays under the finger
    await one.scrollIntoViewIfNeeded(); await page.evaluate(() => document.querySelector('#tlOne').scrollIntoView({ block: 'center', behavior: 'instant' }));
    const y0 = (await one.boundingBox()).y;
    await one.click();
    expect(await moving(page) > 0, tag).toBe(!rm);                                                      // reduced motion: nothing moves
    expect(await vis(page), tag).toBe(4);
    expect(await focused(page, 3), tag).toBe(true);
    await page.waitForTimeout(700);
    expect(Math.abs((await one.boundingBox()).y - y0), tag).toBeLessThanOrEqual(2);
    await expect(page.locator('#tlSay')).toHaveText(`ще ${N - 4}`);
    await expect(all).toHaveText(`Показати всю історію · ще ${N - 4}`);
    await expect(page.locator('#tlFold')).toBeVisible();
    await page.keyboard.press('Tab'); await expect(one).toBeFocused();                                  // one Tab back to «Show one more»
    // the whole story: every entry (the newest too), still closed cards; «Collapse the story» floats
    await all.click();
    expect(await vis(page), tag).toBe(N);
    await expect(items.last()).toBeVisible();
    await expect(all).toHaveAttribute('aria-expanded', 'true'); await expect(all).toHaveText('Згорнути історію');
    await expect(page.locator('#tlSay')).toHaveText('ще 0');                                            // words, not a bare «+12»
    expect(await page.locator('.tl-tog[aria-expanded="true"]').count(), tag).toBe(0);
    expect(await page.locator('#tlMore').evaluate((e) => getComputedStyle(e).position), tag).toBe('sticky');
    await expect(one).toBeHidden(); await expect(page.locator('#tlFold')).toBeHidden();
    // fold back
    await page.waitForTimeout(500); await all.click();
    expect(await vis(page), tag).toBe(3);
    await expect(all).toBeFocused(); await expect(page.locator('#tlSay')).toHaveText(`ще ${N - 3}`);
    // a link to an entry, on a cold load: everything up to it shows, it opens, and it stands under the header
    for (const id of LINKS) {
      await page.goto('about:blank'); await page.goto(`./?lang=uk#${id}`);
      await expect(page.locator('html')).toHaveAttribute('data-words', 'uk');
      const li = page.locator('#' + id), i = await li.evaluate((e) => [...e.parentNode.children].indexOf(e));
      await expect(li).toHaveClass(/\bopen\b/);
      expect(await vis(page), `${tag} #${id}`).toBe(i + 1);
      await expect.poll(async () => Math.abs((await li.boundingBox()).y - 72), `${tag} #${id}`).toBeLessThanOrEqual(2);   // scroll-padding-top
    }
    // and a link followed on the page itself, to an entry that is still folded: everything up to it shows, it opens, under the header.
    // Without hidden="until-found" (Safari, Firefox) — Chrome's own find-and-reveal would otherwise do half the work for the script
    await page.addInitScript(() => { for (const o of [HTMLElement.prototype, Element.prototype, Node.prototype]) delete o.onbeforematch; });
    await page.goto('about:blank'); await page.goto('./?lang=uk');
    await expect(page.locator('html')).toHaveAttribute('data-words', 'uk');
    expect(await page.evaluate(() => 'onbeforematch' in document.body), tag).toBe(false);
    expect(await vis(page), tag).toBe(3);
    expect(await page.locator('#tl .tl-i[hidden="until-found"]').count(), tag).toBe(0);
    const sale = page.locator('#first-sale'), si = await sale.evaluate((e) => [...e.parentNode.children].indexOf(e));
    await page.evaluate(() => { location.hash = 'first-sale'; });
    await expect(sale).toHaveClass(/\bopen\b/);
    expect(await vis(page), tag).toBe(si + 1);
    await expect.poll(async () => Math.abs((await sale.boundingBox()).y - 72), tag).toBeLessThanOrEqual(2);
    // tapping «Show one more» in a steady rhythm to the very end never lands on «Collapse the story»: the last card takes the slot's place
    await page.evaluate(() => document.querySelector('#tlOne').scrollIntoView({ block: 'center', behavior: 'instant' }));
    const ob = await one.boundingBox(), fx = ob.x + ob.width / 2, fy = ob.y + ob.height / 2;
    for (let k = si + 1; k < N - 1; k++) { await page.mouse.click(fx, fy); await page.waitForTimeout(500); expect(await vis(page), `${tag} tap ${k}`).toBe(k + 1); }
    await page.mouse.click(fx, fy); await page.evaluate(() => document.querySelector('#tlAll').click());   // the last one, and at once «Collapse»:
    expect(await vis(page), `${tag} guard`).toBe(N);                                                    // it waits a moment
    await page.waitForTimeout(500);
    await expect(page.locator('#tlSay')).toHaveText('ще 0');
    expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('#tlMore'), [fx, fy]), tag).toBe(false);
    await page.mouse.click(fx, fy); await page.waitForTimeout(500); await page.mouse.click(fx, fy);
    expect(await vis(page), tag).toBe(N);
    expect([...w.ext], tag).toEqual([]);
    expect(w.errs, tag).toEqual([]);
    await ctx.close();
  }
  // right to left: the line, the slot and the ring mirror; the count speaks Arabic
  { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage(), w = watch(page);
    await page.goto('./?lang=ar');
    await expect(page.locator('html')).toHaveAttribute('data-words', 'ar'); await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    expect(await vis(page)).toBe(3);
    await page.locator('#tlOne').scrollIntoViewIfNeeded();
    const ring = await page.locator('.tl-ring').boundingBox(), slot = await page.locator('#tlOne').boundingBox();
    expect(ring.x).toBeGreaterThan(slot.x + slot.width);                                                 // the line is on the right
    await page.click('#tlOne');
    expect(await vis(page)).toBe(4);
    const N = await page.locator('#tl .tl-i').count();
    await expect(page.locator('#tlSay')).toHaveText(`${N - 4} أخرى`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    expect(w.errs).toEqual([]);
    await ctx.close(); }
  // a small phone: nothing scrolls sideways — folded, after one more, all of it
  { const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } });
    const page = await ctx.newPage(), w = watch(page), sw = () => page.evaluate(() => document.documentElement.scrollWidth);
    await page.goto('./?lang=uk');
    await expect(page.locator('html')).toHaveAttribute('data-words', 'uk');
    await page.locator('#tlOne').scrollIntoViewIfNeeded(); expect(await sw()).toBeLessThanOrEqual(320);
    await page.click('#tlOne'); await page.waitForTimeout(500); expect(await sw()).toBeLessThanOrEqual(320);
    await page.click('#tlAll'); expect(await sw()).toBeLessThanOrEqual(320);
    expect(w.errs).toEqual([]);
    await ctx.close(); }
});

test('the loader credits — the Lewydo standard: a fourth phone on the brand page, its numbers, brand.json and the text for Claude', async ({ page, request }) => {
  const w = watch(page);
  await page.goto('./brand/?lang=uk');
  await expect(page.locator('.phones .ph')).toHaveCount(4);                                // splash, loader, About us, menu
  const cr = page.locator('.scr-loader .ld-credits span');
  await expect(cr).toHaveText(['Powered by LibGDX', 'Developed by Lewydo™', 'Version 1.0.0']);
  const st = await page.locator('.scr-loader .ld-credits').evaluate((e) => { const c = getComputedStyle(e);
    return [c.fontFamily.split(',')[0].replace(/"/g, ''), c.fontWeight, c.fontSize, c.lineHeight, c.color, e.offsetTop, e.offsetHeight, e.offsetWidth]; });
  expect(st).toEqual(['Inter', '500', '10px', '12px', 'rgba(255, 255, 255, 0.25)', 736, 36, 360]);   // Figma: 360×36, 28 above the bottom of 800
  expect(await page.evaluate(() => document.fonts.check('500 10px Inter'))).toBe(true);    // the page's own Inter, no third party
  await expect(page.locator('.ph').nth(1).locator('h3 span')).toHaveText('Хто створив');
  await expect(page.locator('[data-t="b.num.5"]')).toContainText('Powered by LibGDX');
  await expect(page.locator('#promptText')).toContainText('Loader: on the screen right after the splash');
  const B = await (await request.get('./brand/brand.json')).json();
  expect(B.loader.credits.lines).toEqual(['Powered by LibGDX', 'Developed by Lewydo™', 'Version {versionName}']);
  expect(B.loader.credits.box).toMatchObject({ width: 360, height: 36, bottom: 28 });
  expect(B.loader.credits.opacity).toBe(0.25);
  expect(w.errs).toEqual([]);
});

// docs/process/install-source.md: every link from the studio page to a game says where it came from, or Firebase shows (direct). And since
// 06.11.2026 each game is its own origin with its own memory of the language — so the link says that too: ?lang= of the page, English as well,
// after the mark, the anchor last; the language switcher keeps every one of them current
test('every link to a game carries the studio mark and the page\'s language', async ({ page }) => {
  const w = watch(page);
  const links = () => page.evaluate(([od, cp]) => [...document.querySelectorAll('a[href]')].map((a) => a.href)
    .filter((h) => h.startsWith(od + '/') || h.startsWith(cp + '/') || /details\?id=com\.lewydo\.(cubepix|orbitdash)\b/.test(h)), [OD, CP]);
  const check = async (L) => { const hs = await links(); expect(hs.length).toBeGreaterThan(14);
    for (const h of hs) { const u = new URL(h);
      if (u.hostname === 'play.google.com') { expect(h, h).toContain('referrer=utm_source%3Dlewydo%26utm_medium%3Dstudio_site'); continue; }   // the store: its own mark
      expect(u.searchParams.get('lang'), h).toBe(L);
      if (!u.pathname.endsWith('/privacy.html')) expect(u.search, h).toMatch(new RegExp(`^\\?${MARK}&lang=`)); } };   // the site, the web game, the holiday cards; privacy — the language only
  await page.goto('./?lang=en'); await check('en');
  await page.locator('#langBtn').click(); await page.locator('#langMenu button[data-lang="uk"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-words', 'uk'); await check('uk');
  await page.goto('./?lang=ar'); await expect(page.locator('html')).toHaveAttribute('data-words', 'ar'); await check('ar');
  await expect(page.locator('.pix-meet')).toHaveAttribute('href', `${CP}/?${MARK}&lang=ar#pix`);
  await expect(page.locator('.foot-links a[href="/brand/"]')).toHaveCount(1);                           // our own pages: plain paths, as before
  expect(w.errs).toEqual([]);
});

// What Pages serves is the build on disk (tests/serve.mjs swaps the game's origin for the local one only on the way out): the studio at
// https://lewydo.com/, each game at its own subdomain, nothing left of the old shared address (only the repository keeps its name), the mail —
// the domain's own
test('the built pages name the games by their own addresses: lewydo.com, orbitdash.lewydo.com, cubepix.lewydo.com', () => {
  const html = disk('index.html'), brand = disk('brand/index.html'), nf = disk('404.html');
  expect(disk('CNAME')).toBe('lewydo.com\n');
  for (const [f, s] of [['index.html', html], ['brand/index.html', brand], ['404.html', nf], ['brand/brand.json', disk('brand/brand.json')]]) {
    expect(s, f).not.toMatch(/\/Game-(Orbit-Dash|CubePix)\//);
    expect(s, f).not.toContain('roshevasternin@gmail.com');
    expect(s.replaceAll('github.com/RoShevasternin/roshevasternin.github.io', ''), f).not.toContain('roshevasternin.github.io'); }
  expect(html).toContain('<link rel="canonical" href="https://lewydo.com/">');
  expect(html).toContain('<meta property="og:url" content="https://lewydo.com/">');
  expect(html).toContain('<meta property="og:image" content="https://lewydo.com/assets/og.png">');
  expect(html).toContain('<link rel="alternate" hreflang="uk" href="https://lewydo.com/?lang=uk">');
  expect(brand).toContain('<link rel="canonical" href="https://lewydo.com/brand/">');
  expect(brand).toContain('<span class="ab-url">lewydo.com</span>');                                 // About us: the address under «Our website»
  expect(brand).toContain('<span data-t="b.where.4.d"><a href="/">lewydo.com</a>');                  // «On our site» — the site's own address
  expect(brand).toContain('https://lewydo.com/brand/brand.json — every number');                     // the text for Claude in another project
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
  expect([ld.url, ld.logo, ld.email]).toEqual(['https://lewydo.com/', 'https://lewydo.com/assets/icon-512.png', 'hello@lewydo.com']);
  expect(html.match(/mailto:[^"]+/g)).toEqual(['mailto:hello@lewydo.com', 'mailto:Lilyadesign05@gmail.com', 'mailto:hello@lewydo.com']);   // Vlad's card, Lilya's, «Write to us»
  expect(html).toContain(`SRC = '${OD_REAL}/play/embed.html'`);                                      // the live game, from its own site
  expect(html).toContain(`src="${OD_REAL}/assets/media/poster.webp"`);
  // every link to a game, before any script runs: the game's own address, the studio mark (not on the privacy pages), the page's language
  // (English) and data-lang-link, so src/lang.js keeps the language current
  const links = [...html.matchAll(/<a\b[^>]*\bhref="(https:\/\/(?:orbitdash|cubepix)\.lewydo\.com\/[^"]*)"[^>]*>/g)];
  expect(links.length).toBeGreaterThan(14);
  for (const [a, href] of links) { const h = href.replace(/&amp;/g, '&');
    expect(a, h).toMatch(new RegExp(`\\sdata-lang-link="${h.includes('cubepix') ? 'cp' : 'od'}"`));
    expect(new URL(h).searchParams.get('lang'), h).toBe('en');
    if (!h.includes('/privacy.html')) expect(h, h).toContain(`?${MARK}&lang=en`); }
  const B = JSON.parse(disk('brand/brand.json'));
  expect([B.page, B.about.links.site, B.about.layout.address.text, B.socials.email]).toEqual(['https://lewydo.com/brand/', 'https://lewydo.com/', 'lewydo.com', 'hello@lewydo.com']);
});

// Orbit Dash's live game is another origin (since 06.11.2026; the page's side — src/index.html, «Orbit Dash: сама гра»; the game's —
// Game-Orbit-Dash-PRIVATE site/src/embed.js). The page sends only to the game's origin and hears only its own frame from that origin; the
// game hears only its parent from the studio, its own origin or localhost. So: a frame that ends up on another origin is neither told nor
// heard, and a page on an origin the game doesn't know is not heard by the game (the stand-in here, the real game with OD_SITE).
test('the live game is its own origin: the page talks only to it, hears only it, and a wrong origin is ignored both ways', async ({ page, browser }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const w = watch(page);
  const L = JSON.parse(disk('src/orbitdash.json')).levels, uk = JSON.parse(disk('src/i18n/uk.json')).site;
  const odd = L.find((l) => l.col === 'halloween');                                                  // a level the trailer never shows by itself
  await page.goto('./?lang=uk');
  await page.locator('#orbitdash').scrollIntoViewIfNeeded();
  await expect(page.locator('#odScreen iframe')).toHaveAttribute('src', `${OD}/play/embed.html?lang=uk`);   // the game's own origin, the page's language
  await expect(page.locator('#odScreen')).toHaveClass(/\bready\b/, { timeout: 30_000 });            // the handshake — across origins
  const game = () => page.frame({ url: /embed\.html/ });
  expect(await game().evaluate(() => location.origin)).toBe(OD);
  expect(new URL(page.url()).origin).not.toBe(OD);
  const tap = () => game().evaluate((real) => real ? (document.querySelector('#odx .tap span') || {}).textContent
    : (got.filter((m) => m.od === 'labels').pop() || {}).tap, REAL_OD).catch(() => null);
  await expect.poll(tap, { timeout: 15_000 }).toBe(uk['od.tap']);                                  // the page's words reached the game
  const level = () => (REAL_OD ? game().evaluate(() => { const i = window.__orbitDev.current.beatInfo(); return i && i.id; })
    : game().evaluate(() => (got.filter((m) => m.od === 'level').pop() || {}).id)).catch(() => null);
  await page.locator('#odNext').click();                                                             // an arrow → a level in the game: the channel works
  const t1 = await page.locator('#odNow').textContent(), picked = L.find((l) => l.name === t1);
  await expect.poll(level, { timeout: 15_000 }).toBe(picked.id);
  if (!REAL_OD) expect(await game().evaluate(() => refused)).toEqual([]);                            // …and the game heard the page (localhost)
  // the frame is taken to another origin (a link inside it, a redirect): what it says from there is not heard, and the page's messages,
  // addressed to the game's origin only, never reach it (the browser drops them)
  const ELSE = 'https://elsewhere.example';
  await page.route(`${ELSE}/**`, (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><script>var got = [];
    addEventListener('message', function (e) { got.push(e.data); });
    parent.postMessage({ od: 'ready' }, '*'); parent.postMessage({ od: 'state', mode: 'watch', level: '${odd.id}' }, '*');
    setInterval(function () { parent.postMessage({ od: 'tick', t: 1, end: 9, level: '${odd.id}' }, '*'); }, 50);</script>` }));
  await game().goto(`${ELSE}/frame.html`);
  const other = page.frame({ url: /elsewhere\.example/ });
  await page.waitForTimeout(500);
  expect(await page.locator('.od-box').evaluate((b) => b.style.getPropertyValue('--odc'))).not.toBe('#' + odd.palette.player);   // its «state» and «tick» changed nothing
  const before = await page.locator('#odNow').textContent();
  await page.locator('#odNext').click();                                                             // an arrow → a «level» message for the game
  await expect(page.locator('#odNow')).not.toHaveText(before);
  await page.waitForTimeout(500);
  expect(await other.evaluate(() => got)).toEqual([]);                                               // …which the other origin never got
  expect(w.errs.filter((e) => !/target origin provided .* does not match the recipient window's origin/.test(e))).toEqual([]);
  expect([...w.ext]).toEqual([ELSE]);                                                                 // nothing else left our own origins
  // the game's side: the studio page on an origin the game doesn't know (http://[::1] — not lewydo.com, not localhost / 127.0.0.1).
  // It still says ready (nothing private), but hears nothing: no words, no level
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), p2 = await ctx.newPage();
  const STRANGER = `http://[::1]:${SITE_PORT}`;
  await p2.goto(`${STRANGER}/?lang=uk`);
  await p2.locator('#orbitdash').scrollIntoViewIfNeeded();
  await expect(p2.locator('#odScreen')).toHaveClass(/\bready\b/, { timeout: 30_000 });
  await p2.locator('#odNext').click();
  await p2.waitForTimeout(1500);
  const g2 = p2.frame({ url: /embed\.html/ });
  if (REAL_OD) {
    expect(await g2.evaluate(() => (document.querySelector('#odx .tap span') || {}).textContent)).toBe('TAP TO PLAY');   // its own words, not the page's
    expect(await g2.evaluate(() => { const i = window.__orbitDev.current.beatInfo(); return i && i.id; })).not.toBe(odd.id);
  } else {
    expect(await g2.evaluate(() => got)).toEqual([]);
    expect(await g2.evaluate(() => refused)).toContain(STRANGER);
  }
  await ctx.close();
});

// the visit counter (owner 12.11.2026): every page sends exactly one anonymous message — five fields, a coarse source, nothing else;
// the TikTok bio links to the bare lewydo.com/, so the TikTok in-app browser (no referrer) must still say «tiktok»
test('the visit counter: one anonymous message per page — five fields, a coarse source label, nothing that points at a person', async ({ browser }) => {
  const open = async (url, { ua, referer } = {}) => {
    const ctx = await browser.newContext(ua ? { userAgent: ua } : {}), page = await ctx.newPage(), w = watch(page);
    await page.goto(url, referer ? { referer } : {});
    await expect.poll(() => w.hits.length).toBeGreaterThan(0);
    await page.waitForTimeout(300);
    const res = { hits: [...w.hits], ext: [...w.ext], errs: w.errs };
    await ctx.close(); return res;
  };
  const one = (r) => { expect(r.hits).toHaveLength(1); expect(r.ext).toEqual([]); expect(r.errs.filter((e) => !/status of 404/.test(e))).toEqual([]);   // the 404 page's own status is not an error of ours
    const h = r.hits[0]; expect(Object.keys(h).sort()).toEqual(['c', 'e', 'p', 's', 'src']); return h; };
  expect(one(await open('./'))).toEqual({ s: 'st', p: 'home', e: 'view', c: 'none', src: 'none' });            // straight in
  expect(one(await open('./brand/')).p).toBe('other');
  expect(one(await open('./press/')).p).toBe('press');
  expect(one(await open('./privacy.html')).p).toBe('privacy');
  expect(one(await open('./no-such-room')).p).toBe('other');
  const TT = 'Mozilla/5.0 (Linux; Android 13; CUBOT X30 Build/TP1A) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 musical_ly_2023109030 BytedanceWebview/d8a21c6';
  expect(one(await open('./', { ua: TT })).src).toBe('tiktok');                                               // the TikTok bio, no referrer
  expect(one(await open('./', { ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 Instagram 300.0' })).src).toBe('instagram');
  expect(one(await open('./', { referer: 'https://www.google.com/search?q=lewydo' })).src).toBe('google');    // only the kind of site
  expect(one(await open('./', { referer: 'https://orbitdash.lewydo.com/play/' })).src).toBe('orbitdash');
  expect(one(await open('./?utm_source=TikTok&utm_medium=bio')).src).toBe('tiktok');                         // a campaign tag, lower case
  expect(one(await open('./?utm_source=4f9a2b7c1d8e3f60')).src).toBe('none');                                // looks like an id: never taken
  for (const f of ['index.html', 'brand/index.html', 'press/index.html', '404.html', 'privacy.html']) {      // the files on disk say the same
    const js = (disk(f).match(/<script>\/\* Lewydo — our anonymous visit counter[\s\S]*?<\/script>/) || [''])[0];
    expect(js, f).toContain('navigator.sendBeacon(STATS');
    expect(js, f).not.toMatch(/document\.cookie|localStorage|sessionStorage|fetch\(|XMLHttpRequest/);   // the counter keeps and reads nothing
    expect(js, f).toContain('var SUP = /^(open|jar|crypto|itch|patreon)$/;');                             // the «Support» taps: the server's list, nothing else
  }
  const pol = disk('privacy.html');
  expect(pol).toContain('id="visit-counter"');
  expect(pol).toContain('stats.lewydo.com');
  // the policy says what the code sends: a tap in the «Support» block and which one (each target of SUP by name), not a donation
  const said = pol.replace(/\s+/g, ' ');
  for (const w of ['tapped one of the buttons of the “Support” block', 'the Support button that opens it', 'the monobank jar', 'copying the crypto address',
    'itch.io', 'Patreon', 'not whether you donated anything',
    'tapped the paper-plane button or a button of the “Contact” section (write to us, copying the email address, Telegram or Discord) and which one — never what you wrote']) expect(said).toContain(w);
  expect(disk('index.html')).toContain('href="/privacy.html"');                                              // the footer leads to it
});

// the «Support» block (owner 17.11.2026: «how many people tapped support on our sites» — the morning report): a tap on each of its buttons sends
// exactly one more anonymous message — the five fields of a view and t, which button (the server's list: open · jar · crypto · itch · patreon);
// not whether anyone donated. Anything else on the page, or a data-sup that is not on the list, sends nothing
test('the visit counter: a tap in the «Support» block — exactly one message per button, with which button it was, and nothing else', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await ctx.route(/send\.monobank\.ua/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>jar</title>' }));   // the jar's tab: answered here
  await ctx.route(/patreon\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>patreon</title>' }));   // Patreon's tab too
  const page = await ctx.newPage(), w = watch(page);
  await page.goto('./?lang=en');
  await expect.poll(() => w.hits.length).toBe(1);
  expect(w.hits[0]).toEqual({ s: 'st', p: 'home', e: 'view', c: 'none', src: 'none' });
  const tap = async (sel, t) => {
    w.hits.length = 0;
    const pop = t === 'jar' || t === 'patreon' ? ctx.waitForEvent('page') : null;
    await page.locator(sel).click();
    if (pop) { const p2 = await pop; await p2.waitForLoadState(); if (t === 'patreon') expect(p2.url()).toBe('https://www.patreon.com/cw/lewydo/membership'); await p2.close(); }
    await expect.poll(() => w.hits.length, sel).toBe(1);
    await page.waitForTimeout(250);                                                                    // and not a second one
    expect(w.hits, sel).toHaveLength(1);
    expect(Object.keys(w.hits[0]).sort(), sel).toEqual(['c', 'e', 'p', 's', 'src', 't']);
    expect(w.hits[0], sel).toEqual({ s: 'st', p: 'home', e: 'support', c: 'none', src: 'none', t });
  };
  await expect(page.locator('[data-sup]')).toHaveCount(5);                                            // the header and footer pills, the jar, Patreon, «Copy»
  await page.evaluate(() => window.scrollTo(0, 3000)); await page.waitForTimeout(200);
  await tap('.top .top-support', 'open');
  await tap('.foot .support-pill', 'open');
  await tap('#support .ctas a[data-sup="jar"]', 'jar');
  await tap('#support .ctas a[data-sup="patreon"]', 'patreon');
  await tap('#usdtCopy', 'crypto');
  await expect(page.locator('#usdtCopy')).toHaveText('Copied ✓');                                     // the button still does its job
  w.hits.length = 0;                                                                                   // anything else — nothing
  await page.locator('#support h2').click();
  await page.locator('#usdtAddr').click();
  await page.evaluate(() => { const a = document.createElement('button'); a.id = 'stray'; a.setAttribute('data-sup', 'card'); a.textContent = 'x'; document.body.append(a); });
  await page.locator('#stray').click();                                                                // a target off the list is never sent
  await page.waitForTimeout(400);
  expect(w.hits).toEqual([]);
  expect([...w.ext]).toEqual([]);
  expect(w.errs).toEqual([]);
  for (const f of ['brand/', 'press/']) {                                                              // no «Support» block there: nothing to tap
    await page.goto(`./${f}?lang=en`);
    await expect(page.locator('[data-sup]'), f).toHaveCount(0);
  }
  await ctx.close();
});

// the paper plane and the «Contact» section (owner 17.11.2026: «on every site — how many tapped the planes, on which site, from which countries»):
// each button sends exactly one {s, p, e: "contact", c, src, t} — t from the list only; the country is the server's (Cloudflare), nothing here
test('the visit counter: a tap on the paper plane or a contact button — exactly one «contact» message, with which one, on every page', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await ctx.route(/discord\.gg/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>tab</title>' }));   // their tabs: answered here
  const page = await ctx.newPage(), w = watch(page);
  // links are kept from leaving the page (mailto, Telegram in this tab, the plane's /#contact elsewhere): the count is about the tap
  const hold = () => page.evaluate(() => document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="mailto:"], a[href^="https://t.me/"], a.ct-plane[href^="/"]'); if (a) e.preventDefault(); }));
  const tap = async (sel, t, p) => {
    w.hits.length = 0;
    const pop = t === 'discord' ? ctx.waitForEvent('page') : null;                                  // Discord opens a tab
    await page.locator(sel).click();
    if (pop) await (await pop).close();
    await expect.poll(() => w.hits.length, sel).toBe(1);
    await page.waitForTimeout(250);                                                                    // and not a second one
    expect(w.hits, sel).toHaveLength(1);
    expect(w.hits[0], sel).toEqual({ s: 'st', p, e: 'contact', c: 'none', src: 'none', t });
  };
  await page.goto('./?lang=en'); await hold();
  await expect.poll(() => w.hits.length).toBe(1);
  await expect(page.locator('[data-ct]')).toHaveCount(5);                                             // the plane, «Write to us», «Copy», Telegram, Discord
  await page.evaluate(() => window.scrollTo(0, 1600)); await planeOut(page);
  await tap('#ctPlane', 'plane', 'home');
  await page.locator('#contact').scrollIntoViewIfNeeded();
  await tap('#ctWrite', 'mail', 'home');
  await page.waitForTimeout(2200);                                                                     // «Copied ✓» goes back
  await tap('#ctCopy', 'copy', 'home');
  await tap('#contact .ctas a[data-ct="telegram"]', 'telegram', 'home');
  await tap('#contact .social a[data-ct="discord"]', 'discord', 'home');
  await expect(page.locator('.foot [data-ct]')).toHaveCount(0);                                       // the footer's icons are not the section's
  w.hits.length = 0;                                                                                   // anything else — nothing
  await page.locator('#contact h2').click(); await page.locator('#ctMail').click();
  await page.evaluate(() => { const a = document.createElement('button'); a.id = 'stray'; a.setAttribute('data-ct', 'phone'); a.textContent = 'x'; document.body.append(a); });
  await page.locator('#stray').click();                                                                // a target off the list is never sent
  await page.waitForTimeout(400);
  expect(w.hits).toEqual([]);
  for (const [f, p] of [['brand/', 'other'], ['press/', 'press']]) {                                   // the plane on the other pages too
    await page.goto(`./${f}?lang=en`); await hold();
    await expect(page.locator('[data-ct]'), f).toHaveCount(1);
    await planeOut(page);
    await tap('#ctPlane', 'plane', p);
  }
  expect([...w.ext]).toEqual([]);
  expect(w.errs).toEqual([]);
  await ctx.close();
});

// the press page (owner 17.11.2026, the studio rule docs/process/press-kit.md; «the press page has to be in every language too» — the same day):
// /press/ — the whole page in the visitor's language, like /brand/ (its words — src/i18n/<id>.json → press, the rest is the site's own: About us,
// the story, the games' lines); a language without press words yet — the body in English, marked lang="en"; the zip stays English (for the press);
// the fact sheet with hello@ and «Copy», both games with their own press kits, the logo tiles, the zip; «Press kit» in every page's header menu
// («•••», always last) and footer, in the visitor's language; nothing from third parties; 375 px and 320 px, right to left
test('the press page: facts, story, games, logo tiles, the zip; «Press kit» in the header menu and the footer of every page, every language', async ({ browser, request }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage(), w = watch(page);
  const words = (L) => JSON.parse(disk(`src/i18n/${L}.json`)), UK = words('uk'), EN = words('en');
  const txt = (s) => String(s).replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/ ([—–]) /g, '\u00a0$1 ');   // as the page shows it
  // Ukrainian: the body too (the owner's language — the model for the translators)
  await page.goto('./press/?lang=uk');
  await expect(page.locator('html')).toHaveAttribute('data-words', 'uk');
  expect(await page.locator('main').getAttribute('lang')).toBeNull();                                          // the body: the page's language
  await expect(page.locator('h1')).toHaveText(txt(UK.press.h1));
  await expect(page.locator('.pk-hero .sub')).toHaveText(txt(UK.press.lead));
  await expect(page.locator('.home b')).toHaveText('Для преси');                                               // the header: the visitor's language
  await expect(page.locator('.foot-links a[aria-current="page"]')).toHaveText('Для преси');
  let facts = await page.locator('.pk-facts dl').innerText();
  for (const s of [UK.press['fact.whoV'], txt(UK.press['fact.basedV']), UK.press['fact.teamV'], UK.press['plat.ios'], '2025', 'Love What You Do', 'lewydo.com', 'hello@lewydo.com'])
    expect(facts).toContain(s);
  expect(facts).not.toContain('support@'); expect(facts).not.toContain('Poltava');
  await expect(page.locator('.pk-facts dt').last()).toHaveText(UK.press['fact.contact'], { ignoreCase: true });
  expect(facts).toContain(txt(UK.press['fact.langsV']).replace('{n}', LANGS.length));
  await page.locator('.pk-copy').click();
  await expect(page.locator('.pk-copy')).toHaveText(UK.site['support.copied']);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('hello@lewydo.com');
  await expect(page.locator('.pk-copy')).toHaveText(UK.site['support.copy'], { timeout: 4000 });
  await expect(page.locator('#about .lead')).toContainText('Lewydo');
  await expect(page.locator('#about .lead')).not.toContainText('two-person');                                   // About us — the games' own Ukrainian
  await expect(page.locator('.pk-ms li')).toHaveCount(12);                                                    // [17.11.2026] + «The idea of CubePix» (служба в ЗСУ, власник: «так, додай»)
  await expect(page.locator('.pk-ms li').first()).toContainText(txt(UK.site['story.1.t']));
  await expect(page.locator('#about .pk-text')).toContainText(txt(UK.site['story.idea.t']));
  await expect(page.locator('#about .pk-text a[href^="https://"]').first()).toHaveAttribute('target', '_blank');
  await expect(page.locator('#usage h3').first()).toHaveText(UK.press['use.title']);
  await expect(page.getByRole('link', { name: `${UK.press['tile.avatar']} ${UK.press['tile.full']}` })).toHaveCount(1);   // the preview reads its name in the page's language
  // the games: their own press kits and sites (the studio mark + the page's language), the stores, their lines in the page's language
  for (const [id, host] of [['orbitdash', OD], ['cubepix', CP]]) {
    const card = page.locator(`#${id}`);
    await expect(card.locator('a', { hasText: 'Для преси' })).toHaveAttribute('href', `${host}/press/?${MARK}&lang=uk`);
    await expect(card.locator('a.store')).toHaveCount(2);
  }
  await expect(page.locator('#orbitdash > p').first()).toContainText(txt(UK.site['od.lead']).split(':')[0]);
  // English — the page itself, the same facts the zip's fact sheet has
  await page.goto('./press/?lang=en');
  await expect(page.locator('html')).toHaveAttribute('data-words', 'en');
  await expect(page.locator('h1')).toHaveText('Lewydo press kit');
  facts = await page.locator('.pk-facts dl').innerText();
  for (const s of ['A two-person indie game studio from Ukraine', '2025', 'Poltava region, Ukraine', 'Vlad (code) and Lilya (design)', 'Love What You Do', 'lewydo.com', 'hello@lewydo.com'])
    expect(facts).toContain(s);
  await page.locator('.pk-copy').click();
  await expect(page.locator('.pk-copy')).toHaveText(/Copied/);
  await expect(page.locator('#about .lead')).toContainText('Lewydo is a two-person indie game studio from Ukraine');
  await expect(page.locator('#about .pk-text')).toContainText('Vlad is serving in the Armed Forces of Ukraine');
  await expect(page.locator('#orbitdash a', { hasText: 'Press kit' })).toHaveAttribute('href', `${OD}/press/?${MARK}&lang=en`);
  // a language whose press words are not there yet (npm run build warns; --strict fails): the header speaks it, the body is English, marked so
  const noPress = LANGS.find((L) => L !== 'en' && !words(L).press);
  if (noPress) {
    await page.goto(`./press/?lang=${noPress}`);
    await expect(page.locator('html')).toHaveAttribute('data-words', noPress);
    await expect(page.locator('main')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1')).toHaveText('Lewydo press kit');
    await expect(page.locator('.home b')).toHaveText(words(noPress).site['foot.press']);
  }
  // every language: its words file has the page's words, the page lists them all for search engines (hreflang, like /brand/)
  const html = disk('press/index.html');
  for (const L of LANGS) { const d = JSON.parse(disk(`press/lang/${L}.json`)); expect(d.S['press.h1'], L).toBeTruthy(); expect(d.S['pk.line.cubepix'], L).toBeTruthy();
    expect(html, L).toContain(`<link rel="alternate" hreflang="${L}" href="https://lewydo.com/press/?lang=${L}">`); }
  expect(html).toContain('<link rel="alternate" hreflang="x-default" href="https://lewydo.com/press/">');
  // the logo tiles: one height in a row, each with a preview, its size and a download that answers
  const tiles = page.locator('.pk-tile');
  await expect(tiles).toHaveCount(6);
  const hs = await tiles.evaluateAll((ts) => ts.map((t) => Math.round(t.getBoundingClientRect().height)));
  expect(new Set(hs).size, hs.join()).toBe(1);
  for (const a of await page.locator('.pk-tile .pk-dl').evaluateAll((as) => as.map((x) => x.getAttribute('href')))) expect((await request.get('.' + a)).status(), a).toBe(200);
  for (const im of await page.locator('.pk-tile img').evaluateAll((is) => is.map((x) => x.getAttribute('src')))) expect((await request.get('.' + im)).status(), im).toBe(200);
  // the zip: the fact sheet and the logo files, a fixed date
  const zip = await (await request.get('./press/lewydo-press-kit.zip')).body();
  for (const f of ['fact-sheet.txt', 'logo/lewydo-avatar.png', 'logo/lewydo-lockup.png', 'logo/lewydo-wordmark.png', 'logo/lewydo-heart.png', 'logo/lewydo-slogan.png', 'logo/lewydo-pill.png'])
    expect(zip.includes(Buffer.from('lewydo-press-kit/' + f + 'PK')) || zip.includes(Buffer.from('lewydo-press-kit/' + f)), f).toBe(true);
  expect(zip.subarray(0, 4).toString('hex')).toBe('504b0304');                                                    // a zip
  expect(zip.readUInt16LE(12)).toBe(((2026 - 1980) << 9) | (1 << 5) | 1);                                        // its fixed date: 01.01.2026
  expect(zip.toString('utf8')).toContain('Press contact: hello@lewydo.com');
  await expect(page.locator('.pk-cta a[download]')).toContainText(/ZIP · \d/);
  // a phone: nothing sideways (375, and 320 right to left)
  for (const [vw, L] of [[375, 'en'], [320, 'ar'], [320, 'uk']]) { await page.setViewportSize({ width: vw, height: 800 }); await page.goto(`./press/?lang=${L}`);
    await expect(page.locator('html')).toHaveAttribute('data-words', L);
    await expect(page.locator('html')).toHaveAttribute('dir', L === 'ar' ? 'rtl' : 'ltr');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(vw); }
  expect([...w.ext]).toEqual([]); expect(w.errs).toEqual([]); expect(w.hits.map((h) => h.p)).toContain('press');   // only our own counter left the page
  // «Press kit» in the header menu («•••» — always visible, the item always last) and in the footer, of every page, in the visitor's language
  for (const [path, vw, L, word] of [['./', 390, 'uk', 'Для преси'], ['./', 1280, 'de', 'Pressekit'], ['./brand/', 390, 'ja', 'プレスキット'], ['./brand/', 1440, 'en', 'Press kit']]) {
    await page.setViewportSize({ width: vw, height: 800 }); await page.goto(`${path}?lang=${L}`);
    await expect(page.locator('html')).toHaveAttribute('data-words', L);
    await expect(page.locator('#moreBtn')).toBeVisible();
    await expect(page.locator('#moreMenu')).toBeHidden();
    await page.locator('#moreBtn').click();
    const last = page.locator('#moreMenu a:visible').last();
    await expect(last).toHaveText(word);
    expect(new URL(await last.evaluate((a) => a.href)).pathname).toBe('/press/');
    await page.keyboard.press('Escape'); await expect(page.locator('#moreMenu')).toBeHidden();
    await expect(page.locator(`footer a[href^="/press/"]`)).toHaveText(word);
  }
  for (const L of LANGS) { const d = JSON.parse(disk(`press/lang/${L}.json`)); expect(d.S['foot.press'], L).toBeTruthy(); }
  await ctx.close();
});

// the header, measured by its words and icons themselves, not its boxes (owner 17.11.2026: a box shrinks, the text comes out — «so we missed it»):
// on /brand/ and /press/ the page's badge by the sign is never cut (the sign steps back to its heart, then two lines, then smaller); nothing in the
// header overlaps or leaves the screen; and the page never scrolls sideways (CubePix's arrows at 980–1229 px were 4 px over the edge).
// The full sweep — 82 languages × 16 widths × 3 pages — was run by hand on 17.11.2026; this keeps the hardest of them
test('the header: every word and icon whole, on the screen and apart — /, /brand/, /press/; long languages; 320 → 1280; RTL', async ({ browser }) => {
  test.setTimeout(300_000);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage(), w = watch(page);
  for (const path of ['', 'brand/', 'press/']) for (const lang of ['ta', 'ml', 'my', 'de', 'ar', 'uk']) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`./${path}?lang=${lang}`);
    await expect(page.locator('html')).toHaveAttribute('data-words', lang);
    await page.evaluate(() => document.fonts.ready); await page.evaluate(() => window.scrollTo(0, 1600));
    for (const width of [320, 360, 390, 430, 600, 768, 1000, 1100]) {
      await page.setViewportSize({ width, height: 800 }); await page.waitForTimeout(400);   // the sky's canvas follows a resize a moment later
      let bad; for (let n = 0; ; n++) { bad = await page.evaluate(() => { const vw = innerWidth, out = [];
        const vis = (e) => getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length > 0;
        const items = [...document.querySelectorAll('.top-in > a, .top-in > nav > a, .top-in .more-btn, .top-in .lang-btn')].filter(vis);
        const parts = (el) => { const rs = [], tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          for (let n; (n = tw.nextNode());) if (n.textContent.trim() && vis(n.parentElement)) { const r = document.createRange(); r.selectNodeContents(n); rs.push(...[...r.getClientRects()].filter((x) => x.width)); }
          el.querySelectorAll('svg, img, .flag').forEach((e) => { if (vis(e)) rs.push(e.getBoundingClientRect()); }); return rs; };
        const hit = (a, b) => a.left < b.right - .5 && b.left < a.right - .5 && a.top < b.bottom - .5 && b.top < a.bottom - .5;
        const C = items.map((el) => ({ n: el.className || el.id || el.getAttribute('href'), box: el.getBoundingClientRect(), p: parts(el) }));
        for (const c of C) for (const r of c.p) { if (r.left < -.5 || r.right > vw + .5) out.push(c.n + ' off the screen'); if (r.left < c.box.left - 1 || r.right > c.box.right + 1) out.push(c.n + ' out of its button'); }
        for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) if (hit(C[i].box, C[j].box) || C[i].p.some((r) => hit(r, C[j].box)) || C[j].p.some((r) => hit(r, C[i].box))) out.push(C[i].n + ' × ' + C[j].n);
        const b = document.querySelector('.top-in .home > b'); if (b && b.scrollWidth > b.clientWidth + .5) out.push('badge cut');
        if (document.documentElement.scrollWidth > vw + .5) out.push('sideways');
        const pl = document.getElementById('ctPlane'), mu = document.getElementById('muFab'); if (pl && mu && hit(pl.getBoundingClientRect(), mu.getBoundingClientRect())) out.push('plane × record');
        return [...new Set(out)]; });
      if (!bad.length || n > 14) break; await page.waitForTimeout(100); }   // the header refits and the canvases follow a resize a moment later: up to 1.5 s more; what stays wrong still fails
      expect(bad, `${path || '/'} ${lang} ${width}`).toEqual([]);
    }
  }
  expect(w.errs).toEqual([]); expect([...w.ext]).toEqual([]);
  await ctx.close();
});

// «time since» (owner 18.11.2026): src/games.json → since — the one place of the start days; the page counts calendar years · months · days
// from the start day (00:00 UTC) to the visitor's clock now, every second, the same in every time zone
// (the studio's twice: under its numbers — «studio» — and at the very bottom of the page, in the footer — «studio:foot»; owner 18.11.2026)
const sinceOf = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-since]')].map((e) => [e.dataset.since + (e.closest('footer') ? ':foot' : ''),
  { u: [...e.querySelectorAll('.since-u')].map((s) => s.textContent.trim()), c: [...e.querySelectorAll('.since-c span')].map((s) => s.textContent.trim()) }])));
test('«time since»: the studio, Orbit Dash and CubePix count calendar years · months · days and tick — any time zone, month ends, leap years, reduced motion', async ({ browser }) => {
  test.setTimeout(240_000);
  expect(JSON.parse(disk('src/games.json')).since).toEqual({ studio: '2025-09-19', orbitdash: '2026-08-30', cubepix: '2026-10-30', cubepix3d: '2026-12-29' });
  // the clock stands one second before each moment (in time order — a paused clock only goes forward), then the page's own tick brings it there
  const CASES = [
    ['2026-11-18T12:34:56Z', { studio: ['1 year', '1 month', '30 days'], orbitdash: ['2 months', '19 days'], cubepix: ['0 months', '19 days'] }, ['12 hr', '34 min', '56 sec']],
    ['2027-03-01T00:00:05Z', { studio: ['1 year', '5 months', '10 days'], orbitdash: ['6 months', '1 day'], cubepix: ['4 months', '1 day'] }, ['00 hr', '00 min', '05 sec']],   // Oct 30 + 4 months = Feb 28 (no Feb 30)
    ['2027-08-29T23:59:59Z', { studio: ['1 year', '11 months', '10 days'], orbitdash: ['11 months', '30 days'], cubepix: ['9 months', '30 days'] }, ['23 hr', '59 min', '59 sec']],
    ['2027-08-30T00:00:02Z', { studio: ['1 year', '11 months', '11 days'], orbitdash: ['1 year', '0 months', '0 days'], cubepix: ['10 months', '0 days'] }, ['00 hr', '00 min', '02 sec']],
    ['2028-02-29T23:59:59Z', { studio: ['2 years', '5 months', '10 days'], orbitdash: ['1 year', '6 months', '0 days'], cubepix: ['1 year', '4 months', '0 days'] }, ['23 hr', '59 min', '59 sec']],   // a leap day
  ];
  for (const timezoneId of ['Pacific/Kiritimati', 'America/Los_Angeles', 'Europe/Kyiv']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId }), page = await ctx.newPage(), w = watch(page);
    await page.clock.install({ time: new Date(Date.parse(CASES[0][0]) - 60_000) });
    await page.goto('./?lang=en');
    for (const [iso, units, clock] of CASES) {
      await page.clock.pauseAt(new Date(Date.parse(iso) - 1000)); await page.clock.runFor(1100);
      const s = await sinceOf(page);
      for (const id of ['studio', 'orbitdash', 'cubepix']) { expect(s[id].u, `${timezoneId} ${iso} ${id}`).toEqual(units[id]); expect(s[id].c, `${timezoneId} ${iso} ${id}`).toEqual(clock); }
      expect(s['studio:foot'], `${timezoneId} ${iso} the footer`).toEqual(s.studio);   // the footer's copy — the very same numbers, the same second
    }
    // it keeps ticking: one second → the seconds move, the days stay
    await page.clock.pauseAt(new Date('2028-03-01T12:34:56Z')); await page.clock.runFor(1100);
    expect((await sinceOf(page)).orbitdash).toEqual({ u: ['1 year', '6 months', '1 day'], c: ['12 hr', '34 min', '57 sec'] });   // Aug 30 + 18 months = Feb 29, + 1 day
    await page.clock.runFor(3000);
    { const s = await sinceOf(page); expect(s['studio:foot']).toEqual(s.studio); }
    expect((await sinceOf(page)).cubepix).toEqual({ u: ['1 year', '4 months', '1 day'], c: ['12 hr', '35 min', '00 sec'] });
    expect(w.errs, timezoneId).toEqual([]);
    await ctx.close();
  }
  // the words follow the page's language and its plural forms (Ukrainian: рік / місяців / днів)
  { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await ctx.newPage();
    await page.clock.install({ time: new Date('2026-11-18T12:30:00Z') }); await page.goto('./?lang=uk');
    await expect(page.locator('html')).toHaveAttribute('data-words', 'uk'); await page.clock.pauseAt(new Date('2026-11-18T12:34:55Z')); await page.clock.runFor(1100);
    const s = await sinceOf(page);
    expect(s.studio.u).toEqual(['1 рік', '1 місяць', '30 днів']); expect(s.orbitdash.u).toEqual(['2 місяці', '19 днів']); expect(s.cubepix.u).toEqual(['0 місяців', '19 днів']);
    expect(s.studio.c).toEqual(['12 год', '34 хв', '56 с']); expect(s['studio:foot']).toEqual(s.studio);
    await expect(page.locator('[data-since="studio"] .since-h')).toHaveText(['Lewydo існує вже', 'Lewydo існує вже']);   // under the numbers and in the footer
    await ctx.close(); }
  // reduced motion: the dot stands still, the clock still ticks
  { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }), page = await ctx.newPage();
    await page.clock.install({ time: new Date('2026-11-18T12:30:00Z') }); await page.goto('./?lang=en');
    await page.clock.pauseAt(new Date('2026-11-18T12:34:55Z')); await page.clock.runFor(1100);
    expect(await page.locator('[data-since="studio"] .since-c').evaluateAll((es) => es.map((e) => getComputedStyle(e, '::before').animationName))).toEqual(['none', 'none']);
    expect((await sinceOf(page)).studio.c).toEqual(['12 hr', '34 min', '56 sec']);
    await page.clock.runFor(1000); expect((await sinceOf(page)).studio.c).toEqual(['12 hr', '34 min', '57 sec']);
    await ctx.close(); }
  // where they stand: the studio's under its numbers, each game's in its own world; no JavaScript — no timers (nothing half-drawn)
  { const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage(); await page.goto('./?lang=en');
    expect(await page.evaluate(() => ['studio', 'orbitdash', 'cubepix'].map((id) => document.querySelector(`[data-since="${id}"]`).closest('section').id))).toEqual(['studio', 'orbitdash', 'cubepix']);
    // …and the studio's once more at the very bottom: in the footer, above the © line, no card (the footer's own plain look)
    expect(await page.evaluate(() => [...document.querySelectorAll('[data-since]')].map((e) => e.closest('section, footer').id || e.closest('section, footer').className))).toEqual(['cubepix3d', 'cubepix', 'orbitdash', 'studio', 'foot']);
    expect(await page.locator('footer .since-foot').evaluate((e) => [e.nextElementSibling.className, getComputedStyle(e).backgroundColor, getComputedStyle(e).boxShadow])).toEqual(['foot-c', 'rgba(0, 0, 0, 0)', 'none']);
    await ctx.close(); }
  { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false }), page = await ctx.newPage(); await page.goto('./');
    await expect(page.locator('[data-since]')).toHaveCount(5); for (const e of await page.locator('[data-since]').all()) await expect(e).toBeHidden();
    await ctx.close(); }
});

test('«time since»: every language at 320 px — whole words, inside its card, nothing sideways; right to left mirrors the order', async ({ browser }) => {
  test.setTimeout(600_000);
  const ctx = await browser.newContext({ viewport: { width: 320, height: 700 } }), page = await ctx.newPage(), w = watch(page);
  await page.clock.install({ time: new Date('2029-09-17T23:59:50Z') });   // the longest numbers: the studio 3 years · 11 months · 29 days
  for (const L of LANGS) {
    await page.goto(`./?lang=${L}`);
    await expect(page.locator('html')).toHaveAttribute('data-words', L);
    await page.evaluate(() => document.fonts.ready);
    const bad = await page.evaluate(() => { const out = [], vw = innerWidth;
      for (const e of document.querySelectorAll('[data-since]')) { const id = e.dataset.since + (e.closest('footer') ? ' (footer)' : ''), box = e.getBoundingClientRect();
        if (box.left < -.5 || box.right > vw + .5) out.push(id + ' off the screen');
        const parts = [e.querySelector('.since-h'), ...e.querySelectorAll('.since-u, .since-c span')];
        if (parts.length !== 7) out.push(id + ' has ' + parts.length + ' parts');
        for (const p of parts) { const r = p.getBoundingClientRect(), t = p.textContent.trim();
          if (!t || /[{}]/.test(t)) out.push(id + ' empty or raw: «' + t + '»');
          if (p.scrollWidth > p.clientWidth + .5 && p.clientWidth) out.push(id + ' cut: «' + t + '»');
          if (r.left < box.left - .5 || r.right > box.right + .5) out.push(id + ' out of its card: «' + t + '»'); } }
      // the footer's copy says what the one under the numbers says — the same words and numbers in every language
      const [a, b] = [...document.querySelectorAll('[data-since="studio"]')].map((e) => [...e.querySelectorAll('.since-h, .since-u')].map((p) => p.textContent.trim()).join(' | '));
      if (a !== b) out.push('the footer says «' + b + '», the studio «' + a + '»');
      if (document.documentElement.scrollWidth > vw + .5) out.push('sideways');
      return out; });
    expect(bad, L).toEqual([]);
  }
  // right to left: the years stand to the right of the days, the card keeps to the right edge of its column
  for (const L of ['ar', 'he', 'fa', 'ur', 'ps']) {
    await page.setViewportSize({ width: 1280, height: 800 }); await page.goto(`./?lang=${L}`);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl'); await expect(page.locator('html')).toHaveAttribute('data-words', L);
    const o = await page.evaluate(() => { const e = document.querySelector('[data-since="studio"]'), u = [...e.querySelectorAll('.since-u')].map((s) => s.getBoundingClientRect()),
      col = e.parentElement.getBoundingClientRect(), b = e.getBoundingClientRect(); return { order: u[0].left > u[2].left, right: Math.abs(col.right - b.right) < 1 }; });
    expect(o, L).toEqual({ order: true, right: true });
  }
  expect(w.errs).toEqual([]); expect([...w.ext]).toEqual([]);
  await ctx.close();
});

// 06.12.2026 — the secret story (owner: «таємну історію… побачать тільки обрані… 5 разів натискаю на іконку бренду в історії… розсипається на кубики…
// бамс збирається пасхальна… ця ж історія, просто доповнена пунктами»): no secret entry in the page until five taps on the Lewydo heart of «Lewydo is
// born»; then the cubes, the secret title, every entry unfolded plus the secret one (06.12.2026, the Lewydo corner on the game icons), opened; five
// more taps — the usual story, folded, the heart still shown; four taps — nothing; «less motion» — the same swap at once
test('the story: the secret story — five taps on the Lewydo heart swap in the hidden entries and back; four do nothing; reduced motion', async ({ browser, request }) => {
  test.setTimeout(120_000);
  for (const f of ['./assets/story/icon-corner.webp', './assets/story/layers-living.webp', './assets/story/first-voice.webp', './assets/story/first-income.webp']) expect((await request.get(f)).status(), f).toBe(200);
  const html = await (await request.get('./')).text();
  for (const s of ['icon-corner', 'Наше серце', 'Our heart on every game icon', 'layers-living', 'живі картини', 'living pictures', 'first-voice', 'перше відео з голосом', 'first video with a voice', 'first-income', '139.22', 'Перший прибуток']) expect(html.includes(s), s).toBe(false);   // not readable in the page
  for (const [lang, width, rm] of [['uk', 390, false], ['en', 1440, false], ['uk', 1440, true]]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: rm ? 'reduce' : 'no-preference' });
    const page = await ctx.newPage(), w = watch(page), tag = `${lang} ${width}${rm ? ' rm' : ''}`, got = [];
    page.on('request', (r) => { if (/\/assets\/story\/(icon-corner|layers-living|first-voice|first-income)\./.test(r.url())) got.push(new URL(r.url()).pathname); });
    await page.goto(`./?lang=${lang}`);
    await expect(page.locator('html')).toHaveAttribute('data-words', lang);
    await page.locator('#tlOne').click();
    const brand = page.locator('#tl .tl-i.brand'); await expect(brand).toBeVisible(); await brand.scrollIntoViewIfNeeded();
    const tap = async (n) => { for (let i = 0; i < n; i++) { const p = await brand.evaluate((b) => { const c = getComputedStyle(b, '::before'), r = b.getBoundingClientRect();
      return [r.left + parseFloat(c.left) + (parseFloat(c.marginLeft) || 0) + parseFloat(c.width) / 2, r.top + parseFloat(c.top) + parseFloat(c.height) / 2]; });
      await page.mouse.click(p[0], p[1]); await page.waitForTimeout(150); } };
    const title = { uk: ['Наш шлях дотепер', 'Наш шлях — для своїх'], en: ['Our story so far', 'Our story — for insiders'] }[lang];
    await tap(4); await page.waitForTimeout(1200);
    await expect(page.locator('#icon-corner'), tag).toHaveCount(0); await expect(page.locator('#story .h2')).toHaveText(title[0]);
    await page.waitForTimeout(1000);   // a new series
    expect(got, tag).toEqual([]);   // before the five taps nothing of the secret story is fetched
    await tap(5);
    await expect(page.locator('#icon-corner'), tag).toHaveCount(1, { timeout: 6000 });   // 06.12.2026 — the first secret entry is still there
    const lay = page.locator('#layers-living');   // 11.12.2026, CubePix layers and living pictures (owner 12.12)
    await expect(lay, tag).toHaveCount(1, { timeout: 6000 }); await expect(page.locator('#story .h2')).toHaveText(title[1]);
    await expect(lay.locator('.tl-when')).toContainText('11 · 12 · 2026'); await expect(lay.locator('.tl-thumb'), tag).toHaveCount(0);   // no picture by the date (owner 12.12: the heart belongs to the other entry)
    await expect(lay.locator('.tl-links a'), tag).toHaveAttribute('href', 'https://youtube.com/shorts/3H5rbs2tCGY');
    const voice = page.locator('#first-voice');   // 14.12.2026, the first CubePix video with a voice (owner 14.12)
    await expect(voice.locator('.tl-links a'), tag).toHaveAttribute('href', 'https://youtube.com/shorts/8MFNeyQZXp8');
    const sec = page.locator('#first-income');   // the newest: 22.12.2026, the first income from our own games (owner 22.12)
    await expect(sec, tag).toHaveCount(1, { timeout: 6000 });
    await expect(page.locator('.egg-cv')).toHaveCount(0, { timeout: 6000 });   // the cubes are gone
    await expect(sec).toHaveClass(/\bopen\b/, { timeout: 6000 }); await expect(sec.locator('.tl-when')).toContainText('22 · 12 · 2026'); await expect(sec).toContainText('$139.22');
    await expect(sec.locator('.tl-thumb'), tag).toHaveCount(0);
    await expect(sec.locator('.tl-links'), tag).toHaveCount(0);   // no link
    expect(await page.locator('#tl .tl-i[hidden]').count(), tag).toBe(0); await expect(page.locator('#tlMore')).toBeHidden();
    expect(await sec.evaluate((e) => e.nextElementSibling), tag).toBe(null);   // the newest — last
    await brand.scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
    await tap(5);
    await expect(page.locator('#icon-corner, #layers-living, #first-voice, #first-income'), tag).toHaveCount(0, { timeout: 6000 }); await expect(page.locator('#story .h2')).toHaveText(title[0]);
    await expect(page.locator('.egg-cv')).toHaveCount(0, { timeout: 6000 }); await expect(brand).toBeVisible(); await expect(page.locator('#tlMore')).toBeVisible();
    expect(w.errs, tag).toEqual([]); expect([...w.ext], tag).toEqual([]);
    await ctx.close();
  }
});

// CubePix 3D (owner 29.12.2026): the third world — its own site and film, no store buttons before the release; the kitten sleeps, wakes by itself
// when seen, a tap colors it again; every language fits at 320 px
test('CubePix 3D: its world, links, the kitten wakes up; every language fits at 320 px', async ({ browser }) => {
  test.setTimeout(240_000);
  { const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }), page = await ctx.newPage(), w = watch(page); await page.goto('./?lang=uk');
    await expect(page.locator('html')).toHaveAttribute('data-words', 'uk'); const sec = page.locator('#cubepix3d'), win = page.locator('#c3Win');
    await expect(page.locator('.jump a[href="#cubepix3d"]')).toContainText('CubePix 3D');
    await expect(sec.locator('.c3-go')).toHaveAttribute('href', 'https://cubepix3d.lewydo.com/?utm_source=lewydo&utm_medium=studio_site&lang=uk');
    await expect(sec.locator('.c3-yt')).toHaveAttribute('href', 'https://www.youtube.com/watch?v=7XAJphcaXdc'); await expect(sec.locator('.store')).toHaveCount(0);
    await expect(win).not.toHaveClass(/up/); await win.scrollIntoViewIfNeeded(); await expect(win).toHaveClass(/up/, { timeout: 6000 }); await expect(page.locator('body')).toHaveAttribute('data-world', 'cubes');
    await page.waitForTimeout(2600); await expect(win.locator('.c3-bit')).toHaveCount(0, { timeout: 4000 });
    await win.locator('.c3-cat').click(); await expect(win).not.toHaveClass(/up/); await expect(win).toHaveClass(/up/, { timeout: 3000 });
    expect(await page.evaluate(() => [...document.querySelectorAll('#cubepix3d img')].filter((i) => i.complete && !i.naturalWidth).length)).toBe(0);
    if (w && w.errors) expect(w.errors).toEqual([]); await ctx.close(); }
  { const ctx = await browser.newContext({ viewport: { width: 320, height: 700 }, reducedMotion: 'reduce' }), page = await ctx.newPage();
    for (const L of LANGS) { await page.goto(`./?lang=${L}`); await expect(page.locator('html')).toHaveAttribute('data-words', L);
      const bad = await page.evaluate(() => { const o = [], W = document.documentElement.clientWidth; if (document.documentElement.scrollWidth > W) o.push('sideways');
        for (const e of document.querySelectorAll('#cubepix3d :is(.badge,.c3-kind,.chap-lead,.c3-chips li,.btn,.c3-say,.since-h)')) { const r = e.getBoundingClientRect(); if (!e.textContent.trim()) o.push('empty ' + e.className); if (r.left < 0 || r.right > W || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') o.push(e.className + ' ' + e.textContent.trim()); } return o; });
      expect(bad, L).toEqual([]); } await ctx.close(); }
});
