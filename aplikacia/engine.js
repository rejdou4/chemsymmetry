// Výpočet symetrie zo súradníc: operácie, prvky, bodová grupa, tabuľka charakterov, vibrácie.
const Sym = (() => {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(...a), unit = a => { const l = len(a); return a.map(c => c / l); };
  const sub = (a, b) => a.map((c, i) => c - b[i]), dist = (a, b) => len(sub(a, b));
  const mv = (m, v) => m.map(r => dot(r, v)), T = m => [0, 1, 2].map(i => m.map(r => r[i]));
  const mm = (a, b) => { const t = T(b); return a.map(r => t.map(c => dot(r, c))); };
  const par = (a, b, e = .06) => len(cross(a, b)) < e, perp = (a, b, e = .06) => Math.abs(dot(a, b)) < e;
  const TAU = 2 * Math.PI;

  // matica rotácie okolo osi o uhol t; det -1 pridá zrkadlenie v rovine kolmej na os
  const matrix = (u, t, det = 1) => {
    const c = Math.cos(t), s = Math.sin(t), [x, y, z] = u, k = det - c;
    return [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]];
  };
  const canon = a => { const i = Math.abs(a[2]) > 1e-3 ? 2 : Math.abs(a[1]) > 1e-3 ? 1 : 0; return a[i] < 0 ? a.map(c => -c) : a; };
  const permOf = (P, m, tol) => {
    const out = [], used = new Set();
    for (const a of P) {
      const q = mv(m, a.p);
      let b = -1, bd = tol;
      P.forEach((c, j) => { if (c.el === a.el && !used.has(j)) { const d = dist(c.p, q); if (d < bd) { bd = d; b = j; } } });
      if (b < 0) return null;
      used.add(b); out.push(b);
    }
    return out;
  };

  // z matice určí typ: det, os a zlomok k/n otočky
  function classify(m) {
    const det = Math.sign(dot(m[0], cross(m[1], m[2])));
    const tr = m[0][0] + m[1][1] + m[2][2], cos = Math.max(-1, Math.min(1, (tr - det) / 2)), t = Math.acos(cos);
    let n = 1, k = 0, best = 9;
    for (let a = 1; a <= 16; a++) for (let b = 0; b <= a / 2; b++) { const e = Math.abs(t - TAU * b / a) + a * 1e-4; if (e < best - 1e-9) { best = e; n = a; k = b; } }
    const r = det > 0 ? m : m.map(x => x.map(c => -c)); // vlastná rotácia s tou istou osou
    let ax = [r[2][1] - r[1][2], r[0][2] - r[2][0], r[1][0] - r[0][1]];
    if (len(ax) < .05) {
      const q = r.map((x, i) => x.map((c, j) => c + (i === j ? 1 : 0)));
      ax = T(q).sort((a, b) => len(b) - len(a))[0];
    } else if (det < 0) ax = ax.map(c => -c);
    let axis = [0, 0, 1];
    if (!(k === 0 && det > 0) && !(2 * k === n && det < 0)) {
      axis = unit(ax); const c = canon(axis);
      if (dot(c, axis) < 0 && k) k = n - k;
      axis = c;
    }
    return { det, n, k, axis };
  }
  const kind = o => o.det > 0 ? (o.k ? 'C' : 'E') : o.k === 0 ? 's' : 2 * o.k === o.n ? 'i' : 'S';
  const mk = (P, axis, k, n, det, tol) => { const m = matrix(axis, TAU * k / n, det); return { det, n, k, axis, m, perm: permOf(P, m, tol) }; };

  function findOps(P, tol) {
    const buckets = new Map();
    P.forEach((a, i) => { const k = a.el + Math.round(len(a.p) / Math.max(tol, .05) / 2); if (len(a.p) > .3) buckets.set(k, [...(buckets.get(k) || []), i]); });
    const order = [...buckets.values()].sort((a, b) => a.length - b.length).flat();
    const a = order[0], b = order.find(j => len(cross(unit(P[a].p), unit(P[j].p))) > .2);
    const frame = (p, q, s) => { const x = unit(p), y = unit(sub(q, x.map(c => c * dot(q, x)))), z = cross(x, y).map(c => c * s); return [x, y, z]; };
    const F = frame(P[a].p, P[b].p, 1), ops = [];
    P.forEach((c, i) => {
      if (c.el !== P[a].el || Math.abs(len(c.p) - len(P[a].p)) > tol) return;
      P.forEach((d, j) => {
        if (i === j || d.el !== P[b].el || Math.abs(len(d.p) - len(P[b].p)) > tol || Math.abs(dist(c.p, d.p) - dist(P[a].p, P[b].p)) > 2 * tol) return;
        for (const s of [1, -1]) {
          const G = frame(c.p, d.p, s), m = mm(T(G), F), perm = permOf(P, m, tol);
          if (perm) { const o = classify(m); ops.push({ ...o, m: matrix(o.axis, TAU * o.k / o.n, o.det), perm }); }
        }
      });
    });
    return ops;
  }

  function analyze(atoms, tol = .05) {
    const c = [1, 2, 3].map(i => atoms.reduce((s, a) => s + a[i], 0) / atoms.length);
    let P = atoms.map(a => ({ el: a[0], p: [a[1] - c[0], a[2] - c[1], a[3] - c[2]] }));
    const far = P.reduce((a, b) => len(b.p) > len(a.p) ? b : a);
    if (P.length === 1) return { P, single: true, group: 'Kh' };
    const u0 = unit(far.p);
    if (P.every(a => len(cross(a.p, u0)) < Math.max(tol, .02))) return linear(P, u0, tol);
    let ops = findOps(P, tol);
    // pri nepresných súradniciach doplní operácie, ktoré vyplývajú zo skladania už nájdených
    const seen = new Set(ops.map(o => o.det + ':' + o.perm)), gen = ops.slice(0, 60);
    for (let i = 0; i < ops.length && ops.length < 121 && ops.length % 60; i++) for (const b of gen) {
      const perm = ops[i].perm.map(j => b.perm[j]), id = ops[i].det * b.det + ':' + perm;
      if (seen.has(id)) continue;
      const o = classify(mm(b.m, ops[i].m)); seen.add(id); ops.push({ ...o, m: matrix(o.axis, TAU * o.k / o.n, o.det), perm });
    }

    // osi
    const axes = [];
    ops.forEach(o => {
      const t = kind(o); if (t === 'E' || t === 'i') return;
      let a = axes.find(x => par(x.u, o.axis)); if (!a) axes.push(a = { u: o.axis, C: 1, S: 1, plane: false, ops: [] });
      if (dot(a.u, o.axis) < 0) { o.axis = a.u; if (o.k) o.k = o.n - o.k; }
      a.ops.push(o); if (t === 'C') a.C = Math.max(a.C, o.n); if (t === 'S') a.S = Math.max(a.S, o.n); if (t === 's') a.plane = true;
    });
    const hasI = ops.some(o => kind(o) === 'i'), planes = axes.filter(a => a.plane), rot = axes.filter(a => a.C > 1), hi = rot.filter(a => a.C > 2);
    const on = u => P.filter(a => len(cross(a.p, u)) < tol + .02).length, inPl = u => P.filter(a => Math.abs(dot(a.p, u)) < tol + .02).length;
    const maxBy = (l, f) => l.reduce((a, b) => f(b) > f(a) + 1e-9 ? b : a);
    let g, n = 1, z, x, fam;
    if (hi.length > 1) {
      fam = 'cubic';
      if (hi.some(a => a.C === 5)) g = hasI ? 'Ih' : 'I';
      else if (hi.some(a => a.C === 4)) g = hasI ? 'Oh' : 'O';
      else g = hasI ? 'Th' : planes.length ? 'Td' : 'T';
      n = Math.max(...hi.map(a => a.C));
      const l = g[0] === 'O' ? rot.filter(a => a.C === 4) : rot.filter(a => a.C === 2);
      z = l[0].u; x = l.find(a => perp(a.u, z)).u;
    } else if (!rot.length) {
      fam = 'low'; g = planes.length ? 'Cs' : hasI ? 'Ci' : 'C1'; if (planes.length) z = planes[0].u;
    } else {
      const pr = maxBy(rot, a => a.C * 1e4 + a.S * 100 + on(a.u)); n = pr.C; z = pr.u;
      const c2 = rot.filter(a => a.C === 2 && a !== pr && perp(a.u, z)), sh = pr.plane, sv = planes.filter(a => perp(a.u, z));
      if (c2.length >= n) {
        fam = 'D'; g = 'D' + n + (sh ? 'h' : sv.length ? 'd' : '');
        x = maxBy(c2, a => on(a.u)).u;
        if (g === 'D2h') x = maxBy(planes.filter(a => a !== pr), a => inPl(a.u)).u;
      } else {
        fam = 'C'; g = sh ? 'C' + n + 'h' : sv.length ? 'C' + n + 'v' : pr.S === 2 * n ? 'S' + 2 * n : 'C' + n;
        if (sv.length) { const v = maxBy(sv, a => inPl(a.u)).u; x = n === 2 ? v : cross(v, z); }
      }
    }
    // štandardná orientácia: hlavná os = z
    z = z || [0, 0, 1]; if (!x || par(x, z)) { const r = P.map(a => sub(a.p, z.map(c => c * dot(a.p, z)))); x = maxBy(r, len); if (len(x) < .1) x = Math.abs(z[0]) < .9 ? [1, 0, 0] : [0, 1, 0]; }
    x = unit(sub(x, z.map(c => c * dot(x, z))));
    const F = [x, cross(z, x), z], tf = v => mv(F, v);
    P = P.map(a => ({ el: a.el, p: tf(a.p) }));
    axes.forEach(a => { a.u = tf(a.u); });
    ops.forEach(o => { const t = kind(o); if (t === 'E' || t === 'i') return; const v = tf(o.axis), w = canon(v); if (dot(v, w) < 0 && o.k) o.k = o.n - o.k; o.axis = w; o.m = matrix(w, TAU * o.k / o.n, o.det); });
    axes.forEach(a => { a.u = canon(a.u); });

    // prvky rozdelené na triedy navzájom ekvivalentných prvkov
    const Z = [0, 0, 1], X = [1, 0, 0], Y = [0, 1, 0], rows = [];
    const orbits = l => { const o = []; l.forEach(a => { const h = o.find(q => ops.some(k => par(mv(k.m, q[0].u), a.u))); h ? h.push(a) : o.push([a]); }); return o; };
    const push = (t, l, sfx, sub2, oo) => rows.push({ t, n: t === 'C' ? l[0].C : t === 'S' ? l[0].S : 0, sfx, note: sub2 || '', els: l.map(a => ({ t, axis: a.u, ops: oo(a) })) });
    const byK = (a, b) => a.k / a.n - b.k / b.n;
    const Cs = orbits(axes.filter(a => a.C > 1)).sort((a, b) => b[0].C - a[0].C || par(b[0].u, Z) - par(a[0].u, Z) || on(b[0].u) - on(a[0].u));
    const onF = u => P.filter(a => len(cross(a.p, u)) < tol + .02).length, inF = u => P.filter(a => Math.abs(dot(a.p, u)) < tol + .02).length;
    let pc = 0; const nPerp = fam === 'D' ? Cs.filter(l => !par(l[0].u, Z)).length : 0;
    Cs.sort((a, b) => b[0].C - a[0].C || par(b[0].u, Z) - par(a[0].u, Z) || onF(b[0].u) - onF(a[0].u));
    Cs.forEach(l => {
      const u = l[0].u; let s = '', note = '', key = '';
      if (g === 'D2h' || g === 'D2') { s = par(u, Z) ? '(z)' : par(u, Y) ? '(y)' : '(x)'; key = s; }
      else if (fam === 'D' && !par(u, Z)) { pc++; key = pc > 1 ? "''" : "'"; s = n % 2 ? '' : key; }
      else if (g[0] === 'O' && l[0].C === 2) key = s = "'";
      if (fam !== 'low' && fam !== 'cubic' && par(u, Z)) note = 'main';
      l.forEach(a => a.ops.forEach(o => { if (kind(o) === 'C') o.sfx = o.n === 2 ? key : ''; }));
      push('C', l, s, note, a => a.ops.filter(o => kind(o) === 'C').sort(byK));
    });
    if (hasI) rows.push({ t: 'i', n: 0, sfx: '', note: '', els: [{ t: 'i', axis: Z, ops: ops.filter(o => kind(o) === 'i') }] });
    const Ps = orbits(axes.filter(a => a.plane)).sort((a, b) => par(b[0].u, Z) - par(a[0].u, Z) || inF(b[0].u) - inF(a[0].u));
    let cv = 0;
    Ps.forEach(l => {
      const u = l[0].u; let s = '', key;
      if (g === 'D2h') s = par(u, Z) ? '(xy)' : par(u, Y) ? '(xz)' : '(yz)';
      else if (g === 'Cs') s = 'h'; else if (g === 'Ih') s = ''; else if (g === 'Td') s = 'd';
      else if (g === 'Oh') s = axes.some(a => a.C === 4 && par(a.u, u)) ? 'h' : 'd'; else if (g === 'Th') s = 'h';
      else if (par(u, Z)) s = 'h'; else if (/d$/.test(g)) s = 'd';
      else if (g === 'C2v') s = par(u, X) ? "v'(yz)" : 'v(xz)';
      else if (n % 2) s = 'v';
      else if (fam === 'D') s = Cs.some(q => q[0].C === 2 && q.some(a => a.ops.some(o => o.sfx === "'") && perp(a.u, u))) ? 'v' : 'd';
      else s = cv++ ? 'd' : 'v';
      l.forEach(a => a.ops.forEach(o => { if (kind(o) === 's') o.sfx = s; }));
      push('s', l, s, s === 'h' && fam !== 'low' && fam !== 'cubic' ? 'perp' : /^[vd]/.test(s) && fam !== 'cubic' ? 'cont' : '', a => a.ops.filter(o => kind(o) === 's'));
    });
    orbits(axes.filter(a => a.S > 1)).sort((a, b) => b[0].S - a[0].S).forEach(l => push('S', l, '', '', a => a.ops.filter(o => kind(o) === 'S').sort(byK)));
    const E = ops.find(o => kind(o) === 'E');
    return { P, ops, E, rows, group: g, n, fam, h: ops.length, hasI, z: Z, ok: ops.length === orderOf(g) };
  }
  function orderOf(g) {
    const f = { C1: 1, Cs: 2, Ci: 2, T: 12, Td: 24, Th: 24, O: 24, Oh: 48, I: 60, Ih: 120 }; if (f[g]) return f[g];
    const [, a, n, s] = /^([CDS])(\d+)([hvd]?)$/.exec(g); return +n * (a === 'D' ? 2 : 1) * (s ? 2 : 1);
  }
  function linear(P, u, tol) {
    const z = [0, 0, 1], y = Math.abs(u[0]) < .9 ? [1, 0, 0] : [0, 1, 0], x = unit(sub(y, u.map(c => c * dot(y, u)))), F = [x, cross(u, x), u];
    P = P.map(a => ({ el: a.el, p: mv(F, a.p) }));
    const E = mk(P, z, 0, 1, 1, tol), I = mk(P, z, 1, 2, -1, tol), hasI = !!I.perm, g = hasI ? 'D∞h' : 'C∞v', X = [1, 0, 0];
    const row = (t, sfx, note, axis, o) => ({ t, n: '∞', sfx, note, inf: /C|S|s/.test(t) && !(t === 's' && sfx === 'h'), els: [{ t, axis, ops: [{ ...o, sfx }] }] });
    const rows = [row('C', '', 'any', z, mk(P, z, 1, 5, 1, tol)), { ...row('s', 'v', 'planes', X, mk(P, X, 0, 1, -1, tol)), many: true }];
    if (hasI) rows.splice(1, 0, { ...row('C', "'", 'axes', X, mk(P, X, 1, 2, 1, tol)), n: 2, many: true }, row('i', '', '', z, I), row('s', 'h', 'perp', z, mk(P, z, 0, 1, -1, tol))), rows.push(row('S', '', 'anyS', z, mk(P, z, 1, 5, -1, tol)));
    rows.forEach(r => { r.inf = r.n === '∞'; });
    return { P, linear: true, group: g, n: '∞', fam: 'lin', h: '∞', hasI, rows, E, z, ok: true };
  }

  // kľúč triedy operácie, zhodný s kľúčmi stĺpcov v TABLES
  const key = o => { const t = kind(o), k = Math.min(o.k, o.n - o.k); return t === 'E' || t === 'i' ? t : t === 's' ? 's' + o.sfx : o.n === 2 ? 'C2' + (o.sfx || '') : t + k + '/' + o.n; };

  /* ---------- tabuľky charakterov ---------- */
  // stĺpec {c: počet, l: názov, k: kľúč}; riadok {n: názov, ch: charaktery, a: lineárne funkcie a rotácie, b: kvadratické funkcie}
  const TABLES = {}, gcd = (a, b) => b ? gcd(b, a % b) : a, SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const sym0 = (t, k, n) => { // rotácia (C) alebo nevlastná rotácia (S) o k/n otočky okolo osi z
    k = ((k % n) + n) % n; k = Math.min(k, n - k); const g = gcd(k, n) || n; k /= g; n /= g;
    if (t === 'C') return k === 0 ? ['E', 'E'] : n === 2 ? ['C2', 'C2'] : [`C${n}${k > 1 ? SUP[k] : ''}`, `C${k}/${n}`];
    if (k === 0) return ['σh', 'sh']; if (n === 2) return ['i', 'i'];
    const e = n % 2 && k % 2 === 0 ? n - k : k; return [`S${n}${e > 1 ? SUP[e] : ''}`, `S${k}/${n}`];
  };
  // trieda: počet, typ, uhol (otočky) okolo z, alebo x = +1 pre prvky prechádzajúce osou x a −1 pre tie medzi nimi
  const cls = (c, t, k, n) => ({ c, t, k, n }), side = (c, t, l, x) => ({ c, t, l, x });
  const col = c => c.l ? { c: c.c, l: c.l, k: c.t === 'C' ? "C2" + (/''/.test(c.l) ? "''" : "'") : c.l.replace('σ', 's') } : (([l, k]) => ({ c: c.c, l, k }))(sym0(c.t, c.k, c.n));
  const FN = { // charaktery jednoduchých funkcií v osových grupách
    z: c => c.l ? (c.t === 'C' ? -1 : 1) : c.t === 'C' ? 1 : -1, xy: c => c.l ? 0 : 2 * Math.cos(TAU * c.k / c.n),
    det: c => c.t === 'C' ? 1 : -1, d2: c => c.l ? 0 : 2 * Math.cos(2 * TAU * c.k / c.n), a: c => c.l ? c.x : Math.cos(2 * TAU * c.k / c.n), b: c => c.l ? -c.x : Math.cos(2 * TAU * c.k / c.n)
  };
  function put(g, C, irr, four) {
    const inn = (u, v) => C.reduce((s, c, i) => s + c.c * u[i] * v[i], 0), z = C.map(FN.z), xy = C.map(FN.xy), det = C.map(FN.det), mul = (u, v) => u.map((x, i) => x * v[i]);
    const lin = [['z', z], ['Rz', mul(z, det)], ['(x, y)', xy], ['(Rx, Ry)', mul(xy, det)]], quad = [['x²+y², z²', C.map(() => 1)], ...(four ? [['x²−y²', C.map(FN.a)], ['xy', C.map(FN.b)]] : [['(x²−y², xy)', C.map(FN.d2)]]), ['(xz, yz)', mul(xy, z)]];
    const has = (r, l) => l.filter(([, v]) => inn(r[1], v) / inn(r[1], r[1]) > .5).map(f => f[0]).join(', ');
    TABLES[g] = { cols: C.map(col), irr: irr.map(r => ({ n: r[0], ch: r[1], a: has(r, lin), b: has(r, quad) })) };
  }
  // rotačná časť: E, dvojice C(k), prípadne C2; reprezentácie A, B a E(j)
  const turns = (n, t = k => ['C', k, n]) => { const o = [cls(1, 'C', 0, 1)]; for (let k = 1; k < n / 2; k++) o.push(cls(2, ...t(k))); if (n % 2 === 0) o.push(cls(1, ...t(n / 2))); return o; };
  const chE = (n, j, m) => Array.from({ length: m }, (_, k) => 2 * Math.cos(TAU * j * k / n));
  const alt = m => Array.from({ length: m }, (_, k) => k % 2 ? -1 : 1), one = m => Array(m).fill(1);
  const Es = (n, m, z) => { const o = [], N = Math.ceil(n / 2) - 1; for (let j = 1; j <= N; j++) o.push(['E' + (N > 1 ? j : ''), [...chE(n, j, m), ...Array(z).fill(0)]]); return o; };
  const cyc = n => { const m = Math.floor(n / 2) + 1; return [['A', one(m)], ...(n % 2 ? [] : [['B', alt(m)]]), ...Es(n, m, 0)]; };
  const dih = n => { const m = Math.floor(n / 2) + 1; return n % 2 ? [['A1', [...one(m), 1]], ['A2', [...one(m), -1]], ...Es(n, m, 1)] : [['A1', [...one(m), 1, 1]], ['A2', [...one(m), -1, -1]], ['B1', [...alt(m), 1, -1]], ['B2', [...alt(m), -1, 1]], ...Es(n, m, 2)]; };
  const c2s = n => n % 2 ? [side(n, 'C', 'C2', 0)] : [side(n / 2, 'C', "C2'", 1), side(n / 2, 'C', "C2''", -1)];
  const svs = n => n % 2 ? [side(n, 's', 'σv', 0)] : [side(n / 2, 's', 'σv', 1), side(n / 2, 's', 'σd', -1)];
  const half = (C, s, planes) => C.map(c => c.l ? planes.shift() : cls(c.c, 'S', s === 'i' ? 2 * c.k + c.n : c.k, s === 'i' ? 2 * c.n : c.n));
  const dbl = (irr, s) => [1, -1].flatMap((q, i) => irr.map(([n, ch]) => [n + (s === 'i' ? 'gu'[i] : ["'", "''"][i]), [...ch, ...ch.map(c => c * q)]]));
  const maxN = 8;
  for (let n = 3; n <= maxN; n++) {
    const T = turns(n), f = n === 4, s = n % 2 ? 'h' : 'i';
    put('C' + n, T, cyc(n), f); put(`C${n}v`, [...T, ...svs(n)], dih(n), f); put('D' + n, [...T, ...c2s(n)], dih(n), f);
    put(`C${n}h`, [...T, ...half(T, s, [])], dbl(cyc(n), s), f);
    const D = [...T, ...c2s(n)], pl = n % 2 ? svs(n) : n % 4 ? svs(n).reverse() : svs(n);
    put(`D${n}h`, [...D, ...half(D, s, pl)], dbl(dih(n), s), f);
  }
  for (const n of [3, 5, 7]) { // Dnd a S2n s nepárnym n obsahujú stred inverzie
    const T = turns(n), D = [...T, ...c2s(n)];
    put(`D${n}d`, [...D, ...half(D, 'i', [side(n, 's', 'σd', 0)])], dbl(dih(n), 'i'), false); put('S' + 2 * n, [...T, ...half(T, 'i', [])], dbl(cyc(n), 'i'), false);
  }
  for (const n of [2, 4, 6]) { // S2n a Dnd s párnym n: generátorom je S2n
    const T = turns(2 * n, k => [k % 2 ? 'S' : 'C', k, 2 * n]);
    put('S' + 2 * n, T, cyc(2 * n), n === 2); put(`D${n}d`, [...T, side(n, 'C', "C2'", 1), side(n, 's', 'σd', -1)], dih(2 * n), n === 2);
  }
  // nízka symetria a kubické grupy: ručne
  const def = (g, cols, irr) => { TABLES[g] = { cols: cols.map(([c, l, k]) => ({ c, l, k })), irr: irr.map(([n, ch, a = '', b = '']) => ({ n, ch, a, b })) }; };
  const prod = (g, cols, base, fn) => def(g, cols, [1, -1].flatMap((sg, i) => base.map(([n, ch]) => [n + 'gu'[i], [...ch, ...ch.map(c => c * sg)], ...(fn[n + 'gu'[i]] || [])])));
  const e = [1, 'E', 'E'], ii = [1, 'i', 'i'], sh = [1, 'σh', 'sh'], c2 = [1, 'C2', 'C2'], p = (1 + Math.sqrt(5)) / 2, q = 1 - p;
  const d2 = [e, [1, 'C2(z)', 'C2(z)'], [1, 'C2(y)', 'C2(y)'], [1, 'C2(x)', 'C2(x)']], D2 = [['A', [1, 1, 1, 1]], ['B1', [1, 1, -1, -1]], ['B2', [1, -1, 1, -1]], ['B3', [1, -1, -1, 1]]];
  def('C1', [e], [['A', [1], 'x, y, z, Rx, Ry, Rz', 'x², y², z², xy, xz, yz']]);
  def('Cs', [e, sh], [["A'", [1, 1], 'x, y, Rz', 'x², y², z², xy'], ["A''", [1, -1], 'z, Rx, Ry', 'xz, yz']]);
  def('Ci', [e, ii], [['Ag', [1, 1], 'Rx, Ry, Rz', 'x², y², z², xy, xz, yz'], ['Au', [1, -1], 'x, y, z']]);
  def('C2', [e, c2], [['A', [1, 1], 'z, Rz', 'x², y², z², xy'], ['B', [1, -1], 'x, y, Rx, Ry', 'xz, yz']]);
  def('C2h', [e, c2, ii, sh], [['Ag', [1, 1, 1, 1], 'Rz', 'x², y², z², xy'], ['Bg', [1, -1, 1, -1], 'Rx, Ry', 'xz, yz'], ['Au', [1, 1, -1, -1], 'z'], ['Bu', [1, -1, -1, 1], 'x, y']]);
  def('C2v', [e, c2, [1, 'σv(xz)', 'sv(xz)'], [1, "σv'(yz)", "sv'(yz)"]], [['A1', [1, 1, 1, 1], 'z', 'x², y², z²'], ['A2', [1, 1, -1, -1], 'Rz', 'xy'], ['B1', [1, -1, 1, -1], 'x, Ry', 'xz'], ['B2', [1, -1, -1, 1], 'y, Rx', 'yz']]);
  def('D2', d2, [[...D2[0], '', 'x², y², z²'], [...D2[1], 'z, Rz', 'xy'], [...D2[2], 'y, Ry', 'xz'], [...D2[3], 'x, Rx', 'yz']]);
  prod('D2h', [...d2, ii, [1, 'σ(xy)', 's(xy)'], [1, 'σ(xz)', 's(xz)'], [1, 'σ(yz)', 's(yz)']], D2, { Ag: ['', 'x², y², z²'], B1g: ['Rz', 'xy'], B2g: ['Ry', 'xz'], B3g: ['Rx', 'yz'], B1u: ['z'], B2u: ['y'], B3u: ['x'] });
  const TI = [['A', [1, 1, 1]], ['E', [2, -1, 2]], ['T', [3, 0, -1]]], c3 = [8, 'C3', 'C1/3'], t2 = [3, 'C2', 'C2'], ze = '(2z²−x²−y², x²−y²)', ro = '(Rx, Ry, Rz)', v3 = '(x, y, z)', q3 = '(xy, xz, yz)', s0 = 'x²+y²+z²';
  def('T', [e, c3, t2], [[...TI[0], '', s0], [...TI[1], '', ze], [...TI[2], v3 + ', ' + ro, q3]]);
  prod('Th', [e, c3, t2, ii, [8, 'S6', 'S1/6'], [3, 'σh', 'sh']], TI, { Ag: ['', s0], Eg: ['', ze], Tg: [ro, q3], Tu: [v3] });
  def('Td', [e, c3, t2, [6, 'S4', 'S1/4'], [6, 'σd', 'sd']], [['A1', [1, 1, 1, 1, 1], '', s0], ['A2', [1, 1, 1, -1, -1]], ['E', [2, -1, 2, 0, 0], '', ze], ['T1', [3, 0, -1, 1, -1], ro], ['T2', [3, 0, -1, -1, 1], v3, q3]]);
  const O = [['A1', [1, 1, 1, 1, 1]], ['A2', [1, 1, -1, -1, 1]], ['E', [2, -1, 0, 0, 2]], ['T1', [3, 0, -1, 1, -1]], ['T2', [3, 0, 1, -1, -1]]], oc = [e, c3, [6, "C2'", "C2'"], [6, 'C4', 'C1/4'], t2];
  def('O', oc, [[...O[0], '', s0], O[1], [...O[2], '', ze], [...O[3], v3 + ', ' + ro], [...O[4], '', q3]]);
  prod('Oh', [...oc, ii, [8, 'S6', 'S1/6'], [6, 'σd', 'sd'], [6, 'S4', 'S1/4'], [3, 'σh', 'sh']], O, { A1g: ['', s0], Eg: ['', ze], T1g: [ro], T2g: ['', q3], T1u: [v3] });
  const I = [['A', [1, 1, 1, 1, 1]], ['T1', [3, p, q, 0, -1]], ['T2', [3, q, p, 0, -1]], ['G', [4, -1, -1, 1, 0]], ['H', [5, 0, 0, -1, 1]]], ic = [e, [12, 'C5', 'C1/5'], [12, 'C5²', 'C2/5'], [20, 'C3', 'C1/3'], [15, 'C2', 'C2']], q5 = '(2z²−x²−y², x²−y², xy, xz, yz)';
  def('I', ic, [[...I[0], '', s0], [...I[1], v3 + ', ' + ro], I[2], I[3], [...I[4], '', q5]]);
  prod('Ih', [...ic, ii, [12, 'S10³', 'S3/10'], [12, 'S10', 'S1/10'], [20, 'S6', 'S1/6'], [15, 'σ', 's']], I, { Ag: ['', s0], T1g: [ro], Hg: ['', q5], T1u: [v3] });

  const tr = m => m[0][0] + m[1][1] + m[2][2];
  // redukcia na ireducibilné reprezentácie a výberové pravidlá
  function vibrations(s) {
    const N = s.P.length;
    if (s.linear) {
      if (!s.hasI) return { N, list: [{ n: 'Σ⁺', d: 1, m: N - 1, ir: true, ra: true }, { n: 'Π', d: 2, m: N - 2, ir: true, ra: true }].filter(x => x.m), total: 3 * N - 5 };
      const c = s.P.filter(a => len(a.p) < .1).length, k = (N - c) / 2;
      return { N, list: [{ n: 'Σg⁺', d: 1, m: k, ra: true }, { n: 'Σu⁺', d: 1, m: k + c - 1, ir: true }, { n: 'Πg', d: 2, m: k - 1, ra: true }, { n: 'Πu', d: 2, m: k + c - 1, ir: true }].filter(x => x.m), total: 3 * N - 5 };
    }
    const t = TABLES[s.group]; if (!t) return null;
    const cl = t.cols.map(c => s.ops.filter(o => key(o) === c.k));
    if (cl.some((l, i) => l.length !== t.cols[i].c)) return null;
    const reps = cl.map(l => l[0]), fixed = reps.map(o => o.perm.filter((x, i) => x === i).length);
    const xyz = reps.map(o => tr(o.m)), all = reps.map((o, i) => fixed[i] * xyz[i]), vib = reps.map((o, i) => all[i] - xyz[i] - o.det * xyz[i]);
    const sq = reps.map((o, i) => (xyz[i] ** 2 + tr(mm(o.m, o.m))) / 2);
    const inner = (u, v) => t.cols.reduce((x, c, i) => x + c.c * u[i] * v[i], 0);
    const mult = (r, g) => inner(r.ch, g) / inner(r.ch, r.ch);
    const irr = t.irr.map(r => ({ n: r.n, d: r.ch[0], m: Math.round(mult(r, vib)), raw: mult(r, vib), all: Math.round(mult(r, all)), ir: mult(r, xyz) > .5, ra: mult(r, sq) > .5 }));
    return { N, fixed, xyz, all, vib, irr, list: irr.filter(r => r.m), total: 3 * N - 6 };
  }
  return { analyze, vibrations, mm, TABLES, kind, key, matrix, mv, dot, cross, len, unit, orderOf };
})();
if (typeof module !== 'undefined') module.exports = Sym;
