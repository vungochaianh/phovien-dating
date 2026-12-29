import * as T from '/vendor/three.js';
import { MapControls } from '/vendor/MapControls.js';
import { LOOK, buildCampus } from './campus.js';

const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const inPoly = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const col = h => new T.Color(h);

// giờ, đỉnh trời, chân trời, nắng, độ nắng, độ sáng nền, đêm, hướng nắng (độ), độ cao nắng
const SKY = [
  [0, '#081a29', '#1b3d4a', '#9fc4e8', .62, .58, 1, 200, 50],
  [4.8, '#0c2434', '#27505a', '#9fc4e8', .6, .58, 1, 220, 40],
  [6.2, '#5e9fb8', '#ffc9a0', '#ffd0a0', 1.9, 1.1, .15, 85, 16],
  [9, '#58b3dc', '#cdeef0', '#fff3d8', 2.1, 1.05, 0, 120, 45],
  [14.5, '#5ab4dc', '#dcf2ea', '#fff3d8', 2.1, 1.05, 0, 225, 50],
  [16.8, '#7fb0cc', '#ffd3bd', '#ffd3a4', 2.5, 1.3, 0, 262, 24],
  [18, '#7c7fa8', '#ffa79a', '#ffb08c', 2.9, 1.55, .6, 262, 15],
  [19, '#103244', '#6b6a6d', '#a8b8d8', .7, .75, 1, 200, 40],
  [24, '#081a29', '#1b3d4a', '#9fc4e8', .62, .58, 1, 200, 50],
];

