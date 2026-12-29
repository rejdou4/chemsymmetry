// Vytvorí statické stránky webu: node tools/build.js
// Pri zmene adresy stačí upraviť BASE.
const BASE = 'https://rejdou4.github.io/chemsymmetry/', REPO = 'https://github.com/rejdou4/chemsymmetry', DATE = process.env.DATE || new Date().toISOString().slice(0, 10);
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), A = path.join(root, 'aplikacia/');
const C = require('./content.js'), Sym = require(A + 'engine.js'), Lewis = require(A + 'lewis.js'), { T, LIG, SOURCES, MORE } = require(A + 'i18n.js'), M = JSON.parse(fs.readFileSync(A + 'molecules.json', 'utf8')), N = M.length, by = Object.fromEntries(M.map(x => [x.id, x]));
const get = id => { if (!by[id]) throw Error('chýba molekula ' + id); return by[id]; };
const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
const chem = f => { const [a, q] = f.split('^'); return esc(a).replace(/([A-Za-z)\]])(\d+)/g, '$1<sub>$2</sub>') + (q ? `<sup>${q.replace('-', '−')}</sup>` : ''); };
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹', nm = s => esc(s).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+(,[⁰¹²³⁴⁵⁶⁷⁸⁹]+)*/g, (x, _, i, a) => a[i - 1] === 'η' ? x : `<sup>${x.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => SUP.indexOf(c))}</sup>`);
const grp = g => `${g[0]}<sub>${g.slice(1)}</sub>`, sup = s => s.replace(/<sub>|<\/sub>/g, '');
const irrep = n => { const m = /^([A-ZΣΠ])([\dgu]*)(['⁺]*)$/.exec(n); return m ? m[1] + (m[2] ? `<sub>${m[2]}</sub>` : '') + m[3] : n; };
const col = l => l.replace(/^([CS])(\d+)/, '$1<sub>$2</sub>').replace(/^σ([hvd])/, 'σ<sub>$1</sub>');
const num = x => { const r = Math.round(x); return Math.abs(x - r) < 1e-6 ? String(r).replace('-', '−') : x.toFixed(3).replace('.', ',').replace('-', '−'); };
const table = (h, rows, cls = '') => `<div class="scroll" tabindex="0" role="region" aria-label="${esc(sup(h[0]))}"><table class="${cls}"><thead><tr>${h.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const LOGO = '<svg viewBox="0 0 64 64" aria-hidden="true"><path class="l1" d="M28.5 10 11 20v24l17.5 10z"/><path class="l2" d="M35.5 10 53 20v24L35.5 54"/><path class="l3" d="M32 3v58"/></svg>';

/* ---------- tabuľka charakterov a Lewisov vzorec ---------- */
function charTable(g, t) {
  const T0 = Sym.TABLES[g], h = T0.cols.reduce((a, c) => a + c.c, 0), pair = T0.irr.some(r => T0.cols.reduce((a, c, i) => a + c.c * r.ch[i] ** 2, 0) > 1.5 * h);
  return { pair, html: table([grp(g), ...T0.cols.map(c => (c.c > 1 ? c.c + ' ' : '') + col(c.l)), t.lin, t.quad], T0.irr.map(r => [irrep(r.n), ...r.ch.map(num), r.a.replace(/R([xyz])/g, 'R<sub>$1</sub>'), r.b]), 'ch') };
}
const lw = (id, k = 0, scale = 1.25, t) => { const d = Lewis.draw(get(id).l, { k, label: t }); return d.svg.replace('<svg ', `<svg style="width:${Math.round(d.w * scale)}px" `); };

/* ---------- obrázok na úvode: benzén rozdelený rovinou zrkadlenia ---------- */
function hero(label) {
  const R = 104, H = 172, p = (r, a) => [r * Math.cos(a * Math.PI / 180), -r * Math.sin(a * Math.PI / 180)], f = x => x.toFixed(1), o = [];
  const line = (a, b, c, w) => o.push(`<path class="${c}" d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}"${w ? ` stroke-width="${w}"` : ''}/>`), mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], G = 13;
  // vľavo model
  const L = [120, 180, 240].map(a => [p(R, a), p(H, a)]); line(L[0][0], [-G, L[0][0][1]], 'stick'); line(L[2][0], [-G, L[2][0][1]], 'stick'); line(L[0][0], L[1][0], 'stick'); line(L[1][0], L[2][0], 'stick'); L.forEach(([c, h]) => line(c, h, 'stick'));
  L.forEach(([c, h]) => o.push(`<circle cx="${f(h[0])}" cy="${f(h[1])}" r="20" fill="url(#hy)"/><circle cx="${f(c[0])}" cy="${f(c[1])}" r="31" fill="url(#ca)"/>`));
  // vpravo Lewisov vzorec s Kekulého štruktúrou
  const Q = [60, 0, 300].map(a => [p(R, a), p(H, a)]), cut = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return mix(a, b, d / l); };
  const bond = (a, b, n, ca = 17, cb = 17) => { const u = ca ? cut(a, b, ca) : a, v = cb ? cut(b, a, cb) : b, l = Math.hypot(v[0] - u[0], v[1] - u[1]), nx = -(v[1] - u[1]) / l * 4, ny = (v[0] - u[0]) / l * 4; if (n === 1) line(u, v, 'bond'); else { line([u[0] + nx, u[1] + ny], [v[0] + nx, v[1] + ny], 'bond'); line([u[0] - nx, u[1] - ny], [v[0] - nx, v[1] - ny], 'bond'); } };
  bond(Q[0][0], [G, Q[0][0][1]], 2, 17, 0); bond(Q[2][0], [G, Q[2][0][1]], 1, 17, 0); bond(Q[0][0], Q[1][0], 1); bond(Q[1][0], Q[2][0], 2);
  Q.forEach(([c, h]) => { bond(c, h, 1, 17, 15); o.push(`<text x="${f(c[0])}" y="${f(c[1])}">C</text><text x="${f(h[0])}" y="${f(h[1])}">H</text>`); });
  return `<svg class="hero" viewBox="-205 -205 410 410" role="img" aria-label="${esc(label)}"><defs><radialGradient id="ca" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="#8b959d"/><stop offset=".45" stop-color="#4f585f"/><stop offset="1" stop-color="#2a3035"/></radialGradient><radialGradient id="hy" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#e3e8ea"/><stop offset="1" stop-color="#a9b4ba"/></radialGradient></defs>${o.join('')}<path class="mirror" d="M0 -200V200"/></svg>`;
}

