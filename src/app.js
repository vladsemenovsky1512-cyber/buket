import * as T from 'three';

/* ---------- Telegram: свой мини-мост, без внешних скриптов ---------- */
const tg = (type, data = {}) => {
  try {
    if (window.TelegramWebviewProxy) window.TelegramWebviewProxy.postEvent(type, JSON.stringify(data));
    else if (window.external && 'notify' in window.external) window.external.notify(JSON.stringify({ eventType: type, eventData: data }));
    else if (window.parent !== window && /tgWebApp/.test(location.hash)) window.parent.postMessage(JSON.stringify({ eventType: type, eventData: data }), 'https://web.telegram.org');
  } catch (e) {}
};
const haptic = s => tg('web_app_trigger_haptic_feedback', { type: 'impact', impact_style: s });
tg('web_app_ready'); tg('web_app_expand');
tg('web_app_setup_swipe_behavior', { allow_vertical_swipe: false });
tg('web_app_set_header_color', { color: '#000000' });
tg('web_app_set_background_color', { color: '#000000' });

/* Подпись: ?t=Текст в адресе */
const custom = new URLSearchParams(location.search).get('t');
if (custom) document.getElementById('note').textContent = custom.slice(0, 80);

/* ---------- утилиты ---------- */
let seed = 7;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const R = (a, b) => a + (b - a) * rnd(), mix = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const canvas = document.getElementById('c');
const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1.12;
gl.shadowMap.enabled = true; gl.shadowMap.autoUpdate = false; gl.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 1, 40);
const B = new T.Group(); scene.add(B);

scene.add(new T.HemisphereLight(0xfff0f2, 0x8a6a58, 1.7));
const key = new T.DirectionalLight(0xfff1e2, 3.1); key.position.set(-3.2, 6.5, 4.6); scene.add(key);
key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.radius = 4; key.shadow.normalBias = .02; key.shadow.bias = -.0006;
Object.assign(key.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -3.4, near: 2, far: 14 });
const rim = new T.DirectionalLight(0xffd0c8, 1.3); rim.position.set(4, 2, -3); scene.add(rim);

/* ---------- роза: одна топология, две позы (бутон и раскрытая) ---------- */
const NU = 8, NV = 7;
function roseGeo(s, N = 27) {
  seed = s;
  const P = [], Q = [], C = [], I = [];
  for (let k = 0; k < N; k++) {
    const t = k / (N - 1), th = k * 2.39996 + R(-.25, .25), jl = R(-.03, .03) + R(-.06, .06) * t, jo = R(-.14, .14), ph = R(0, 6.28), base = P.length / 3;
    const pose = open => {
      const L = mix(mix(.62, .74, t), mix(.5, .98, Math.pow(t, .8)), open) * (1 + jl);
      const lean = mix(mix(.02, .16, t), mix(.05, 1.22, Math.pow(t, 1.25)) + jo * t, open);
      const bulge = mix(.75, mix(.55, .95, t), open);
      const curl = mix(.1, mix(.15, 1.15, t), open);
      const r0 = mix(.015, mix(.11, .2, open), t), h0 = mix(0, -.16, t);
      const prof = []; let r = r0, h = h0; const M = 28;
      for (let j = 0; j <= M; j++) { prof.push([r, h]); const v = (j + .5) / M, a = lean + bulge * (1 - 2.1 * v) + curl * sm(.68, 1, v) * 1.6; r = Math.max(.012, r + Math.sin(a) * L / M); h += Math.cos(a) * L / M; }
      const out = [];
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
        const u = i / NU * 2 - 1, v0 = j / NV, v = v0 * (1 - mix(.07, .2, t) * Math.pow(Math.abs(u), 2.6)) , f = v * M, a = Math.floor(Math.min(f, M - 1)), m = f - a;
        let rr = mix(prof[a][0], prof[a + 1][0], m), hh = mix(prof[a][1], prof[a + 1][1], m);
        const w = L * mix(.66, .6, t) * mix(.35, 1, sm(0, .6, v0)) * mix(1, .8, sm(.7, 1, v0));
        const Rc = rr * mix(1.05, 1.3, t * open) + .05, an = u * w / Rc;
        rr += u * .075 * (1 - t * .6) + .05 * open * t * u * u * v0 * v0 * v0;
        hh += Math.sin(u * 2.5 + ph) * .016 * v0 * v0 * (.4 + open * t) + .03 * v0 * Math.exp(-u * u * 14) * t;
        const x = rr - Rc * (1 - Math.cos(an)), y = Rc * Math.sin(an);
        out.push(x * Math.cos(th) - y * Math.sin(th), hh, x * Math.sin(th) + y * Math.cos(th));
      }
      return out;
    };
    P.push(...pose(1)); Q.push(...pose(0));
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const v = j / NV, u = i / NU * 2 - 1;
      // близость к серединке, высота и ширина на лепестке: по ним шейдер красит кайму
      C.push(1 - t, v, u);
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = base + j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; I.push(a, c, b, b, c, d); }
  }
  const g = new T.BufferGeometry(); g.setIndex(I);
  g.setAttribute('position', new T.Float32BufferAttribute(Q, 3)); g.computeVertexNormals();
  g.setAttribute('aCP', g.attributes.position); g.setAttribute('aCN', g.attributes.normal); g.deleteAttribute('normal');
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  g.setAttribute('aC', new T.Float32BufferAttribute(C, 3));
  return g;
}

