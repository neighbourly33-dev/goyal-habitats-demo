// Scroll-driven 3D build of the house: blueprint -> foundation -> columns -> slabs -> walls -> glass -> lights.
(function(){
const THREE = window.THREE; if (!THREE) return;

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 900 ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const BG0 = new THREE.Color('#0a0f0c'), BG1 = new THREE.Color('#0b1626');
scene.background = BG0.clone();
scene.fog = new THREE.Fog(BG0.clone(), 40, 95);
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 300);

const hemi = new THREE.HemisphereLight('#fff6e0', '#141a16', 0.9); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff1d6', 2.4);
sun.position.set(14, 26, 18); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 });
sun.shadow.bias = -0.0004; sun.shadow.radius = 4; scene.add(sun);
const rim = new THREE.DirectionalLight('#C9A24A', 0.7); rim.position.set(-18, 10, -14); scene.add(rim);

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => 1 - Math.pow(1 - t, 3);
const GOLD = new THREE.Color('#E6C878');

/* ---------- ground + blueprint ---------- */
const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardMaterial({ color: '#0d1410', roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

function planTexture() {
  const S = 2048, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), u = S / 44, o = S / 2; // 44 m across
  const X = x => o + x * u, Z = z => o + z * u;
  g.strokeStyle = 'rgba(230,200,120,.13)'; g.lineWidth = 1;
  for (let i = -22; i <= 22; i++) { g.beginPath(); g.moveTo(X(i), 0); g.lineTo(X(i), S); g.stroke(); g.beginPath(); g.moveTo(0, Z(i)); g.lineTo(S, Z(i)); g.stroke(); }
  g.strokeStyle = 'rgba(230,200,120,.3)';
  for (let i = -20; i <= 20; i += 5) { g.beginPath(); g.moveTo(X(i), 0); g.lineTo(X(i), S); g.stroke(); g.beginPath(); g.moveTo(0, Z(i)); g.lineTo(S, Z(i)); g.stroke(); }
  const R = (x, z, w, d, lw = 3, a = .95) => { g.strokeStyle = `rgba(240,214,140,${a})`; g.lineWidth = lw; g.strokeRect(X(x), Z(z), w * u, d * u); };
  R(-6.5, -7.5, 13, 17.5, 2, .55);            // plot
  R(-4.5, -5.5, 9, 11, 5);                    // footprint
  R(-4.5, -5.5, 4.2, 4.6); R(-0.3, -5.5, 4.8, 3.4); R(-4.5, -0.9, 3.2, 3.4); R(-1.3, -2.1, 5.8, 4.6); R(-4.5, 2.5, 5.4, 3); R(0.9, 2.5, 3.6, 3);
  g.lineWidth = 2; g.strokeStyle = 'rgba(240,214,140,.8)';
  [[-1.3, 2.5, 1.2, 0], [0.9, 2.5, 1.1, 1], [-0.3, -2.1, 1.1, 2]].forEach(([x, z, r, q]) => { g.beginPath(); g.arc(X(x), Z(z), r * u, q * Math.PI / 2, (q + 1) * Math.PI / 2); g.stroke(); });
  // dimension lines
  g.strokeStyle = 'rgba(240,214,140,.6)'; g.lineWidth = 1.5;
  const dim = (x1, z1, x2, z2) => { g.beginPath(); g.moveTo(X(x1), Z(z1)); g.lineTo(X(x2), Z(z2)); g.stroke(); const t = .35 * u; [[x1, z1], [x2, z2]].forEach(([x, z]) => { g.beginPath(); g.moveTo(X(x) - t, Z(z) + t); g.lineTo(X(x) + t, Z(z) - t); g.stroke(); }); };
  dim(-4.5, 8.4, 4.5, 8.4); dim(7.3, -5.5, 7.3, 5.5); dim(-4.5, -8.3, -0.3, -8.3); dim(-0.3, -8.3, 4.5, -8.3);
  g.fillStyle = 'rgba(240,214,140,.75)'; g.font = `${.55 * u}px monospace`; g.textAlign = 'center';
  g.fillText('9000', X(0), Z(9.3)); g.fillText('LIVING', X(1.6), Z(.4)); g.fillText('KITCHEN', X(2.1), Z(-3.7)); g.fillText('BED 1', X(-2.4), Z(-3.1)); g.fillText('LOBBY', X(-1.8), Z(4.1)); g.fillText('PORCH', X(2.7), Z(4.1));
  g.save(); g.translate(X(8.2), Z(0)); g.rotate(-Math.PI / 2); g.fillText('11000', 0, 0); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const plan = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), new THREE.MeshBasicMaterial({ map: planTexture(), transparent: true, opacity: 0, depthWrite: false }));