/* ---------- kostra stránky ---------- */
const pages = [], KEYS = ['mol', 'grp', 'lew', 'nam', 'abo'];
function page(l, key, title, desc, body, extra = '') {
  const c = C[l], url = c.paths[key], up = '../'.repeat(url.split('/').length - 1), o = l === 'sk' ? 'cs' : 'sk', app = h => `${up}aplikacia/${l === 'cs' ? '?jazyk=cs' : ''}${h || ''}`, to = (k, ll = l) => up + C[ll].paths[k] || './';
  const crumb = key === 'home' ? '' : `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'ChemSymmetry', item: BASE + c.paths.home }, { '@type': 'ListItem', position: 2, name: c.nav[key], item: BASE + url }] })}</script>\n`;
  const nav = KEYS.map(k => `<a href="${to(k)}"${k === key ? ' aria-current="page"' : ''}>${c.nav[k]}</a>`).join('');
  const html = `<!DOCTYPE html>
<html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${BASE + url}">
<link rel="alternate" hreflang="sk" href="${BASE + C.sk.paths[key]}"><link rel="alternate" hreflang="cs" href="${BASE + C.cs.paths[key]}"><link rel="alternate" hreflang="x-default" href="${BASE + C.sk.paths[key]}">
<link rel="icon" type="image/png" sizes="192x192" href="${up}assets/icon-192.png"><link rel="apple-touch-icon" href="${up}assets/icon-192.png">
<meta property="og:site_name" content="ChemSymmetry"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${BASE + url}"><meta property="og:image" content="${BASE}assets/og.png"><meta property="og:locale" content="${l === 'sk' ? 'sk_SK' : 'cs_CZ'}"><meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="${up}assets/site.css">
${crumb}${extra}</head><body>
<a class="skip" href="#obsah">${c.skip}</a>
<header><div class="in">
  <a class="logo" href="${to('home')}" aria-label="${c.homeL}">${LOGO}<span>ChemSymmetry</span></a>
  <nav aria-label="${c.main}">${nav}</nav>
  <div class="lang" role="group" aria-label="${c.langL}"><a href="${to(key, 'sk')}" lang="sk" hreflang="sk"${l === 'sk' ? ' aria-current="true"' : ''}>SK</a><a href="${to(key, 'cs')}" lang="cs" hreflang="cs"${l === 'cs' ? ' aria-current="true"' : ''}>CZ</a></div>
  <a class="go" href="${app()}">${c.open}</a>
  <details class="menu"><summary>${c.menu}</summary><div>${nav}<a href="${app()}">${c.open}</a></div></details>
</div></header>
<main id="obsah">
${body({ c, t: T[l], app, to, up, li: l === 'sk' ? 0 : 1, l })}
</main>
<footer><div class="in"><div><a class="logo" href="${to('home')}">${LOGO}<span>ChemSymmetry</span></a><p>${c.tag}</p></div><nav aria-label="${c.footL}">${nav}<a href="${app()}">${c.open}</a><a href="${REPO}/issues">${c.report}</a></nav></div></footer>
</body></html>
`;
  fs.mkdirSync(path.join(root, url), { recursive: true }); fs.writeFileSync(path.join(root, url, 'index.html'), html); pages.push([url, l, key]);
}
const molL = (x, l, app, h = 'prvky', txt) => `<a href="${app(`#${h}/${x.id}`)}">${txt || chem(x.f)}</a>`;

