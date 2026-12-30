import { M, clamp, lerp, lerp3, ramp, camFromKeys, idle, blinkAt, q } from './motion.js';

export const TOTAL = 1861; // 62.03s * 30 fps
const DAIS = 0.5;

export const LIGHTS = {
  day: {
    skyTop: '#2c72c4', skyBot: '#d9edff', fog: '#cfe2f5', fogNear: 30, fogFar: 135,
    hemiSky: '#dceeff', hemiGnd: '#9c8360', hemiI: 1.0,
    sunCol: '#fff3d6', sunI: 1.6, az: 38, el: 44,
    sat: 1.12, gain: '#fffaf2', lift: '#000000', vig: 0.16,
  },
  gold: {
    skyTop: '#3e5ca8', skyBot: '#f7c98d', fog: '#ebd0aa', fogNear: 28, fogFar: 130,
    hemiSky: '#ffe3bd', hemiGnd: '#8c6542', hemiI: 0.92,
    sunCol: '#ffd08a', sunI: 1.75, az: -42, el: 24,
    sat: 1.18, gain: '#fff0d6', lift: '#0a0500', vig: 0.22,
  },
  tense: {
    skyTop: '#1c2a4a', skyBot: '#5c6c94', fog: '#3d4c70', fogNear: 24, fogFar: 115,
    hemiSky: '#9bb5e8', hemiGnd: '#47435c', hemiI: 0.85,
    sunCol: '#d6e3ff', sunI: 1.4, az: 25, el: 32,
    sat: 0.96, gain: '#d6e4ff', lift: '#020410', vig: 0.34,
  },
};

export const SHOTS = [
  { id: 'hook_mcu',   a: 0,    b: 167,  light: 'gold' },  // Seorang penjilat diberi takhta...
  { id: 'hook_sword', a: 168,  b: 285,  light: 'gold' },  // lengkap dengan pedang tajam tepat di atas kepalanya.
  { id: 'wide_hall',  a: 286,  b: 520,  light: 'day' },   // Di Yunani kuno, Damocles terus memuji...
  { id: 'offer_swap', a: 521,  b: 685,  light: 'day' },   // Raja yang bosan menawarkan tukar posisi...
  { id: 'feast',      a: 686,  b: 955,  light: 'gold' },  // Damocles duduk di singgasana, makanan, parfum, pelayan...
  { id: 'smug_cu',    a: 956,  b: 1085, light: 'gold' },  // Merasa paling beruntung di dunia...
  { id: 'look_up',    a: 1086, b: 1205, light: 'tense' }, // sampai ia tidak sengaja mendongak.
  { id: 'sword_cu',   a: 1206, b: 1415, light: 'tense' }, // Tepat di atas mahkotanya, pedang baja berat...
  { id: 'hair_cu',    a: 1416, b: 1600, light: 'tense' }, // ditahan satu helai rambut kuda yang bergetar tipis.
  { id: 'panic',      a: 1601, b: 1740, light: 'tense' }, // Baru semenit jadi raja, ia langsung memohon turun.
  { id: 'payoff',     a: 1741, b: 1860, light: 'gold' },  // Katanya, ia tak mau lagi seberuntung itu.
];

export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

export const lightFor = (f) => {
  const s = shotAt(f);
  if (f >= 1060 && f <= 1125) {
    const t = M.smooth(ramp(f, 1060, 1125));
    const A = LIGHTS.gold, B = LIGHTS.tense;
    return { ...B, sat: lerp(A.sat, B.sat, t), vig: lerp(A.vig, B.vig, t), hemiI: lerp(A.hemiI, B.hemiI, t), sunI: lerp(A.sunI, B.sunI, t) };
  }
  return LIGHTS[s.light] || LIGHTS.day;
};

