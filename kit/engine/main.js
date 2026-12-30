import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { SHOTS, TOTAL, shotAt, camAt, dofAt, LIGHTS, lightFor, actorsAt, worldAt, fxAt } from './story.js';

const W = 540, H = 960;
const canvas = document.getElementById('c');
canvas.width = W; canvas.height = H;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.08, 1500);
const rx = (a) => a * Math.PI / 180;

// ---------- materials ----------
const grad = (() => { const d = new Uint8Array([95, 95, 95, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 2, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
const texM = (c, rx_ = 1, ry_ = 1, color = '#ffffff') => toon({ map: P.tex(c, rx_, ry_), color });
const M = {
  marble: texM(P.stone(11), 2, 2, '#f5efe2'),
  marbleFloor: texM(P.stone(22), 4, 4, '#eee4d0'),
  marbleDark: texM(P.stone(33), 1, 1, '#c9bea8'),
  gold: toon({ color: '#f0be4a' }),
  goldDark: toon({ color: '#b88221' }),
  velvet: toon({ color: '#8f2638' }),
  velvetDark: toon({ color: '#5c1724' }),
  banner: toon({ color: '#a82936', side: THREE.DoubleSide }),
  beam: texM(P.beam(2), 1, 3, '#6e492c'),
  wood: texM(P.planks(5), 1, 2, '#a37245'),
  grass: texM(P.grass(6), 12, 12, '#78a34c'),
  steel: toon({ color: '#c4cdd6' }),
  steelDark: toon({ color: '#7a8490' }),
  hair: toon({ color: '#1b1412' }),
  white: toon({ color: '#ffffff' }),
};

// ---------- ink / normal-depth contract ----------
const ndMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ gl_FragColor=vec4(normalize(vN)*.5+.5, vD); }`,
});
const cardNd = (map) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map } }, side: THREE.DoubleSide,
  vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vD; void main(){ if(texture2D(map,vUv).a<.5) discard; gl_FragColor=vec4(0.,0.,0.,vD); }`,
});
const swapForNd = (on) => scene.traverse((o) => {
  if (!o.isMesh) return;
  if (on) {
    o.userData._v = o.visible; o.userData._m = o.material;
    if (o.userData.ndSkip) o.visible = false;
    else o.material = o.userData.nd || ndMat;
  } else {
    o.visible = o.userData._v; o.material = o.userData._m;
  }
});

// ---------- helpers ----------
const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, cast = true) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
};
const box = (w, h, d, mat, x = 0, y = 0, z = 0, parent = scene, cast = true) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent, cast);