plan.rotation.x = -Math.PI / 2; plan.position.y = 0.02; scene.add(plan);

/* ---------- procedural textures ---------- */
const rnd = (a, b) => a + Math.random() * (b - a);
function mk(S, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); draw(g, S);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
const speck = (g, S, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < .5 ? `rgba(0,0,0,${rnd(0, a)})` : `rgba(255,255,255,${rnd(0, a)})`; g.fillRect(rnd(0, S), rnd(0, S), rnd(1, 3), rnd(1, 3)); } };
const blotch = (g, S, n, a) => { for (let i = 0; i < n; i++) { const x = rnd(0, S), y = rnd(0, S), r = rnd(S * .05, S * .22), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } };
const T = {
  plaster: mk(512, (g, S) => { g.fillStyle = '#efe8d8'; g.fillRect(0, 0, S, S); blotch(g, S, 14, .035); speck(g, S, 9000, .045);
    for (let y = S / 4; y < S; y += S / 4) { g.fillStyle = 'rgba(40,30,15,.34)'; g.fillRect(0, y - 2, S, 3); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, y + 1, S, 1.5); } }),
  concrete: mk(512, (g, S) => { g.fillStyle = '#8d8c86'; g.fillRect(0, 0, S, S); blotch(g, S, 26, .07); speck(g, S, 12000, .07);
    for (let y = 0; y < S; y += S / 5) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, y, S, 1.5); } for (let i = 0; i < 20; i++) { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc((i % 5 + .5) * S / 5, (Math.floor(i / 5) + .5) * S / 4, 2.4, 0, 7); g.fill(); } }),
  wood: mk(512, (g, S) => { g.fillStyle = '#8a5631'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 520; i++) { g.fillStyle = Math.random() < .6 ? `rgba(40,18,6,${rnd(.04, .2)})` : `rgba(255,200,140,${rnd(.03, .13)})`; g.fillRect(rnd(0, S), 0, rnd(.6, 3), S); }
    for (let i = 0; i < 9; i++) { g.strokeStyle = 'rgba(35,15,5,.28)'; g.lineWidth = rnd(.6, 1.6); g.beginPath(); const x = rnd(0, S), y = rnd(0, S); g.ellipse(x, y, rnd(3, 7), rnd(18, 46), 0, 0, 7); g.stroke(); } }),
  stone: mk(512, (g, S) => { g.fillStyle = '#131416'; g.fillRect(0, 0, S, S); speck(g, S, 5000, .05);
    for (let i = 0; i < 16; i++) { g.strokeStyle = `rgba(226,205,160,${rnd(.08, .34)})`; g.lineWidth = rnd(.5, 2.2); g.beginPath(); let x = rnd(0, S), y = 0; g.moveTo(x, y); while (y < S) { x += rnd(-38, 38); y += rnd(20, 70); g.lineTo(x, y); } g.stroke(); } }),
  pave: mk(512, (g, S) => { const n = 6, u = S / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = Math.floor(rnd(54, 82)); g.fillStyle = `rgb(${v},${v + 2},${v})`; g.fillRect(i * u, j * u, u, u); } speck(g, S, 7000, .06);
    g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * u, 0); g.lineTo(i * u, S); g.stroke(); g.beginPath(); g.moveTo(0, i * u); g.lineTo(S, i * u); g.stroke(); } }),
  gate: mk(256, (g, S) => { g.fillStyle = '#17191b'; g.fillRect(0, 0, S, S); for (let x = 0; x < S; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(.5, 'rgba(120,125,130,.28)'); gr.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = gr; g.fillRect(x, 0, 16, S); } }),
  asphalt: mk(512, (g, S) => { g.fillStyle = '#1d1e20'; g.fillRect(0, 0, S, S); speck(g, S, 16000, .08); blotch(g, S, 10, .1); }),
  city: mk(512, (g, S) => { g.fillStyle = '#8f8a80'; g.fillRect(0, 0, S, S); blotch(g, S, 12, .06); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const lit = Math.random() < .3; g.fillStyle = lit ? '#ffcf8a' : '#1a2228'; g.fillRect(i * 128 + 26, j * 128 + 30, 76, 62); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(i * 128 + 20, j * 128 + 96, 88, 5); } }),
  room: (leaf) => mk(512, (g, S) => { const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, '#ffe3a8'); gr.addColorStop(.18, '#f6d49a'); gr.addColorStop(.75, '#d79c5a'); gr.addColorStop(1, '#7a4b24'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(255,246,214,.95)'; g.fillRect(S * .08, S * .05, S * .84, S * .035);                      // cove light
    g.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(S * (.16 + i * .17), S * .13, 5, 0, 7); g.fill(); }
    if (leaf) { g.fillStyle = '#f3ead6'; g.fillRect(S * .3, S * .16, S * .4, S * .56); g.fillStyle = '#d9a520';
      [[.5, .3, .2], [.42, .44, -.5], [.58, .46, .6], [.44, .6, -.3], [.57, .62, .4]].forEach(([x, y, r]) => { g.save(); g.translate(S * x, S * y); g.rotate(r); g.beginPath(); g.ellipse(0, 0, S * .035, S * .085, 0, 0, 7); g.fill(); g.restore(); }); }
    else { g.fillStyle = '#efe6d2'; g.fillRect(S * .22, S * .2, S * .56, S * .46); g.strokeStyle = 'rgba(150,120,80,.5)'; g.lineWidth = 2; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(S * .22, S * (.23 + i * .036)); g.bezierCurveTo(S * .4, S * (.2 + i * .036), S * .6, S * (.27 + i * .036), S * .78, S * (.23 + i * .036)); g.stroke(); } g.fillStyle = '#16120e'; g.fillRect(S * .4, S * .34, S * .2, S * .16); }
    g.fillStyle = 'rgba(40,24,12,.9)'; g.fillRect(S * .12, S * .78, S * .34, S * .12); g.fillRect(S * .56, S * .8, S * .3, S * .1); g.fillRect(S * .47, S * .84, S * .08, S * .05); // sofas, table
    g.fillStyle = 'rgba(60,40,22,.55)'; g.fillRect(0, 0, S * .06, S); g.fillRect(S * .94, 0, S * .06, S);       // curtains
    g.fillStyle = '#2f5a34'; g.beginPath(); g.ellipse(S * .1, S * .68, S * .04, S * .1, 0, 0, 7); g.fill(); }),
};
const glowTex = mk(256, (g, S) => { const gg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); gg.addColorStop(0, 'rgba(255,214,150,1)'); gg.addColorStop(.25, 'rgba(255,180,95,.45)'); gg.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = gg; g.fillRect(0, 0, S, S); });
const shadeTex = mk(256, (g, S) => { const gg = g.createRadialGradient(S / 2, S / 2, S * .12, S / 2, S / 2, S / 2); gg.addColorStop(0, 'rgba(0,0,0,.85)'); gg.addColorStop(.55, 'rgba(0,0,0,.4)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gg; g.fillRect(0, 0, S, S); });

/* ---------- sky reflections (image-based lighting) ---------- */
{ const es = new THREE.Scene();
  const sky = mk(256, (g, S) => { const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, '#27405f'); gr.addColorStop(.42, '#8fa3b5'); gr.addColorStop(.5, '#f0c08a'); gr.addColorStop(.56, '#3a342c'); gr.addColorStop(1, '#0d0f0d'); g.fillStyle = gr; g.fillRect(0, 0, S, S); });
  es.add(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide })));
  [[30, 18, 20, '#fff2d8', 16], [-34, 9, -10, '#ffc37a', 10], [0, 40, 0, '#dfe8f2', 20]].forEach(([x, y, z, c, r]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); es.add(m); });
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, .03).texture; pm.dispose(); }
hemi.intensity = .5;
const envMats = [];