export const camAt = (f) => {
  const s = shotAt(f);
  const flash = (f >= 686 && f < 692) ? (1 - (f - 686) / 6) * 0.85 : (f >= 286 && f < 292) ? (1 - (f - 286) / 6) * 0.55 : 0;
  let c;
  switch (s.id) {
    case 'hook_mcu':
      c = camFromKeys([
        { f: 0, pos: [0.35, 2.35, 2.4], look: [0, 1.95, -2.0], fov: 36, roll: 0 },
        { f: 167, pos: [0.15, 2.4, 1.85], look: [0, 2.05, -2.0], fov: 35, roll: 0 },
      ], f); break;
    case 'hook_sword':
      c = camFromKeys([
        { f: 168, pos: [0.15, 2.4, 1.85], look: [0, 2.05, -2.0], fov: 35, roll: 0 },
        { f: 225, pos: [0.25, 2.25, 3.0], look: [0, 3.0, -2.0], fov: 44, roll: 2.5, ease: 'easeOut' },
        { f: 285, pos: [-0.1, 2.35, 2.8], look: [0, 3.15, -2.0], fov: 43, roll: 3.0 },
      ], f); break;
    case 'wide_hall':
      c = camFromKeys([
        { f: 286, pos: [-2.1, 2.65, 5.4], look: [0, 1.95, -1.8], fov: 44, roll: 0 },
        { f: 520, pos: [1.5, 2.45, 4.9], look: [0, 1.95, -1.8], fov: 42, roll: 0 },
      ], f); break;
    case 'offer_swap':
      c = camFromKeys([
        { f: 521, pos: [0.3, 2.25, 4.1], look: [0.0, 1.82, -1.2], fov: 44, roll: 0 },
        { f: 685, pos: [-0.25, 2.2, 3.85], look: [0.0, 1.85, -1.3], fov: 43, roll: 0 },
      ], f); break;
    case 'feast':
      c = camFromKeys([
        { f: 686, pos: [-1.8, 2.45, 4.4], look: [0.15, 1.8, -1.6], fov: 43, roll: 0 },
        { f: 955, pos: [1.85, 2.45, 4.1], look: [0.0, 1.85, -1.8], fov: 42, roll: 0 },
      ], f); break;
    case 'smug_cu':
      c = camFromKeys([
        { f: 956, pos: [0.0, 2.28, 1.55], look: [0, 2.02, -2.0], fov: 32, roll: 0 },
        { f: 1085, pos: [0.08, 2.32, 1.25], look: [0, 2.06, -2.0], fov: 30, roll: 0 },
      ], f); break;
    case 'look_up':
      c = camFromKeys([
        { f: 1086, pos: [0.08, 2.32, 1.25], look: [0, 2.06, -2.0], fov: 30, roll: 0 },
        { f: 1145, pos: [0.12, 2.15, 1.75], look: [0, 2.9, -2.0], fov: 39, roll: -2, ease: 'easeOut' },
        { f: 1205, pos: [0.0, 2.1, 2.2], look: [0, 3.3, -2.0], fov: 42, roll: -3 },
      ], f); break;
    case 'sword_cu':
      c = camFromKeys([
        { f: 1206, pos: [0.45, 2.45, 1.55], look: [0, 3.9, -2.0], fov: 38, roll: -2 },
        { f: 1415, pos: [-0.3, 2.85, 1.15], look: [0, 4.05, -2.0], fov: 35, roll: 2.5 },
      ], f); break;
    case 'hair_cu':
      c = camFromKeys([
        { f: 1416, pos: [0.22, 5.45, 1.25], look: [0, 5.55, -2.0], fov: 34, roll: 1.5 },
        { f: 1600, pos: [-0.18, 5.55, 0.95], look: [0, 5.65, -2.0], fov: 31, roll: -2 },
      ], f); break;
    case 'panic':
      c = camFromKeys([
        { f: 1601, pos: [0.0, 2.3, 4.75], look: [0, 1.82, -1.0], fov: 46, roll: -3.0 },
        { f: 1740, pos: [-0.25, 2.25, 4.95], look: [0.0, 1.82, -0.9], fov: 45, roll: 1.8 },
      ], f, { kicks: [{ f: 1604, a: 0.045 }, { f: 1662, a: 0.03 }] }); break;
    case 'payoff':
    default:
      c = camFromKeys([
        { f: 1741, pos: [0.15, 2.35, 4.45], look: [0, 1.95, -1.8], fov: 44, roll: 0 },
        { f: 1860, pos: [0.0, 2.32, 3.55], look: [0, 2.15, -1.9], fov: 40, roll: 0 },
      ], f); break;
  }
  c.flash = flash;
  c.shadowAt = [0, 1.8, -1.6];
  return c;
};

export const dofAt = (f) => {
  const s = shotAt(f);
  if (s.id === 'wide_hall' || s.id === 'feast') return { focus: 6.5, cinf: 0.0 };
  if (s.id === 'smug_cu' || s.id === 'hook_mcu') return { focus: 3.6, cinf: 7.5 };
  if (s.id === 'hair_cu') return { focus: 2.1, cinf: 8.5 };
  if (s.id === 'sword_cu') return { focus: 3.1, cinf: 6.5 };
  return { focus: 4.8, cinf: 4.0 };
};

