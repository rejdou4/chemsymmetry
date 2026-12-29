{
  const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('chemsymmetry.' + k)); localStorage.setItem('chemsymmetry.' + k, JSON.stringify(v)); } catch (e) { return null; } };
  const LOW = '₀₁₂₃₄₅₆₇₈₉', low = x => String(x).replace(/\d/g, d => LOW[d]), pl = (n, a, b, c) => n === 1 ? a : n > 1 && n < 5 ? b : c;
  const chem = f => { const [a, q] = f.split('^'); return esc(a).replace(/([A-Za-z)\]])(\d+)/g, '$1<sub>$2</sub>') + (q ? `<sup>${esc(q).replace('-', '−')}</sup>` : ''); };
  const nm = s => esc(s).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+(,[⁰¹²³⁴⁵⁶⁷⁸⁹]+)*/g, (x, _, i, a) => a[i - 1] === 'η' ? x : `<sup>${x.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))}</sup>`);
  const grp = g => `${g[0]}<sub>${g.slice(1)}</sub>`;
  const irrep = n => { const m = /^([A-ZΣΠ])([\dgu]*)(['⁺]*)$/.exec(n); return m ? m[1] + (m[2] ? `<sub>${m[2]}</sub>` : '') + m[3] : n; };
  const col = l => l.replace(/^([CS])(\d+)/, '$1<sub>$2</sub>').replace(/^σ([hvd])/, 'σ<sub>$1</sub>');
  const sfx = (t, s) => t === 's' ? s.replace(/^([hvd])/, '<sub>$1</sub>') : s;
  const rowSym = r => r.t === 'i' ? 'i' : r.t === 's' ? 'σ' + sfx('s', r.sfx) : `${r.t}<sub>${r.n}</sub>${r.sfx}`;
  const kk = (o, t) => t === 'S' && o.n % 2 && o.k % 2 === 0 ? o.k + o.n : o.k; // S3⁵, nie S3²
  const opSym = o => { const t = Sym.kind(o); return t === 'E' || t === 'i' ? t : t === 's' ? 'σ' + sfx('s', o.sfx || '') : `${t}<sub>${o.n}</sub>${o.sfx || ''}${kk(o, t) > 1 ? `<sup>${kk(o, t)}</sup>` : ''}`; };
  const TABS = ['prvky', 'lewis', 'nazvy', 'urcenie', 'vibracie'], ROM = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

  let list = [], LIB = 0, NL = 0, L = (/[?&]jazyk=(sk|cs)\b/.exec(location.search) || [])[1] || store('lang'), t, li, m, s; const cache = new Map();
  if (L !== 'sk' && L !== 'cs') L = /^cs/i.test(navigator.language || '') ? 'cs' : 'sk';
  const S = { mol: 'voda', tab: 'prvky', row: -1, el: 0, total: null, hist: [], step: 0, msg: '', wrong: 0, solved: store('solved') || [], ...(store('last') || {}) };
  const F = { q: '', c: '', g: '' }, W = { k: 0, oct: false, dots: !!store('dots') };
  if (!Array.isArray(S.solved)) S.solved = [];
  const sym = x => { if (!cache.has(x)) cache.set(x, Sym.analyze(x.a, x.tol || .02)); return cache.get(x); };
  const name = (x, l = L) => x[l] ? x[l][0] : x.name;
  const say = h => { $('say').innerHTML = h; };
  const save = () => { store('last', { mol: S.mol, tab: S.tab }); history.replaceState(null, '', '#' + S.tab + (S.mol === 'vlastna' ? '' : '/' + S.mol)); };
  const fromUrl = () => { const [a, b] = location.hash.slice(1).split('/'); return { tab: TABS.includes(a) ? a : null, id: list.some(x => x.id === b) ? b : null }; }; // #karta/molekula

  /* ---------- zoznam molekúl ---------- */
  const norm = x => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const sub = f => { const [a, q] = f.split('^'); return a + (q ? ' ' + q : ''); };
  function index(x) {
    x.s = x.sk ? [...new Set([...x.sk.slice(0, 2), ...x.cs.slice(0, 2)])].filter(Boolean).map(norm) : [norm(x.name)];
    x.sf = norm(sub(x.f || '')).replace(/[[\]() ]/g, '');
  }
  function hits() {
    const q = norm(F.q.trim()), qf = q.replace(/[₀-₉]/g, d => LOW.indexOf(d)).replace(/[\s()^[\]]/g, '');
    const base = list.filter(x => (!F.c || x.c === F.c) && (!F.g || x.g === F.g)); if (!q) return base;
    const rank = x => x.sf === qf ? 0 : x.s.some(n => n === q) ? 1 : x.s.some(n => n.startsWith(q)) ? 2 : norm(x.g) === qf ? 3 : x.sf.startsWith(qf) ? 4 : x.s.some(n => n.includes(q)) ? 5 : /\d/.test(qf) && x.sf.includes(qf) ? 6 : 9;
    return base.map(x => [rank(x), x]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }
  function drawList() {
    const h = hits(), q = F.q.trim(); let c = '';
    $('cnt').textContent = t.found(h.length, list.length);
    $('items').innerHTML = h.map(x => `${!q && x.c !== c ? `<h3>${t.cat[c = x.c]}</h3>` : ''}<button data-id="${esc(x.id)}"${x.id === S.mol ? ' aria-current="true"' : ''}><span>${nm(name(x))}<small>${x.f ? chem(x.f) : ''}</small></span><span class="g">${grp(x.g)}</span></button>`).join('') || `<p>${t.none}</p><p><button id="fclr">${t.clear}</button></p>`;
  }
  const mark = scroll => { let b; $('items').querySelectorAll('button[data-id]').forEach(x => { if (x.dataset.id === S.mol) { x.setAttribute('aria-current', 'true'); b = x; } else x.removeAttribute('aria-current'); }); if (b && scroll && $('list').offsetParent) { const p = $('items'), y = b.offsetTop - p.offsetTop; if (y < p.scrollTop || y > p.scrollTop + p.clientHeight - 60) p.scrollTop = y - p.clientHeight / 3; } };
  function filters() {
    const cnt = k => list.reduce((o, x) => { o[x[k]] = (o[x[k]] || 0) + 1; return o; }, {}), c = cnt('c'), g = cnt('g');
    const key = x => { const r = /^(.)(∞|\d*)(.*)$/.exec(x); return [/^[TOI]/.test(x) ? 9 : r[2] === '∞' ? 8 : 'CSD'.indexOf(r[1]), +r[2] || 0, r[3]]; }, cmp = (a, b) => { const p = key(a), q = key(b); return p[0] - q[0] || p[1] - q[1] || (p[2] < q[2] ? -1 : 1); };
    $('fc').innerHTML = `<option value="">${t.allC}</option>` + Object.keys(t.cat).filter(k => c[k]).map(k => `<option value="${k}">${t.cat[k]} (${c[k]})</option>`).join('');
    $('fg').innerHTML = `<option value="">${t.allG}</option>` + Object.keys(g).sort(cmp).map(k => `<option value="${k}">${k} (${g[k]})</option>`).join('');
    $('fc').value = F.c; $('fg').value = F.g;
  }
  const openList = on => { $('list').classList.toggle('open', on); document.body.style.overflow = on ? 'hidden' : ''; if (on) { mark(true); $('lclose').focus(); } else if (getComputedStyle($('open')).display !== 'none') $('open').focus({ preventScroll: true }); };

  /* ---------- molekula a model ---------- */
  const elName = r => (r.t === 'C' || r.t === 'S' ? r.t + low(r.n) + r.sfx : '').replace(/\(.\)/, '');
  const shown = () => {
    if (S.tab === 'lewis' || S.tab === 'nazvy' || S.tab === 'urcenie' && !S.finished) return [];
    const one = s.rows[S.row]; if (one) return [{ ...one.els[S.el], name: elName(one) }];
    const all = s.rows.filter(r => r.t !== 'S').flatMap(r => r.els.map(e => ({ ...e, name: elName(r) }))); // spoločná os Cn a Sn sa popíše raz
    return S.all === false ? [] : all.length > 16 && S.all === undefined ? [] : all;
  };
  const paint = () => View.show(shown());
  const note = () => say(m.note ? nm(m.note[li]) : t.drag);
  function head() {
    $('formula').innerHTML = m.f ? chem(m.f) : esc(m.name); $('name').innerHTML = m.f ? nm(name(m)) : '';
    $('group').innerHTML = S.tab === 'urcenie' && !S.finished ? '?' : grp(s.group);
  }
  function load(id) {
    S.mol = id; m = list.find(x => x.id === id); s = sym(m); S.row = -1; S.el = 0; S.all = undefined; S.hist = []; S.total = s.linear ? null : s.E; W.k = 0; W.oct = false; restart();
    View.set(s.P, m.b && !m.tol ? m.b : null); render(); note(); mark(true); save(); $('side').scrollTop = 0;
  }
  function restart() { S.step = 0; S.msg = ''; S.wrong = 0; S.finished = false; }
  const same = (a, b) => a.every((r, i) => r.every((c, j) => Math.abs(c - b[i][j]) < .06));
  function play(o) {
    if (!o) return; View.stop();
    const total = S.total ? s.ops.find(x => same(x.m, Sym.mm(o.m, S.total.m))) : null; if (S.total) S.total = total || S.total;
    S.hist.push(opSym(o)); const fixed = o.perm.filter((x, i) => x === i).length, moved = o.perm.length - fixed;
    View.play(o, () => {
      let h = t.moved(opSym(o), fixed, moved, pl);
      if (S.hist.length > 1 && total) h += `<br>${t.comp}: ${S.hist.length > 6 ? '… · ' : ''}${S.hist.slice(-6).reverse().join(' · ')} = <b>${opSym(total)}</b> (${t.rtl})`;
      say(h);
    });
  }

  /* ---------- prvky a operácie ---------- */
  function elements() {
    return `<h2>${t.elems}</h2>
    <p>${s.rows.length ? t.order(s.linear ? t.inf : s.h, s.linear ? '' : t.ops(s.h, pl)) : t.noEl}</p>
    ${s.rows.length ? `<p class="muted">${s.rows.some(r => r.t !== 'C') ? t.achiral : t.chiral}</p>
    <div class="row"><button id="all" aria-pressed="${S.row < 0 && shown().length > 0}">${t.all}</button><button id="back">${t.back}</button></div>` : ''}
    <div>${s.rows.map((r, i) => {
      const on = S.row === i, e = r.els[on ? S.el : 0];
      return `<div class="el ${on ? 'on' : ''}"><div class="top"><button class="sym" data-row="${i}" aria-expanded="${on}">${r.many ? '∞ ' : r.els.length > 1 ? r.els.length + ' ' : ''}${rowSym(r)} <small>${t.kind[r.t]}${r.note ? ', ' + t.note[r.note] : ''}</small></button>
      ${on && r.els.length > 1 ? `<span class="row step"><button data-step="-1" aria-label="${t.prevE}">‹</button>${S.el + 1} ${t.of} ${r.els.length}<button data-step="1" aria-label="${t.nextE}">›</button></span>` : ''}</div>
      ${on ? `<div class="row">${e.ops.map((o, k) => `<button class="go" data-op="${k}">${r.inf ? t.turn72 + (r.t === 'S' ? t.mir : '') : t.doOp + ' ' + opSym(o)}</button>`).join('')}${r.t === 'i' ? '' : `<button data-look="1">${r.t === 's' ? t.side : t.along}</button>`}</div>` : ''}</div>`;
    }).join('')}</div>${m.src || m.tol ? `<p class="muted">${t.src[m.tol ? 'o' : m.src]}</p>` : ''}`;
  }

  /* ---------- určovanie grupy ---------- */
  function steps() {
    const g = s.group, q = t.q, has = f => s.rows.some(f), find = f => s.rows.findIndex(f), out = [], yn = (Q, v, row = -1) => ({ q: Q[0], o: [t.yes, t.no], a: v ? 0 : 1, why: Q[1], row });
    const C = r => r.t === 'C', P = r => r.t === 's', I = r => r.t === 'i';
    out.push(yn(q.lin, s.linear)); if (s.linear) return out.concat(yn(q.invL, s.hasI, find(I)));
    const cub = s.fam === 'cubic'; out.push(yn(q.cub, cub, find(r => C(r) && r.n > 2)));
    if (cub) {
      const mx = Math.max(...s.rows.filter(C).map(r => r.n)); out.push({ q: q.max[0], o: ['C₃', 'C₄', 'C₅'], a: mx - 3, why: q.max[1], row: find(r => C(r) && r.n === mx) });
      if (g[0] === 'T') { out.push(yn(q.tdm, has(P), find(P))); if (has(P)) out.push(yn(q.tdi, s.hasI, find(I))); } else out.push(yn(q.inv, s.hasI, find(I)));
      return out;
    }
    const cn = has(C); out.push(yn(q.cn, cn, find(C)));
    if (!cn) { const p = has(P); out.push(yn(q.sig, p, find(P))); if (!p) out.push(yn(q.inv, s.hasI, find(I))); return out; }
    const n = s.n, o = [...new Set([2, 3, 4, 5, 6, n])].sort((a, b) => a - b), main = find(C); out.push({ q: q.n[0], o: o.map(String), a: o.indexOf(n), why: q.n[1], row: main });
    const D = s.fam === 'D'; out.push(yn([q.d[0](n), q.d[1]], D, find((r, i) => C(r) && i !== main && r.n === 2)));
    const h = find(r => P(r) && (r.sfx === 'h' || r.sfx === '(xy)')); out.push(yn(q.sh, h >= 0, h));
    if (h < 0) { const v = find(P); out.push(yn([q.sv[0](n, pl), q.sv[1]], v >= 0, v)); if (v < 0 && !D) out.push(yn([q.s2n[0](low(2 * n)), q.s2n[1](360 / n / 2)], g[0] === 'S', find(r => r.t === 'S'))); }
    return out;
  }
  function flow() {
    const st = steps(), done = st.slice(0, S.step), c = st[S.step], score = `<p class="muted">${t.clean(S.solved.length)}</p>`;
    const hist = done.length ? `<ol class="done">${done.map(x => `<li><span>${x.q}</span><b>${x.o[x.a]}</b></li>`).join('')}</ol>` : '';
    if (!c) return `<h2>${t.pg}</h2><p class="huge">${grp(s.group)}</p><p class="${S.wrong ? '' : 'good'}">${S.wrong ? t.withErr(S.wrong, pl) : t.noErr}</p><div class="row"><button class="go" id="rnd">${t.rndN}</button><button id="again">${t.again}</button></div><p><a href="#prvky">${t.seeEl}</a></p>${hist}${score}`;
    return `<h2>${t.find}</h2><p class="muted">${t.stepN(S.step + 1)}</p><p class="q">${c.q}</p><div class="row">${c.o.map((x, i) => `<button data-ans="${i}">${x}</button>`).join('')}</div>${S.msg ? `<p class="bad" role="alert">${t.wrong}${c.why}</p>${c.row >= 0 ? `<button id="hint">${t.show}</button>` : ''}` : ''}${hist}<div class="row"><button id="rnd">${t.rndM}</button></div>${score}`;
  }

  /* ---------- charaktery a vibrácie ---------- */
  const num = x => { const r = Math.round(x); if (Math.abs(x - r) < 1e-6) return String(r).replace('-', '−'); return x.toFixed(3).replace('.', ',').replace('-', '−'); };
  const sum = l => l.map(x => (x.m > 1 ? x.m : '') + irrep(x.n)).join(' + ');
  function vibr() {
    const v = Sym.vibrations(s), hd = `<h2>${t.vib}</h2>`; if (!v) return hd + `<p>${t.noTab(grp(s.group))}</p>`;
    const cnt = f => v.list.filter(f).reduce((a, x) => a + x.m, 0);
    return hd + `<p>${s.linear ? '3N − 5' : '3N − 6'} = <b>${v.total}</b> ${t.nm(v.total, pl)} ${t.forN} = ${v.N}</p><p class="q">Γ<sub>vib</sub> = ${sum(v.list)}</p>
    <ul class="modes">${v.list.map(x => `<li><b>${x.m > 1 ? x.m : ''}${irrep(x.n)}</b><span class="muted">${t.deg(x.d)}</span><span>${x.ir ? `<span class="tag ir">${t.ir}</span>` : ''}${x.ra ? `<span class="tag">${t.ra}</span>` : ''}${x.ir || x.ra ? '' : `<span class="muted">${t.silent}</span>`}</span></li>`).join('')}</ul>
    <p>${t.act(cnt(x => x.ir), cnt(x => x.ra))}${s.hasI ? t.excl : ''}</p>` + table(v);
  }
  function table(v) {
    const T0 = Sym.TABLES[s.group], hd = `<h2>${t.ct} ${grp(s.group)}</h2>`; if (!T0) return s.linear ? hd + `<p>${t.ctInf}</p>` : '';
    const hit = new Set(v.list.map(x => x.n)), tr = (n, a) => `<tr><td>${n}</td>${a.map(x => `<td>${num(x)}</td>`).join('')}<td></td><td></td></tr>`;
    const h = T0.cols.reduce((a, c) => a + c.c, 0), pair = T0.irr.some(r => T0.cols.reduce((a, c, i) => a + c.c * r.ch[i] ** 2, 0) > 1.5 * h);
    return hd + `<div class="scroll" tabindex="0" role="region" aria-label="${t.ct}"><table><thead><tr><th>${grp(s.group)}</th>${T0.cols.map(c => `<th>${c.c > 1 ? c.c + ' ' : ''}${col(c.l)}</th>`).join('')}<th class="f">${t.lin}</th><th class="f">${t.quad}</th></tr></thead>
    <tbody>${T0.irr.map(r => `<tr class="${hit.has(r.n) ? 'hit' : ''}"><td>${irrep(r.n)}</td>${r.ch.map(x => `<td>${num(x)}</td>`).join('')}<td class="f">${r.a.replace(/R([xyz])/g, 'R<sub>$1</sub>')}</td><td class="f">${r.b}</td></tr>`).join('')}</tbody>
    <tfoot>${tr(t.unm, v.fixed)}${tr('χ(x, y, z)', v.xyz)}${tr('Γ<sub>3N</sub>', v.all)}${tr('Γ<sub>vib</sub>', v.vib)}</tfoot></table></div>
    <p class="muted">${t.hit}${pair ? t.pairE : ''}${s.group === 'C2v' ? t.c2v : s.group === 'D2h' ? t.d2h : t.zMain}</p>`;
  }

  /* ---------- Lewisov vzorec ---------- */
  const lwOpt = () => ({ k: W.k, octet: W.oct, dots: W.dots, label: `${t.lw}: ${name(m)}` });
  function lewis() {
    const l = m.l, hd = `<h2>${t.lw}</h2>`; if (!l) return hd + `<p>${t.nl[m.nl || 'own']}</p>`;
    const d = Lewis.draw(l, lwOpt()), st = d.s, c = Lewis.count(l), can = Lewis.canOctet(l), sb = st.o.length + st.h.reduce((a, b) => a + b, 0), bp = st.o.reduce((a, b) => a + b, 0) + st.h.reduce((a, b) => a + b, 0), lp = st.f.reduce((a, x) => a + Math.floor(x / 2), 0);
    const seg = (k, v, a, b) => `<span class="seg" role="group"><button data-w="${k}" data-v="" aria-pressed="${!v}">${a}</button><button data-w="${k}" data-v="1" aria-pressed="${!!v}">${b}</button></span>`;
    const odd = {}; l.e.forEach((e, i) => { const n = st.over[i], full = e === 'H' ? 2 : 8; if (n !== full) odd[e + n] = [e, n, n < full]; });
    const sg = (x, y) => `AX<sub>${x}</sub>${y ? 'E' + (y > 1 ? `<sub>${Math.ceil(y)}</sub>` : '') : ''}`;
    return hd + `<div class="draw">${d.svg.replace('<svg ', `<svg style="width:${Math.min(d.w * 1.25, 380).toFixed(0)}px" `)}</div>
    <div class="opt"><div><span>${t.lp}</span>${seg('dots', W.dots, t.line, t.dots)}</div>
    ${can ? `<div><span>${t.octL}</span>${seg('oct', W.oct, t.ext, t.oct)}</div>` : ''}
    ${l.r.length ? `<div><span>${t.res}</span><span class="row step"><button data-res="-1" aria-label="${t.prevE}">‹</button>${W.k + 1} ${t.of} ${l.r.length + 1}<button data-res="1" aria-label="${t.nextE}">›</button></span></div>` : ''}
    <div><button id="big">${t.big}</button></div></div>
    ${l.r.length ? `<p class="muted">${t.resT}</p>` : ''}${l.h && l.e.includes('C') ? `<p class="muted">${t.hc}</p>` : ''}
    <h3>${t.ve}</h3>
    <p>${c.val.map(([e, n, v]) => `${n > 1 ? n + ' · ' : ''}${v}\u00a0(${e})`).join(' + ')}${l.q ? ` ${l.q < 0 ? '+' : '−'} ${Math.abs(l.q)}\u00a0(${t.charge})` : ''} = <b>${c.total}</b></p>
    <p>${t.pairs(bp, lp, pl)} ${t.sp(sb, bp - sb)}${c.rad ? '. ' + t.rad(c.rad, pl) : ''}.</p>
    ${Object.values(odd).filter(x => !(c.rad && x[1] === 7)).map(([e, n, less]) => `<p>${(less ? t.oLess : t.oMore)(e, n)}</p>`).join('')}${m.ln ? `<p>${t.o2}</p>` : ''}
    ${st.c.some(x => x) ? `<p class="muted">${t.fc}</p>` : ''}
    ${l.v.length ? `<h3>${t.vs}</h3><table class="txt"><thead><tr><th>${t.at}</th><th>${t.type}</th><th>${t.shape}</th></tr></thead><tbody>${l.v.map(([e, X, E, fl, n]) => `<tr><td>${n > 1 ? n + ' × ' : ''}${e}</td><td>${sg(X, E)}</td><td>${fl ? t.planN : t.shapes[X + ',' + (X === 2 && E % 1 ? 1 : E)]}</td></tr>`).join('')}</tbody></table>` : ''}`;
  }

  /* ---------- názvoslovie ---------- */
  const sgn = n => (n > 0 ? '+' : n < 0 ? '−' : '') + (ROM[Math.abs(n)] || Math.abs(n)), arab = n => n < 0 ? `(−${Math.abs(n)})` : n;
  function derive() {
    const d = m.d; if (!d) return ''; const out = [], li2 = x => out.push(`<li>${x}</li>`);
    if (d.t === 'spec') return `<h3>${t.how}</h3><p>${t.spec[d.k]}</p>`;
    if (d.t === 'org') return `<h3>${t.how}</h3><p>${t.orgT}</p><ul class="parts">${d[L].filter(p => !/^[-() ]$/.test(p[0])).map(([w, i]) => `<li><b>${nm(w.trim())}</b><span class="muted">${i < 0 ? t.loc : chem(TOKENS[i][3 + li])}</span></li>`).join('')}</ul>`;
    if (d.t !== 'mul') {
      const eq = `${d.n > 1 ? d.n : ''}x${d.l.filter(x => x[1]).map(x => ` + ${x[2] > 1 ? x[2] + ' · ' : ''}${arab(x[1])}`).join('')} = ${d.q < 0 ? '−' + -d.q : d.q}, x = <b>${sgn(d.ox)}</b>`, e = EL[d.el][li], w = d.w[li], sx = d.s[li];
      if (d.t === 'bin') { const neg = d.l.filter(x => x[1] < 0 && t.neg[x[0]]); if (neg.length) li2(t.negT(neg.map(x => `${x[0]} → <b>${t.neg[x[0]]}</b>`).join(', '))); }
      if (d.t === 'kom') li2(t.ligT([...d.l].sort((a, b) => LIG[a[0]][li].localeCompare(LIG[b[0]][li], L)).map(x => `${x[2]} × <b>${LIG[x[0]][li]}</b>${x[1] ? ` (${x[1] < 0 ? '−' : '+'}${Math.abs(x[1]) > 1 ? Math.abs(x[1]) : ''}1)`.replace(/(\d)1\)/, '$1)') : ''}`).join(', ')));
      li2(t.oxT(e, eq) + (d.t === 'bin' && ['n2o', 'n2o3'].includes(m.id) ? t.avg : ''));
      if (!w) li2(t.zeroT); else li2((d.t === 'acid' ? t.acT : /an$/.test(sx) ? t.anT : t.sufT)(sgn(d.ox), sx, nm(w)));
    }
    if (d.m) { const u = {}; d.m.forEach(([w, n]) => { u[w] = n; }); li2(t.mulT(Object.entries(u).map(([w, n]) => `<b>${w}-</b> = ${n}`).join(', '))); }
    return `<h3>${t.how}</h3><ol class="steps">${out.join('')}</ol>`;
  }
  const tbl = (h, r, f = x => x) => `<div class="scroll"><table class="txt"><thead><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${r.map(x => `<tr>${x.map(y => `<td>${f(y)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  function names() {
    const x = m[L], o = m[L === 'sk' ? 'cs' : 'sk'], rules = `<h2>${t.rules}</h2>
    <details><summary>${t.r1}</summary><div>${tbl(t.r1h, t.r1r, y => String(y).replace(/-[a-zá-ž]+/g, '<span class="nw">$&</span>'))}</div></details><details><summary>${t.r2}</summary><div><p>${t.r2t}</p></div></details><details><summary>${t.r3}</summary><div><p>${t.r3t}</p></div></details>
    <details><summary>${t.r4}</summary><div>${tbl(t.r4h, t.r4r, y => chem(y))}</div></details><details><summary>${t.r5}</summary><div><p>${t.r5t}</p></div></details>`;
    if (!x) return `<h2>${t.nm0}</h2><p>${t.nameOwn}</p>${rules}`;
    const sys = x[2] ? x[1] : x[0], tri = x[2] ? x[0] : x[1];
    return `<h2>${nm(x[0])}</h2><dl><dt>${t.sys}</dt><dd>${nm(sys)}</dd>${tri ? `<dt>${x[2] ? t.trivM : t.triv}</dt><dd>${nm(tri)}</dd>` : ''}<dt>${t.other}</dt><dd lang="${L === 'sk' ? 'cs' : 'sk'}">${nm(o[0])}${o[1] ? `, ${nm(o[1])}` : ''}</dd><dt>${t.formula}</dt><dd>${chem(m.f)}</dd><dt>${t.cls}</dt><dd>${t.cat[m.c]}</dd></dl>${derive()}${rules}`;
  }

  /* ---------- vykreslenie ---------- */
  function render() {
    document.querySelectorAll('nav a').forEach(a => a.hash === '#' + S.tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    S.finished = S.tab === 'urcenie' && S.step >= steps().length; head(); $('main').classList.toggle('wide', S.tab === 'vibracie');
    $('side').innerHTML = (s.ok ? '' : `<p class="bad">${t.bad}</p>`) + { prvky: elements, lewis, nazvy: names, urcenie: flow, vibracie: vibr }[S.tab](); paint();
  }
  function texts() {
    t = T[L]; li = L === 'sk' ? 0 : 1; document.documentElement.lang = L; $('homel').href = L === 'sk' ? '../' : '../cs/'; $('homel').title = L === 'sk' ? 'Úvodná stránka' : 'Úvodní stránka';
    const tx = { about: t.about, own: t.own, home: t.home, nums: t.nums, axes: t.axes, lclose: t.close, zclose: t.close, abclose: t.close, zt: t.lw, abh: t.ab, dt: t.ownT, dp: t.ownP, ln: t.name, lx: t.coords, lt: t.tol, iok: t.calc, ino: t.close, open: `${t.mols} (${list.length})` }; for (const k in tx) $(k).textContent = tx[k];
    const al = { tabs: t.parts, q: t.searchL, fc: t.kindL, fg: t.groupL, prev: t.prev, next: t.next, zin: t.zin, zout: t.zout, c: t.canvas, stage: t.stage, list: t.mols, lang: t.lang, zoom: t.lw, ab: t.ab }; for (const k in al) $(k).setAttribute('aria-label', al[k]);
    $('q').placeholder = t.search; [...$('itol').options].forEach((o, i) => { o.textContent = t.tols[i]; });
    $('tabs').innerHTML = TABS.map(k => `<a href="#${k}"><span class="l">${t.tabs[k][0]}</span><span class="s">${t.tabs[k][1]}</span></a>`).join('');
    $('lang').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === L)); const w = $('wait').dataset.k; $('wait').textContent = w ? t[w] : t.load;
    $('foot').innerHTML = LIB ? `<span>${t.foot(LIB, NL)}</span><button class="link" id="about2">${t.ab}</button>` : ''; if (list.length) { filters(); drawList(); }
    $('abbody').innerHTML = t.abT.map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`).join('') + `<h3>${t.srcs}</h3><ul>${SOURCES.map(([n, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('')}</ul><p>${t.more} <a href="${MORE[1]}" target="_blank" rel="noopener">${esc(MORE[0])}</a>.</p>`;
  }

  /* ---------- ovládanie ---------- */
  const route = () => { if (!m) return; const { tab: h, id } = fromUrl(); if (id && id !== S.mol) { if (h) S.tab = h; load(id); } else if (h && h !== S.tab) { S.tab = h; S.row = -1; restart(); View.reset(); S.hist = []; S.total = s.linear ? null : s.E; render(); note(); $('side').scrollTop = 0; } save(); };
  addEventListener('hashchange', route);
  const random = () => { const o = list.filter(x => x.id !== S.mol), l = o.filter(x => !S.solved.includes(x.id)), p = l.length ? l : o; load(p[Math.floor(Math.random() * p.length)].id); };
  const focusOn = q => { const x = $('side').querySelector(q); x && x.focus({ preventScroll: true }); };
  $('side').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.row) { const i = +d.row; S.row = S.row === i ? -1 : i; S.el = 0; S.all = S.row < 0 ? undefined : S.all; render(); focusOn(`[data-row="${i}"]`); }
    else if (d.step) { const n = s.rows[S.row].els.length; S.el = (S.el + +d.step + n) % n; render(); focusOn(`[data-step="${d.step}"]`); }
    else if (d.op) play(s.rows[S.row].els[S.el].ops[+d.op]);
    else if (d.look) { const r = s.rows[S.row]; View.look(r.els[S.el].axis, r.t === 's'); }
    else if (d.w) { W[d.w] = !!d.v; if (d.w === 'dots') store('dots', W.dots); render(); focusOn(`[data-w="${d.w}"][data-v="${d.v}"]`); }
    else if (d.res) { const n = m.l.r.length + 1; W.k = (W.k + +d.res + n) % n; render(); focusOn(`[data-res="${d.res}"]`); }
    else if (d.ans) {
      if (+d.ans === steps()[S.step].a) { S.step++; S.msg = ''; if (S.step >= steps().length && !S.wrong && !S.solved.includes(S.mol)) { S.solved.push(S.mol); store('solved', S.solved); } }
      else { S.wrong++; S.msg = 'x'; }
      render(); focusOn('button');
    }
    else if (b.id === 'big') { const d = Lewis.draw(m.l, lwOpt()); $('zbody').innerHTML = d.svg.replace('<svg ', `<svg style="width:${Math.round(d.w * 2.6)}px" `); $('zoom').showModal(); }
    else if (b.id === 'all') { const on = S.row < 0 && shown().length; S.row = -1; S.all = !on; render(); focusOn('#all'); }
    else if (b.id === 'back') { View.reset(); S.hist = []; if (S.total) S.total = s.E; say(t.back0); }
    else if (b.id === 'hint') { const r = s.rows[steps()[S.step].row]; View.show([{ ...r.els[0], name: elName(r) }]); }
    else if (b.id === 'rnd') random();
    else if (b.id === 'again') { restart(); render(); }
  });
  const hop = d => { const h = hits(), l = h.length ? h : list, i = l.findIndex(x => x.id === S.mol); load(l[i < 0 ? 0 : (i + d + l.length) % l.length].id); };
  $('prev').onclick = () => hop(-1); $('next').onclick = () => hop(1); $('open').onclick = () => openList(true); $('lclose').onclick = () => openList(false);
  addEventListener('keydown', e => { if (e.key === 'Escape' && $('list').classList.contains('open')) openList(false); });
  $('q').oninput = e => { F.q = e.target.value; drawList(); $('items').scrollTop = 0; }; $('fc').onchange = e => { F.c = e.target.value; drawList(); $('items').scrollTop = 0; }; $('fg').onchange = e => { F.g = e.target.value; drawList(); $('items').scrollTop = 0; };
  $('items').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'fclr') { F.q = F.c = F.g = $('q').value = $('fc').value = $('fg').value = ''; drawList(); $('q').focus(); return; } load(b.dataset.id); if ($('list').classList.contains('open')) openList(false); };
  const setLang = l => { L = l; store('lang', l); texts(); if (m) { render(); note(); mark(true); } };
  $('lang').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.l !== L) setLang(b.dataset.l); };
  $('about').onclick = () => $('ab').showModal(); $('foot').onclick = e => { if (e.target.id === 'about2') $('ab').showModal(); }; $('abclose').onclick = () => $('ab').close(); $('zclose').onclick = () => $('zoom').close();

  /* ---------- vlastná molekula ---------- */
  $('own').onclick = () => { $('ierr').textContent = ''; $('dlg').showModal(); }; $('ino').onclick = () => $('dlg').close();
  const ownRec = (o, a) => { const c = {}; a.forEach(x => { c[x[0]] = (c[x[0]] || 0) + 1; }); return { id: 'vlastna', c: 'own', f: '', name: o, a, tol: .1 }; };
  const addOwn = o => { o.g = sym(o).group; index(o); const i = list.findIndex(x => x.id === 'vlastna'); if (i >= 0) list.splice(i, 1); list.unshift(o); };
  $('form').addEventListener('submit', e => {
    e.preventDefault(); const err = x => { $('ierr').textContent = x; }, lines = $('ixyz').value.split(/\r?\n/), atoms = [];
    let from = 0; while (from < lines.length && !lines[from].trim()) from++;
    if (/^\s*\d+\s*$/.test(lines[from] || '')) from += 2; // hlavička XYZ: počet a komentár
    for (let i = from; i < lines.length; i++) {
      if (!lines[i].trim()) continue; const p = lines[i].trim().split(/[\s;]+/), xyz = p.slice(1, 4).map(x => parseFloat(x.replace(',', '.')));
      if (!/^[A-Za-z]{1,2}$/.test(p[0]) || xyz.length < 3 || xyz.some(x => !isFinite(x))) return err(t.e1(i + 1));
      atoms.push([p[0][0].toUpperCase() + p[0].slice(1).toLowerCase(), ...xyz]);
    }
    if (atoms.length < 2) return err(t.e2); if (atoms.length > 150) return err(t.e3);
    if (atoms.some((a, i) => atoms.some((b, j) => j < i && Math.hypot(a[1] - b[1], a[2] - b[2], a[3] - b[3]) < .3))) return err(t.e4);
    const o = { ...ownRec($('iname').value.trim() || t.ownT, atoms), tol: +$('itol').value };
    try { addOwn(o); } catch (x) { cache.delete(o); return err(t.e5); }
    store('own', { id: 'vlastna', f: '', name: o.name, atoms, tol: o.tol }); S.solved = S.solved.filter(x => x !== 'vlastna'); texts(); $('dlg').close(); if ($('list').classList.contains('open')) openList(false); load('vlastna');
  });

  /* ---------- štart ---------- */
  const redraw = () => { View.retheme && View.retheme(); if (m) paint(); };
  new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redraw);
  const FI = ['iname', 'ixyz', 'itol'], hot = window.claude && window.claude.hot; let kept = null;
  const start = async d => {
    d = d || kept; texts(); $('wait').hidden = false;
    let data; try { const r = await fetch('molecules.json'); if (!r.ok) throw 0; data = await r.json(); } catch (e) { kept = d; $('wait').innerHTML = `${t.loadE}<br><button id="retry">${t.retry}</button>`; $('retry').onclick = () => start(d); return; }
    data.forEach(index); list = data; LIB = data.length; NL = data.filter(x => x.l).length; if (!$('wait').dataset.k) $('wait').hidden = true;
    const own = store('own'); if (own && Array.isArray(own.atoms)) try { addOwn({ ...ownRec(own.name, own.atoms), tol: own.tol || .1 }); } catch (e) { /* uložená molekula sa nedá použiť */ }
    if (d) { if (d.lang) L = d.lang; if (d.mol) S.mol = d.mol; if (TABS.includes(d.tab)) S.tab = d.tab; if (d.F) Object.assign(F, d.F); }
    const h = fromUrl(); if (h.tab) S.tab = h.tab; if (h.id) S.mol = h.id; if (!TABS.includes(S.tab)) S.tab = 'prvky'; if (!list.some(x => x.id === S.mol)) S.mol = 'voda';
    $('q').value = F.q; texts(); load(S.mol);
    if (d && d.W) { Object.assign(W, d.W); S.step = d.step || 0; S.wrong = d.wrong || 0; render(); }
    if (d && d.f) { FI.forEach((k, i) => { $(k).value = d.f[i]; }); if (d.open) $('dlg').showModal(); }
  };
  if (hot && hot.snapshot) hot.snapshot(() => ({ lang: L, mol: S.mol, tab: S.tab, step: S.step, wrong: S.wrong, W: { ...W }, F: { ...F }, open: $('dlg').open, f: FI.map(k => $(k).value) }));
  texts(); if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
