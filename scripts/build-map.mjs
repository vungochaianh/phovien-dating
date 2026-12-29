// Tải toà nhà, đường, mặt nước và địa điểm thật từ OpenStreetMap -> public/map.json
// Dùng: npm run map            (tải mới)
// Lệnh trên cũng ghép scripts/data/overture.json: nhà mà OSM còn thiếu (Overture Maps, 2026-12-16)
import fs from 'node:fs';

const BOX = [21.0682, 105.7690, 21.0800, 105.7802]; // nam, tây, bắc, đông
const LAT0 = 21.0741, LON0 = 105.7742;
const KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KY = 110574;
const b = BOX.join(',');
const QUERY = `[out:json][timeout:60];(
way["building"](${b});way["highway"](${b});way["natural"="water"](${b});relation["natural"="water"](${b});
way["waterway"](${b});way["leisure"](${b});way["amenity"](${b});way["landuse"](${b});way["natural"="wood"](${b});
node["name"](${b}););out body geom;`;

// Địa điểm được chọn tay trong dữ liệu OSM: id -> [tên hiển thị, loại]
const SPOTS = {
  n8337460766: ['The Youth AOF', 'cafe'], n10262857806: ['Còil Cafe Film', 'cafe'],
  n8354810255: ['Trà chanh Chú Hải', 'tea'], n10257020069: ['Miutea Lê Văn Hiến', 'tea'],
  n11152930458: ['Mixue 139 Lê Văn Hiến', 'tea'], n8344563342: ['Cà phê Tom', 'cafe'],
  n8370443701: ['Cà phê Bụi Phố', 'cafe'], n10255708067: ['Tun Coffee & Chill', 'cafe'],
  n10258564239: ['Tháng 6 Cafe', 'cafe'], n10255177799: ['Chill - Tiệm trà chanh', 'tea'],
  n10262933717: ['Cafe Nhà Kê', 'cafe'], n10214404094: ['Steel Coffee', 'cafe'],
  n8354997811: ['Trà sữa Houjicha', 'tea'], n10262933710: ['Tocotoco', 'tea'],
  n10255708080: ['Phở Phố Viên', 'food'], n10247214098: ['Bún sinh viên', 'food'],
  n8347330261: ['Ốc Tài Chính', 'food'], n10262857805: ['Bún chả Mỹ Độ', 'food'],
  n10240244242: ['Fin BBQ', 'food'], n10255708081: ['Bún đậu Mọt', 'food'],
  n10257020086: ['Kem 35', 'sweet'], n10255177795: ['Sữa chua Híp', 'sweet'],
  n10258564265: ['Tiệm hoa Hoài Nam', 'gift'],
  w699218322: ['Thư viện Học viện Tài chính', 'study'], w699218321: ['Bể bơi Học viện Tài chính', 'sport'],
  n11900858975: ['Cổng trường Mỏ - Địa chất', 'study'],
};

// Toà nhà biểu tượng: id OSM -> khoá trong public/js/campus.js
const KEY = { 1118081922: 'A', 1118081923: 'B', 1118081919: 'C', 1118081921: 'D', 1125317120: 'E', 1118081918: 'F', 1118081920: 'lib', 1118081924: 'hall300', 1118082761: 'D1', 1118081925: 'D2', 699218325: 'eagle', 699218324: 'portico', 699218323: 'hb', 699218322: 'tv', 699218327: 'h700', 699218318: 'B5', 699218320: 'B6' };