export const worldAt = (f) => {
  const s = shotAt(f);
  const showSword = ['hook_sword', 'look_up', 'sword_cu', 'hair_cu', 'panic', 'payoff'].includes(s.id) || (s.id === 'hook_mcu' && f > 120);
  const showFeast = ['feast', 'smug_cu', 'look_up', 'sword_cu', 'panic', 'payoff'].includes(s.id);
  const hairVib = s.id === 'hair_cu' ? 1.15 : (s.id === 'sword_cu' ? 0.45 : 0.15);
  const sway = s.id === 'hair_cu' ? 0.055 : (s.id === 'sword_cu' ? 0.04 : 0.025);
  return { swordVisible: showSword, swordY: 7.08, swordSway: sway, hairVib, feast: showFeast };
};

export const actorsAt = (f, T) => {
  const s = shotAt(f);
  const list = [];
  const dIdle = idle(f, 3), kIdle = idle(f, 11), s1Idle = idle(f, 19), s2Idle = idle(f, 27);
  const dBlink = blinkAt(f, 3), kBlink = blinkAt(f, 11);

  if (s.id === 'hook_mcu' || s.id === 'hook_sword') {
    const expr = s.id === 'hook_sword' && f > 215 ? 'nervous' : 'grin';
    list.push({
      key: `dh:${expr}:${q(dBlink)}:${q(dIdle.bob, 3)}:${q(dIdle.tilt, 1)}`,
      pos: [0, DAIS + 0.04, -1.72],
      draw: (p) => T.greekFront(p, 'damoclesCrown', { expr, blink: dBlink, seed: 3, L: 'hip', R: s.id === 'hook_sword' && f > 215 ? 'cheek' : 'wave', wv: f * 0.16, bob: dIdle.bob, tilt: dIdle.tilt, headTilt: dIdle.headTilt }),
    });
  } else if (s.id === 'wide_hall') {
    // King Dionysius on throne, bored/stern
    list.push({
      key: `kw:${q(kBlink)}:${q(kIdle.bob, 3)}`,
      pos: [0, DAIS + 0.04, -1.72],
      draw: (p) => T.greekFront(p, 'dionysius', { expr: 'stubborn', blink: kBlink, seed: 11, L: 'hip', R: 'cheek', bob: kIdle.bob, tilt: kIdle.tilt * 0.6 }),
    });
    // Damocles bowing & praising in front right
    list.push({
      key: `dw:${q(dBlink)}:${q(Math.sin(f * 0.25), 1)}`,
      pos: [0.92, 0, -0.15],
      draw: (p) => T.greekFront(p, 'damocles', { expr: 'grin', blink: dBlink, seed: 3, facing: -0.4, L: 'point', R: 'wave', wv: f * 0.25, bob: Math.abs(Math.sin(f * 0.18)) * 0.03, tilt: -6 + dIdle.tilt }),
    });
  } else if (s.id === 'offer_swap') {
    // King standing left gesturing to throne
    list.push({
      key: `ko:${q(kBlink)}:${q(kIdle.bob, 3)}`,
      pos: [-0.46, DAIS, -1.35],
      draw: (p) => T.greekFront(p, 'dionysius', { expr: 'smile', blink: kBlink, seed: 11, facing: 0.35, L: 'hip', R: 'point', bob: kIdle.bob, tilt: kIdle.tilt }),
    });
    // Damocles excited right
    const joy = f > 570 ? 'laugh' : 'grin';
    list.push({
      key: `do:${joy}:${q(dBlink)}:${q(Math.sin(f * 0.22), 1)}`,
      pos: [0.5, 0, -0.75],
      draw: (p) => T.greekFront(p, 'damocles', { expr: joy, blink: dBlink, seed: 3, facing: -0.35, L: 'up', R: 'up', bob: Math.abs(Math.sin(f * 0.24)) * 0.045, tilt: dIdle.tilt * 1.4 }),
    });
  } else if (s.id === 'feast') {
    // Damocles crowned on throne
    list.push({
      key: `df:${q(dBlink)}:${q(dIdle.bob, 3)}`,
      pos: [0, DAIS + 0.04, -1.72],
      draw: (p) => T.greekFront(p, 'damoclesCrown', { expr: 'relief', blink: dBlink, seed: 3, L: 'belly', R: 'wave', wv: f * 0.15, bob: dIdle.bob, tilt: dIdle.tilt }),
    });
    // Two servants waving palm fans!
    const wv = q(Math.sin(f * 0.22), 1);
    list.push({
      key: `s1:${wv}:${q(s1Idle.bob, 3)}`,
      pos: [-1.12, DAIS, -1.75], scale: 0.94,
      draw: (p) => T.greekFront(p, 'servantA', { expr: 'neutral', seed: 19, L: 'hang', R: 'wave', wv: f * 0.22, fanSide: 1, bob: s1Idle.bob }),
    });
    list.push({
      key: `s2:${wv}:${q(s2Idle.bob, 3)}`,
      pos: [1.12, DAIS, -1.75], scale: 0.94,
      draw: (p) => T.greekFront(p, 'servantB', { expr: 'neutral', seed: 27, L: 'wave', R: 'hang', wv: f * 0.22 + 1.2, fanSide: -1, bob: s2Idle.bob }),
    });
  } else if (s.id === 'smug_cu' || s.id === 'look_up') {
    const shocked = s.id === 'look_up' && f > 1105;
    const expr = shocked ? 'shock' : 'laugh';
    list.push({
      key: `dc:${expr}:${q(dBlink)}:${q(dIdle.bob, 3)}:${q(dIdle.headTilt, 1)}`,
      pos: [0, DAIS + 0.04, -1.72],
      draw: (p) => T.greekFront(p, 'damoclesCrown', { expr, blink: shocked ? 0 : dBlink, seed: 3, L: shocked ? 'cheek' : 'hip', R: shocked ? 'cheek' : 'belly', bob: shocked ? -0.02 : dIdle.bob, headTilt: shocked ? -8 : dIdle.headTilt }),
    });
  } else if (s.id === 'panic') {
    // Damocles leaping/running off throne waving arms in panic!
    const t = M.easeOut(ramp(f, 1601, 1665));
    const px = lerp(0.0, 0.56, t);
    const pz = lerp(-1.85, -0.3, t);
    const py = lerp(DAIS, 0, t) + Math.abs(Math.sin(t * Math.PI * 2)) * 0.22 * (1 - t * 0.5);
    list.push({
      key: `dp:${q(Math.sin(f * 0.45), 1)}`,
      pos: [px, py, pz],
      draw: (p) => T.greekFront(p, 'damocles', { expr: 'pained', seed: 3, L: 'up', R: 'up', bob: Math.sin(f * 0.6) * 0.03, tilt: Math.sin(f * 0.5) * 9 }),
    });
    // King Dionysius watching smugly on left
    list.push({
      key: `kp:${q(kBlink)}:${q(kIdle.bob, 3)}`,
      pos: [-0.58, 0, -0.55],
      draw: (p) => T.greekFront(p, 'dionysius', { expr: 'smile', blink: kBlink, seed: 11, facing: 0.35, L: 'cross', R: 'cross', bob: kIdle.bob }),
    });
  } else if (s.id === 'payoff') {
    // Damocles backing away refusing!
    list.push({
      key: `dfin:${q(dIdle.bob, 3)}`,
      pos: [0.68, 0, -0.35],
      draw: (p) => T.greekFront(p, 'damocles', { expr: 'nervous', seed: 3, facing: -0.35, L: 'wave', R: 'cheek', wv: f * 0.28, bob: dIdle.bob, tilt: 6 }),
    });
    // Dionysius calmly offering the crown with a sly smirk!
    list.push({
      key: `kfin:${q(kBlink)}:${q(kIdle.bob, 3)}`,
      pos: [-0.62, 0, -0.65],
      draw: (p) => T.greekFront(p, 'dionysius', { expr: 'grin', blink: kBlink, seed: 11, facing: 0.3, L: 'hip', R: 'point', crown: false, offerCrown: true, bob: kIdle.bob }),
    });
  }
  return list;
};

