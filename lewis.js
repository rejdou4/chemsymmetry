/* Lewisove vzorce: z väzieb a nábojov dopočíta voľné elektrónové páry a nakreslí SVG */
const Lewis = (() => {
  const VAL = { H: 1, Be: 2, B: 3, C: 4, N: 5, O: 6, F: 7, Mg: 2, Al: 3, Si: 4, P: 5, S: 6, Cl: 7, Ti: 4, V: 5, Cr: 6, Mn: 7, Ge: 4, As: 5, Se: 6, Br: 7, Kr: 8, Mo: 6, Ru: 8, Sn: 4, Sb: 5, Te: 6, I: 7, Xe: 8, W: 6, Os: 8, Hg: 2, U: 6 };
  const U = 48, TAU = Math.PI * 2, METAL = new Set(['Ti', 'V', 'Cr', 'Mn', 'Mo', 'Ru', 'W', 'Os', 'Hg', 'U', 'Mg']);

  // stav = konkrétna (rezonančná) štruktúra: náboje, rády väzieb, voľné elektróny
  function state(L, k = 0, octet = false) {
    const alt = k ? L.r[k - 1] : null, c = [...(alt ? alt[0] : L.c)], o = alt ? [...alt[1]] : L.b.map(b => b[2]), n = L.e.length;
    const deg = Array(n).fill(0), h = L.h || Array(n).fill(0); L.b.forEach(([a, b]) => { deg[a]++; deg[b]++; });
    const bonds = () => { const s = [...h]; L.b.forEach(([a, b], i) => { s[a] += o[i]; s[b] += o[i]; }); return s; };
    const free = () => { const s = bonds(); return L.e.map((e, i) => VAL[e] - c[i] - s[i]); };
    let changed = 0;
    if (octet) L.e.forEach((e, i) => { // väzby X=O nad rámec oktetu prepíše na X⁺–O⁻
      if (METAL.has(e) || 'HBCNOF'.includes(e)) return;
      for (;;) {
        const s = bonds(), f = free(); if (f[i] + 2 * s[i] <= 8) break;
        const j = L.b.findIndex(([a, b], q) => o[q] === 2 && (a === i ? L.e[b] === 'O' && deg[b] === 1 : b === i && L.e[a] === 'O' && deg[a] === 1)); if (j < 0) break;
        o[j] = 1; c[i]++; c[L.b[j][0] === i ? L.b[j][1] : L.b[j][0]]--; changed++;
      }
    });
    const s = bonds(), f = free();
    return { c, o, s, f, h, changed, over: L.e.map((e, i) => f[i] + 2 * s[i]) };
  }
  const canOctet = L => state(L, 0, true).changed > 0;
  function count(L) {
    const s = state(L), m = {}; const add = (e, n) => { m[e] = (m[e] || 0) + n; };
    L.e.forEach((e, i) => { add(e, 1); if (s.h[i]) add('H', s.h[i]); });
    const val = Object.entries(m).map(([e, n]) => [e, n, VAL[e]]), total = val.reduce((a, [, n, v]) => a + n * v, 0) - L.q;
    const sb = s.o.reduce((a, b) => a + b, 0) + s.h.reduce((a, b) => a + b, 0), lp = s.f.reduce((a, x) => a + Math.floor(x / 2), 0), rad = s.f.reduce((a, x) => a + x % 2, 0);
    return { val, total, sigma: L.b.length + s.h.reduce((a, b) => a + b, 0), pi: sb - L.b.length - s.h.reduce((a, b) => a + b, 0), bonds: sb, lp, rad, ok: total === 2 * sb + 2 * lp + rad };
  }

  // rozmiestni voľné páry a náboj do medzier medzi väzbami
  const mod = a => ((a % TAU) + TAU) % TAU, dA = (a, b) => { const d = Math.abs(mod(a - b)); return Math.min(d, TAU - d); };
  function place(dirs, k) {
    if (!k) return [];
    if (!dirs.length) return Array.from({ length: k }, (_, i) => -Math.PI / 2 + i * TAU / (k === 3 ? 4 : k));
    const d = dirs.map(mod).sort((a, b) => a - b), gaps = d.map((a, i) => ({ a, w: i + 1 < d.length ? d[i + 1] - a : d[0] + TAU - a, n: 0 }));
    for (let i = 0; i < k; i++) { // vždy do najvoľnejšej medzery, pri zhode čo najďalej od už umiestnených
      const far = g => { const m = g.a + g.w / 2; return gaps.reduce((s, q) => q.n ? Math.min(s, dA(m, q.a + q.w / 2)) : s, 9); };
      gaps.sort((p, q) => { const x = q.w / (q.n + 2) - p.w / (p.n + 2); return Math.abs(x) > .05 ? x : far(q) - far(p) || p.a - q.a; }); gaps[0].n++;
    }
    return gaps.flatMap(g => Array.from({ length: g.n }, (_, i) => g.a + g.w * (i + 1) / (g.n + 1)));
  }
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), SUB = n => n > 1 ? `<tspan class="lw-s" dy="4">${n}</tspan><tspan dy="-4">\u200b</tspan>` : '';

  function draw(L, { k = 0, octet = false, dots = false, label = '' } = {}) {
    const s = state(L, k, octet), P = L.x.map(([x, y]) => [x * U, -y * U]), n = P.length, out = [], top = [];
    const nb = Array.from({ length: n }, () => []); L.b.forEach(([a, b]) => { nb[a].push(b); nb[b].push(a); });
    const ang = (i, j) => Math.atan2(P[j][1] - P[i][1], P[j][0] - P[i][0]);
    // skupina CH, CH2: vodík vpravo, alebo vľavo, ak sú susedia vpravo
    const left = P.map((p, i) => s.h[i] ? nb[i].reduce((a, j) => a + Math.cos(ang(i, j)), 0) > .3 : false), wid = i => s.h[i] ? 13 + (s.h[i] > 1 ? 7 : 0) : 0;
    const R = i => (L.e[i].length > 1 ? 12.5 : L.e[i] === 'H' ? 9.5 : 10.5);
    const trim = (i, a) => { // vzdialenosť okraja popisu v smere a
      const r = R(i); if (!s.h[i]) return r; const dir = left[i] ? -1 : 1, cx = Math.cos(a) * dir; return cx > .55 ? r + wid(i) * cx : r;
    };
    L.b.forEach(([a, b], q) => {
      const t = ang(a, b), c = Math.cos(t), v = Math.sin(t), ra = trim(a, t), rb = trim(b, t + Math.PI), x1 = P[a][0] + c * ra, y1 = P[a][1] + v * ra, x2 = P[b][0] - c * rb, y2 = P[b][1] - v * rb;
      for (const d of s.o[q] === 1 ? [0] : s.o[q] === 2 ? [-2.7, 2.7] : [-4.6, 0, 4.6]) out.push(`<line x1="${(x1 - v * d).toFixed(1)}" y1="${(y1 + c * d).toFixed(1)}" x2="${(x2 - v * d).toFixed(1)}" y2="${(y2 + c * d).toFixed(1)}"/>`);
    });
    let box = [1e9, 1e9, -1e9, -1e9]; const grow = (x, y, r) => { box = [Math.min(box[0], x - r), Math.min(box[1], y - r), Math.max(box[2], x + r), Math.max(box[3], y + r)]; };
    P.forEach((p, i) => {
      const e = L.e[i], [x, y] = p, r = R(i) + 4.5; grow(x, y, 13);
      const T = `<text x="${x.toFixed(1)}" y="${(y + 5.6).toFixed(1)}" text-anchor="middle">${esc(e)}</text>`;
      if (s.h[i]) { const w = wid(i), dx = e.length > 1 ? 11 : 6; top.push(T + `<text x="${(x + (left[i] ? -dx : dx)).toFixed(1)}" y="${(y + 5.6).toFixed(1)}" text-anchor="${left[i] ? 'end' : 'start'}">H${SUB(s.h[i])}</text>`); grow(x + (left[i] ? -1 : 1) * (w + 4), y, 10); } else top.push(T);
      const dirs = nb[i].map(j => ang(i, j)); if (s.h[i]) dirs.push(left[i] ? Math.PI : 0);
      const pairs = Math.floor(s.f[i] / 2), rad = s.f[i] % 2, spots = place(dirs, pairs + rad);
      spots.forEach((a, q) => {
        const c = Math.cos(a), v = Math.sin(a), rr = Math.abs(v) > .8 ? r - .5 : r, cx = x + c * rr, cy = y + v * rr; grow(cx, cy, 4);
        if (q >= pairs) top.push(`<circle class="lw-r" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="2"/>`);
        else if (dots) top.push([-3.4, 3.4].map(d => `<circle class="lw-p" cx="${(cx - v * d).toFixed(1)}" cy="${(cy + c * d).toFixed(1)}" r="1.7"/>`).join(''));
        else top.push(`<line class="lw-l" x1="${(cx - v * 6).toFixed(1)}" y1="${(cy + c * 6).toFixed(1)}" x2="${(cx + v * 6).toFixed(1)}" y2="${(cy - c * 6).toFixed(1)}"/>`);
      });
      if (s.c[i]) {
        const all = [...dirs, ...spots]; let a = -Math.PI / 4, best = -9, free = 3;
        for (let q = 0; q < 72; q++) { const t = -Math.PI / 4 + q * TAU / 72, m = all.length ? Math.min(...all.map(z => dA(z, t))) : 3, f = Math.min(m, .8) * 1.5 - (Math.sin(t) > .3 ? .15 : 0) - dA(t, -Math.PI / 4) * .06; if (f > best + 1e-6) { best = f; a = t; free = m; } }
        const cr = Math.max(dirs.length + spots.length > 1 ? 22 : 19, Math.min(34, (Math.abs(s.c[i]) > 1 ? 13 : 10) / Math.sin(Math.min(free, 1.5)))), cx = x + Math.cos(a) * cr, cy = y + Math.sin(a) * cr, m = Math.abs(s.c[i]), txt = (m > 1 ? m : '') + (s.c[i] > 0 ? '+' : '−'); grow(cx, cy, 8);
        top.push(`<circle class="lw-c" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${m > 1 ? 8.6 : 6.4}"/><text class="lw-q" x="${cx.toFixed(1)}" y="${(cy + 3.6).toFixed(1)}" text-anchor="middle">${txt}</text>`);
      }
    });
    const w = box[2] - box[0] + 8, h = box[3] - box[1] + 8;
    return { svg: `<svg class="lw" viewBox="${(box[0] - 4).toFixed(1)} ${(box[1] - 4).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" role="img" aria-label="${esc(label)}"><g class="lw-b">${out.join('')}</g>${top.join('')}</svg>`, w, h, s };
  }
  return { draw, state, count, canOctet, VAL, METAL };
})();
if (typeof module !== 'undefined') module.exports = Lewis;