// ---------- sky ----------
const skyU = { top: { value: new THREE.Color('#2c6bb5') }, bot: { value: new THREE.Color('#d9ecff') } };
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(900, 24, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyU,
    vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 top, bot; varying vec3 vP; void main(){ float h=clamp(normalize(vP).y*1.2+.15,0.,1.); gl_FragColor=vec4(mix(bot,top,pow(h,.65)),1.); }`,
  })
);
sky.userData.ndSkip = true; scene.add(sky);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#d6e8ff', '#9c8364', 0.95); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff2d4', 1.65); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0005;
const sc = sun.shadow.camera; sc.near = 2; sc.far = 45; sc.left = -10; sc.right = 10; sc.top = 10; sc.bottom = -10;
scene.add(sun); scene.add(sun.target);

// ---------- world: Syracuse Palace Throne Hall ----------
const FLOOR_Y = 0;
// Main marble terrace floor
box(24, 0.6, 20, M.marbleFloor, 0, -0.3, 0, scene, false);
// Red royal carpet runner leading up to the throne
box(2.6, 0.04, 10.5, M.velvet, 0, 0.02, 2.2, scene, false);
box(0.18, 0.045, 10.5, M.gold, -1.25, 0.022, 2.2, scene, false);
box(0.18, 0.045, 10.5, M.gold, 1.25, 0.022, 2.2, scene, false);

// Stepped podium / dais under throne
box(6.2, 0.25, 4.4, M.marble, 0, 0.125, -2.0, scene);
box(4.8, 0.25, 3.2, M.marbleDark, 0, 0.375, -2.1, scene);
// Podium trim
box(4.9, 0.06, 3.3, M.gold, 0, 0.51, -2.1, scene);
const DAIS_Y = 0.5;

// Golden Throne
const throne = new THREE.Group(); throne.position.set(0, DAIS_Y, -2.35); scene.add(throne);
box(1.5, 0.62, 1.1, M.gold, 0, 0.31, 0, throne);
box(1.3, 0.12, 0.95, M.velvet, 0, 0.66, 0.02, throne);
box(1.45, 1.85, 0.22, M.gold, 0, 1.25, -0.45, throne);
box(1.12, 1.4, 0.08, M.velvet, 0, 1.25, -0.33, throne);
// Throne crown crest
const crest = add(new THREE.SphereGeometry(0.62, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.gold, 0, 2.14, -0.45, throne);
crest.scale.set(1.12, 0.72, 0.22);
// Armrests
for (const s of [-1, 1]) {
  box(0.22, 0.42, 0.95, M.gold, s * 0.72, 0.82, 0.02, throne);
  add(new THREE.SphereGeometry(0.14, 10, 10), M.goldDark, s * 0.72, 1.04, 0.42, throne);
}

// Greek marble colonnade flanking the hall
const colGeo = new THREE.CylinderGeometry(0.42, 0.48, 6.2, 14);
const capGeo = new THREE.BoxGeometry(1.18, 0.28, 1.18);
for (const z of [-4.8, -0.6, 3.6]) {
  for (const s of [-1, 1]) {
    const x = s * 4.8;
    add(colGeo, M.marble, x, 3.1, z);
    add(capGeo, M.marbleDark, x, 6.32, z);
    add(capGeo, M.marbleDark, x, 0.14, z);
  }
}
// Back open balustrade wall (low so Greek hills & sky show cleanly!)
box(14, 1.05, 0.42, M.marble, 0, 0.525, -5.2);
box(14.3, 0.16, 0.56, M.marbleDark, 0, 1.1, -5.2);

// Hanging crimson & gold royal banners behind the columns
for (const s of [-1, 1]) {
  const b = add(new THREE.PlaneGeometry(1.05, 2.8, 1, 6), M.banner, s * 3.1, 4.1, -4.65);
  box(1.15, 0.1, 0.1, M.gold, s * 3.1, 5.52, -4.65);
  b.userData.banner = s;
}

// Heavy wooden ceiling beams across the throne hall (for hanging the sword!)
const beamZ = [-4.8, -2.0, -0.6, 3.6];
for (const z of beamZ) {
  box(11.6, 0.55, 0.55, M.beam, 0, 6.55, z);
}
// Central gold ring hook on the beam right above the throne (z = -2.0)
const hook = add(new THREE.TorusGeometry(0.13, 0.035, 8, 16), M.gold, 0, 6.32, -2.0);
hook.rotation.y = rx(90);

// Feast table & luxury props (toggled in worldState for luxury beats!)
const feast = new THREE.Group(); feast.position.set(1.55, FLOOR_Y, -0.9); scene.add(feast);
box(1.55, 0.08, 0.85, M.wood, 0, 0.72, 0, feast);
for (const lx of [-0.62, 0.62]) for (const lz of [-0.3, 0.3]) box(0.09, 0.72, 0.09, M.goldDark, lx, 0.36, lz, feast);
// Golden platter + roasted fruit + grapes + goblet + amphora
add(new THREE.CylinderGeometry(0.28, 0.22, 0.05, 14), M.gold, -0.25, 0.79, 0.0, feast);
add(new THREE.SphereGeometry(0.14, 10, 8), toon({ color: '#e85d3c' }), -0.25, 0.9, 0.0, feast); // apple/pomegranate
add(new THREE.SphereGeometry(0.11, 10, 8), toon({ color: '#7a3b9c' }), -0.02, 0.86, 0.14, feast); // grapes
add(new THREE.SphereGeometry(0.08, 10, 8), toon({ color: '#8f4eb5' }), 0.08, 0.85, 0.08, feast);
add(new THREE.CylinderGeometry(0.07, 0.04, 0.22, 10), M.gold, 0.35, 0.87, -0.1, feast); // goblet
add(new THREE.CylinderGeometry(0.09, 0.14, 0.42, 10), toon({ color: '#c46c3e' }), 0.52, 0.96, 0.12, feast); // perfume amphora

// Second small side table with perfume flask on left
const sideTbl = new THREE.Group(); sideTbl.position.set(-1.65, FLOOR_Y, -1.0); scene.add(sideTbl);
box(0.8, 0.08, 0.7, M.wood, 0, 0.72, 0, sideTbl);
box(0.1, 0.72, 0.1, M.goldDark, 0, 0.36, 0, sideTbl);
add(new THREE.CylinderGeometry(0.08, 0.14, 0.36, 12), toon({ color: '#45a8b8' }), 0, 0.94, 0, sideTbl); // blue perfume bottle
add(new THREE.SphereGeometry(0.06, 10, 8), M.gold, 0, 1.15, 0, sideTbl);

// Outside Mediterranean landscape (visible through colonnade!)
const ground = add(new THREE.PlaneGeometry(180, 180), M.grass, 0, -0.62, -55, scene, false);
ground.rotation.x = -Math.PI / 2;
const hillMat = toon({ color: '#6b9448' }), hillFar = toon({ color: '#85ab78' });
[[-22, -4, -38, 22, 11, 16], [18, -5, -44, 26, 13, 18], [0, -6, -68, 42, 18, 24], [-40, -5, -62, 28, 14, 18]].forEach(([x, y, z, sx, sy, sz], i) => {
  const h = add(new THREE.SphereGeometry(1, 18, 12), i > 1 ? hillFar : hillMat, x, y, z, scene, false);
  h.scale.set(sx, sy, sz);
});
// Cypress trees
const cypMat = toon({ color: '#3b6633' }), trunkMat = toon({ color: '#5c3c24' });
[[-8.5, -10], [-6.8, -14], [7.8, -11], [10.2, -16], [-13, -18], [14, -20], [2.5, -24], [-3.2, -26]].forEach(([x, z]) => {
  add(new THREE.CylinderGeometry(0.16, 0.22, 1.6, 8), trunkMat, x, 0.2, z, scene, false);
  add(new THREE.ConeGeometry(0.85, 5.2, 10), cypMat, x, 3.4, z, scene, false);
});
// Painted cloud billboards
const clouds = [];
const cloudTex = P.tex(P.cloud ? P.cloud(7) : P.radial('255,255,255', 0.85));
for (let i = 0; i < 6; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: 0.82, depthWrite: false, fog: false }));
  m.position.set(-45 + i * 18, 18 + (i % 3) * 4.5, -62 - (i % 2) * 14);
  m.scale.setScalar(18 + (i % 3) * 7);
  m.userData.ndSkip = true; m.renderOrder = -1; scene.add(m); clouds.push(m);
}

// ---------- THE SWORD OF DAMOCLES & SINGLE HORSEHAIR ----------
const swordPivot = new THREE.Group();
swordPivot.position.set(0, 6.2, -2.0); // anchored at ceiling beam hook
scene.add(swordPivot);

// Single taut trembling horsehair from y=0 down to pommel at y=-1.9
const hairGeo = new THREE.CylinderGeometry(0.011, 0.011, 1.92, 6);
const hairMesh = add(hairGeo, M.hair, 0, -0.96, 0, swordPivot, false);
hairMesh.userData.ndSkip = false;

// Massive inked steel sword hanging straight down!
const sword = new THREE.Group();
sword.position.set(0, -1.9, 0);
swordPivot.add(sword);
// Pommel & grip
add(new THREE.SphereGeometry(0.11, 12, 10), M.gold, 0, 0, 0, sword);
add(new THREE.CylinderGeometry(0.048, 0.055, 0.48, 10), toon({ color: '#5c3124' }), 0, -0.26, 0, sword);
// Crossguard
box(0.68, 0.09, 0.14, M.gold, 0, -0.52, 0, sword);
add(new THREE.SphereGeometry(0.065, 10, 8), M.goldDark, -0.35, -0.52, 0, sword);
add(new THREE.SphereGeometry(0.065, 10, 8), M.goldDark, 0.35, -0.52, 0, sword);
// Heavy steel blade (flat wide double-edged blade)
box(0.22, 1.45, 0.055, M.steel, 0, -1.28, 0, sword);
box(0.045, 1.42, 0.075, M.steelDark, 0, -1.28, 0, sword); // central fuller ridge
// Sharp tip pointing straight down toward Damocles' head!
const tip = add(new THREE.ConeGeometry(0.155, 0.45, 4), M.steel, 0, -2.23, 0, sword);
tip.rotation.x = rx(180); tip.rotation.y = rx(45); tip.scale.set(1.0, 1.0, 0.35);

// ---------- cards ----------
const CW = 900, CH = 1500, CM = 2.25;
const cardGeo = new THREE.PlaneGeometry(CM * 0.6, CM); cardGeo.translate(0, CM / 2 - CM * 0.025, 0);
const blobTex = P.tex(P.radial('20,14,30', 0.58));
class Card {
  constructor() {
    this.c = document.createElement('canvas'); this.c.width = CW; this.c.height = CH; this.g = this.c.getContext('2d');
    this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 2;
    this.mat = new THREE.MeshBasicMaterial({ map: this.t, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, fog: true });
    this.mesh = new THREE.Mesh(cardGeo, this.mat); this.mesh.userData.nd = cardNd(this.t); this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.t, alphaTest: 0.5 });
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, fog: true }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.userData.ndSkip = true; this.blob.renderOrder = 1;
    scene.add(this.mesh); scene.add(this.blob); this.key = ''; this.mesh.visible = this.blob.visible = false;
  }
  draw(key, fn) {
    if (key === this.key) return; this.key = key;
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CW, CH); g.setTransform(CW / 600, 0, 0, CH / 1000, 0, 0);
    const p = new T.Pen(g); fn(p); this.t.needsUpdate = true;
  }
}
const cards = []; const getCard = (i) => cards[i] || (cards[i] = new Card());

// ---------- render targets & post (fast software WebGL tuned) ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const rtNd = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtInk = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };
const inkU = {
  col: { value: rtColor.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, px: { value: 1.5 },
  fogCol: { value: new THREE.Color() }, sat: { value: 1.1 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) }, vig: { value: 0.2 }, flash: { value: 0 }
};
const inkScene = fs(new THREE.ShaderMaterial({
  uniforms: inkU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D col, nd; uniform vec2 res; uniform float px, sat, vig, flash; uniform vec3 fogCol, lift, gain; varying vec2 vUv;
  float edgeAt(vec2 uv, float r){
    vec4 c = texture2D(nd, uv); if (dot(c.rgb,c.rgb) < .01) return 0.; float d = c.a; vec3 n = c.rgb*2.-1.;
    float e = 0.; float rr = r * clamp(7./d, .62, 1.25);
    for (int i=0;i<8;i++){ float a = float(i)*.785398;
      vec2 o = vec2(cos(a), sin(a))*rr/res; vec4 s = texture2D(nd, uv+o);
      float ds = s.a; bool card = dot(s.rgb,s.rgb) < .01;
      if (card && ds > 0.) continue;
      if (card) ds = 1e4;
      vec3 ns = s.rgb*2.-1.;
      e = max(e, smoothstep(.008, .025, (ds - d)/d));
      if (!card && abs(ds-d)/d < .06) e = max(e, smoothstep(.86, .70, dot(n, ns)) * .85);
    }
    return e * (1. - smoothstep(140., 480., d)*.8);
  }
  void main(){
    vec3 c = texture2D(col, vUv).rgb;
    float e = edgeAt(vUv, px);
    c = mix(c, vec3(.015,.01,.02), e);
    float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, sat);
    c = c*gain + lift;
    vec2 q = vUv-.5; c *= 1. - vig*dot(q*vec2(1.,.75), q*vec2(1.,.75))*2.2;
    c = mix(c, vec3(1.), flash);
    gl_FragColor = vec4(c,1.); }`
}));
const dofU = { src: { value: rtInk.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, focus: { value: 5 }, cinf: { value: 0 }, near: { value: 1 } };
const dofScene = fs(new THREE.ShaderMaterial({
  uniforms: dofU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D src, nd; uniform vec2 res; uniform float focus, cinf, near; varying vec2 vUv;
  float coc(vec2 uv){ float d = texture2D(nd, uv).a; if (d <= 0.) d = 2000.; float k = 1. - focus/d; return k > 0. ? cinf*k : min(-k*cinf*near, cinf*1.3); }
  void main(){
    float c0 = coc(vUv);
    if (cinf < .5 || c0 < .6) { gl_FragColor = linearToOutputTexel(vec4(texture2D(src, vUv).rgb, 1.)); return; }
    vec3 acc = vec3(0.); float wsum = 0.;
    for (int i=0;i<16;i++){ float fi = float(i); float r = sqrt((fi+.5)/16.); float a = fi*2.39996;
      vec2 o = vec2(cos(a), sin(a))*r*c0/res; float cs = coc(vUv+o);
      float w = smoothstep(r*c0-1.5, r*c0+.5, cs + .5);
      acc += texture2D(src, vUv+o).rgb*w; wsum += w; }
    gl_FragColor = linearToOutputTexel(vec4(acc/max(wsum,1e-3), 1.)); }`
}));
dofScene.children[0].material.toneMapped = false;

// ---------- per-frame state ----------
function applyLight(L) {
  skyU.top.value.set(L.skyTop); skyU.bot.value.set(L.skyBot);
  scene.fog = new THREE.Fog(L.fog, L.fogNear ?? 32, L.fogFar ?? 140);
  hemi.color.set(L.hemiSky); hemi.groundColor.set(L.hemiGnd); hemi.intensity = L.hemiI;
  sun.color.set(L.sunCol); sun.intensity = L.sunI;
  inkU.sat.value = L.sat; inkU.gain.value.set(L.gain); inkU.lift.value.set(L.lift);
}
function placeSun(L, focus) {
  const az = rx(L.az), el = rx(L.el);
  sun.position.set(focus.x + Math.cos(el) * Math.sin(az) * 20, focus.y + Math.sin(el) * 20, focus.z + Math.cos(el) * Math.cos(az) * 20);
  sun.target.position.copy(focus);
}
function worldState(S, f) {
  swordPivot.visible = S.swordVisible !== false;
  const sway = (S.swordSway ?? 0.025) * Math.sin(f * 0.055);
  const vib = S.hairVib ? Math.sin(f * 2.1) * S.hairVib : 0;
  swordPivot.rotation.z = sway;
  swordPivot.rotation.x = Math.sin(f * 0.037) * (S.swordSway ?? 0.025) * 0.35;
  swordPivot.position.y = S.swordY ?? 6.2;
  hairMesh.position.x = vib * 0.015;
  // Slightly scale sword down when resting high so tip sits gracefully above crown (~y = 2.0 to 3.2)
  feast.visible = S.feast !== false;
  sideTbl.visible = S.feast !== false;
}
function drawActors(list, cam) {
  cards.forEach((c) => { c.mesh.visible = c.blob.visible = false; });
  list.forEach((a, i) => {
    const c = getCard(i); c.draw(a.key, a.draw);
    c.mesh.visible = true; c.mesh.position.set(a.pos[0], a.pos[1], a.pos[2]);
    const s = a.scale ?? 1; c.mesh.scale.set(a.flip ? -s : s, s, s);
    c.mesh.quaternion.copy(cam.quaternion);
    if (a.noBlob) c.blob.visible = false;
    else { c.blob.visible = true; c.blob.position.set(a.pos[0], (a.blobY ?? a.pos[1]) + 0.02, a.pos[2]); c.blob.scale.setScalar((a.blobScale ?? 0.95) * s); }
  });
}

window.renderFrame = (f) => {
  const L = lightFor(f); applyLight(L);
  const C = camAt(f);
  camera.position.set(...C.pos); camera.lookAt(...C.look);
  if (C.roll) camera.rotateZ(rx(C.roll));
  camera.fov = C.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const W_ = worldAt(f); worldState(W_, f);
  placeSun(L, new THREE.Vector3(...(C.shadowAt || C.look)));
  drawActors([...actorsAt(f, T), ...fxAt(f, T)], camera);
  sky.position.copy(camera.position);
  for (const c of clouds) c.quaternion.copy(camera.quaternion);
  renderer.setRenderTarget(rtColor); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  const fog = scene.fog; scene.fog = null; const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.shadowMap.autoUpdate = false;
  swapForNd(true); renderer.setRenderTarget(rtNd); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); swapForNd(false);
  scene.fog = fog; renderer.shadowMap.enabled = sm; renderer.shadowMap.autoUpdate = true;
  const D = dofAt(f);
  inkU.px.value = 1.6; inkU.flash.value = C.flash || 0; inkU.vig.value = L.vig ?? 0.2;
  renderer.setRenderTarget(rtInk); renderer.render(inkScene, fsCam);
  dofU.focus.value = D.focus; dofU.cinf.value = D.cinf * 0.55; dofU.near.value = D.near ?? 1;
  renderer.setRenderTarget(null); renderer.render(dofScene, fsCam);
  return true;
};
window.TOTAL = TOTAL;
window.ready = true;