/* ---------- pieces ---------- */
const M = {
  plaster: { color: '#ffffff', map: T.plaster, bumpMap: T.plaster, bumpScale: 1.2, roughness: .88, env: .35 },
  plaster2: { color: '#e2d8c4', map: T.plaster, bumpMap: T.plaster, bumpScale: 1.2, roughness: .9, env: .3 },
  concrete: { color: '#ffffff', map: T.concrete, bumpMap: T.concrete, bumpScale: .8, roughness: .95, env: .25 },
  wood: { color: '#ffffff', map: T.wood, bumpMap: T.wood, bumpScale: .6, roughness: .5, env: .5 },
  stone: { color: '#ffffff', map: T.stone, roughness: .14, metalness: .35, env: 1.1 },
  metal: { color: '#1b1d1f', roughness: .4, metalness: .8, env: 1 },
  gate: { color: '#ffffff', map: T.gate, bumpMap: T.gate, bumpScale: 1.5, roughness: .45, metalness: .7, env: .9 },
  pave: { color: '#ffffff', map: T.pave, bumpMap: T.pave, bumpScale: 1, roughness: .7, env: .5 },
  asphalt: { color: '#ffffff', map: T.asphalt, roughness: .85, env: .35 },
  city: { color: '#6f6a60', map: T.city, roughness: .9, env: .2 },
  green: { color: '#3f7a46', roughness: .9, env: .2 }, pot: { color: '#cfc6b2', roughness: .8, env: .3 },
  brass: { color: '#c9a24a', roughness: .25, metalness: 1, env: 1.3 },
};
function stdMat(spec) { const { env = .4, ...o } = spec; const m = new THREE.MeshStandardMaterial(o); m.envMapIntensity = env; m.userData.env = env; envMats.push(m); return m; }
const pieces = [], glassMats = [], ghosts = [];
const ghostMat = () => new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0, depthWrite: false });
function piece(obj, from, t0, t1, cast = true) {
  obj.userData = { home: obj.position.clone(), from: new THREE.Vector3(...from), t0, t1, cast, grow: false };
  obj.traverse(o => { if (o.isMesh) { o.material.transparent = true; o.receiveShadow = true; } });
  scene.add(obj); pieces.push(obj); return obj;
}
function box(size, pos, mat, withEdges = true) {
  const geo = new THREE.BoxGeometry(...size);
  const m = new THREE.Mesh(geo, typeof mat === 'string' ? stdMat(M[mat]) : mat);
  m.position.set(...pos);
  if (withEdges) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0 })); e.userData.edge = true; m.add(e); }
  return m;
}
const B = (size, pos, mat, from, t0, t1) => {
  const g = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(...size)), ghostMat());
  g.position.set(...pos); g.userData = { t0, t1 }; scene.add(g); ghosts.push(g);
  return piece(box(size, pos, mat), from, t0, t1);
};
function glass(size, pos, from, t0, t1) {
  const mat = stdMat({ color: '#22323a', roughness: .03, metalness: 1, emissive: '#ffb65a', emissiveIntensity: 0, env: 1.7 });
  glassMats.push(mat); const p = piece(box(size, pos, mat), from, t0, t1, false); p.userData.glassK = .5; return p;
}
function slats(n, slat, step, axis, pos, from, t0, t1, mat = 'wood') {
  const g = new THREE.Group(); const shared = stdMat(M[mat]);
  const geo = new THREE.BoxGeometry(...slat);
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, shared); m.position[axis] = (i - (n - 1) / 2) * step; m.castShadow = true; g.add(m); }
  g.position.set(...pos); return piece(g, from, t0, t1);
}

