# Lewydo™ brand kit — Love What You Do

The one source of the Lewydo brand for every Lewydo project: the pictures, the LibGDX atlas, the code of the splash screen
and the heartbeat, the menu signature and About us.

- **The page** (every language of our games; rules, live previews, the splash, About us): https://lewydo.com/brand/
- **The numbers** (every size, colour, timing, text and file address — for code and for Claude): https://lewydo.com/brand/brand.json
- **Everything in one file:** https://lewydo.com/brand/lewydo-brand-kit.zip
- **If the web is blocked** (a sandbox): `git clone --depth 1 https://github.com/RoShevasternin/roshevasternin.github.io` → the `brand/` folder.

## What is inside

| | |
|---|---|
| `kit/png/` | The originals, **@3x** of the design sizes: `brand_back` 624×624 (the glow), `brand_front` 420×420 (the heart), `lewydo` 624×222 (the name), `slogan` 624×57, `brand_line` 438×3. Plus `lockup.png` (the whole Lockup, 624×966) and `pill.png` (the menu Signature pill, 354×108) — all exported from Figma, the same files the games use. |
| `kit/png/avatar.png` | **The studio avatar, 512×512** (owner 16.11.2026): the heart with its glow on a dark-green grid. The profile picture everywhere the studio has a page — Ko-fi, Patreon, itch.io, socials. |
| `kit/webp/` | The same five pictures, lighter, for websites. |
| `kit/atlas/` | `brand.atlas` + `brand.png` — the LibGDX atlas of the five pictures (`assets/atlas/`, `EnumAtlas.BRAND`). |
| `kit/code/libgdx/` | `LewydoHeartbeat.kt` (package `com.lewydo.brand`), `ABrandLogo.kt`, `ABrandGroup.kt`, `BrandScreen.kt` — replace `yourgame` with your game's package. They use the Lewydo LibGDX base (AdvancedScreen, AConstraintLayout, AAutoLayout). |
| `kit/code/web/` | `lewydo-brand.css` (the mark, the pill, the heartbeat, the splash) and `example.html`. |
| `brand.json` | The standard in numbers. |

## The standard in short

- **Lockup 208×322** (dp): the logo box 208×208 — `brand_back` fills it, `brand_front` 140×140 in the middle — then the name 208×74,
  the slogan 208×19, and the line 146×1, 20 below the slogan.
- **Colours:** background `#0E1024` · glow `#6DF593` · action `#3DDC84` (text on it `#04120A`) · mint `#9DF5C2` · name `#FFFFFF`. Font: **Nunito**.
- **The splash (BrandScreen)** — the first screen of every game, ≈ 3 s: the heart fades in 0.3→1.1 s and beats once at 1.1;
  «Lewydo» comes into focus 0.9→1.5 (scale 1.06→1), the slogan 1.3→1.9; the line opens from the middle 1.7→2.4 (exp5Out);
  0.6 s to take it in → the game's LoaderScreen. The Lockup is in the middle of the screen (76, 239 on 360×800).
- **The loader credits (LoaderScreen)** — on the screen right after the splash (never on the splash itself; only there, not in About us), at the bottom:
  «Powered by LibGDX» / «Developed by Lewydo™» / «Version» + the app's own version name, **read at run time** (Android:
  `BuildConfig.VERSION_NAME`) — never typed in, so it follows every release. Inter Medium 10, line height 12, white 25 %, centred;
  a 360×36 block, 28 above the bottom (+ the safe area). English in every language. The loader itself is the game's own.
  (`brand.json` → `loader.credits`.)
- **The menu signature** — a 28-high pill at the bottom of every menu, centred, 34 from the bottom: the logo 24 + the name, and a ›.
  Tap → About us. It beats once when the menu appears.
- **About us** — the Lockup at top 108, the studio text (every language of our games in `brand.json`), then **«Thank you for playing!» as its own
  last line**: centred, one line in every language (a long one gets smaller, it never wraps; never the end of the paragraph —
  `brand.json` → `about.texts.<lang>.thanks`). «Our website» → https://lewydo.com/ (the address under it: `lewydo.com`), «Our games on Google Play» → our
  developer page, «© 2026 Lewydo™». The heart beats every time it opens.
