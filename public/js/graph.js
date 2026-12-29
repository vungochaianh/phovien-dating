// Đồ thị đường đi bộ dựng từ dữ liệu đường thật, tìm đường ngắn nhất bằng Dijkstra.
export function buildGraph(roads) {
  const ids = new Map(), pts = [], adj = [];
  const node = p => { const k = p[0].toFixed(1) + ',' + p[1].toFixed(1); let i = ids.get(k); if (i === undefined) { i = pts.length; ids.set(k, i); pts.push(p); adj.push([]); } return i; };
  for (const { r, water } of roads) if (!water) for (let i = 1; i < r.length; i++) {
    const [a, b] = [r[i - 1], r[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 12));
    let prev = node(a);
    for (let k = 1; k <= n; k++) {
      const cur = k === n ? node(b) : node([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
      if (cur !== prev) { adj[prev].push([cur, L / n]); adj[cur].push([prev, L / n]); }
      prev = cur;
    }
  }
  // chỉ bám vào mảng đường liền nhau lớn nhất để luôn tìm được lối
  const comp = new Int32Array(pts.length).fill(-1); let best = 0, bestN = 0;
  for (let s = 0; s < pts.length; s++) if (comp[s] < 0) {
    const st = [s]; comp[s] = s; let n = 0;
    while (st.length) { const u = st.pop(); n++; for (const [v] of adj[u]) if (comp[v] < 0) { comp[v] = s; st.push(v); } }
    if (n > bestN) { bestN = n; best = s; }
  }
  const snap = p => { let b = 0, d = Infinity; pts.forEach((q, i) => { if (comp[i] !== best) return; const e = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (e < d) { d = e; b = i; } }); return b; };
  const route = (from, to) => {
    const s = snap(from), t = snap(to), dist = new Float64Array(pts.length).fill(Infinity), prev = new Int32Array(pts.length).fill(-1), heap = [[0, s]];
    dist[s] = 0;
    while (heap.length) {
      const [d, u] = heap[0], last = heap.pop();
      if (heap.length) { heap[0] = last; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } }
      if (u === t) break;
      if (d > dist[u]) continue;
      for (const [v, w] of adj[u]) if (d + w < dist[v]) {
        dist[v] = d + w; prev[v] = u; heap.push([d + w, v]);
        for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; }
      }
    }
    const path = [to]; for (let u = t; u >= 0; u = prev[u]) path.push(pts[u]); path.push(from); path.reverse();
    const len = dist[t] + Math.hypot(pts[s][0] - from[0], pts[s][1] - from[1]) + Math.hypot(pts[t][0] - to[0], pts[t][1] - to[1]);
    return { path, len, min: Math.max(1, Math.round(len / 75)) };
  };
  return { pts, adj, route, main: i => comp[i] === best };
}
