// Orbit Dash на сайті студії: його рівні (палітри, темпи, жанри) — з власного сайту гри,
// щоб студія показувала рівно те, що показує гра, і нічого не дублювалось руками.
//   node tools/orbitdash-snapshot.mjs <клон github.com/RoShevasternin/Game-Orbit-Dash>/index.html → src/orbitdash.json
// Перезапускати, коли в грі змінились рівні (палітра, темп, жанр, складність); далі npm run build.
import { readFileSync, writeFileSync } from 'node:fs';

const src = process.argv[2];
if (!src) { console.error('✗ node tools/orbitdash-snapshot.mjs <клон Game-Orbit-Dash>/index.html'); process.exit(1); }
const html = readFileSync(src, 'utf8');

const m = html.match(/window\.OD_LEVELS\s*=\s*(\[[\s\S]*?\]);/);
if (!m) throw new Error('у ' + src + ' немає window.OD_LEVELS — це точно сайт Orbit Dash?');
const levels = JSON.parse(m[1]);
if (!levels.length) throw new Error('порожній список рівнів');

for (const L of levels) {
  for (const k of ['id', 'name', 'bpm', 'palette']) {
    if (!L[k]) throw new Error(`рівень ${L.id || '?'}: немає «${k}»`);
  }
}

// Картки під «що нового» (update5 тощо, kind: "update") — наші, руками в src/orbitdash.json: знімок їх зберігає як є.
// Хелловін 2026 прибрано 01.12.2026 (власник): сайт гри більше не вшиває вікно свята ("haunt"), тож знімок свят із сайту гри не бере;
// наступне свято на сайті студії — новим кодом.
let kept = {};
try { kept = JSON.parse(readFileSync('src/orbitdash.json', 'utf8')).events || {}; } catch {}
const events = Object.fromEntries(Object.entries(kept).filter(([, e]) => e && e.kind === 'update'));

// Беремо лише те, що потрібно вітрині на сайті студії: без адрес на звук — його тут не граємо.
// col — колекція рівня в грі (з 02.11.2026): main — головні, halloween — святкові з вкладки 🎃 HOLIDAYS (лишаються й після свята),
// special — вкладка SPECIAL (з 5.0.0, 27.11.2026: HYPNOTIC і ABRACADABRA — нові механіки; звичайні рівні, не святкові — пігулка з ✦)
const out = levels.map((L) => ({
  id: L.id, name: L.name, genre: L.genre, dots: L.dots, bpm: L.bpm,
  palette: L.palette, sky: L.sky || {}, col: L.col || 'main',
}));

writeFileSync('src/orbitdash.json', JSON.stringify({
  _about: 'Рівні Orbit Dash — знімок із сайту гри (tools/orbitdash-snapshot.mjs), руками не правити. events: update5 та інші картки оновлень — наші, руками (знімок їх зберігає): from/to включно, kind "update", youtube — id ролика (null — без кнопки).',
  levels: out,
  events,
}, null, 1) + '\n');
console.log(`✓ src/orbitdash.json — ${out.length} рівнів: ${out.map((L) => L.name).join(', ')}` +
  (Object.keys(events).length ? `; картки: ${Object.entries(events).map(([k, e]) => `${k} ${e.from}…${e.to}`).join(', ')}` : ''));