for (const l of ['sk', 'cs']) {
  const c = C[l];
  /* úvod */
  page(l, 'home', c.home.title, c.home.desc(N), ({ t, app, to, up, li }) => {
    const h = c.home, r = h.rows, q = t.q, steps = [[q.lin[0], t.no], [q.cub[0], t.no], [q.cn[0], t.yes], [q.n[0], '4'], [q.d[0](4), t.yes], [q.sh[0], t.yes]];
    const row = (k, ex, tab, read) => `<article class="row"><div><h3>${r[k][0]}</h3><p>${r[k][1]}</p><p class="links"><a href="${app(tab)}">${h.try}</a>${read ? `<a href="${read}">${h.read}</a>` : ''}</p></div><div class="ex">${ex}</div></article>`;
    const cmp = ['xef4', 'cr2o7m', 'trimetylamin', 'tiofen'].map(get);
    return `<section class="top in"><div><h1>${h.h1}</h1><p class="lead">${h.lead(N)}</p><p class="cta"><a class="go" href="${app()}">${c.open}</a><a class="alt" href="${to('mol')}">${h.second}</a></p><p class="muted">${h.free}</p></div>${hero(h.hero)}</section>
<section class="in"><h2>${h.what}</h2>
${row('sym', `<picture><source srcset="${up}assets/xef4-dark.webp" media="(prefers-color-scheme:dark)"><img src="${up}assets/xef4-light.webp" width="640" height="560" alt="${esc(r.sym[2])}" loading="lazy"></picture>`, '#prvky/xef4', to('grp'))}
${row('det', `<ol class="qa">${steps.map(([a, b]) => `<li><span>${a}</span><b>${b}</b></li>`).join('')}<li class="res"><span>${chem('XeF4')}</span><b>${grp('D4h')}</b></li></ol>`, '#urcenie/xef4', to('grp'))}
${row('lew', `<div class="trio">${[0, 1, 2].map(k => lw('no3m', k, 1, `${c.nav.lew}: ${get('no3m')[l][0]}`)).join('')}</div>`, '#lewis/no3m', to('lew'))}
${row('nam', table(['', r.nam[2], r.nam[3]], cmp.map(x => [chem(x.f), nm(x.sk[0]), nm(x.cs[0])]), 'txt'), '#nazvy/xef4', to('nam'))}
${row('vib', charTable('C3v', t).html, '#vibracie/amoniak', to('grp') + '#tabulky')}
</section>
<section class="in"><h2>${h.start}</h2><ul class="known">${['voda', 'amoniak', 'metan', 'co2', 'benzen', 'sf6', 'etanol', 'kofein', 'ferocen', 'c60', 'cyklohexan', 'h2so4'].map(get).map(x => `<li><a href="${app('#prvky/' + x.id)}"><b>${chem(x.f)}</b><span>${nm(x[l][0])}</span></a></li>`).join('')}</ul><p><a href="${to('mol')}">${h.all(N)}</a></p></section>
<section class="in narrow"><h2>${h.data}</h2><p>${h.dataT}</p><p><a href="${to('abo')}">${h.dataL}</a></p></section>`;
  }, l === 'sk' ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'ChemSymmetry', alternateName: 'Chem Symmetry', url: BASE, inLanguage: ['sk', 'cs'] })}</script>