- **The heartbeat** — the heart 1.13 → 1 → 1.07 → 1 (0.10 / 0.12 / 0.10 / 0.12 s, sineOut / sineIn); the glow waits 0.05, then
  1.15 → 1.05 (0.12 / 0.28 s) and stays at 1.05. **Once**, when the brand appears — never in a loop. No beat with «reduce motion».

## How we work: prototype first, then the game

- **New things start in the prototype.** A screen, a mechanic, a text or a number is made and tried in the game's web prototype
  first — it's quick to test in a browser.
- **The game is ported from it.** The game (LibGDX: Android, later iOS) takes everything from the prototype, numbers and words one
  to one: the prototype is the reference.
- **Never the other way round.** Something new made only in the game is unknown to the prototype, and the two drift apart. Even a
  fix: first in the prototype, then in the game. (`brand.json` → `workflow`.)

## Game icon: the Lewydo corner (every game, from 06.12.2026)

**The law for every Lewydo game — the same everywhere:** every game carries the brand corner on its app icon — in the stores and on the phone; same numbers, same kit files, no per-game variations. Numbers and files — `brand.json` → `icon`;
the full rule (Ukrainian, with a ready prompt for a game's `CLAUDE.md`) — `docs/ux/icon-corner.md`.

- **Top-left, 27 % of the icon width** (276 of 1024), inner corner rounded (radius 0.092 of the width).
- **Background — the owner's grid:** #000D04 with thin #031809 lines, the heart in the middle of a cell.
- **Outline — the glow green #6DF593**, the same width all round (1.2 % of the icon width): the corner and its outline are concentric.
- **Inside — the original glow + heart** (brand_back + brand_front as in the Lockup), never redrawn, no plate; the glow is clipped to the corner.
- **The game picture stays centred**; the corner may cover a little of it.
- **Android adaptive icon (owner's choice A, 06.12.2026):** the corner runs to the very edge of every launcher mask; corner 0.318 / radius 0.092, the heart 0.125 at (0.20, 0.20) of the visible 72 dp — whole and centred on the circle and teardrop, a touch smaller and down-right on the squircle and rounded square (one adaptive file serves every mask, so this is accepted). Re-centre the hero for round masks. Monochrome: outline + heart silhouette.
- **Files:** `kit/icon/lewydo-corner-square-1024.png` (overlay on the 1024 store icon) and `kit/icon/lewydo-corner-adaptive-1024.png`
  (overlay on the adaptive foreground, 108 dp canvas). Holiday icons get the corner too; favicons (16–48 px) don't.

## Rules

- Use the pictures and the code **as they are**. Never redraw, recolour, stretch, rotate or add effects to the mark.
- The slogan is always in English (a trademark); its bold letters spell the name: **L**ov**e** **W**hat **Y**ou **Do** → Lewydo.
- A game may theme **the background and the ambient light** behind the mark to its own world — never the mark itself.
- Keep the mark on a dark background.

## Screen bottom: edge to edge (every game, from 28.10.2026)

The iPhone Home indicator and the Android navigation bar never take space from the game — no empty strip at the bottom.

- **The ad banner sits at the very bottom of the screen, full width** (inline / anchored adaptive). The rounded screen corners may clip it —
  that is fine; never make it narrower. The game content sits right above the banner. On iPhone the banner lies over the Home indicator.
- **No banner** (ads removed or not loaded): the background and everything that scrolls (lists, grids, boards, settings, sheets) goes to the
  very bottom, under the Home indicator / navigation bar, with **a bottom inset of the same height inside the scroll** — the last row can
  always be scrolled above the bar, to be seen and tapped.
- **Buttons that do not scroll stay above the bar**, so the swipe home never lands on a button.
- **iOS:** the Home indicator hides by itself (`prefersHomeIndicatorAutoHidden`; libGDX `hideHomeIndicator = true`) and the first swipe from
  the bottom only shows it (`preferredScreenEdgesDeferringSystemGestures = .bottom`). iOS still shows it after any touch and hides it a few
  seconds later — there is no public API to keep it hidden, do not promise it. **Android:** immersive mode.
- The top stays as before: titles and buttons below the notch / Dynamic Island / status bar.
- **Dims cover the whole screen** (owner 28.10.2026): a window's dim or dark backdrop goes from the very top to the very bottom, under the
  Home indicator / navigation bar too; only the window's content stays in the room above the banner. The banner itself is never dimmed
  (on the phone it is the system's own view over the game).

The full prompt to paste into a game's `CLAUDE.md` — `docs/ux/bottom-edge.md` in the studio site repo.

## Rewarded ads: the button is honest about the ad (every game, from 28.10.2026)

A rewarded ad is loaded before it can play, and after every show the next one loads — so right after watching one (×2), the button
next to it (revive, again) is usually waiting for the next ad. A player who sees a dead button leaves — and the ad was only loading.
What matters is the **state**, not the look: every «watch an ad» button tells the player whether the ad is ready, worth waiting for, or
not coming. Each game draws it in its own style (CubePix — cubes, Orbit Dash — a spinner):
- **Ready** — the button itself.
- **Loading** — a moving «loading» sign in the button and a short «Ad is loading…». **Not dimmed** (wait, it is coming), stays in place;
  the moment the ad is there the button comes alive by itself with a small hop / pop.
- **None** — clearly dimmed with an honest reason: «No ad right now» (and «No internet» if the game can tell); the game keeps trying.
- Loading ≠ none: two different looks. The state comes from the ad SDK wrapper (loaded · request in flight · failed, waiting to retry),
  which reports every change. No false promise: loading too long (≈ 10 s) shows «none». Nothing jumps; one reason line per ad.
- The daily limit is a separate screen, not a button state.

The full prompt to paste into a game's `CLAUDE.md` — `docs/ux/rewarded-ads.md` in the studio site repo.

## Restore purchases: a plain row that says its own state (every game with purchases, from 29.10.2026)

On iPhone a purchase that is not used up (REMOVE ADS…) must be restorable by a visible action (App Review 3.1.1); Google Play restores by
itself, so on Android there is no row. The row lives in SETTINGS, last among the links, never from a paused run:
- **One plain row** like the other settings rows: a «give back» icon and one label. No second line explaining it, no chevron (an action).
- **The state replaces the row's own words**, right on the row (a toast hides under the settings dim): Restore purchases → Restoring…
  (a busy sign on the right; a second tap does nothing) → ✓ Purchases restored (accent) / Nothing to restore / Couldn't restore (error
  colour; a tap tries again — no «tap to try again» tail) → back to Restore purchases after ≈ 2.6 s (an error ≈ 3.6 s).
- **Nothing jumps:** all five labels share one cell, so the row is as wide and tall as the longest from the start.
- **Short texts:** every state in every language fits one line (≈ ≤ 20 Latin characters, CJK ≤ 10) — check by rendering each language.

The full prompt to paste into a game's `CLAUDE.md` — `docs/ux/restore-purchases.md` in the studio site repo.

## Tall windows scroll, they do not shrink (every game, from 29.10.2026)

A window whose content can grow (record shelf, rewards, shop, settings, languages, boards — anything that grows with seasonal events) is
never taller than the room (above the banner, below the notch). Its title and Close stay put and **only the middle scrolls**, with a soft
fade at an edge that still has content. Never scale the whole window down to fit (`fit = min(1, room / height)` + `setScale`).
**Exception:** a static page with no list (the kit's ABOUT US) may simply scale down as a whole. Check every window at 360×640 with a banner
and on an iPhone with a notch. Full prompt — `docs/ux/dialog-fit.md` in the studio site repo.

© 2026 Lewydo™. The Lewydo mark is ours: use it only in Lewydo projects, and only as this kit shows it.
Nunito is free under the SIL Open Font License.
