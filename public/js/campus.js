// Các toà nhà biểu tượng, dựng lại theo ảnh chụp thật của hai trường.
// Mặt bằng lấy từ bản đồ; màu, tầng, mái và chi tiết mặt tiền phác theo ảnh.
import * as T from '/vendor/three.js';

// kiểu mặt tiền: 0 cửa sổ lỗ, 1 băng cửa ngang, 2 lam chắn nắng, 3 ban công ký túc xá, 4 tháp C12, 5 kính, 6 tường đặc
export const LOOK = {
  A: { h: 17, wall: '#dccac3', roof: '#b9b3ad', style: 1 }, B: { h: 17, wall: '#e2d3c4', roof: '#b9b3ad', style: 1 }, D: { h: 17, wall: '#e6d8c2', roof: '#b9b3ad', style: 1 },
  C: { h: 40.8, wall: '#f3ede2', roof: '#a9a5a0', style: 4 }, E: { h: 10.2, wall: '#ecd3a0', roof: '#a9a5a0', style: 0 }, F: { h: 13.6, wall: '#e9dccb', roof: '#b9b3ad', style: 0 },
  lib: { h: 10.2, wall: '#e9dccb', roof: '#b9b3ad', style: 1 }, hall300: { h: 9, wall: '#e5cfa9', roof: '#b0584a', style: 0 },
  D1: { h: 17, wall: '#eeb45c', roof: '#b8a58a', style: 3 }, D2: { h: 17, wall: '#eeb45c', roof: '#b8a58a', style: 3 },
  eagle: { h: 17, wall: '#efd9a6', roof: '#c9c1af', style: 1 }, hb: { h: 17, wall: '#f0dfb8', roof: '#c9c1af', style: 1 }, tv: { h: 13.6, wall: '#f0dfb8', roof: '#c9c1af', style: 0 },
  B5: { h: 17, wall: '#efcf8a', roof: '#c0ad92', style: 3 }, B6: { h: 17, wall: '#efcf8a', roof: '#c0ad92', style: 3 },
  aof2: { h: 27.2, wall: '#f3f1ea', roof: '#b4b8b6', style: 5 }, humg: { h: 10.2, wall: '#e9dccb', roof: '#b9b3ad', style: 0 }, aof: { h: 10.2, wall: '#f0dfb8', roof: '#c9c1af', style: 0 },
};

