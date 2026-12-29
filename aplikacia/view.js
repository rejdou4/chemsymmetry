// 3D scéna: atómy, väzby, osi, roviny a animácia operácií.
const View = (() => {
  const $ = id => document.getElementById(id), cv = $('c'), css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), off = k => { $('wait').dataset.k = k; $('wait').hidden = false; return { set() {}, show() {}, play(o, f) { f && f(); }, reset() {}, look() {}, stop() {}, ok: false }; };
  // tlmené farby prvkov podľa zaužívaného CPK kľúča
  const COL = { H: '#e3e8ea', Be: '#a9b89a', B: '#d3a294', C: '#474e54', N: '#5677b3', O: '#c25a50', F: '#86b27a', Mg: '#9fb48c', Al: '#a9a4ae', Si: '#bfa98a', P: '#cf8f4c', S: '#d8bd57', Cl: '#6ba56b', Ti: '#a3a9ae', V: '#9a9fae', Cr: '#8595a8', Mn: '#94809f', Fe: '#b5785a', Co: '#bb8299', Ni: '#7fa285', Ge: '#8fa3a3', As: '#a68aad', Se: '#cc9c58', Br: '#96584a', Kr: '#79b0bb', Mo: '#7fa6ab', Ru: '#6f959c', Ag: '#b9bfc4', Sn: '#8d9ea3', Sb: '#9379a3', Te: '#b98149', I: '#7b5a94', Xe: '#5f9dab', W: '#6c93b3', Re: '#718aa3', Os: '#6d84a0', Pt: '#b3bac0', Hg: '#aab1bd', U: '#7ea267' };
  const RAD = { H: .31, Be: .96, B: .84, C: .76, N: .71, O: .66, F: .57, Mg: 1.41, Al: 1.21, Si: 1.11, P: 1.07, S: 1.05, Cl: 1.02, Ti: 1.6, V: 1.53, Cr: 1.39, Mn: 1.39, Fe: 1.32, Co: 1.26, Ni: 1.24, Ge: 1.2, As: 1.19, Se: 1.2, Br: 1.2, Kr: 1.16, Mo: 1.54, Ru: 1.46, Ag: 1.45, Sn: 1.39, Sb: 1.39, Te: 1.38, I: 1.39, Xe: 1.4, W: 1.62, Re: 1.51, Os: 1.44, Pt: 1.36, Hg: 1.32, U: 1.96 }; // Cordero 2008
  const rad = e => RAD[e] || 1.35, ball = e => .16 + .28 * Math.sqrt(rad(e)) * (e === 'H' ? .75 : 1);
  if (!window.THREE) return off('no3');
  let R; try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { return off('noGl'); }
  $('wait').hidden = true;
  const V = a => new THREE.Vector3(...a), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 200), world = new THREE.Group(), mol = new THREE.Group(), els = new THREE.Group(), xyz = new THREE.Group();
  scene.add(world); world.add(mol, els, xyz);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa7ac, .72)); const sun = new THREE.DirectionalLight(0xffffff, .55); sun.position.set(-3, 5, 6); scene.add(sun);
  const ballG = new THREE.SphereGeometry(1, 32, 20), stick = new THREE.CylinderGeometry(1, 1, 1, 14), up = new THREE.Vector3(0, 1, 0), mats = {};
  const mat = c => mats[c] = mats[c] || new THREE.MeshStandardMaterial({ color: c, roughness: .55, metalness: 0 });
  let size = 3, zoom = 1, atoms = [], bonds = [], pos = [], base = [], showN = false, raf = 0, anim = 0;
  const HOME = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.22, 0, -.6, 'XYZ'));
  world.quaternion.copy(HOME);

  const draw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; const d = size * 4.9 / zoom / Math.min(1, cam.aspect); cam.position.set(0, 0, d); cam.near = d / 50; cam.far = d * 5; cam.updateProjectionMatrix(); R.render(scene, cam); }); };
  const fit = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(w, h, false); cam.aspect = w / h; draw(); };
  const ro = new ResizeObserver(fit); ro.observe(cv);
  const label = (t, col, s, bg) => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
    if (bg) { g.fillStyle = bg; g.beginPath(); g.arc(64, 32, 27, 0, 7); g.fill(); }
    g.fillStyle = col; g.font = '500 ' + (bg ? 34 : 44) + 'px Geist,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 64, 34);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); sp.scale.set(s * 2, s, 1); sp.renderOrder = 9; return sp;
  };
  const clear = g => { while (g.children.length) { const o = g.children[0]; g.remove(o); if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } } };
  const span = (m, a, b, r) => { const d = b.clone().sub(a), l = d.length(); m.visible = l > .01; m.position.copy(a).addScaledVector(d, .5); m.scale.set(r, l, r); if (l > .01) m.quaternion.setFromUnitVectors(up, d.normalize()); };
  const place = () => {
    atoms.forEach((a, i) => { a.m.position.copy(pos[i]); if (a.l) a.l.position.copy(pos[i]); });
    bonds.forEach(b => { const p = pos[b.i], q = pos[b.j], c = p.clone().lerp(q, .5); span(b.a, p, c, b.r); span(b.b, c, q, b.r); });
    draw();
  };
  const nums = () => { atoms.forEach((a, i) => { if (a.l) { mol.remove(a.l); a.l.material.map.dispose(); a.l = null; } if (showN) { a.l = label(i + 1, '#16191c', size * .17, '#ffffffe6'); mol.add(a.l); } }); place(); };
  const sKey = o => Sym.kind(o);

  function set(P, own) {
    stop(); clear(mol); clear(els); size = Math.max(1.6, ...P.map(a => Sym.len(a.p) + .5)); base = P.map(a => V(a.p)); pos = base.map(p => p.clone());
    const many = P.length > 40;
    atoms = P.map(a => { const m = new THREE.Mesh(ballG, mat(COL[a.el] || '#a0a8ad')); m.scale.setScalar(ball(a.el) * (many ? .75 : 1)); mol.add(m); return { m }; });
    bonds = [];
    const link = (i, j) => { const mk = e => { const m = new THREE.Mesh(stick, mat(COL[e] || '#a0a8ad')); mol.add(m); return m; }; bonds.push({ i, j, a: mk(P[i].el), b: mk(P[j].el), r: many ? .065 : .08 }); };
    if (own) own.forEach(([i, j]) => link(i, j));
    else P.forEach((a, i) => P.forEach((b, j) => { if (j > i && !(a.el === 'H' && b.el === 'H') && Sym.len(a.p.map((c, k) => c - b.p[k])) < (rad(a.el) + rad(b.el)) * 1.25) link(i, j); }));
    world.quaternion.copy(HOME); zoom = 1;
    frame(); nums();
  }
  function frame() {
    clear(xyz); const on = xyz.userData.on; if (!on) return; const c = css('--fg'), L = size * 1.25;
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((v, i) => { const m = new THREE.Mesh(stick, new THREE.MeshBasicMaterial({ color: c })); span(m, V([0, 0, 0]), V(v).multiplyScalar(L), size * .008); const l = label('xyz'[i], c, size * .22); l.position.copy(V(v).multiplyScalar(L * 1.09)); xyz.add(m, l); });
  }
  // list: [{t, axis, name}]
  function show(list) {
    clear(els); const L = size * 1.2, many = list.length > 14, c = css('--axis'), pc = css('--plane');
    list.forEach(e => {
      const u = V(e.axis);
      if (e.t === 'C' || e.t === 'S') {
        const m = new THREE.Mesh(stick, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: many ? .6 : 1 })); span(m, u.clone().multiplyScalar(-L), u.clone().multiplyScalar(L), size * (many ? .005 : .009)); els.add(m);
        if (!many) { const l = label(e.name, c, size * .24); l.position.copy(u).multiplyScalar(L * 1.07); els.add(l); }
      }
      if (e.t === 's' || e.t === 'S') {
        const s = size * (e.t === 'S' ? .8 : 1.08), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), u);
        const m = new THREE.Mesh(new THREE.CircleGeometry(s, 64), new THREE.MeshBasicMaterial({ color: pc, transparent: true, opacity: many ? .05 : list.length > 5 ? .1 : .2, side: THREE.DoubleSide, depthWrite: false }));
        const r = new THREE.Mesh(new THREE.TorusGeometry(s, size * .006, 6, 96), new THREE.MeshBasicMaterial({ color: pc, transparent: true, opacity: many ? .35 : .8 })); m.quaternion.copy(q); r.quaternion.copy(q); m.renderOrder = 2; els.add(m, r);
      }
      if (e.t === 'i') { const m = new THREE.Mesh(ballG, new THREE.MeshBasicMaterial({ color: pc, depthTest: false, transparent: true })); m.scale.setScalar(size * .055); m.renderOrder = 8; els.add(m); }
    });
    draw();
  }
  let finish = null;
  const stop = () => { if (anim) cancelAnimationFrame(anim); anim = 0; const f = finish; finish = null; if (f) f(); };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function play(o, done) {
    stop(); const from = pos.map(p => p.clone()), u = V(o.axis), k = sKey(o), th = 2 * Math.PI * (o.k > o.n / 2 ? o.k - o.n : o.k) / o.n;
    const at = t => {
      const e = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, two = k === 'S', a = e(two ? t * 2 : t), b = e(two ? t * 2 - 1 : t);
      from.forEach((p, i) => {
        const q = p.clone();
        if (k === 'i') q.multiplyScalar(1 - 2 * a); else { if (k === 'C' || k === 'S') q.applyAxisAngle(u, th * a); if (k === 's' || k === 'S') q.addScaledVector(u, -2 * b * q.dot(u)); }
        pos[i] = q;
      }); place();
    };
    finish = () => { at(1); done && done(); };
    if (calm.matches) return stop();
    const T0 = performance.now(), D = k === 'S' ? 2400 : k === 'E' ? 300 : 1500, tick = n => { const t = Math.min(1, (n - T0) / D); at(t); if (t < 1) anim = requestAnimationFrame(tick); else { anim = 0; stop(); } };
    anim = requestAnimationFrame(tick);
  }
  const reset = () => { finish = null; stop(); pos = base.map(p => p.clone()); place(); };
  // pohľad: pozdĺž osi, pri rovine zboku
  const look = (axis, side) => { const q = new THREE.Quaternion().setFromUnitVectors(V(axis).applyQuaternion(world.quaternion).normalize(), side ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1)); world.quaternion.premultiply(q); draw(); };

  const turn = (dx, dy) => { world.quaternion.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(dy, dx, 0))); draw(); }, setZoom = f => { zoom = Math.max(.5, Math.min(4, zoom * f)); draw(); };
  const pts = new Map(); let pinch = 0;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return; const q = [e.clientX, e.clientY];
    if (pts.size === 1) turn((q[0] - p[0]) * .009, (q[1] - p[1]) * .009);
    pts.set(e.pointerId, q);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) setZoom(d / pinch); pinch = d; }
  });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => { pts.delete(e.pointerId); pinch = 0; });
  cv.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); setZoom(Math.exp(-e.deltaY * .01)); }, { passive: false });
  cv.addEventListener('keydown', e => { const k = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] }[e.key]; if (k) { e.preventDefault(); turn(...k); } });
  $('zin').onclick = () => setZoom(1.25); $('zout').onclick = () => setZoom(.8); $('home').onclick = () => { world.quaternion.copy(HOME); zoom = 1; draw(); };
  $('nums').onclick = e => { showN = !showN; e.currentTarget.setAttribute('aria-pressed', showN); nums(); };
  $('axes').onclick = e => { xyz.userData.on = !xyz.userData.on; e.currentTarget.setAttribute('aria-pressed', xyz.userData.on); frame(); draw(); };
  return { set, show, play, reset, look, stop, ok: true, busy: () => !!finish, retheme: frame };
})();