const W = 9, D = 11, H = 3.2, FZ = D / 2; // front face at +z

// foundation
B([W + .6, .35, D + .6], [0, .175, 0], 'concrete', [0, -1.2, 0], .07, .16);
B([13.4, .08, 5], [0, .04, FZ + 2.6], 'pave', [0, -.6, 0], .1, .18);
// columns
const cx = [-4.3, -1.4, 1.5, 4.3], cz = [-5.3, -1.6, 2, 5.3]; let ci = 0;
cx.forEach(x => cz.forEach(z => { const c = B([.34, H * 3, .34], [x, .35 + H * 1.5, z], 'concrete', [0, 0, 0], .16 + ci * .008, .27 + ci * .008); c.userData.grow = true; ci++; }));
// slabs
for (let f = 1; f <= 3; f++) B([W + .1, .26, D + .1], [0, .35 + H * f - .13, 0], 'concrete', [0, 9 + f * 2, 0], .27 + f * .035, .4 + f * .035);
// side + back walls per floor
for (let f = 0; f < 3; f++) {
  const y = .35 + H * f + (H - .26) / 2, h = H - .26, a = .4 + f * .035, b = a + .13;
  B([.24, h, D], [-W / 2 + .12, y, 0], 'plaster', [-11, 0, 0], a, b);
  B([.24, h, D], [W / 2 - .12, y, 0], 'plaster', [11, 0, 0], a + .012, b + .012);
  B([W - .48, h, .24], [0, y, -D / 2 + .12], 'plaster2', [0, 0, -12], a + .024, b + .024);
}
// front facade
const zf = FZ - .12;
// ground floor: porch recess, door, stone piers
B([3.6, H - .26, .24], [-2.7, .35 + (H - .26) / 2, zf], 'plaster', [0, 0, 9], .55, .66);
B([.5, H - .26, .5], [-.65, .35 + (H - .26) / 2, zf], 'stone', [0, 7, 0], .57, .68);
B([.5, H - .26, .5], [.75, .35 + (H - .26) / 2, zf], 'stone', [0, 7, 0], .58, .69);
B([1.05, 2.4, .1], [.05, .35 + 1.2, zf - 1.2], 'wood', [0, 0, 6], .68, .78);
B([3.3, H - .26, .2], [2.85, .35 + (H - .26) / 2, zf - 1.6], 'plaster2', [8, 0, 0], .56, .67);
// vertical wood fin strip (left) and tall plaster frame
slats(7, [.1, H * 2 - .4, .3], .16, 'x', [-3.75, .35 + H + H - .1, zf + .12], [-7, 0, 4], .62, .73);
B([.3, H * 2 - .2, .34], [-3.05, .35 + H * 2 - .1, zf + .02], 'stone', [0, 9, 0], .6, .71);
// first and second floor: solid panels + glazing
for (let f = 1; f <= 2; f++) {
  const y0 = .35 + H * f, h = H - .26, y = y0 + h / 2, a = .58 + f * .02;
  B([1.5, h, .24], [3.75, y, zf], 'plaster', [8, 0, 0], a, a + .11);
  glass([2.45, h - .5, .08], [-1.65, y, zf - .05], [0, 0, 8], .7 + f * .015, .8 + f * .015);
  glass([2.45, h - .5, .08], [.85, y, zf - .05], [0, 0, 8], .715 + f * .015, .815 + f * .015);
  [-2.9, -.4, 2.1].forEach((x, i) => B([.09, h, .16], [x, y, zf], 'metal', [0, 0, 6], .69 + i * .01, .79 + i * .01));
  B([5.1, .09, .16], [-.4, y0 + h - .25, zf], 'metal', [0, 0, 6], .7, .8);
}
// balconies
B([5.4, .2, 1.7], [1.2, .35 + H - .1, FZ + .85], 'plaster', [0, 0, 9], .63, .74);
slats(38, [.07, .75, .09], .14, 'x', [1.2, .35 + H + .42, FZ + 1.66], [0, -4, 6], .72, .82);
B([4.2, .2, 1.5], [2.1, .35 + H * 2 - .1, FZ + .75], 'plaster', [0, 0, 9], .65, .76);
slats(30, [.07, .7, .09], .14, 'x', [2.1, .35 + H * 2 + .4, FZ + 1.46], [0, -4, 6], .74, .84);
// canopies (slatted) over the top balcony and terrace
slats(24, [.09, .12, 1.9], .19, 'x', [2.1, .35 + H * 3 + .05, FZ + .85], [0, 8, 0], .76, .86);
B([4.7, .16, 2.1], [2.1, .35 + H * 3 + .2, FZ + .85], 'plaster', [0, 9, 0], .77, .87);
// terrace parapet
B([W, .9, .2], [0, .35 + H * 3 + .45, zf], 'plaster', [0, 8, 0], .74, .84);
B([.2, .9, D], [-W / 2 + .1, .35 + H * 3 + .45, 0], 'plaster', [-8, 0, 0], .75, .85);
B([.2, .9, D], [W / 2 - .1, .35 + H * 3 + .45, 0], 'plaster', [8, 0, 0], .75, .85);
B([3, 2.3, 3.4], [-2.6, .35 + H * 3 + 1.15, -3.4], 'plaster2', [0, 9, 0], .76, .86);
// boundary wall, gate, piers, planters
const bz = FZ + 4.6;
B([4.3, 1.5, .25], [-4.35, .75, bz], 'plaster', [-9, 0, 0], .82, .9);
slats(26, [.07, .5, .08], .15, 'x', [-4.35, 1.0, bz + .17], [-9, 0, 0], .84, .92);
[-2.05, -.75].forEach((x, i) => B([.55, 2.5, .55], [x, 1.25, bz], 'stone', [0, 7, 0], .83 + i * .01, .91 + i * .01));
B([.55, 2.5, .55], [4.2, 1.25, bz], 'stone', [0, 7, 0], .85, .93);
B([4.3, 2.0, .1], [1.75, 1.0, bz], 'gate', [9, 0, 0], .86, .94);
B([4.2, .5, .9], [-4.4, .25, bz + .75], 'pot', [0, -2, 0], .88, .95);
for (let i = 0; i < 6; i++) {
  const s = new THREE.Mesh(new THREE.IcosahedronGeometry(.42 + (i % 2) * .12, 1), stdMat(M.green));
  s.position.set(-6.2 + i * .72, .95 + (i % 2) * .5, bz + .75); s.castShadow = true;
  piece(s, [0, -2.5, 0], .89 + i * .008, .96 + i * .006).userData.pop = true;
}
// lit rooms behind the glass
const rooms = [];
[[1, true], [2, false]].forEach(([f, leaf]) => { const h = H - .76, y = .35 + H * f + (H - .26) / 2;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5.3, h), new THREE.MeshBasicMaterial({ map: T.room(leaf), color: '#333333' }));
  m.position.set(-.4, y, zf - 1.7); rooms.push(m.material); piece(m, [0, 0, -3], .68 + f * .015, .78 + f * .015, false); });