<script>if(/^#(prvky|lewis|nazvy|urcenie|vibracie)\\b/.test(location.hash))location.replace('aplikacia/'+location.hash)</script>
` : '');

  /* molekuly */
  page(l, 'mol', c.mol.title, c.mol.desc(N), ({ t, app, li }) => {
    const cats = Object.keys(t.cat).filter(k => M.some(x => x.c === k)), norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), key = x => norm([...x.sk.slice(0, 2), ...x.cs.slice(0, 2), x.f.replace('^', ''), x.g].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(' '));
    return `<div class="in page"><h1>${c.mol.h1}</h1><p class="lead">${c.mol.lead(N)}</p>
<label class="find"><span>${c.mol.find}</span><input id="q" type="search" autocomplete="off" spellcheck="false"></label><p id="none" hidden>${c.mol.none}</p>
<nav class="chips" aria-label="${c.mol.cats}">${cats.map(k => `<a href="#${k}">${t.cat[k]}</a>`).join('')}</nav>
${cats.map(k => `<section class="cat" id="${k}"><h2>${t.cat[k]}</h2><ul class="mols">${M.filter(x => x.c === k).map(x => `<li data-k="${esc(key(x))}"><a href="${app('#prvky/' + x.id)}"><b>${chem(x.f)}</b><span>${nm(x[l][0])}</span><i>${grp(x.g)}</i></a></li>`).join('')}</ul></section>`).join('\n')}
</div><script>(()=>{const q=document.getElementById('q'),L=[...document.querySelectorAll('.mols li')],S=[...document.querySelectorAll('.cat')],n=x=>x.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/[₀-₉]/g,d=>'₀₁₂₃₄₅₆₇₈₉'.indexOf(d)).trim();q.oninput=()=>{const v=n(q.value);L.forEach(x=>x.hidden=!!v&&!x.dataset.k.includes(v));let any=false;S.forEach(s=>{const o=[...s.querySelectorAll('li')].some(x=>!x.hidden);s.hidden=!o;any=any||o});document.getElementById('none').hidden=any;document.querySelector('.chips').hidden=!!v}})()</script>`;
  });

  /* bodové grupy */
  page(l, 'grp', c.grp.title, c.grp.desc, ({ t, app }) => {
    const g = c.grp, cnt = {}; M.forEach(x => (cnt[x.g] = cnt[x.g] || []).push(x));
    const key = x => { if (x === 'C1') return [-1, 0, '']; const r = /^(.)(∞|\d*)(.*)$/.exec(x); return [/^[TOI]/.test(x) ? 9 : r[2] === '∞' ? 8 : 'CSD'.indexOf(r[1]), +r[2] || 0, r[3]]; }, cmp = (a, b) => { const p = key(a), q = key(b); return p[0] - q[0] || p[1] - q[1] || (p[2] < q[2] ? -1 : p[2] > q[2] ? 1 : 0); };
    const EX = { C1: ['chfclbr'], Cs: ['hocl', 'toluen'], C2: ['peroxid', 'hydrazin'], C2h: ['trans', 'butadien'], C2v: ['voda', 'so2', 'fenol'], C3v: ['amoniak', 'chloroform'], C4v: ['brf5'], D2h: ['eten', 'b2h6'], D2d: ['allen', 'cyklobutan'], D3h: ['bf3', 'pf5'], D3d: ['etan', 'cyklohexan'], D4h: ['xef4', 'ptcl4m'], D5h: ['ferocen', 'if7'], D6h: ['benzen'], Td: ['metan', 'so4'], Oh: ['sf6', 'kuban'], Ih: ['c60', 'dodekaedran'], 'D∞h': ['co2', 'etin'], 'C∞v': ['hcn', 'co'], D3: ['coen3'] };
    const rows = Object.keys(cnt).sort(cmp).map(k => { const s = Sym.analyze(cnt[k][0].a, .02), want = (EX[k] || []).filter(i => by[i] && by[i].g === k).map(i => by[i]), ex = [...want, ...cnt[k].filter(x => !want.includes(x))].slice(0, 4); return [Sym.TABLES[k] ? `<a href="#${k}">${grp(k)}</a>` : grp(k), s.linear ? '∞' : s.h, cnt[k].length, ex.map(x => `${molL(x, l, app)} <span class="muted">${nm(x[l][0])}</span>`).join(', ')]; });
    const tabs = Object.keys(Sym.TABLES).sort(cmp);
    return `<div class="in page"><h1>${g.h1}</h1><p class="lead">${g.lead}</p>