const uT = { value: 0 };
const BLOOM = `attribute vec3 aCP;attribute vec3 aCN;attribute vec4 aI;uniform float uT;
float bl(){float x=clamp((uT-aI.x)/2.6,0.,1.);return aI.y*(1.-pow(1.-x,3.));}
float gr(){float x=clamp((uT-aI.x+.7)/1.1,0.,1.);float y=1.-x;return max(.001,1.-y*y*y*(1.+0.));}
`;
const bloomPos = `float b_=bl();vec3 transformed=mix(aCP,position,b_)*gr();`;
const petalMat = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .62 });
petalMat.onBeforeCompile = s => {
  s.uniforms.uT = uT;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + BLOOM + 'attribute vec3 aC;varying vec3 vC;varying vec3 vTint;attribute vec3 aTint;')
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(mix(aCN,normal,bl()));')
    .replace('#include <begin_vertex>', bloomPos + 'vC=aC;vTint=aTint;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;varying vec3 vTint;')
    .replace('#include <color_fragment>', `
      float au=abs(vC.z), wob=.03*sin(vC.z*9.+vTint.x*40.)+.02*sin(vC.z*23.);
      float edge=max(smoothstep(.76,1.02,vC.y+wob),smoothstep(.8,1.04,au+wob)*smoothstep(.35,.85,vC.y));
      vec3 cream=mix(vec3(1.,.80,.46),vec3(1.,.89,.68),smoothstep(.2,.8,vC.y));
      vec3 pink=vTint;
      float amt=edge*.85+pow(vC.x,3.)*.6; // к серединке розовее
      vec3 pc=mix(cream,pink,clamp(amt,0.,1.));
      float ao=smoothstep(.05,.8,vC.y);
      pc*=mix(vec3(.80,.52,.34),vec3(1.),ao);
      diffuseColor.rgb=pc;`)
    // свет, проходящий сквозь лепесток
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.15,.10,.08)*smoothstep(.05,.8,vC.y);');
};
const depthMat = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
depthMat.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + BLOOM).replace('#include <begin_vertex>', bloomPos); };