// entrance steps, door handle, copings, pier lamps
[0, 1, 2].forEach(i => B([2.0 - i * .12, .12, .34], [.05, .06 + i * .12, FZ + 1.05 - i * .34], 'stone', [0, -1.5, 3], .8 + i * .012, .88 + i * .012));
B([.05, .5, .06], [.42, .35 + 1.15, zf - 1.12], 'brass', [0, 0, 4], .8, .88);
B([W + .14, .08, .32], [0, .35 + H * 3 + .94, zf], 'stone', [0, 8, 0], .78, .87);
B([5.5, .06, 1.8], [1.2, .35 + H + .03, FZ + .85], 'pave', [0, 0, 9], .66, .76);
const lampMats = [];
[[-2.05, 2.6, bz], [-.75, 2.6, bz], [4.2, 2.6, bz]].forEach(([x, y, z], i) => { const mat = stdMat({ color: '#2a2a2a', emissive: '#ffc783', emissiveIntensity: 0, roughness: .4, env: .5 }); lampMats.push(mat); piece(box([.3, .22, .3], [x, y, z], mat), [0, 5, 0], .87 + i * .01, .94 + i * .01); });
// soft contact shadow under the house
const contact = new THREE.Mesh(new THREE.PlaneGeometry(26, 30), new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, opacity: 0, depthWrite: false }));
contact.rotation.x = -Math.PI / 2; contact.position.set(0, .03, 1); scene.add(contact);
// street, trees and neighbouring buildings (arrive last)
piece(box([70, .06, 8], [0, .03, bz + 5.2], stdMat(M.asphalt), false), [0, -.4, 0], .84, .92);
piece(box([70, .16, .3], [0, .08, bz + 1.15], stdMat(M.pot), false), [0, -.5, 0], .85, .93);
function tree(x, z, h, t0) { const g = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(.09, .16, h * .55, 7), stdMat({ color: '#4a3524', roughness: .9, env: .2 })); tr.position.y = h * .275; tr.castShadow = true; g.add(tr);
  for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(h * rnd(.16, .26), 2), stdMat({ color: ['#2f6336', '#3f7a46', '#4c8a4f', '#356b3c'][i % 4], roughness: .95, env: .15 })); s.position.set(rnd(-.5, .5) * h * .3, h * rnd(.55, .95), rnd(-.5, .5) * h * .3); s.castShadow = true; g.add(s); }
  g.position.set(x, 0, z); piece(g, [0, 0, 0], t0, t0 + .07).userData.pop = true; }