<section><h2>${g.el}</h2>${table(g.elh, g.els, 'txt')}<p>${g.chi}</p></section>
<section><h2>${g.how}</h2><ol class="steps">${g.steps.map(x => `<li>${x}</li>`).join('')}</ol><p><a class="go" href="${app('#urcenie/amoniak')}">${g.train}</a></p></section>
<section><h2>${g.ex}</h2>${table(g.exh, rows, 'txt grps')}</section>
<section id="tabulky"><h2>${g.ct}</h2><p>${g.ctT(tabs.length)} ${g.ctInf}</p><div class="tabs">${tabs.map(k => { const x = charTable(k, t); return `<details id="${k}"><summary><span>${grp(k)}</span></summary>${x.html}${x.pair ? `<p class="muted">${g.ctPair}</p>` : ''}${k === 'C2v' ? `<p class="muted">${t.c2v}</p>` : k === 'D2h' ? `<p class="muted">${t.d2h}</p>` : ''}</details>`; }).join('\n')}</div></section>
</div><script>(()=>{const o=()=>{const d=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(d&&d.tagName==='DETAILS'){d.open=true;d.scrollIntoView()}};addEventListener('hashchange',o);o()})()</script>`;
  });

  /* Lewisove vzorce */
  page(l, 'lew', c.lew.title, c.lew.desc, ({ t, app }) => {
    const w = c.lew, lt = w.less, ang = { '2,0': '180°', '3,0': '120°', '2,1': `${lt} 120°`, '4,0': '109,5°', '3,1': `${lt} 109,5°`, '2,2': `${lt} 109,5°`, '5,0': `120° ${w.and} 90°`, '4,1': `${lt} 120° ${w.and} ${lt} 90°`, '3,2': `${lt} 90°`, '2,3': '180°', '6,0': '90°', '5,1': `${lt} 90°`, '4,2': '90°', '7,0': `72° ${w.and} 90°`, '5,2': '72°' };
    const EX = { '2,0': ['co2', 'becl2'], '3,0': ['bf3', 'so3'], '2,1': ['so2', 'sncl2'], '4,0': ['metan', 'sih4'], '3,1': ['amoniak', 'pcl3'], '2,2': ['voda', 'h2s'], '5,0': ['pcl5', 'pf5'], '4,1': ['sf4'], '3,2': ['clf3', 'brf3'], '2,3': ['xef2', 'i3m'], '6,0': ['sf6', 'uf6'], '5,1': ['brf5', 'if5'], '4,2': ['xef4', 'icl4m'], '7,0': ['if7'], '5,2': ['xef5m'] };
    const rows = Object.keys(EX).map(k => { const [X, E] = k.split(','); EX[k].forEach(i => { if (!get(i).l.v.some(v => v[1] === +X && v[2] === +E)) throw Error('VSEPR ' + i + ' ' + k); }); return [`AX<sub>${X}</sub>${+E ? 'E' + (E > 1 ? `<sub>${E}</sub>` : '') : ''}`, t.shapes[k], ang[k], EX[k].map(i => molL(get(i), l, app, 'lewis')).join(', ')]; });
    return `<div class="in page"><h1>${w.h1}</h1><p class="lead">${w.lead}</p>