/* ---------- раскладка 101 розы по куполу ---------- */
const RX = 1.52, RY = 1.22, COUNT = 101, UP = new T.Vector3(0, 1, 0);
const dome = (pol, az, k = 1) => {
  const p = new T.Vector3(Math.sin(pol) * Math.cos(az) * RX, Math.cos(pol) * RY, Math.sin(pol) * Math.sin(az) * RX);
  const n = new T.Vector3(p.x / RX / RX, p.y / RY / RY, p.z / RX / RX).normalize();
  return { p: p.multiplyScalar(k), n };
};
const tints = ['#f2628f', '#ee4f82', '#f57ba0', '#e8447a', '#f78fae', '#f06a92'].map(c => new T.Color(c));
const spots = [];
seed = 21;
for (let i = 0; i < COUNT; i++) {
  const c = 1 - (i + .5) / COUNT * 1.2, pol = Math.acos(c) + R(-.04, .04), az = i * 2.39996 + R(-.05, .05), d = dome(pol, az, R(.93, 1.03));
  d.n.add(new T.Vector3(R(-.2, .2), R(-.1, .2), R(-.2, .2))).normalize();
  spots.push({ ...d, s: R(.32, .4), open: rnd() < .2 ? R(.35, .5) : R(.58, .84), delay: .5 + pol * .75 + R(0, .7) });
}
const mtx = (p, n, s, tw) => new T.Matrix4().compose(p, new T.Quaternion().setFromUnitVectors(UP, n).multiply(new T.Quaternion().setFromAxisAngle(UP, tw)), typeof s === 'number' ? new T.Vector3(s, s, s) : s);
const roseMeshes = [];
function addRoses(list, geo, cast = true) {
  const m = new T.InstancedMesh(geo, petalMat, list.length), a = new Float32Array(list.length * 4), c = new Float32Array(list.length * 3);
  list.forEach((s, i) => {
    m.setMatrixAt(i, mtx(s.p.clone().addScaledVector(s.n, -.3 * s.s), s.n, s.s, R(0, 6.28)));
    a.set([s.delay, s.open, 0, 0], i * 4);
    const t = tints[Math.floor(rnd() * tints.length)].clone().offsetHSL(R(-.008, .008), 0, R(-.02, .02)); c.set([t.r, t.g, t.b], i * 3);
  });
  geo.setAttribute('aI', new T.InstancedBufferAttribute(a, 4)); geo.setAttribute('aTint', new T.InstancedBufferAttribute(c, 3));
  m.customDepthMaterial = depthMat; m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; B.add(m); roseMeshes.push(m);
}
[11, 42, 93].forEach((s, k) => addRoses(spots.filter((_, i) => i % 3 === k), roseGeo(s)));

