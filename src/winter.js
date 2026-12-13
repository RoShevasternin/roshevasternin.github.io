// [WINTER] the season's decor (src/winter.css says what and why; on only while <html> has .winter — the <head> switch, src/games.json → winter):
// the snow behind the page, the string of lights along the top of the first screen and the drift on its floor. Nothing here moves in JS —
// CSS animates whole elements (transform / opacity); with less motion everything stands still. All of it aria-hidden, no taps.
(() => { if (!document.documentElement.classList.contains('winter')) return;
  const el = (cls, html) => { const d = document.createElement('div'); d.className = 'wn ' + cls; d.setAttribute('aria-hidden', 'true'); d.innerHTML = html || ''; return d; };
  // snow: three layers of flakes, after the sparks' canvas (behind every word and card)
  document.getElementById('sky').after(el('wn-snow', '<i class="a"></i><i class="b"></i><i class="c"></i>'));
  // the lights: one swag of wire (a quadratic curve, 168 × 36) with four bulbs — red, gold, our green, ice blue — and their glows in two
  // layers (bulbs 1 + 3, 2 + 4) that trade places slowly; one SVG tile each, repeated along the edge
  const C = ['#ff4d5e', '#ffd54a', '#3ddc84', '#4dc3ff'], T = [.125, .375, .625, .875];
  const at = (t) => [168 * t, 4 * (1 - t) ** 2 + 60 * t * (1 - t) + 4 * t * t];
  const svg = (body) => 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 168 36">' + body + '</svg>') + '")';
  const wire = '<path d="M0 4Q84 30 168 4" fill="none" stroke="#1d2a2a" stroke-width="1.6"/><path d="M0 4Q84 30 168 4" fill="none" stroke="#3f5a52" stroke-width=".7"/>';
  const bulbs = T.map((t, i) => { const [x, y] = at(t);
    return `<rect x="${(x - 2).toFixed(1)}" y="${(y - 1).toFixed(1)}" width="4" height="3.4" rx=".8" fill="#2c3b38"/>` +
      `<ellipse cx="${x.toFixed(1)}" cy="${(y + 6).toFixed(1)}" rx="3" ry="4.4" fill="${C[i]}"/>` +
      `<ellipse cx="${(x - 1).toFixed(1)}" cy="${(y + 4.6).toFixed(1)}" rx=".9" ry="1.5" fill="#fff" fill-opacity=".55"/>`; }).join('');
  const glow = (odd) => '<defs>' + C.map((c, i) => `<radialGradient id="g${i}"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('') + '</defs>' +
    T.map((t, i) => { if (i % 2 !== odd) return ''; const [x, y] = at(t); return `<circle cx="${x.toFixed(1)}" cy="${(y + 6).toFixed(1)}" r="11" fill="url(#g${i})"/>`; }).join('');
  const lights = el('wn-lights', '<i class="glow a"></i><i class="glow b"></i><i class="bulbs"></i>');
  lights.querySelector('.glow.a').style.backgroundImage = svg(glow(0));
  lights.querySelector('.glow.b').style.backgroundImage = svg(glow(1));
  lights.querySelector('.bulbs').style.backgroundImage = svg(wire + bulbs);
  const hero = document.getElementById('top');
  hero.prepend(lights);
  hero.append(el('wn-drift'));
})();