<section><h2>${w.how}</h2><ol class="steps">${w.steps.map(x => `<li>${x}</li>`).join('')}</ol></section>
<section><h2>${w.res}</h2><p>${w.resT(Lewis.count(get('no3m').l).total)}</p><div class="trio box">${[0, 1, 2].map(k => lw('no3m', k, 1.2, get('no3m')[l][0])).join('')}</div><p><a href="${app('#lewis/no3m')}">${w.openL}</a></p></section>
<section><h2>${w.exc}</h2><div class="three">${Object.entries(w.excs).map(([i, [a, b]]) => `<div><div class="box">${lw(i, 0, 1.1, get(i)[l][0])}</div><h3>${a}</h3><p>${b}</p><p><a href="${app('#lewis/' + i)}">${chem(get(i).f)}</a></p></div>`).join('')}</div></section>
<section><h2>${w.vs}</h2><p>${w.vsT}</p>${table(w.vsh, rows, 'txt')}</section></div>`;
  });

  /* názvoslovie */
  page(l, 'nam', c.nam.title, c.nam.desc, ({ t, app, li }) => {
    const n = c.nam, nw = y => String(y).replace(/-[a-zá-ž]+/g, '<span class="nw">$&</span>');
    return `<div class="in page"><h1>${n.h1}</h1><p class="lead">${n.lead}</p>
<section><h2>${t.r1}</h2><p>${n.r1i}</p>${table(t.r1h, t.r1r.map(r => r.map(nw)), 'txt')}</section>
<section><h2>${t.r2}</h2><p>${t.r2t}</p></section>
<section><h2>${n.lig}</h2><p>${n.ligT}</p>${table(n.ligh, Object.entries(LIG).filter(([k]) => k !== 'en').map(([k, v]) => [chem({ Cl: 'Cl^-', I: 'I^-', H: 'H^-', CN: 'CN^-', C5H5: 'C5H5^-', C8H8: 'C8H8^2-', C2O4: 'C2O4^2-' }[k] || k), v[li]]), 'txt')}</section>
<section><h2>${t.r3}</h2><p>${t.r3t}</p></section>
<section><h2>${t.r4}</h2>${table(t.r4h, t.r4r.map(r => r.map(chem)), 'txt')}</section>
<section><h2>${n.cmp}</h2><p>${t.r5t}</p>${table(n.cmph, ['h3po4', 'cr2o7m', 'n2o5', 'ferocen', 'metanol', 'etanol', 'tiofen', 'benzen', 'trimetylamin', 'cyklohexan', 'kofein', 'etin'].map(get).map(x => [molL(x, l, app, 'nazvy'), nm(x.sk[0]), nm(x.cs[0])]), 'txt')}</section>
<section><h2>${n.srcs}</h2><ul>${SOURCES.slice(0, 6).map(([a, u]) => `<li><a href="${u}">${esc(a)}</a></li>`).join('')}</ul></section></div>`;
  });

  /* o aplikácii */
  page(l, 'abo', c.abo.title, c.abo.desc, ({ t }) => {
    const a = c.abo;
    return `<div class="in page"><h1>${a.h1}</h1><p class="lead">${a.lead}</p>