tree(-8.3, bz + .2, 5.2, .88); tree(6.9, bz + .3, 4.2, .9); tree(-9.5, -2, 6.5, .89); tree(9.8, 1, 5.6, .91);
[[-15.5, 7.2, -2, 8, 12], [16, 8.6, -3, 8.4, 13], [-2, 10, -19, 14, 9], [-27, 6.5, 0, 9, 11], [28, 7.5, -1, 9, 12]].forEach(([x, h, z, w, d], i) =>
  piece(box([w, h, d], [x, h / 2, z], stdMat(M.city), false), [0, -h - 2, 0], .86 + i * .012, .95 + i * .01));
// light glows (fake bloom)
const sprites = [];
[[.05, 2.75, FZ + .4, 2.6], [-.9, 3.3, FZ + 1.1, 1.3], [1.2, 3.3, FZ + 1.1, 1.3], [3.2, 3.3, FZ + 1.1, 1.3], [.9, 6.5, FZ + .9, 1.3], [3.2, 6.5, FZ + .9, 1.3], [2.1, 9.7, FZ + .9, 1.5], [-2.05, 2.75, bz, 1.5], [-.75, 2.75, bz, 1.5], [4.2, 2.75, bz, 1.5]].forEach(([x, y, z, sc]) => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sp.position.set(x, y, z); sp.scale.setScalar(sc); scene.add(sp); sprites.push(sp); });
// warm lights
const lamps = [[.05, 2.9, FZ + .5, 26], [1.2, .35 + H * 2 - .5, FZ + .9, 18], [2.1, .35 + H * 3 - .4, FZ + .8, 18], [-1.4, 2.8, bz + .6, 12], [4.2, 2.8, bz + .6, 12]].map(([x, y, z, p]) => {
  const l = new THREE.PointLight('#ffb866', 0, 14, 1.6); l.position.set(x, y, z); l.userData.p = p; scene.add(l); return l;
});