let raw;
if (process.argv[2] && process.argv[2] !== 'osm') raw = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
else {
  const keep = new URL('./data/osm.json', import.meta.url);
  for (const host of ['overpass-api.de', 'overpass.private.coffee', 'maps.mail.ru/osm/tools/overpass']) try {
    const r = await fetch(`https://${host}/api/interpreter`, { method: 'POST', body: new URLSearchParams({ data: QUERY }), headers: { 'User-Agent': 'map-build-script/1.0' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(r.status); raw = await r.json(); fs.writeFileSync(keep, JSON.stringify(raw)); break;
  } catch (e) { console.warn(host, 'chưa trả lời:', e.message); }
  raw ||= JSON.parse(fs.readFileSync(keep, 'utf8')); // mất mạng thì dùng bản đã lưu
}

const P = p => [Math.round((p.lon - LON0) * KX * 10) / 10, Math.round(-(p.lat - LAT0) * KY * 10) / 10]; // x đông, z nam
const [X0, Z1] = P({ lat: BOX[0], lon: BOX[1] }), [X1, Z0] = P({ lat: BOX[2], lon: BOX[3] });
const inside = ([x, z]) => x >= X0 && x <= X1 && z >= Z0 && z <= Z1;
const ring = g => { const r = g.map(P); if (r.length > 1 && r[0].join() === r.at(-1).join()) r.pop(); return r; };
const mid = r => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
const inPoly = ([x, z], r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const area = r => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
const clip = r => { // cắt đa giác theo khung (Sutherland-Hodgman)
  for (const [ax, lim, sg] of [[0, X0, 1], [0, X1, -1], [1, Z0, 1], [1, Z1, -1]]) {
    const o = [], ok = p => (p[ax] - lim) * sg >= 0;
    r.forEach((p, i) => { const q = r[(i + 1) % r.length], a = ok(p), c = ok(q);
      if (a) o.push(p);
      if (a !== c) { const t = (lim - p[ax]) / (q[ax] - p[ax]); o.push([0, 1].map(k => Math.round((p[k] + (q[k] - p[k]) * t) * 10) / 10)); } });
    r = o;
  }
  return r;
};

const els = raw.elements, spots = [];
const campus = els.filter(e => e.type === 'way' && e.geometry && !e.tags?.building && e.tags?.amenity === 'university')
  .map(e => ({ n: /Mỏ/.test(e.tags.name) ? 'humg' : /Tài chính/.test(e.tags.name) ? 'aof' : '', r: ring(e.geometry) })).filter(c => c.n);
const out = { box: [X0, Z0, X1, Z1], buildings: [], roads: [], water: [], green: [], campus, spots, src: 'OpenStreetMap contributors (ODbL)', date: raw.osm3s?.timestamp_osm_base };
const W = { motorway: 14, primary: 14, secondary: 11, tertiary: 8, residential: 5, unclassified: 5, service: 3.6, footway: 2, path: 2, pedestrian: 5 };

for (const e of els) {
  const t = e.tags || {}, key = e.type[0] + e.id;
  if (SPOTS[key]) {
    const p = e.type === 'node' ? P(e) : mid(ring(e.geometry)).map(v => Math.round(v * 10) / 10);
    spots.push({ id: key, name: SPOTS[key][0], kind: SPOTS[key][1], p });
  }
  if (e.type === 'relation' && t.natural === 'water') for (const m of e.members || []) if (m.role === 'outer' && m.geometry) { const r = clip(ring(m.geometry)); if (r.length > 2) out.water.push(r); }
  if (e.type !== 'way' || !e.geometry) continue;
  if (t.building) {
    const r = ring(e.geometry), c = mid(r);
    if (r.length < 3 || !inside(c)) continue;
    const a = area(r), camp = campus.find(k => inPoly(c, k.r))?.n || '';
    const lv = parseFloat(t['building:levels']) || (camp ? 5 : a > 1500 ? 3 : 2 + e.id % 4);
    out.buildings.push({ r, h: Math.round(Math.min(lv, 30) * 3.4 * 10) / 10, c: camp && c[1] < -400 ? 'aof2' : camp, ...(KEY[e.id] && { k: KEY[e.id] }) });
  } else if (t.highway && W[t.highway]) {
    const r = e.geometry.map(P); let run = [];
    const flush = () => { if (run.length > 1) out.roads.push({ r: run, w: W[t.highway], ...(t.name && { n: t.name }) }); run = []; };
    for (const p of r) inside(p) ? run.push(p) : flush();
    flush();
  } else if (t.natural === 'water') { const r = clip(ring(e.geometry)); if (r.length > 2) out.water.push(r); }
  else if (t.waterway) out.roads.push({ r: e.geometry.map(P).filter(inside), w: 9, water: 1 });
  else if (['park', 'garden', 'pitch'].includes(t.leisure) || ['grass', 'forest', 'farmland', 'orchard', 'plant_nursery', 'recreation_ground'].includes(t.landuse) || t.natural === 'wood') { const r = clip(ring(e.geometry)); if (r.length > 2) out.green.push(r); }
}
// Nhà còn thiếu trên OSM: dấu chân nhận diện từ ảnh vệ tinh (Overture Maps)
if (process.argv[3]) {
  const has = out.buildings.map(b => b.r), nearRoad = c => out.roads.some(q => q.r.some((p, i) => { if (!i) return false; const a = q.r[i - 1], dx = p[0] - a[0], dz = p[1] - a[1], t = Math.max(0, Math.min(1, ((c[0] - a[0]) * dx + (c[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a[0] + dx * t - c[0], a[1] + dz * t - c[1]) < q.w / 2 + .5; }));
  let n = 0;
  for (const o of JSON.parse(fs.readFileSync(process.argv[3], 'utf8'))) {
    if (o.src === 'OpenStreetMap') continue; const g = JSON.parse(o.g);
    for (const poly of g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]) {
      const r = ring(poly[0].map(([lon, lat]) => ({ lon, lat }))), c = mid(r), a = area(r);
      if (r.length < 3 || a < 14 || !inside(c) || campus.some(k => inPoly(c, k.r)) || nearRoad(c) || has.some(h => inPoly(c, h) || inPoly(mid(h), r))) continue;
      out.buildings.push({ r, h: Math.round((o.num_floors || (a > 900 ? 2 : a > 350 ? 3 : 2 + n * 7 % 4)) * 34) / 10, c: '' }); n++;
    }
  }
  out.src += ', Overture Maps Foundation'; console.log('Bổ sung', n, 'nhà');
}
for (const id in SPOTS) if (!spots.some(s => s.id === id)) console.warn('Thiếu địa điểm', id, SPOTS[id][0]);
fs.writeFileSync(new URL('../public/map.json', import.meta.url), JSON.stringify(out));
console.log(Object.fromEntries(['buildings', 'roads', 'water', 'green', 'campus', 'spots'].map(k => [k, out[k].length])), 'khung', out.box, 'nhà trong trường', out.buildings.filter(x => x.c).length);