export function createMap(canvas, labels, data, graph, { still = false, onSpot = () => {} } = {}) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const small = matchMedia('(max-width:760px)').matches;
  R.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
  const scene = new T.Scene(); scene.fog = new T.Fog('#fff', 620, 1500);
  const cam = new T.PerspectiveCamera(38, 1, 4, 5000);
  const ctl = new MapControls(cam, canvas);
  Object.assign(ctl, { enableDamping: true, dampingFactor: .07, minDistance: 70, maxDistance: 980, maxPolarAngle: 1.36, minPolarAngle: .15, zoomToCursor: false });
  const U = { night: { value: 0 }, time: { value: 0 } };
  const rand = rng(7);

  // ---- gộp hình phẳng ----
  const flat = () => ({ p: [], c: [] });
  const tri = (g, a, b, c, y, k) => { // luôn hướng lên trên
    if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) [b, c] = [c, b];
    for (const q of [a, b, c]) { g.p.push(q[0], y, q[1]); g.c.push(k.r, k.g, k.b); }
  };
  const poly = (g, r, y, k) => { for (const [a, b, c] of T.ShapeUtils.triangulateShape(r.map(p => new T.Vector2(p[0], p[1])), [])) tri(g, r[a], r[b], r[c], y, k); };
  const ribbon = (g, r, w, y, k) => {
    const h = w / 2;
    for (let i = 1; i < r.length; i++) {
      const [a, b] = [r[i - 1], r[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L * h, nz = (b[0] - a[0]) / L * h;
      tri(g, [a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], y, k); tri(g, [a[0] + nx, a[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz], y, k);
    }
    for (const q of r) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, b = a + Math.PI / 4; tri(g, q, [q[0] + Math.cos(a) * h, q[1] + Math.sin(a) * h], [q[0] + Math.cos(b) * h, q[1] + Math.sin(b) * h], y, k); }
  };
  const mesh = (g, mat) => {
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(g.p, 3)); b.setAttribute('color', new T.Float32BufferAttribute(g.c, 3));
    if (g.n) b.setAttribute('normal', new T.Float32BufferAttribute(g.n, 3)); else { const n = new Float32Array(g.p.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; b.setAttribute('normal', new T.BufferAttribute(n, 3)); }
    if (g.w) b.setAttribute('aW', new T.Float32BufferAttribute(g.w, 4));
    const m = new T.Mesh(b, mat); m.receiveShadow = true; scene.add(m); return m;
  };

  // ---- nền, trường, cỏ, nước, đường ----
  const base = new T.Mesh(new T.CircleGeometry(2600, 48).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: '#7fa777' })); base.position.y = -.3; base.receiveShadow = true; scene.add(base);
  const land = flat(), roads = flat(), water = flat();
  data.green.forEach(r => poly(land, r, .02, col('#6c9f63')));
  data.campus.forEach(c => poly(land, c.r, .06, col(c.n === 'humg' ? '#c5c0b4' : '#cfc3ae')));
  data.water.forEach(r => poly(water, r, .1, col('#4a8a7f')));
  for (const r of data.roads) if (r.water) ribbon(water, r.r, r.w, .1, col('#4a8a7f'));
  for (const r of data.roads) if (!r.water && r.w >= 5) ribbon(roads, r.r, r.w + 2.4, .16, col('#cfc4ac'));
  for (const r of data.roads) if (!r.water) ribbon(roads, r.r, r.w, r.w > 7 ? .34 : r.w > 4 ? .28 : .22, col(r.n === 'Đường Lê Văn Hiến' ? '#8b7f78' : r.w > 4 ? '#77787a' : '#a8a294'));
  mesh(land, new T.MeshLambertMaterial({ vertexColors: true }));
  mesh(roads, new T.MeshLambertMaterial({ vertexColors: true }));
  const wm = new T.MeshLambertMaterial({ vertexColors: true });
  wm.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: U.time, uNight: U.night });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;uniform float uTime,uNight;')
      .replace('#include <emissivemap_fragment>', `float w=sin(vP.y*.21+uTime*.9+sin(vP.x*.33+uTime*.5)*1.6)*sin(vP.x*.27-uTime*.6+vP.y*.09);
        totalEmissiveRadiance+=mix(vec3(.75,.82,.7),vec3(.95,.62,.3),uNight)*smoothstep(.1,1.,w)*mix(.07,.035,uNight);`);
  };
  mesh(water, wm);

  // ---- nhà: cửa sổ vẽ bằng shader, sáng đèn khi trời tối ----
  const B = { p: [], n: [], c: [], w: [] }, kc = c => typeof c === 'string' ? col(c) : c;
  const ccw = r => r.reduce((a, p, k) => { const q = r[(k + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) < 0 ? [...r].reverse() : r;
  const walls = (r, y0, h, color, style, seed) => {
    const k = kc(color); let u = 0; r = ccw(r);
    r.forEach((p, j) => {
      const q = r[(j + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < .05) return;
      const nx = (q[1] - p[1]) / L, nz = -(q[0] - p[0]) / L, n = Math.max(1, Math.round(L / 3.2)), U1 = L < 1.8 ? 0 : n * 3.2; // chia đều ô cửa theo chiều dài tường
      for (const [v, y, e] of [[p, 0, 0], [p, h, 0], [q, h, U1], [p, 0, 0], [q, h, U1], [q, 0, U1]]) { B.p.push(v[0], y0 + y, v[1]); B.n.push(nx, 0, nz); B.c.push(k.r, k.g, k.b); B.w.push(u + e, y, seed, style); }
      u += n * 3.2;
    });
  };
  const cap = (r, y, color) => { const g = flat(); poly(g, r, y, kc(color)); B.p.push(...g.p); B.c.push(...g.c); for (let j = 0; j < g.p.length / 3; j++) { B.n.push(0, 1, 0); B.w.push(0, 0, -1, 0); } };
  const solid = (r, y0, h, wall, roof, style = 0, seed = 1) => { walls(r, y0, h, wall, style, seed); cap(r, y0 + h, roof); };
  const slab = (r, y, t, color) => { walls(r, y, t, color, 0, -1); cap(r, y + t, color); };
  const CUBE = new T.BoxGeometry(1, 1, 1).toNonIndexed(), bv = new T.Vector3(), be = new T.Euler(), bq = new T.Quaternion();
  const box = (x, y, z, sx, sy, sz, color, ry = 0, rz = 0) => { const k = kc(color), P = CUBE.attributes.position, N = CUBE.attributes.normal; bq.setFromEuler(be.set(0, ry, rz)); for (let i = 0; i < 36; i++) { bv.fromBufferAttribute(P, i).multiply(new T.Vector3(sx, sy, sz)).applyQuaternion(bq); B.p.push(bv.x + x, bv.y + y, bv.z + z); bv.fromBufferAttribute(N, i).applyQuaternion(bq); B.n.push(bv.x, bv.y, bv.z); B.c.push(k.r, k.g, k.b); B.w.push(0, 0, -1, 0); } };

  // Nhà phố Hà Nội: tường kem, vàng, xanh nhạt; mái bê tông xám xen tôn đỏ, tôn xanh; nhiều nhà có tum và bồn nước
  const WALL = ['#f3e6cc', '#efe9dc', '#ecd49a', '#e9c39c', '#dbe3d8', '#e0b295', '#cfdcda', '#f2dda6', '#d9cfc2', '#e8e4da'].map(col), ROOF = ['#b5afa6', '#c2bbb0', '#a8a49d', '#b4553f', '#a2483a', '#b5afa6', '#5f86a0', '#c9c1b4', '#7d9a86'].map(col), tanks = [];
  data.buildings.forEach((b, i) => {
    const L = LOOK[b.k] || LOOK[b.c], seed = (i * 13 % 97) + 1;
    if (b.k === 'portico' || b.k === 'h700') return; // dựng riêng trong campus.js
    if (L) { solid(b.r, 0, L.h, L.wall, L.roof, L.style, seed); const e = col(L.wall); walls(b.r, L.h, .9, e, 0, -1); return; }
    const w = WALL[(i * 7 + 3) % WALL.length], rf = ROOF[i * 5 % ROOF.length], xs = b.r.map(p => p[0]), zs = b.r.map(p => p[1]), dx = Math.max(...xs) - Math.min(...xs), dz = Math.max(...zs) - Math.min(...zs), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cz = (Math.max(...zs) + Math.min(...zs)) / 2;
    solid(b.r, 0, b.h, w, rf, 0, seed);
    if (b.h > 6 && dx * dz < 260 && Math.min(dx, dz) > 3.4) { if (i % 3) { const m = Math.min(dx, dz) * .4; box(cx - dx * .1, b.h + 1.2, cz - dz * .1, m, 2.4, m, w); } if (i % 2) tanks.push([cx + dx * .16, b.h, cz + dz * .16]); }
  });
  const tickCampus = buildCampus({ scene, col, solid, box, slab, U, still, small });
  const bm = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  bm.onBeforeCompile = s => {
    s.uniforms.uNight = U.night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aW;varying vec4 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=aW;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vW;uniform float uNight;float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 cell=floor(vW.xy/vec2(3.2,3.4)),f=fract(vW.xy/vec2(3.2,3.4));vec2 fw=fwidth(vW.xy/vec2(3.2,3.4))+.001;
        float S=floor(vW.w+.5),X=smoothstep(.22-fw.x,.22+fw.x,f.x)*smoothstep(.78+fw.x,.78-fw.x,f.x),win=X*smoothstep(.3-fw.y,.3+fw.y,f.y)*smoothstep(.8+fw.y,.8-fw.y,f.y);
        vec3 glass=vec3(.2,.32,.35);float mull=smoothstep(.03,.03+fw.x,abs(fract(f.x*2.)-.5)*.5+.03);
        if(S==1.)win=smoothstep(.36-fw.y,.36+fw.y,f.y)*smoothstep(.86+fw.y,.86-fw.y,f.y)*smoothstep(.03,.03+fw.x,f.x)*mix(.8,1.,mull);
        if(S==2.)win=.55+.45*step(.5,fract(vW.y/.9));
        if(S==3.)win=smoothstep(.07-fw.x,.07+fw.x,f.x)*smoothstep(.93+fw.x,.93-fw.x,f.x)*smoothstep(.34-fw.y,.34+fw.y,f.y)*smoothstep(.9+fw.y,.9-fw.y,f.y);
        if(S==4.){float br=step(mod(cell.x,6.),1.5);win=mix(smoothstep(.4-fw.y,.4+fw.y,f.y)*smoothstep(.78+fw.y,.78-fw.y,f.y)*smoothstep(.06,.06+fw.x,f.x),smoothstep(.05,.05+fw.x,f.x)*smoothstep(.1,.1+fw.y,f.y),br);glass=mix(glass,vec3(.36,.2,.12),br);}
        if(S==5.){win=smoothstep(.06,.06+fw.x,f.x)*smoothstep(.22,.22+fw.y,f.y);glass=vec3(.3,.5,.58);}
        if(S==6.||vW.z<0.)win=0.;
        float lod=clamp(1.-max(fw.x,fw.y)*1.1,0.,1.);win*=mix(S==1.||S==3.?.6:.35,1.,lod);
        if(vW.z>0.)diffuseColor.rgb*=mix(.78,1.,smoothstep(0.,9.,vW.y));
        if(S==1.&&vW.z>0.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.89,.84),smoothstep(.34,.3,f.y)*step(.06,f.y));
        diffuseColor.rgb=mix(diffuseColor.rgb,glass,win*.78);
        if(S==3.){float cl=h21(cell*3.1+floor(f.x*7.));if(f.y>.36&&f.y<.56&&cl>.62&&f.x>.1&&f.x<.9)diffuseColor.rgb=mix(diffuseColor.rgb,.35+.6*vec3(h21(cell+floor(f.x*7.)),h21(cell.yx+3.+floor(f.x*7.)),h21(cell+9.+floor(f.x*7.))),lod*.8);}`)
      .replace('#include <emissivemap_fragment>', `float on=h21(cell+vW.z*1.7);vec3 lamp=mix(vec3(1.,.56,.2),vec3(1.,.83,.52),h21(cell.yx+vW.z));
        totalEmissiveRadiance+=lamp*win*step(.48,on)*uNight*1.7;`);
  };
  const houses = mesh(B, bm); houses.castShadow = true;

  // ---- lưới ô trống để trồng cây không đè nhà, đường ----
  const [X0, Z0, X1, Z1] = data.box, C = 2, GW = Math.ceil((X1 - X0) / C), GH = Math.ceil((Z1 - Z0) / C), occ = new Uint8Array(GW * GH);
  const mark = (x, z, rad) => { for (let i = Math.floor((x - rad - X0) / C); i <= (x + rad - X0) / C; i++) for (let j = Math.floor((z - rad - Z0) / C); j <= (z + rad - Z0) / C; j++) if (i >= 0 && j >= 0 && i < GW && j < GH) occ[j * GW + i] = 1; };
  const fill = r => { const xs = r.map(p => p[0]), zs = r.map(p => p[1]); for (let x = Math.min(...xs); x <= Math.max(...xs); x += C) for (let z = Math.min(...zs); z <= Math.max(...zs); z += C) if (inPoly(x, z, r)) mark(x, z, 2.5); r.forEach(p => mark(p[0], p[1], 2.5)); };
  data.buildings.forEach(b => fill(b.r)); data.water.forEach(fill);
  const along = (r, step, fn) => { for (let i = 1; i < r.length; i++) { const [a, b] = [r[i - 1], r[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d < L; d += step) fn(a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L, -(b[1] - a[1]) / L, (b[0] - a[0]) / L); } };
  data.roads.forEach(r => along(r.r, C, (x, z) => mark(x, z, r.w / 2 + 1)));
  mark(-143, -95, 17); for (let z = -545; z < -500; z += 5) mark(385, z, 7); mark(-143, -108, 12); mark(-105, -87, 8); mark(-118, -87, 8); mark(-22, 252, 7); mark(-34, 262, 7); mark(-48, 262, 9); mark(-50, 252, 6); for (let x = -64; x < 16; x += 3) mark(x, 243, 5);
  const trees = [], tree = (x, z, s) => { const i = Math.floor((x - X0) / C), j = Math.floor((z - Z0) / C); if (i < 0 || j < 0 || i >= GW || j >= GH || occ[j * GW + i]) return; trees.push([x, z, s]); mark(x, z, 2); };
  data.roads.forEach(r => { if (r.w >= 5) along(r.r, 13, (x, z, nx, nz) => { for (const s of [-1, 1]) if (rand() < .6) tree(x + nx * s * (r.w / 2 + 3.6), z + nz * s * (r.w / 2 + 3.6), .8 + rand() * .5); }); });
  for (let i = 0; i < (small ? 1500 : 3000); i++) { const x = X0 + rand() * (X1 - X0), z = Z0 + rand() * (Z1 - Z0); if (Math.sin(x * .021) * Math.cos(z * .017) + rand() * .9 > .45) tree(x, z, .7 + rand() * .8); }
  for (const c of data.campus) { const xs = c.r.map(p => p[0]), zs = c.r.map(p => p[1]); for (let i = 0; i < 200; i++) { const x = Math.min(...xs) + rand() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + rand() * (Math.max(...zs) - Math.min(...zs)); if (inPoly(x, z, c.r)) tree(x, z, 1 + rand() * .35); } }
  const inst = (geo, mat, n) => { const m = new T.InstancedMesh(geo, mat, n); scene.add(m); return m; };
  const crown = inst(new T.IcosahedronGeometry(2.7, 1), new T.MeshLambertMaterial({ flatShading: true }), trees.length), trunk = inst(new T.CylinderGeometry(.3, .45, 3, 5), new T.MeshLambertMaterial({ color: '#7a5a43' }), trees.length);
  const M = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3(), UP = new T.Vector3(0, 1, 0), LEAF = ['#4f8f52', '#64a35a', '#3f7d51', '#86b35c', '#e58fb0', '#d984b6'].map(col);
  trees.forEach(([x, z, s], i) => {
    Q.setFromAxisAngle(UP, rand() * 6); crown.setMatrixAt(i, M.compose(V.set(x, 4.1 * s, z), Q, S.set(s, s * (1 + rand() * .3), s))); crown.setColorAt(i, LEAF[rand() < .16 ? 4 + (i & 1) : Math.floor(rand() * 4)]);
    trunk.setMatrixAt(i, M.compose(V.set(x, 1.3 * s, z), Q, S.set(s, s, s)));
  });
  crown.castShadow = true;
  const tank = inst(new T.CylinderGeometry(.75, .75, 1.7, 8).rotateZ(Math.PI / 2), new T.MeshLambertMaterial({ color: '#dfe6e8' }), tanks.length); tanks.forEach(([x, y, z], i) => tank.setMatrixAt(i, M.makeTranslation(x, y + 1.3, z)));

  // ---- đèn đường ----
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), d = g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(.25, 'rgba(255,255,255,.45)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const glow = c => new T.MeshBasicMaterial({ map: glowTex, color: c, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
  const lamps = []; data.roads.forEach(r => { if (r.w >= 5 && !r.water) along(r.r, 34, (x, z, nx, nz) => lamps.push([x + nx * r.w / 2, z + nz * r.w / 2])); });
  const poolM = glow('#ff9a45'), pool = inst(new T.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), poolM, lamps.length);
  lamps.forEach(([x, z], i) => pool.setMatrixAt(i, M.makeTranslation(x, .5, z)));
  const pts = (arr, size, c) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); const m = new T.Points(g, new T.PointsMaterial({ map: glowTex, size, color: c, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; scene.add(m); return m; };
  const bulbs = pts(lamps.flatMap(([x, z]) => [x, 6.5, z]), 7, '#ffd08a');

  // ---- xe máy chạy theo đường thật ----
  const NB = still ? 0 : small ? 45 : 90, bikes = [], bike = inst(new T.BoxGeometry(1.1, 1.8, 2.8), new T.MeshLambertMaterial(), Math.max(1, NB)), heads = pts(new Float32Array(Math.max(1, NB) * 3), 9, '#fff0c8');
  const BK = ['#e6f26b', '#ff7f5e', '#58b7e8', '#fff6e6', '#d8443c'].map(col);
  bike.count = NB; bike.frustumCulled = false; heads.visible = NB > 0;
  while (bikes.length < NB) { const a = Math.floor(rand() * graph.pts.length); if (graph.main(a) && graph.adj[a].length) { bikes.push({ a, b: graph.adj[a][0][0], t: rand(), v: 7 + rand() * 6 }); bike.setColorAt(bikes.length - 1, BK[bikes.length % 5]); } }
  const ride = dt => {
    const hp = heads.geometry.attributes.position;
    bikes.forEach((k, i) => {
      let A = graph.pts[k.a], D = graph.pts[k.b], L = Math.hypot(D[0] - A[0], D[1] - A[1]) || 1; k.t += k.v * dt / L;
      if (k.t >= 1) { const o = graph.adj[k.b].filter(e => e[0] !== k.a), n = o.length ? o[Math.floor(Math.random() * o.length)][0] : k.a; k.a = k.b; k.b = n; k.t = 0; A = graph.pts[k.a]; D = graph.pts[k.b]; L = Math.hypot(D[0] - A[0], D[1] - A[1]) || 1; }
      const dx = (D[0] - A[0]) / L, dz = (D[1] - A[1]) / L, x = A[0] + dx * L * k.t - dz * 1.2, z = A[1] + dz * L * k.t + dx * 1.2;
      Q.setFromAxisAngle(UP, Math.atan2(dx, dz)); bike.setMatrixAt(i, M.compose(V.set(x, 1.2, z), Q, S.set(1, 1, 1))); hp.setXYZ(i, x + dx * 2, 1.8, z + dz * 2);
    });
    bike.instanceMatrix.needsUpdate = true; hp.needsUpdate = true;
  };

  // ---- trời ----
  const sky = new T.Mesh(new T.SphereGeometry(2400, 32, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: col('#fff') }, b: { value: col('#fff') }, n: U.night },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 a,b;uniform float n;varying vec3 d;float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.7)))*43758.5);}
      void main(){vec3 v=normalize(d);vec3 c=mix(b,a,smoothstep(-.02,.42,v.y));vec3 g=floor(v*160.);float s=step(.9985,h(g))*(1.-smoothstep(.2,.5,length(fract(v*160.)-.5)));
      gl_FragColor=vec4(c+s*n*smoothstep(.02,.2,v.y)*.8,1.);
      #include <colorspace_fragment>
      }` }));
  scene.add(sky);
  const sun = new T.DirectionalLight('#fff', 2), hemi = new T.HemisphereLight('#fff', '#8a8f70', 1.2); scene.add(sun, sun.target, hemi);
  sun.castShadow = true; sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); sun.target.position.set(-50, 0, -20);
  Object.assign(sun.shadow.camera, { left: -480, right: 480, top: 480, bottom: -480, near: 50, far: 2200 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .6;
  let hour = -1;
  const setTime = h => {
    if (Math.abs(h - hour) < .01) return; hour = h;
    const i = Math.max(1, SKY.findIndex(k => k[0] >= h)), A = SKY[i - 1], D = SKY[i], t = (h - A[0]) / (D[0] - A[0]), n = k => A[k] + (D[k] - A[k]) * t, c = k => col(A[k]).lerp(col(D[k]), t);
    sky.material.uniforms.a.value.copy(c(1)); sky.material.uniforms.b.value.copy(c(2)); scene.fog.color.copy(c(2));
    sun.color.copy(c(3)); sun.intensity = n(4); hemi.intensity = n(5); U.night.value = n(6);
    hemi.color.copy(c(1)).lerp(col('#ffffff'), .45); hemi.groundColor.copy(c(2)).multiplyScalar(.6);
    const az = n(7) * Math.PI / 180, el = n(8) * Math.PI / 180;
    sun.position.set(-50 + Math.sin(az) * Math.cos(el) * 1100, Math.sin(el) * 1100, -20 - Math.cos(az) * Math.cos(el) * 1100);
    poolM.opacity = U.night.value * .5; bulbs.material.opacity = U.night.value; heads.material.opacity = U.night.value; pool.visible = bulbs.visible = U.night.value > .05;
    R.shadowMap.needsUpdate = true;
  };

  // ---- đường đi bộ ----
  let paths = [];
  const hs = new T.Shape(); hs.moveTo(0, -5); hs.bezierCurveTo(-7, 0, -6.5, 6, -3, 6); hs.bezierCurveTo(-1.2, 6, -.3, 4.8, 0, 3.8); hs.bezierCurveTo(.3, 4.8, 1.2, 6, 3, 6); hs.bezierCurveTo(6.5, 6, 7, 0, 0, -5);
  const heart = new T.Mesh(new T.ExtrudeGeometry(hs, { depth: 2, bevelEnabled: true, bevelSize: .9, bevelThickness: .9, bevelSegments: 4, curveSegments: 14 }).center(), new T.MeshLambertMaterial({ color: '#f0486c', emissive: '#c2204a', emissiveIntensity: .45 })); heart.visible = false; scene.add(heart);
  // cánh hoa bằng lăng bay quanh chỗ đang nhìn
  const NP = still ? 0 : small ? 70 : 150, petal = inst(new T.PlaneGeometry(1.5, 1), new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: true, opacity: .85 }), Math.max(1, NP)), PS = Array.from({ length: NP }, () => [Math.random(), Math.random(), Math.random(), .6 + Math.random()]); petal.count = NP; petal.frustumCulled = false; PS.forEach((_, i) => petal.setColorAt(i, col(['#ffc2d1', '#f7a1be', '#ffe3e4'][i % 3])));
  const drifting = () => { const t = U.time.value, R0 = Math.min(300, cam.position.distanceTo(ctl.target) * .8), k = Math.max(.7, R0 / 170); PS.forEach(([a, b, c, v], i) => { const y = (c - t * .02 * v) % 1, h = (y + 1) % 1; Q.setFromEuler(EU.set(t * v + i, t * .7 * v, i)); petal.setMatrixAt(i, M.compose(V.set(ctl.target.x + (((a + t * .012 * v) % 1) * 2 - 1) * R0 + Math.sin(t * v + i) * 4, h * R0 * .6, ctl.target.z + (b * 2 - 1) * R0), Q, S.setScalar(k))); }); petal.instanceMatrix.needsUpdate = true; }, EU = new T.Euler();
  const clearRoute = () => { heart.visible = false; paths.forEach(p => { scene.remove(p); p.geometry.dispose(); p.material.dispose(); }); paths = []; };
  const showRoutes = list => {
    clearRoute(); if (list.length > 1) { const e = list[0].path.at(-1); heart.position.set(e[0], 24, e[1]); heart.visible = true; }
    for (const { path, color } of list) {
      const p = [], u = []; let d = 0; const w = 2.4;
      for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1], path[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .01) continue;
        const nx = -(b[1] - a[1]) / L * w, nz = (b[0] - a[0]) / L * w, o = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
        const q = [[a[0] + nx - o[0], a[1] + nz - o[1], d, 1], [b[0] + nx + o[0], b[1] + nz + o[1], d + L, 1], [b[0] - nx + o[0], b[1] - nz + o[1], d + L, -1], [a[0] - nx - o[0], a[1] - nz - o[1], d, -1]];
        for (const k of [0, 1, 2, 0, 2, 3]) { p.push(q[k][0], 1.4, q[k][1]); u.push(q[k][2], q[k][3]); } d += L;
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
      const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthTest: false, side: T.DoubleSide, uniforms: { c: { value: col(color) }, t: U.time, born: { value: U.time.value }, len: { value: d }, still: { value: still ? 1 : 0 } },
        vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `uniform vec3 c;uniform float t,born,len,still;varying vec2 v;void main(){if(still<.5&&v.x>(t-born)*len/1.8)discard;float dash=smoothstep(.0,.12,abs(fract((v.x-t*9.*(1.-still))/12.)-.5)-.12);
          gl_FragColor=vec4(mix(c,vec3(1.),(1.-dash)*.75),.95);
          #include <colorspace_fragment>
          }` }));
      m.renderOrder = 5; m.frustumCulled = false; scene.add(m); paths.push(m);
    }
  };

  // ---- nhãn HTML bám theo điểm 3D ----
  const tags = [];
  const addTag = (el, p, y, pr, far = 1e9) => { labels.append(el); tags.push({ el, p: new T.Vector3(p[0], y, p[1]), pr, far, w: 0 }); };
  const place = (text, cls, p, y, pr, far) => { const e = document.createElement('div'); e.className = 'tag ' + cls; e.textContent = text; addTag(e, p, y, pr, far); };
  place('Đại học Mỏ - Địa chất', 'big humg', [-6, 185], 56, 100); place('Học viện Tài chính', 'big aof', [-143, -130], 34, 100);
  place('Sông Nhuệ', 'soft', [-262, 40], 2, 3, 900); place('Lê Văn Hiến', 'soft', [70, 5], 14, 4, 700); place('Phố Viên', 'soft', [60, 283], 10, 4, 700);
  const spotEls = new Map();
  let sel = null, lit = new Set();
  for (const s of data.spots) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tag pin k-' + s.kind; b.dataset.spot = s.id;
    const i = document.createElement('i'), t = document.createElement('span'), n = document.createElement('b'); t.textContent = s.name; b.append(i, t, n); b.setAttribute('aria-label', s.name);
    b.addEventListener('click', () => onSpot(s.id)); spotEls.set(s.id, b); addTag(b, s.p, 11, 10);
  }
  let W = 1, H = 1, pins = true;
  const draw = () => {
    const used = [], dist = cam.position.distanceTo(ctl.target);
    for (const t of tags) { const id = t.el.dataset.spot; t.now = t.pr + (id === sel ? 200 : lit.has(id) ? 60 : 0); V.copy(t.p).project(cam); t.x = (V.x + 1) / 2 * W; t.y = (1 - V.y) / 2 * H; t.on = V.z < 1 && t.x > -60 && t.x < W + 60 && t.y > -20 && t.y < H + 40 && dist < t.far && (pins || !id); t.d = V.z; }
    tags.sort((a, b) => b.now - a.now || a.d - b.d);
    for (const t of tags) {
      const s = t.el.style; if (!t.on) { s.display = 'none'; continue; }
      const pin = !!t.el.dataset.spot; if (!t.w) { s.display = ''; t.el.classList.remove('dot'); t.w = t.el.offsetWidth || 90; }
      const hit = w => used.some(u => Math.abs(u[0] - t.x) < (u[2] + w) / 2 + 3 && Math.abs(u[1] - t.y) < 29);
      let w = t.w; const full = !hit(w) && (!pin || dist < 640 || t.now > 20);
      if (!full && !pin && t.pr < 100) { s.display = 'none'; continue; }
      if (pin) { t.el.classList.toggle('dot', !full); if (!full) { w = 26; if (used.some(u => Math.abs(u[0] - t.x) < (u[2] + w) / 2 - 6 && Math.abs(u[1] - t.y) < 18)) { s.display = 'none'; continue; } } }
      used.push([t.x, t.y, w]); s.display = ''; s.transform = `translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px) translate(-50%,-100%)`; s.zIndex = Math.round(t.now);
    }
  };

  // ---- máy quay ----
  let fly = null, inset = [0, 0, 0], want = [0, 0, 0], drift = false;
  const pose = (x, z, dist, pol, az) => { const t = new T.Vector3(x, 0, z); return { t, c: new T.Vector3(Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az)).multiplyScalar(dist).add(t) }; };
  const go = (p, ms = 1500) => { drift = false; if (still || ms === 0) { ctl.target.copy(p.t); cam.position.copy(p.c); fly = null; return; } fly = { a: ctl.target.clone(), b: p.t, c: cam.position.clone(), d: p.c, s: performance.now(), ms }; };
  const portrait = () => W < H;
  const overview = ms => go(pose(-55, 30, portrait() ? 930 : 700, .93, .5), ms);
  const flyTo = (p, dist = 210) => go(pose(p[0], p[1], dist, .98, Math.atan2(cam.position.x - ctl.target.x, cam.position.z - ctl.target.z)));
  const frame = list => { const xs = list.map(p => p[0]), zs = list.map(p => p[1]), d = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs), 90); go(pose((Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...zs) + Math.min(...zs)) / 2, Math.min(930, d * (portrait() ? 2.6 : 1.9) + 90), .72, .4)); };
  canvas.addEventListener('pointerdown', () => { fly = null; drift = false; }); canvas.addEventListener('wheel', () => { fly = null; drift = false; }, { passive: true });
  const size = () => { W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); };
  new ResizeObserver(size).observe(canvas); size();

  let last = performance.now(), slow = .016, frames = 0, level = 0;
  R.setAnimationLoop(now => {
    const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; if (document.hidden) return;
    if (!still) U.time.value += Math.min(.4, raw);
    // máy yếu: hạ dần độ nét rồi tới bóng đổ
    if (raw < .5) { slow += (raw - slow) * .05; if (++frames > 90 && slow > .042 && level < 2) { level++; frames = 0; if (level === 1) R.setPixelRatio(1); else { R.setPixelRatio(.8); crown.castShadow = false; R.shadowMap.needsUpdate = true; } size(); } }
    if (fly) { const t = Math.min(1, (now - fly.s) / fly.ms), e = t < .5 ? 4 * t ** 3 : 1 - ((-2 * t + 2) ** 3) / 2; ctl.target.lerpVectors(fly.a, fly.b, e); cam.position.lerpVectors(fly.c, fly.d, e); if (t === 1) fly = null; }
    else if (drift && !still) { V.copy(cam.position).sub(ctl.target).applyAxisAngle(UP, dt * .018); cam.position.copy(ctl.target).add(V); }
    const cx = T.MathUtils.clamp(ctl.target.x, -420, 420), cz = T.MathUtils.clamp(ctl.target.z, -480, 480);
    cam.position.x += cx - ctl.target.x; cam.position.z += cz - ctl.target.z; ctl.target.x = cx; ctl.target.z = cz; ctl.target.y = 0;
    ctl.update();
    const far = cam.position.distanceTo(ctl.target); scene.fog.near = Math.max(620, far + 120); scene.fog.far = Math.max(1500, far + 950);
    for (let i = 0; i < 3; i++) inset[i] += (want[i] - inset[i]) * (still ? 1 : Math.min(1, dt * 5));
    cam.setViewOffset(W, H, (inset[1] - inset[0]) / 2, inset[2] / 2, W, H);
    sky.position.copy(cam.position); if (NB) ride(dt); tickCampus(); if (NP) drifting();
    if (heart.visible) { const t = U.time.value, k = cam.position.distanceTo(ctl.target) / 330, p = Math.max(0, Math.sin(t * 5)) ** 6 * .14; heart.scale.setScalar(Math.max(.55, k) * (1 + p)); heart.position.y = 17 + 24 * k + Math.sin(t * 1.4) * 1.2; heart.rotation.y = Math.atan2(cam.position.x - heart.position.x, cam.position.z - heart.position.z) + Math.sin(t * .8) * .3; }
    R.render(scene, cam); draw();
  });

  return {
    setTime, overview, flyTo, frame, look: (x, z, dist, pol, az) => go(pose(x, z, dist, pol, az), 0), showRoutes, clearRoute,
    inset: (l, r, b) => { want = [l, r, b]; }, drift: v => { drift = v; }, pins: v => { pins = v; },
    select: id => { spotEls.get(sel)?.classList.remove('sel'); sel = id; spotEls.get(id)?.classList.add('sel'); tags.forEach(t => { t.w = 0; }); },
    light: ids => { lit = new Set(ids); spotEls.forEach((e, id) => e.classList.toggle('lit', lit.has(id))); },
    counts: c => { spotEls.forEach((e, id) => { e.lastChild.textContent = c[id] || ''; }); tags.forEach(t => { t.w = 0; }); },
    info: () => ({ ...R.info.render, ms: slow * 1000, level }),
  };
}