const sp = new Float32Array(900 * 3);
for (let i = 0; i < 900; i++) { const a = Math.random() * Math.PI * 2, e = .08 + Math.random() * 1.2, r = 140; sp[i * 3] = Math.cos(a) * Math.cos(e) * r; sp[i * 3 + 1] = Math.sin(e) * r; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#fff3d6', size: .55, transparent: true, opacity: 0, fog: false, sizeAttenuation: true })); scene.add(stars);
const gc = document.createElement('canvas'); gc.width = gc.height = 256; const gx = gc.getContext('2d'), gg = gx.createRadialGradient(128, 128, 0, 128, 128, 128);
gg.addColorStop(0, 'rgba(255,190,110,.75)'); gg.addColorStop(.4, 'rgba(255,170,80,.22)'); gg.addColorStop(1, 'rgba(255,170,80,0)'); gx.fillStyle = gg; gx.fillRect(0, 0, 256, 256);
const glow = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
glow.rotation.x = -Math.PI / 2; glow.position.set(0, .05, 4); scene.add(glow);

/* ---------- camera path (Catmull-Rom over key frames) ---------- */
//           q   theta  radius height lookY
const K = [[0, 62, 38, 30, 2], [.3, 40, 34, 17, 3.5], [.64, -34, 33, 10.5, 5], [.88, -8, 31, 4.6, 5.6], [1, 3, 30, 2.8, 5.9]];
function cr(p0, p1, p2, p3, t) { const t2 = t * t, t3 = t2 * t; return .5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); }
function key(q, c) {
  let i = 0; while (i < K.length - 2 && q > K[i + 1][0]) i++;
  const a = K[Math.max(0, i - 1)], b = K[i], d = K[i + 1], e = K[Math.min(K.length - 1, i + 2)];
  return cr(a[c], b[c], d[c], e[c], clamp((q - b[0]) / (d[0] - b[0])));
}