/* ---------- бутоны на тонких веточках ---------- */
const green = new T.MeshStandardMaterial({ color: 0x5d8a4c, roughness: .6, side: T.DoubleSide, vertexColors: true });
const buds = []; seed = 77;
for (let i = 0; i < 26; i++) { const pol = Math.acos(1 - (i + .5) / 26 * .84), d = dome(pol, i * 2.39996 + 1.1, R(1.17, 1.27)); d.n.add(new T.Vector3(R(-.3, .3), R(0, .35), R(-.3, .3))).normalize(); buds.push({ ...d, s: R(.19, .235), open: R(.02, .28), delay: 1.4 + pol * .7 + R(0, .8) }); }
addRoses(buds, roseGeo(5, 16));
function merge(list) { const P = [], C = [], I = []; for (const g of list) { const b = P.length / 3; P.push(...g.p); C.push(...g.c); I.push(...g.i.map(x => x + b)); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
function grid(nu, nv, f, col) { const p = [], c = [], i = []; for (let a = 0; a <= nv; a++) for (let b = 0; b <= nu; b++) { p.push(...f(b / nu, a / nv)); c.push(...col(b / nu, a / nv)); } for (let a = 0; a < nv; a++) for (let b = 0; b < nu; b++) { const k = a * (nu + 1) + b; i.push(k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2); } return { p, c, i }; }
const sepal = merge([...Array(5).keys()].map(k => grid(4, 6, (u, v) => { const x = (u * 2 - 1) * .17 * Math.sin(Math.PI * Math.min(1, .25 + v * .75)), r = .1 + .27 * Math.sin(Math.min(v * 1.7, 1.57)) + .16 * v * v, a = k * 1.2566; return [r * Math.cos(a) - x * Math.sin(a), -.2 + v * .72, r * Math.sin(a) + x * Math.cos(a)]; }, (u, v) => [mix(.7, 1.15, v), mix(.75, 1.1, v), .8]))
  .concat(grid(6, 3, (u, v) => { const a = u * 6.283, r = [.05, .05, .13, .11][Math.round(v * 3)]; return [r * Math.cos(a), [-2.4, -.32, -.24, -.1][Math.round(v * 3)], r * Math.sin(a)]; }, () => [.8, .9, .7])));
const grown = []; // зелень растёт на CPU только во время появления
function addGreen(geo, mat, items) { const m = new T.InstancedMesh(geo, mat, items.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; B.add(m); grown.push({ m, items }); }
addGreen(sepal, green, buds.map(b => ({ p: b.p.clone().addScaledVector(b.n, -.3 * b.s), n: b.n, s: b.s, tw: 0, delay: b.delay - .7 })));

/* ---------- листья ---------- */
const core = new T.Mesh(new T.SphereGeometry(1, 40, 24), new T.MeshStandardMaterial({ color: 0x2c4a2a, roughness: .9 })); core.scale.set(RX * .84, RY * .82, RX * .84); core.receiveShadow = true; B.add(core);
const leafGeo = merge([grid(8, 14, (u, v) => { const x = u * 2 - 1, w = .3 * Math.pow(Math.sin(Math.PI * Math.pow(v * .97 + .015, .8)), .85) * (1 + .07 * Math.sin(v * 75) * Math.abs(x)); return [x * w, v, .16 * Math.abs(x) * w * 3 - .3 * v * v + .012 * Math.sin(v * 40 + Math.abs(x) * 5) * Math.abs(x)]; }, (u, v) => { const x = Math.abs(u * 2 - 1), m = x < .15 ? 1.35 : 1 - .16 * Math.max(0, Math.sin(v * 40 - x * 8)); return [m * .95, m, m * .85]; })]);
const leafMat = new T.MeshStandardMaterial({ color: 0x4c8248, roughness: .5, side: T.DoubleSide, vertexColors: true, emissive: 0x16301a, emissiveIntensity: .7 });
seed = 55; const leaves = [];
for (let i = 0; i < 34; i++) { const az = i / 34 * 6.283 + R(-.06, .06), d = dome(R(1.6, 1.78), az, .9), n = new T.Vector3(Math.cos(az), R(.3, .9), Math.sin(az)).normalize(); leaves.push({ p: d.p, n, s: R(.56, .74), tw: R(-.6, .6), delay: R(0, .8), face: az }); }
for (let i = 0; i < 34; i++) { const pol = Math.acos(1 - (i + .5) / 34 * 1.05), az = i * 2.39996 + 2.2, d = dome(pol, az, .9); d.n.add(new T.Vector3(R(-.8, .8), R(-.1, .6), R(-.8, .8))).normalize(); leaves.push({ p: d.p, n: d.n, s: R(.4, .52), tw: R(0, 6.28), delay: R(.3, 1.6) }); }
// нижний воротник из листьев закрывает низ купола
for (let i = 0; i < 40; i++) { const az = i / 40 * 6.283 + R(-.08, .08), rr = R(.75, 1.25); leaves.push({ p: new T.Vector3(Math.cos(az) * rr, R(-.42, -.2), Math.sin(az) * rr), n: new T.Vector3(Math.cos(az), R(-.75, .15), Math.sin(az)).normalize(), s: R(.5, .7), tw: R(-.5, .5), delay: R(0, .8), face: az }); }
addGreen(leafGeo, leafMat, leaves);
const grow = t => { for (const { m, items } of grown) { items.forEach((l, i) => { const x = Math.min(1, Math.max(0, (t - l.delay) / 1.2)), k = Math.max(.001, 1 - (1 - x) ** 3); if (!l.q) { l.q = new T.Quaternion().setFromUnitVectors(UP, l.n); if (l.face !== undefined) { const z = new T.Vector3(0, 0, 1).applyQuaternion(l.q), want = new T.Vector3(0, 1, 0).addScaledVector(l.n, -l.n.y).normalize(); l.q.premultiply(new T.Quaternion().setFromUnitVectors(z, want)); } l.q.multiply(new T.Quaternion().setFromAxisAngle(UP, l.tw)); } m.setMatrixAt(i, new T.Matrix4().compose(l.p, l.q, new T.Vector3().setScalar(l.s * k))); }); m.instanceMatrix.needsUpdate = true; } };

/* ---------- стебли, перевязанные красной лентой ---------- */
const TIE = -2;
seed = 31;
const stemParts = [];
for (let i = 0; i < 64; i++) {
  const az = i * 2.39996, q = Math.sqrt((i + .5) / 64), tw = 1.1, at = (rad, a, y) => new T.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad);
  const len = R(-3.28, -3.12), c = new T.CatmullRomCurve3([at(1.2 * q, az, -.05 - .25 * q), at(.72 * q, az + .25, -.95), at(.225 * q, az + tw * .6, TIE), at(.42 * q, az + tw, -2.65), at(.66 * q, az + tw * 1.2, len)]);
  const g = new T.TubeGeometry(c, 18, R(.026, .036), 6), n = g.attributes.position.count, k = R(.8, 1.15), y = g.attributes.position;
  stemParts.push({ p: [...y.array], c: [...Array(n).keys()].flatMap(j => { const e = k * mix(1, .62, sm(-1.3, -.2, y.getY(j))); return [e, e, e]; }), i: [...g.index.array] });
  const cap = new T.CircleGeometry(.034, 6); cap.rotateX(Math.PI / 2); const e = c.getPoint(1); cap.translate(e.x, e.y, e.z);
  stemParts.push({ p: [...cap.attributes.position.array], c: Array(cap.attributes.position.count * 3).fill(1.7), i: [...cap.index.array] });
}
const stems = new T.Mesh(merge(stemParts), new T.MeshStandardMaterial({ color: 0x64904a, roughness: .55, side: T.DoubleSide, vertexColors: true })); stems.castShadow = stems.receiveShadow = true; B.add(stems);
const satin = new T.MeshPhysicalMaterial({ color: '#d00d1e', emissive: '#4a0008', emissiveIntensity: .6, roughness: .34, sheen: .6, sheenRoughness: .35, sheenColor: new T.Color('#ff6a5e'), side: T.DoubleSide });
const strip = (f, w, n = 60) => { const P = [], I = [], c = new T.CatmullRomCurve3(f.map(p => new T.Vector3(...p))); for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPoint(t), d = c.getTangent(t), s = new T.Vector3().crossVectors(d, new T.Vector3(0, 0, 1)); if (s.length() < .35) s.set(0, 1, 0); s.normalize(); const wd = w(t); for (let k = 0; k < 5; k++) { const q = k / 4 - .5; P.push(p.x + s.x * q * wd, p.y + s.y * q * wd, p.z + .05 * Math.cos(q * 5) * wd * 3 * .5); } if (i < n) for (let k = 0; k < 4; k++) { const a = i * 5 + k; I.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new T.Mesh(g, satin); m.castShadow = m.receiveShadow = true; return m; };
const band = new T.Mesh(new T.CylinderGeometry(.262, .262, .2, 48, 4, true), satin); band.position.y = TIE; band.castShadow = true; B.add(band);
const bow = new T.Group(); bow.position.set(0, TIE, .28); bow.scale.setScalar(1.12); B.add(bow);
// петля банта: объёмная лента, идущая наружу и обратно
const loop = sx => { const g = merge([grid(48, 8, (u, v) => { const a = u * Math.PI * 2, q = v - .5, len = .78, x = len * (1 - Math.cos(a)) / 2, d = Math.sin(a) * .15 * (.4 + x), wd = mix(.1, .4, sm(0, .5, x)); return [sx * x, q * wd + x * .22 + .02 * Math.sin(v * 12) * (1 - x), d + .12 - x * .1]; }, () => [1, 1, 1])]); const m = new T.Mesh(g, satin); m.castShadow = m.receiveShadow = true; return m; };
bow.add(loop(1), loop(-1));
const knot = new T.Mesh(new T.SphereGeometry(.12, 24, 16), satin); knot.scale.set(.85, 1, .75); knot.position.z = .12; knot.castShadow = true; bow.add(knot);
bow.add(strip([[.02, 0, .1], [.16, -.35, .24], [.2, -.75, .3], [.36, -1.15, .3]], t => mix(.1, .2, sm(0, .3, t))), strip([[-.02, 0, .1], [-.2, -.3, .22], [-.24, -.66, .32], [-.44, -1, .28]], t => mix(.1, .2, sm(0, .3, t))));

/* ---------- летящие лепестки ---------- */
const flyGeo = merge([grid(6, 6, (u, v) => { const x = u * 2 - 1, w = .5 * Math.sqrt(Math.max(0, 1 - Math.pow(1 - v, 3))) * (1 - .25 * v ** 4); return [x * w, (v - .5) * (1 - .12 * x * x), .28 * (x * x * .6 + (v - .5) ** 2 * 1.4)]; }, (u, v) => { const e = Math.max(sm(.5, 1, v), sm(.6, 1, Math.abs(u * 2 - 1)) * v); return [1, mix(.82, .2, e), mix(.55, .32, e)]; })]);
const FLY = 90, AMB = 16, fly = new T.InstancedMesh(flyGeo, new T.MeshStandardMaterial({ color: '#ffffff', roughness: .6, side: T.DoubleSide, vertexColors: true, emissive: '#3a1a14', emissiveIntensity: .5 }), FLY); fly.frustumCulled = false; scene.add(fly);
const fl = [...Array(FLY)].map((_, i) => ({ amb: i < AMB, p: new T.Vector3(Math.random() * 5 - 2.5, Math.random() * 8 - 4, Math.random() * 3 - .5), v: new T.Vector3(), r: new T.Euler(Math.random() * 6, Math.random() * 6, 0), w: Math.random() * 2 - 1, s: .1 + Math.random() * .07, life: i < AMB ? 1 : 0 }));
let next = AMB;
function burst(p, n, q = 9) { for (let i = 0; i < q; i++) { const f = fl[next]; next = next + 1 < FLY ? next + 1 : AMB; f.p.copy(p); f.v.copy(n).multiplyScalar(1 + Math.random() * 1.3).add(new T.Vector3(Math.random() - .5, .7 + Math.random(), Math.random() - .5).multiplyScalar(1.5)); f.life = 3.5; f.w = Math.random() * 4 - 2; } }

/* ---------- управление ---------- */
let ry = -.35, vy = 0, tilt = 0, down = null, moved = 0, last = 0, touched = 0, popAt = -9;
const ray = new T.Raycaster(), hitBall = new T.Mesh(new T.SphereGeometry(1, 24, 16)); hitBall.scale.set(RX * 1.15, RY * 1.2, RX * 1.15); hitBall.updateMatrixWorld();
canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; moved = 0; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} });
canvas.addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; down = { x: e.clientX, y: e.clientY }; moved += Math.abs(dx) + Math.abs(dy); vy = dx * .0075; ry += vy; tilt = Math.max(-.25, Math.min(.5, tilt + dy * .004)); touched = clock; if (moved > 12) hideHint(); });
const up = e => { if (down && moved < 9 && e.type === 'pointerup') tap(e); down = null; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
const hint = document.getElementById('hint'), hideHint = () => hint.classList.add('off');
function tap(e) { ray.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); const h = ray.intersectObject(hitBall)[0]; if (!h) return; burst(h.point, h.point.clone().normalize()); popAt = clock; haptic('light'); hideHint(); }