<section><h2>${a.ver}</h2>${t.abT.map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`).join('')}</section>
<section><h2>${t.srcs}</h2><ul>${SOURCES.map(([n, u]) => `<li><a href="${u}">${esc(n)}</a></li>`).join('')}</ul><p>${t.more} <a href="${MORE[1]}">${esc(MORE[0])}</a>.</p></section>
<section><h2>${a.err}</h2><p>${a.errT}</p><p><a href="${REPO}/issues/new">${a.errL}</a></p></section>
<section><h2>${a.priv}</h2><p>${a.privT}</p></section>
<section><h2>${a.lic}</h2><p>${a.licT}</p></section></div>`;
  });
}

/* ---------- aplikácia, chybová stránka, mapa stránky ---------- */
const appT = 'Aplikácia ChemSymmetry: molekuly v 3D', appD = `Otočte si ${N} molekúl a iónov v 3D, spustite operácie symetrie, určite bodovú grupu, pozrite si Lewisov vzorec, názov a vibrácie. V slovenčine a češtine.`;
fs.writeFileSync(A + 'index.html', `<!DOCTYPE html>
<html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${appT}</title>
<meta name="description" content="${appD}">
<link rel="canonical" href="${BASE}aplikacia/">
<link rel="icon" type="image/png" sizes="192x192" href="../assets/icon-192.png"><link rel="apple-touch-icon" href="../assets/icon-192.png">
<meta name="apple-mobile-web-app-title" content="ChemSymmetry">
<meta property="og:site_name" content="ChemSymmetry"><meta property="og:type" content="website"><meta property="og:title" content="${appT}"><meta property="og:description" content="${appD}"><meta property="og:url" content="${BASE}aplikacia/"><meta property="og:image" content="${BASE}assets/og.png">
<link rel="stylesheet" href="style.css">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebApplication', name: 'ChemSymmetry', url: BASE + 'aplikacia/', image: BASE + 'assets/icon-1024.png', inLanguage: ['sk', 'cs'], applicationCategory: 'EducationalApplication', operatingSystem: 'Web', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, description: appD })}</script>
</head><body>
${fs.readFileSync(path.join(__dirname, 'app-body.html'), 'utf8')}`);
const nf = C.sk.nf, nfc = C.cs.nf;
fs.writeFileSync(path.join(root, '404.html'), `<!DOCTYPE html>
<html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${nf[0]} | ChemSymmetry</title><link rel="stylesheet" href="${BASE}assets/site.css"></head><body>
<main class="in page"><h1>${nf[0]}</h1><p class="lead">${nf[1]}</p><p><a class="go" href="${BASE}">${nf[2]}</a></p><p lang="cs">${nfc[0]}. <a href="${BASE}cs/">${nfc[2]}</a></p></main></body></html>
`);
fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...pages.map(p => p[0]), 'aplikacia/'].map(u => `  <url><loc>${BASE + u}</loc><lastmod>${DATE}</lastmod></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(root, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${BASE}sitemap.xml\n`);
console.log(pages.length + 1, 'stránok');