const tmp = new THREE.Color();
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = w / h < 1 ? 62 : 38; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

let last = -1, lmx = 0, lmy = 0;
function update(q, mx = 0, my = 0) {
  if (Math.abs(q - last) < 1e-4 && Math.abs(mx - lmx) < 1e-3 && Math.abs(my - lmy) < 1e-3) return;
  last = q; lmx = mx; lmy = my;
  plan.material.opacity = (.85 + .15 * clamp(q / .07)) * (1 - .45 * clamp((q - .8) / .2));
  plan.scale.setScalar(.86 + .14 * ease(clamp(q / .1)));
  for (const p of pieces) {
    const u = p.userData, k = ease(clamp((q - u.t0) / (u.t1 - u.t0)));
    p.visible = k > .001; if (!p.visible) continue;
    if (u.grow) { p.scale.y = Math.max(.001, k); p.position.y = .35 + (u.home.y - .35) * k; }
    else if (u.pop) { p.scale.setScalar(Math.max(.001, k)); p.position.copy(u.home); }
    else p.position.copy(u.home).addScaledVector(u.from, 1 - k);
    const solid = u.grow || u.pop ? 1 : clamp((k - .2) / .8), wire = Math.min(1, k * 6) * (1 - k * k) * .95;
    p.traverse(o => {
      if (o.userData.edge) { o.material.opacity = wire; o.visible = wire > .01; }
      else if (o.isMesh) { const gk = u.glassK || 1; o.material.opacity = solid * gk; o.material.transparent = solid < .999 || gk < 1; o.castShadow = u.cast && k > .85; }
    });
  }
  for (const g of ghosts) { const k = clamp((q - g.userData.t0) / (g.userData.t1 - g.userData.t0)); g.material.opacity = .34 * (1 - k); g.visible = k < .99; }
  const dusk = clamp((q - .84) / .14);
  glassMats.forEach(m => m.emissiveIntensity = .1 * dusk);
  const rv = .2 + 1.15 * dusk; rooms.forEach(m => m.color.setRGB(rv, rv, rv));
  lampMats.forEach(m => m.emissiveIntensity = 3 * dusk); sprites.forEach(s => s.material.opacity = dusk * .95);
  contact.material.opacity = clamp((q - .1) / .25) * .6;
  envMats.forEach(m => m.envMapIntensity = m.userData.env * (1 - .6 * dusk));
  lamps.forEach(l => l.intensity = l.userData.p * dusk);
  stars.material.opacity = dusk * .9; glow.material.opacity = dusk * .8;
  sun.intensity = 2.6 - 2.0 * dusk; hemi.intensity = .5 - .3 * dusk; rim.intensity = .7 - .4 * dusk;
  tmp.copy(BG0).lerp(BG1, dusk); scene.background.copy(tmp); scene.fog.color.copy(tmp);
  renderer.toneMappingExposure = 1 + .15 * dusk;
  const th = (key(q, 1) + mx * 7) * Math.PI / 180, r = key(q, 2), y = key(q, 3) - my * 1.2, ly = key(q, 4);
  camera.position.set(Math.sin(th) * r, Math.max(1.4, y), Math.cos(th) * r + 1.5);
  camera.lookAt(0, ly + (camera.aspect < 1 ? 6.5 : 2.6 + 7 * (1 - clamp(q / .12))), .8);
  renderer.render(scene, camera);
}
window.Build3D = { update, resize };
update(0);
})();