let dpr = Math.min(devicePixelRatio || 1, 2), frames = 0, slow = .016;
function fit() {
  const w = innerWidth, h = innerHeight; gl.setPixelRatio(dpr); gl.setSize(w, h, false);
  cam.aspect = w / h; const half = Math.tan(cam.fov * Math.PI / 360), needW = 1.86 / (half * cam.aspect), needH = 2.5 / half;
  cam.userData.d = Math.max(needW, needH) + .9; cam.updateProjectionMatrix();
}
addEventListener('resize', fit); fit();

let clock = 0, buzz = 0;
function frame(dt) {
  clock += dt; uT.value = calm ? 99 : clock;
  if (clock < 5 || calm && clock < 6) grow(calm ? 99 : clock);
  if (!down) { ry += vy; vy *= Math.pow(.94, dt * 60); if (!calm && clock - touched > 1.2) ry += dt * .13; tilt += (0 - tilt) * dt * .4; }
  const pop = Math.exp(-(clock - popAt) * 5) * Math.sin((clock - popAt) * 16) * .025;
  B.rotation.set(0, ry, calm ? 0 : Math.sin(clock * .8) * .008); B.scale.setScalar(1 + pop);
  const el = .5 + tilt, d = cam.userData.d; cam.position.set(0, Math.sin(el) * d - .85, Math.cos(el) * d); cam.lookAt(0, -.85, 0);
  if (!calm && buzz < 3 && clock > .8 + buzz * .9) { buzz++; haptic('soft'); }
  const q = new T.Matrix4(), qq = new T.Quaternion(), sv = new T.Vector3();
  fl.forEach((f, i) => {
    if (f.amb) { f.p.y -= dt * (.32 + f.s * 1.5); f.p.x += Math.sin(clock * .9 + i) * dt * .22; if (f.p.y < -4.4) { f.p.y = 4; f.p.x = Math.random() * 5 - 2.5; } }
    else if (f.life > 0) { f.life -= dt; f.v.y -= dt * 2.1; f.v.multiplyScalar(Math.pow(.25, dt)); f.p.addScaledVector(f.v, dt); }
    f.r.x += dt * (.8 + f.w); f.r.y += dt * f.w; const s = f.amb ? f.s * (calm ? 0 : sm(1.5, 4, clock)) : f.life > 0 ? f.s * Math.min(1, f.life) * 1.25 : 0;
    fly.setMatrixAt(i, q.compose(f.p, qq.setFromEuler(f.r), sv.setScalar(Math.max(s, .0001))));
  }); fly.instanceMatrix.needsUpdate = true;
  // тени обновляем через кадр-другой, а на слабом телефоне снижаем чёткость
  gl.shadowMap.needsUpdate = clock < 6 || down || frames % 3 === 0; frames++;
  slow = slow * .95 + dt * .05;
  if (frames > 60 && slow > .03 && dpr > 1) { dpr = Math.max(1, dpr - .5); frames = 0; slow = .016; fit(); }
  gl.render(scene, cam);
}
const loopRun = t => { if (!window.__stop) { requestAnimationFrame(loopRun); frame(Math.min(.05, (t - last) / 1000 || 0)); } last = t; };
window.__step = dt => frame(dt); window.__burst = burst; window.__tap = tap; window.__spin = a => { ry = a; };
frame(0); // прогреваем шейдеры, пока виден первый экран
// «Кисті» со страницы самого Nikow, официальный виджет SoundCloud. Загружается только после открытия букета
const SONG = 'https://soundcloud.com/nikow-music/kisti', SONG_START = 0; // начало в секундах
const playMusic = () => {
  const f = document.createElement('iframe');
  f.title = 'Музыка: Nikow, Кисті'; f.allow = 'autoplay; encrypted-media';
  f.src = 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(SONG) + '&auto_play=true&inverse=true&color=%23d00d1e&show_user=true&hide_related=true&show_comments=false&show_teaser=false';
  document.getElementById('music').append(f);
  const api = document.createElement('script'); api.src = 'https://w.soundcloud.com/player/api.js';
  api.onload = () => {
    const w = SC.Widget(f), E = SC.Widget.Events; let started = false;
    w.bind(E.READY, () => w.play());
    w.bind(E.PLAY, () => { if (!started && SONG_START) w.seekTo(SONG_START * 1000); started = true; });
    w.bind(E.FINISH, () => { w.seekTo(SONG_START * 1000); w.play(); });
    // если телефон не дал включить звук сразу, пробуем при первом касании
    addEventListener('pointerup', () => { if (!started) w.play(); });
  };
  document.head.append(api);
};
const openGift = () => {
  if (document.body.classList.contains('on')) return;
  document.body.classList.add('on'); haptic('medium'); playMusic();
  requestAnimationFrame(t => { last = t; loopRun(t); });
};
document.getElementById('open').addEventListener('click', openGift);
// пришли по кнопке «Открыть» из сообщения: второй раз нажимать не нужно
if (window.startParam === 'go') setTimeout(openGift, 350);