export const fxAt = (f, T) => {
  const s = shotAt(f);
  const fx = [];
  if (s.id === 'hook_sword' || s.id === 'sword_cu') {
    // glint sparkle near sword blade
    const t = (f % 45) / 45;
    if (t < 0.45) fx.push({
      key: `spk:${q(t, 1)}`,
      pos: [0.22, 3.6 + 0.1 * Math.sin(f * 0.1), -1.85],
      scale: 0.26, noBlob: true,
      draw: (p) => T.fxSparkle(p, t),
    });
  }
  if (s.id === 'panic' || (s.id === 'payoff' && f < 1820)) {
    // cartoon sweat drop beside Damocles
    const px = s.id === 'panic' ? 0.98 : 0.95;
    const py = 1.68 - ((f % 24) / 24) * 0.35;
    fx.push({
      key: 'sw',
      pos: [px, py, -0.25],
      scale: 0.14, noBlob: true,
      draw: (p) => T.fxSweat(p, 0),
    });
  }
  if (s.id === 'smug_cu') {
    const t = (f % 40) / 40;
    fx.push({
      key: `spk2:${q(t, 1)}`,
      pos: [-0.36, 2.38, -1.85],
      scale: 0.22, noBlob: true,
      draw: (p) => T.fxSparkle(p, t),
    });
  }
  return fx;
};