export function buildCampus({ scene, col, solid, box, slab, U, still, small }) {
  // ---- chữ trên mái và bảng tên ----
  const sign = (text, x, y, z, w, h, { color = '#d9211c', bg = '', lit = true, ry = 0 } = {}) => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const g = c.getContext('2d');
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const draw = () => { g.clearRect(0, 0, c.width, c.height); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); } let s = c.height * (bg ? .56 : .92); do { g.font = `700 ${s}px BVP, "Segoe UI", sans-serif`; s *= .96; } while (g.measureText(text).width > c.width * .95); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, c.height * .53); t.needsUpdate = true; };
    draw(); document.fonts?.load('700 40px BVP', text).then(draw).catch(() => {});
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: t, transparent: !bg, alphaTest: bg ? 0 : .35, emissive: col('#ffffff'), emissiveMap: t, emissiveIntensity: 0 }));
    m.position.set(x, y, z); m.rotation.y = ry; if (lit) m.onBeforeRender = () => { m.material.emissiveIntensity = U.night.value * 1.2; }; scene.add(m);
  };
  // ---- cờ bay ----
  const star = (() => { const c = document.createElement('canvas'); c.width = 96; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#da1f1b'; g.fillRect(0, 0, 96, 64); g.fillStyle = '#ffd83b'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 7.6 : 20; g.lineTo(48 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.fill(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  const flag = (x, y, z, pole, w, color) => {
    box(x, y + pole / 2, z, .22, pole, .22, '#e8e8e4');
    const m = new T.Mesh(new T.PlaneGeometry(w, w * .66, 10, 1).translate(w / 2, 0, 0), new T.MeshLambertMaterial({ side: T.DoubleSide, map: color ? null : star, color: color || '#ffffff' }));
    m.material.onBeforeCompile = s => { s.uniforms.uTime = U.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z+=sin(position.x*1.7-uTime*4.)*.32*smoothstep(0.,1.2,position.x);'); };
    m.position.set(x, y + pole - w * .36, z); m.rotation.y = -.35; scene.add(m);
  };

  // ================= ĐẠI HỌC MỎ - ĐỊA CHẤT =================
  // Nhà A: sàn trắng chạy ngang, tầng trên cùng có lam đứng, giàn bê tông và chữ đỏ trên mái
  const WHITE = '#f6f1e9', LILAC = '#d8c4be';
  for (let f = 1; f <= 5; f++) { box(-23, f * 3.4, 237.6, 77, .55, 2.6, WHITE); box(-23, f * 3.4 - 1.2, 238.7, 77, f === 5 ? 1.7 : .9, .25, f === 5 ? LILAC : WHITE); }
  for (let x = -59; x <= 14; x += 3.65) { box(x, 15.4, 238.3, .28, 3, 1.5, WHITE); box(x, 19.3, 233, .3, .35, 9, WHITE); }
  for (const z of [229, 237.4]) box(-23, 19.6, z, 77, .5, .5, WHITE);
  for (let x = -59; x <= 14; x += 7.3) box(x, 18.3, 237.4, .4, 2.6, .4, WHITE);
  box(16.2, 9.6, 232, 1.4, 19.2, 14.5, LILAC); box(-62.4, 9.2, 233, 1.4, 18.4, 13, LILAC); box(-34, 2.6, 240.5, 13, .5, 6, WHITE);
  for (const x of [-39.5, -28.5]) box(x, 1.3, 243, .6, 2.6, .6, LILAC);
  sign('TRƯỜNG ĐẠI HỌC MỎ - ĐỊA CHẤT', -25, 22, 237.8, 47, 3.3); box(-25, 20.1, 237.6, 47, .25, .25, '#8f8a86');
  flag(-33, 19.6, 236, 7, 3.6, '#d5231d'); flag(-25, 19.6, 236, 8, 3.8); flag(-17, 19.6, 236, 7, 3.6, '#2f8fd0');
  // Tháp C12: khối kỹ thuật và cột ăng-ten trên đỉnh
  box(-6, 42.4, 185, 24, 3.4, 24, '#ece5d8'); box(-6, 45.2, 184, 12, 2.6, 12, '#ddd4c6'); box(-6, 50, 184, .3, 8, .3, '#c9c9c9');
  for (const [x, z] of [[-24, 205], [12, 205]]) box(x, 42, z, 3, 2.4, 3, '#ece5d8');
  // Cổng vòm trắng, trụ ốp đá nâu, nhà bảo vệ, bảng tên đỏ
  for (const x of [-42, -26]) { box(x, 2.7, 271, 1.9, 5.4, 1.9, '#8a4a35'); box(x, 5.6, 271, 2.5, .5, 2.5, WHITE); box(x, .4, 271, 2.4, .8, 2.4, '#4f3a33'); }
  for (let i = 0; i < 12; i++) { const a = -46 + i * 2.18, b = a + 2.18, y = v => 5.9 + 1.9 * Math.cos((v + 34) / 12 * 1.35); box((a + b) / 2, (y(a) + y(b)) / 2, 271, Math.hypot(b - a, y(b) - y(a)) + .12, .75, 2.2, WHITE, 0, Math.atan2(y(b) - y(a), b - a)); }
  box(-48.5, 1.6, 267, 4.6, 3.2, 4.6, '#e8d2b8'); box(-48.5, 2, 269.4, 2.4, 1.3, .1, '#54483f'); slab([[-51.6, 263.9], [-45.4, 263.9], [-45.4, 270.1], [-51.6, 270.1]], 3.2, .35, '#a9543c'); box(-48.5, 3.9, 267, 3.6, .7, 3.6, '#a9543c');
  sign('ĐẠI HỌC MỎ - ĐỊA CHẤT', -17.5, 2.1, 272.4, 11, 2.2, { color: '#ffd76a', bg: '#7c241c' }); box(-17.5, 1.7, 272, 11.8, 3.4, .5, '#8a4a35');
  for (const [a, b] of [[-92, -52], [-10, 0]]) box((a + b) / 2, .8, 272.5, b - a, 1.6, .35, '#e8dcc8');
  flag(-50, 0, 252, 13, 4.2);

  // ================= HỌC VIỆN TÀI CHÍNH =================
  // Nhà Đại Bàng: hai cánh kính chắn nắng xoè chéo từ sảnh lên hai đầu mái
  const CREAM = '#f7e9c6', FIN = '#fbf7ec', CX = -143, F0 = -120.6;
  for (const [dir, W] of [[-1, 46], [1, 39.5]]) {
    const N = small ? 26 : 34, H = 18.4;
    for (let i = 0; i < N; i++) { const y = 3.6 + i * (H - 3.6) / N, far = 9 + (W - 10) * (y - 3) / (H - 3); box(CX + dir * (6 + far) / 2, y, F0 + 1.2, far - 6, .24, .7, FIN); }
    for (let i = 1; i < 9; i++) { const x = 6 + i * (W - 10) / 9, y0 = Math.max(3.4, 3 + (x - 9) * (H - 3) / (W - 10)); if (H - y0 > .6) box(CX + dir * x, (H + y0) / 2, F0 + .9, .3, H - y0, .5, '#7f9196'); }
    const L = Math.hypot(W - 9, H + 2.2 - 2.6); box(CX + dir * (9 + W) / 2, (H + 2.2 + 2.6) / 2, F0 + 1.7, L, .95, 1.5, CREAM, 0, dir * Math.atan2(H - .4, W - 9)); // dầm chéo
    box(CX + dir * (W - 1.2), 18.8, F0 - 2, 3, 3.6, 8, CREAM, 0, dir * .45); // mũi cánh
    for (let f = 1; f < 5; f++) { const y = f * 3.4, a = 11 + (W - 10) * (y - 2) / (H - 3); if (W - a > 2) box(CX + dir * (a + W) / 2, y - .3, F0 + 1, W - a, 1, 1.9, FIN); }
    box(CX + dir * (W + 5) / 2, 18.1, F0 + .4, W - 5, 1.2, 2.6, FIN);
  }
  const hex = (r, sy = 1, z = F0 + 3) => Array.from({ length: 6 }, (_, i) => [CX + Math.cos(i * Math.PI / 3) * r, z + Math.sin(i * Math.PI / 3) * r * sy]);
  solid(hex(6.4, .75, F0 + 1), 0, 19.5, '#f3e6c8', '#d8cfbb', 5, 41); slab(hex(10.5, .8), 19.5, 1.5, FIN); slab(hex(7.2, .8), 21, .9, CREAM); slab(hex(8.6, .8), 21.9, .7, FIN);
  slab(hex(9.5, .85, F0 + 6), 4.5, 1.3, FIN); for (const [x, z] of [[-6.5, 12], [6.5, 12], [-7.5, 6], [7.5, 6]]) box(CX + x, 2.2, F0 + z, .9, 4.6, .9, CREAM);
  sign('HỌC VIỆN TÀI CHÍNH', CX, 5.2, F0 + 14.2, 11, 1.25, { color: '#ffffff', bg: '#1f6fae' }); for (let i = 0; i < 4; i++) box(CX, .2 + i * .22, F0 + 14 - i * 1.1, 12 - i, .44, 2.2, '#cfc6b6');
  const seal = new T.Mesh(new T.CylinderGeometry(1.8, 1.8, .3, 24).rotateX(Math.PI / 2), new T.MeshLambertMaterial({ color: '#e0b23f' })); seal.position.set(CX, 15.4, F0 + 6.1); scene.add(seal);
  flag(CX - 13, 0, -101, 12, 4); flag(CX + 13, 0, -101, 11, 3.4, '#1f6fae');
  // Hội trường 700: khối trắng, mặt kính lớn quay ra sân, tầng trệt lùi vào sau hàng cột inox
  {
    const H = 13, G = 3.6, W0 = '#f4f1e6', W1 = '#e9e3cb', back = [[-175.8, -108.9], [-184, -115.8], [-190.9, -115.2], [-193.5, -112.6], [-203.2, -112.1], [-202.7, -102], [-205.5, -99.2], [-205.2, -93.1], [-201.8, -90.5], [-201.3, -80.4], [-191.6, -80.8], [-188.8, -77.5], [-182.1, -77.7], [-175.8, -84.9]];
    const a = [-166.9, -87.9], b = [-164.4, -91.1], c = [-165.2, -103.9], d = [-167.7, -106.5], e = [-167.9, -109.5], f = [-166.8, -85.3], full = [...back, f, a, b, c, d, e];
    solid([...back, [-170.6, -85.1], [-170.6, -109.3]], 0, G, W1, W1, 6); solid([[-170.6, -85.1], f, a, [-170.6, -87.9]], 0, G, W0, W0, 6); solid([[-170.6, -106.5], d, e, [-170.6, -109.3]], 0, G, W0, W0, 6);
    solid(full, G, H - G, W0, '#b9b6ae', 6); full.forEach((p, i) => { const q = full[(i + 1) % full.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); box((p[0] + q[0]) / 2, H + .3, (p[1] + q[1]) / 2, L, .6, .35, W0, Math.atan2(p[1] - q[1], q[0] - p[0])); });
    const glass = new T.MeshLambertMaterial({ color: '#3b4a52', emissive: '#ffd9a0', emissiveIntensity: 0 });
    const face = (p, q) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, ry = Math.atan2(-uz, ux), at = (t, o) => [p[0] + ux * t + uz * o, p[1] + uz * t - ux * o];
      return { L, ry, at, bar: (t, y, w, h, o, k, col) => { const [x, z] = at(t, o); box(x, y, z, w, h, k, col, ry); },
        pane(t, y0, w, h, nx, ny) { const [x, z] = at(t, .06), m = new T.Mesh(new T.BoxGeometry(w, h, .1), glass); m.position.set(x, y0 + h / 2, z); m.rotation.y = ry; m.onBeforeRender = () => { glass.emissiveIntensity = U.night.value * .6; }; scene.add(m);
          for (let i = 0; i <= nx; i++) this.bar(t - w / 2 + i * w / nx, y0 + h / 2, .09, h, .14, .1, W0); for (let i = 0; i <= ny; i++) this.bar(t, y0 + i * h / ny, w, .09, .14, .1, W0); } }; };
    const F = face(c, b), l = face(b, a), r = face(d, c), side = face(e, d), M = F.L / 2; // nhìn từ sân: b ở bên trái, c ở bên phải
    F.pane(2.05, 4.9, 2.9, 6.8, 3, 8); F.pane(F.L - 2.05, 4.9, 2.9, 6.8, 3, 8); F.pane(M, 4.9, 5, 4.8, 6, 5); l.pane(l.L / 2, 4.9, 3, 6.8, 3, 8); r.pane(r.L / 2, 4.9, 2.6, 6.8, 3, 8);
    F.bar(M, 4.15, F.L, 1.1, .1, .2, '#34363a'); for (let i = 0; i < 5; i++) F.bar(M, 10 + i * .36, 5, .06, .04, .1, '#dcd7c6'); // băng đen, lam trắng
    { const [x, z] = F.at(M, .18); sign('THI ĐUA DẠY TỐT VÀ HỌC TỐT', x, 12.4, z, F.L, 1, { color: '#ffd5d2', bg: '#1d6f78', ry: F.ry + Math.PI }); }
    { const [x, z] = F.at(M, .2); for (const [R, k, o] of [[.8, '#2c3f63', 0], [.66, '#f6f6f2', .04], [.2, '#3f7fb5', .08]]) { const m = new T.Mesh(new T.CylinderGeometry(R, R, .1, 28).rotateZ(Math.PI / 2), new T.MeshLambertMaterial({ color: k })); m.position.set(x + o, 10.75, z); scene.add(m); } }
    side.bar(side.L / 2, 4.6, 2.2, 5.6, .08, .12, '#1d6f78'); side.bar(side.L / 2, 1.3, 2.2, 1, .08, .12, '#24538f');
    const steel = new T.MeshLambertMaterial({ color: '#b9bdbd' }); for (const t of [2.2, 4.6, 8.2, 10.6]) { const [x, z] = F.at(t, -1.3), m = new T.Mesh(new T.CylinderGeometry(.42, .42, G, 18), steel); m.position.set(x, G / 2, z); m.castShadow = true; scene.add(m); }
    for (const z of [-90.5, -94, -97.5, -101, -104]) box(-170.5, 1.5, z, .15, 2.4, 1.7, '#3a3f42'); // cửa trong sảnh
    for (let i = 0; i < 3; i++) box(-167.6 + i * .2, .12 + (2 - i) * .16, -97.4, 6 + i * .8, .2, 17.6, '#8f979c');
  }
  // Tường rào, cổng ra phố Lê Văn Hiến
  for (const [a, b] of [[-172, -150], [-136, -74]]) { box((a + b) / 2, .7, -79.5, b - a, 1.4, .35, '#e9dbb8'); for (let x = a; x <= b; x += 4) box(x, 1.2, -79.5, .6, 2.4, .6, '#e0c98f'); }
  for (const x of [-150, -136]) { box(x, 2.3, -79.5, 1.6, 4.6, 1.6, '#e5cf98'); box(x, 4.8, -79.5, 2.2, .5, 2.2, FIN); }

  // Cổng 69 Đức Thắng (cơ sở hai): nhà bảo vệ kem, tường đá nâu chữ vàng, bồn cây, rào xám
  const gx = (z, out = 0) => 389.7 - .0735 * (z + 535) - out, TILT = -.0735, WEST = -Math.PI / 2 + TILT, along = (z, len, y, h, t, c, out = 0) => box(gx(z, out), y, z, t, h, len, c, TILT);
  along(-525.5, 6, 1.6, 3.2, 5, '#ecd9a8', -.9); along(-525.5, 7, 3.6, .8, 6.2, '#e3cb95', -.9); along(-525.5, 2, 1.9, 1.4, .12, '#3d3a38', 1.65);
  slab([[373.5, -541], [388.4, -541], [386.6, -502], [371.6, -508]], -.4, .5, '#cbc5b8');
  along(-512.4, 20, 1.65, 3.3, .6, '#7d463b'); along(-512.4, 20.2, 3.35, .14, .8, '#5d342c'); along(-512.4, 20.6, .35, .7, .3, '#45474b', 1.9);
  for (let i = 0; i < 17; i++) along(-521.6 + i * 1.15, 1.2, .8 + (i % 2) * .05, .8, 1.1, i % 3 ? '#5f9a4c' : '#6fa957', 1.05);
  const gold = { color: '#f0cf74' }; sign('BỘ TÀI CHÍNH', gx(-511.4, .4), 2.95, -511.4, 5, .55, { ...gold, ry: WEST }); sign('HỌC VIỆN TÀI CHÍNH', gx(-511.4, .4), 2.2, -511.4, 13.5, 1.15, { ...gold, ry: WEST }); sign('SỐ 69, ĐƯỜNG ĐỨC THẮNG', gx(-511.4, .4), 1.45, -511.4, 8, .42, { ...gold, ry: WEST });
  for (const [r, c, d] of [[1.05, '#1f6f78', .42], [.72, '#f3e3b4', .5], [.4, '#d98a35', .58]]) { const m = new T.Mesh(new T.CylinderGeometry(r, r, .12, 28).rotateZ(Math.PI / 2), new T.MeshLambertMaterial({ color: c })); m.position.set(gx(-520.4, d - .05), 2.1, -520.4); m.rotation.y = TILT; scene.add(m); }
  for (const [a, b] of [[-502, -452], [-600, -542]]) { along((a + b) / 2, b - a, 1.1, 2.2, .18, '#a9acb8'); for (let z = a; z <= b; z += 4) along(z, .5, 1.3, 2.6, .5, '#c3c5cf'); }

  // ================= bồn hoa, đài phun, cây cọ, tùng =================
  const mat = c => new T.MeshLambertMaterial({ color: c, flatShading: true }), add = (g, c, x, y, z, sx = 1, sz = 1) => { const m = new T.Mesh(g, mat(c)); m.position.set(x, y, z); m.scale.set(sx, 1, sz); m.receiveShadow = m.castShadow = true; scene.add(m); return m; };
  const basin = (x, z, r, sz, c) => { add(new T.CylinderGeometry(r, r, 1.3, 32, 1, true), c, x, .65, z, 1, sz).material.side = T.DoubleSide; add(new T.CylinderGeometry(r * .97, r * .97, .2, 32), '#4fb0c4', x, .95, z, 1, sz); add(new T.CylinderGeometry(Math.min(2.6, r * .3), Math.min(3.2, r * .4), 1.8, 16), c, x, 1, z, 1, 1); add(new T.IcosahedronGeometry(Math.min(2.2, r * .3), 1), '#5c9a4f', x, 2.3, z); };
  basin(CX, -95.5, 12, .42, '#8fcbd6'); basin(-22, 252, 4.4, 1, '#d9ecec');
  const jets = [[CX, -95.5, 5], [-22, 252, 3]].map(([x, z, r]) => { const n = 60, p = new Float32Array(n * 3), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const m = new T.Points(g, new T.PointsMaterial({ color: '#f2feff', size: .55, transparent: true, opacity: .8 })); m.frustumCulled = false; scene.add(m); return { x, z, r, n, p, g }; });
  const inst = (geo, c, list, y = 0) => { const m = new T.InstancedMesh(geo, mat(c), list.length), M = new T.Matrix4(); list.forEach(([x, z, s = 1], i) => m.setMatrixAt(i, M.makeScale(s, s, s).setPosition(x, y * s, z))); m.castShadow = m.receiveShadow = true; scene.add(m); };
  const fr = []; for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), P = [[0, 0], [1.6, .75], [3, .2], [3.7, -1.1]]; for (let i = 0; i < 3; i++) { const w = [.12, .62, .5, .05], v = (j, q) => [c * P[j][0] - s * w[j] * q, P[j][1], s * P[j][0] + c * w[j] * q], A = v(i, 1), B = v(i, -1), C = v(i + 1, 1), D = v(i + 1, -1); fr.push(...A, ...C, ...B, ...B, ...C, ...D); } }
  const frond = new T.BufferGeometry(); frond.setAttribute('position', new T.Float32BufferAttribute(fr, 3)); frond.computeVertexNormals();
  const palms = []; for (let x = -58; x <= 12; x += 5) if (Math.abs(x + 34) > 5) palms.push([x, 246.6, 1 + (x * 7 % 3) * .06]); palms.push([-60, 257], [-14, 257], [-54, 262, .9]);
  inst(new T.CylinderGeometry(.2, .34, 6, 6).translate(0, 3, 0), '#9b8468', palms); inst(frond.translate(0, 6, 0), '#4d9447', palms); scene.children.at(-1).material.side = T.DoubleSide;
  const pines = [[CX - 11, -103], [CX + 11, -103], [CX + 25, -103, .85], [-43, 258, .8], [-26, 262, .7]];
  inst(new T.ConeGeometry(2.1, 4.6, 8).translate(0, 4, 0), '#2f6a45', pines); inst(new T.ConeGeometry(1.6, 4, 8).translate(0, 6.8, 0), '#3a7a4d', pines); inst(new T.CylinderGeometry(.25, .3, 2, 5).translate(0, 1, 0), '#75563f', pines);
  const bush = []; for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; bush.push([CX + Math.cos(a) * 14.6, -95.5 + Math.sin(a) * 7, .8]); } for (let x = -62; x < -12; x += 2.4) if (Math.abs(x + 34) > 4) bush.push([x, 247.8 + (x % 2) * .2, .6], [x, 259.2, .6]);
  inst(new T.IcosahedronGeometry(1, 1).translate(0, .6, 0), '#6aa64f', bush);
  // ô tô đỗ trước nhà hiệu bộ
  ['#f4f4f1', '#2b3942', '#b3282a', '#c9cfd2', '#26528c', '#f4f4f1', '#6f7577'].forEach((c, i) => { const x = -124 + i * 3.4; box(x, .85, -87, 1.8, .8, 4.2, c); box(x, 1.5, -87.2, 1.6, .7, 2.3, '#33444c'); });

  return () => { // nước phun
    if (still) return; const t = U.time.value;
    for (const j of jets) { for (let i = 0; i < j.n; i++) { const k = (t * .7 + i * .137) % 1, a = i * 2.4, r = k * j.r * .55; j.p[i * 3] = j.x + Math.cos(a) * r; j.p[i * 3 + 1] = 2 + 9 * k * (1 - k) * j.r * .32; j.p[i * 3 + 2] = j.z + Math.sin(a) * r * .8; } j.g.attributes.position.needsUpdate = true; }
  };
}
