// Native helpers for the men pipeline (ctypes): BVH queries, ambient occlusion, a CPU preview ray
// tracer, UV rasteriser and the XPBD cloth solver. Build: build.sh. All arrays are C-contiguous.
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>
#include <algorithm>
#include <thread>
#include <atomic>
#include <functional>
#include <unordered_map>
#include <cstdint>
using std::vector;
struct V3 { float x, y, z; };
static inline V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V3 operator*(V3 a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static inline float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V3 cross(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline float len(V3 a) { return std::sqrt(dot(a, a)); }
static inline V3 norm(V3 a) { float l = len(a); return l > 1e-12f ? a * (1 / l) : V3{0, 0, 1}; }

static int NT = 6;
static void parfor(int n, const std::function<void(int, int)>& f, int grain = 256) {
  if (n <= grain) { f(0, n); return; }
  std::atomic<int> next(0);
  auto work = [&] { for (;;) { int a = next.fetch_add(grain); if (a >= n) return; f(a, std::min(n, a + grain)); } };
  vector<std::thread> t; for (int i = 1; i < NT; i++) t.emplace_back(work);
  work(); for (auto& x : t) x.join();
}

struct Box { V3 lo{1e30f, 1e30f, 1e30f}, hi{-1e30f, -1e30f, -1e30f};
  void add(V3 p) { lo.x = std::min(lo.x, p.x); lo.y = std::min(lo.y, p.y); lo.z = std::min(lo.z, p.z); hi.x = std::max(hi.x, p.x); hi.y = std::max(hi.y, p.y); hi.z = std::max(hi.z, p.z); }
  void add(const Box& b) { add(b.lo); add(b.hi); } };
struct Node { Box b; int l, r, start, count; };
struct BVH {
  vector<V3> V; vector<int> F; vector<int> idx; vector<Node> nodes;
  V3 cen(int t) const { return (V[F[3*t]] + V[F[3*t+1]] + V[F[3*t+2]]) * (1.f / 3); }
  Box tb(int t) const { Box b; b.add(V[F[3*t]]); b.add(V[F[3*t+1]]); b.add(V[F[3*t+2]]); return b; }
  int build(int s, int e, vector<V3>& c) {
    int id = (int)nodes.size(); nodes.push_back({}); Box b, cb; for (int i = s; i < e; i++) { b.add(tb(idx[i])); cb.add(c[idx[i]]); }
    nodes[id].b = b; nodes[id].l = -1; nodes[id].start = s; nodes[id].count = e - s;
    if (e - s <= 4) return id;
    V3 d = cb.hi - cb.lo; int ax = d.x > d.y ? (d.x > d.z ? 0 : 2) : (d.y > d.z ? 1 : 2);
    int m = (s + e) / 2; auto key = [&](int t) { return ((float*)&c[t])[ax]; };
    std::nth_element(idx.begin() + s, idx.begin() + m, idx.begin() + e, [&](int a, int b2) { return key(a) < key(b2); });
    int l = build(s, m, c), r = build(m, e, c); nodes[id].l = l; nodes[id].r = r; return id;
  }
  void init(const float* v, int nv, const int* f, int nf) {
    V.assign((V3*)v, (V3*)v + nv); F.assign(f, f + 3 * nf); idx.resize(nf); vector<V3> c(nf);
    for (int i = 0; i < nf; i++) { idx[i] = i; c[i] = cen(i); } nodes.clear(); nodes.reserve(2 * nf); if (nf) build(0, nf, c);
  }
  void refit() { for (int i = (int)nodes.size() - 1; i >= 0; i--) { Node& n = nodes[i]; Box b; if (n.l < 0) for (int k = 0; k < n.count; k++) b.add(tb(idx[n.start + k])); else { b.add(nodes[n.l].b); b.add(nodes[n.r].b); } n.b = b; } }
};
static float boxd2(const Box& b, V3 p) { float dx = std::max({b.lo.x - p.x, 0.f, p.x - b.hi.x}), dy = std::max({b.lo.y - p.y, 0.f, p.y - b.hi.y}), dz = std::max({b.lo.z - p.z, 0.f, p.z - b.hi.z}); return dx*dx + dy*dy + dz*dz; }
static V3 closestTri(V3 p, V3 a, V3 b, V3 c, float* w) {
  V3 ab = b - a, ac = c - a, ap = p - a; float d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) { w[0] = 1; w[1] = w[2] = 0; return a; }
  V3 bp = p - b; float d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) { w[1] = 1; w[0] = w[2] = 0; return b; }
  float vc = d1*d4 - d3*d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { float v = d1 / (d1 - d3); w[0] = 1 - v; w[1] = v; w[2] = 0; return a + ab * v; }
  V3 cp = p - c; float d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) { w[2] = 1; w[0] = w[1] = 0; return c; }
  float vb = d5*d2 - d1*d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { float v = d2 / (d2 - d6); w[0] = 1 - v; w[1] = 0; w[2] = v; return a + ac * v; }
  float va = d3*d6 - d5*d4; if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) { float v = (d4 - d3) / ((d4 - d3) + (d5 - d6)); w[0] = 0; w[1] = 1 - v; w[2] = v; return b + (c - b) * v; }
  float den = 1 / (va + vb + vc); float v = vb * den, u = vc * den; w[0] = 1 - v - u; w[1] = v; w[2] = u; return a + ab * v + ac * u;
}
template <class Skip> static int closest(const BVH& B, V3 p, float maxd, V3& q, float* w, Skip skip) {
  float best = maxd * maxd; int bt = -1; if (B.nodes.empty()) return -1; int st[64], sp = 0; st[sp++] = 0;
  while (sp) { const Node& n = B.nodes[st[--sp]]; if (boxd2(n.b, p) >= best) continue;
    if (n.l < 0) { for (int k = 0; k < n.count; k++) { int t = B.idx[n.start + k]; if (skip(t)) continue; float ww[3]; V3 c = closestTri(p, B.V[B.F[3*t]], B.V[B.F[3*t+1]], B.V[B.F[3*t+2]], ww); V3 d = p - c; float d2 = dot(d, d); if (d2 < best) { best = d2; bt = t; q = c; memcpy(w, ww, 12); } } }
    else { float dl = boxd2(B.nodes[n.l].b, p), dr = boxd2(B.nodes[n.r].b, p); if (dl < dr) { st[sp++] = n.r; st[sp++] = n.l; } else { st[sp++] = n.l; st[sp++] = n.r; } } }
  return bt;
}
static bool ray(const BVH& B, V3 o, V3 d, float tmax, bool any, float& th, int& tri, float& bu, float& bv) {
  if (B.nodes.empty()) return false; V3 inv{1 / d.x, 1 / d.y, 1 / d.z}; int st[64], sp = 0; st[sp++] = 0; bool hit = false;
  while (sp) { const Node& n = B.nodes[st[--sp]]; float x1 = (n.b.lo.x - o.x) * inv.x, x2 = (n.b.hi.x - o.x) * inv.x, y1 = (n.b.lo.y - o.y) * inv.y, y2 = (n.b.hi.y - o.y) * inv.y, z1 = (n.b.lo.z - o.z) * inv.z, z2 = (n.b.hi.z - o.z) * inv.z;
    float a = std::max({std::min(x1, x2), std::min(y1, y2), std::min(z1, z2), 0.f}), b = std::min({std::max(x1, x2), std::max(y1, y2), std::max(z1, z2), tmax}); if (a > b) continue;
    if (n.l < 0) { for (int k = 0; k < n.count; k++) { int t = B.idx[n.start + k]; V3 A = B.V[B.F[3*t]], e1 = B.V[B.F[3*t+1]] - A, e2 = B.V[B.F[3*t+2]] - A; V3 p = cross(d, e2); float det = dot(e1, p); if (std::fabs(det) < 1e-14f) continue; float id = 1 / det; V3 s = o - A; float u = dot(s, p) * id; if (u < 0 || u > 1) continue; V3 q = cross(s, e1); float v = dot(d, q) * id; if (v < 0 || u + v > 1) continue; float tt = dot(e2, q) * id; if (tt > 1e-5f && tt < tmax) { if (any) return true; tmax = tt; hit = true; th = tt; tri = t; bu = u; bv = v; } } }
    else { st[sp++] = n.l; st[sp++] = n.r; } }
  return hit;
}
static inline float hashf(uint32_t x) { x ^= x >> 16; x *= 0x7feb352d; x ^= x >> 15; x *= 0x846ca68b; x ^= x >> 16; return (x & 0xffffff) / 16777216.f; }
static V3 cosdir(V3 n, float u, float v) { float r = std::sqrt(u), ph = 6.2831853f * v; V3 t = std::fabs(n.x) > .5f ? V3{0, 1, 0} : V3{1, 0, 0}; V3 b1 = norm(cross(n, t)), b2 = cross(n, b1); return norm(b1 * (r * std::cos(ph)) + b2 * (r * std::sin(ph)) + n * std::sqrt(std::max(0.f, 1 - u))); }

extern "C" {
void set_threads(int n) { NT = n; }
void* bvh_new(const float* V, int nv, const int* F, int nf) { BVH* b = new BVH; b->init(V, nv, F, nf); return b; }
void bvh_free(void* h) { delete (BVH*)h; }
void bvh_refit(void* h, const float* V) { BVH* b = (BVH*)h; memcpy(b->V.data(), V, b->V.size() * 12); b->refit(); }
void bvh_closest(void* h, const float* P, int np, float maxd, float* q, int* tri, float* w, float* d) {
  BVH* B = (BVH*)h; parfor(np, [&](int a, int e) { for (int i = a; i < e; i++) { V3 p = ((V3*)P)[i], c{0,0,0}; float ww[3] = {0,0,0}; int t = closest(*B, p, maxd, c, ww, [](int) { return false; }); tri[i] = t; ((V3*)q)[i] = c; memcpy(w + 3*i, ww, 12); d[i] = t < 0 ? 1e9f : len(p - c); } });
}
// first hit along rays (both directions if two_sided): t, triangle, barycentric u v
void bvh_rays(void* h, const float* O, const float* D, int n, float tmax, float* t, int* tri, float* uv) {
  BVH* B = (BVH*)h; parfor(n, [&](int a, int e) { for (int i = a; i < e; i++) { float th = 1e9f, u = 0, v = 0; int k = -1; if (!ray(*B, ((V3*)O)[i], ((V3*)D)[i], tmax, false, th, k, u, v)) { th = 1e9f; k = -1; } t[i] = th; tri[i] = k; uv[2*i] = u; uv[2*i+1] = v; } });
}
void bvh_ao(void* h, const float* P, const float* N, int np, int nr, float maxd, float eps, float* out) {
  BVH* B = (BVH*)h; parfor(np, [&](int a, int e) { for (int i = a; i < e; i++) { V3 p = ((V3*)P)[i], n = norm(((V3*)N)[i]); int hit = 0; float r0 = hashf(i * 7919 + 13), r1 = hashf(i * 104729 + 7); for (int k = 0; k < nr; k++) { float u = std::fmod((k + .5f) / nr + r0 / nr, 1.f), v = std::fmod(k * 0.61803399f + r1, 1.f); V3 d = cosdir(n, u, v); float th, bu, bv; int t; if (ray(*B, p + n * eps, d, maxd, true, th, t, bu, bv)) hit++; } out[i] = 1 - (float)hit / nr; } }, 64);
}
// UV raster: tri id and barycentric per texel (row 0 = v 0)
void raster_uv(const float* UV, const int* F, int nf, int W, int H, int* tri, float* bary) {
  for (int i = 0; i < W * H; i++) tri[i] = -1;
  for (int t = 0; t < nf; t++) { const float *a = UV + 2*F[3*t], *b = UV + 2*F[3*t+1], *c = UV + 2*F[3*t+2]; float ax = a[0]*W-.5f, ay = a[1]*H-.5f, bx = b[0]*W-.5f, by = b[1]*H-.5f, cx = c[0]*W-.5f, cy = c[1]*H-.5f; float ar = (bx-ax)*(cy-ay) - (cx-ax)*(by-ay); if (std::fabs(ar) < 1e-9f) continue;
    int x0 = std::max(0, (int)std::floor(std::min({ax,bx,cx}))), x1 = std::min(W-1, (int)std::ceil(std::max({ax,bx,cx}))), y0 = std::max(0, (int)std::floor(std::min({ay,by,cy}))), y1 = std::min(H-1, (int)std::ceil(std::max({ay,by,cy})));
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { float w0 = ((bx-x)*(cy-y) - (cx-x)*(by-y)) / ar, w1 = ((cx-x)*(ay-y) - (ax-x)*(cy-y)) / ar, w2 = 1 - w0 - w1; float e = -.02f; if (w0 < e || w1 < e || w2 < e) continue; int i = y*W+x; tri[i] = t; bary[3*i] = w0; bary[3*i+1] = w1; bary[3*i+2] = w2; } }
}
// CPU preview: one key light with soft shadow, sky ambient occlusion. rgb = linear vertex colour, vn = vertex normals.
void preview(const float* V, int nv, const int* F, int nf, const float* VN, const float* RGB, const float* eye, const float* at, float vfov, const float* L, int W, int H, int ss, int nao, float* out) {
  BVH B; B.init(V, nv, F, nf); V3 E = *(V3*)eye, A = *(V3*)at, f = norm(A - E), r = norm(cross(f, {0, 1, 0})), u = cross(r, f), ld = norm(*(V3*)L); float th = std::tan(vfov * .5f);
  parfor(H, [&](int a, int e) { for (int y = a; y < e; y++) for (int x = 0; x < W; x++) { V3 acc{0,0,0}; for (int s = 0; s < ss; s++) { uint32_t sd = (y * W + x) * 31 + s; float jx = hashf(sd * 3 + 1), jy = hashf(sd * 5 + 2); V3 d = norm(f + r * ((2 * (x + jx) / W - 1) * th * W / H) + u * ((1 - 2 * (y + jy) / H) * th)); float t = 1e9, bu, bv; int k; V3 col{.18f,.19f,.2f};
        if (ray(B, E, d, 1e9, false, t, k, bu, bv)) { const int* i = F + 3*k; V3 p = E + d * t; float w = 1 - bu - bv; const V3 *n3 = (V3*)VN, *c3 = (V3*)RGB; V3 n = norm(n3[i[0]]*w + n3[i[1]]*bu + n3[i[2]]*bv), c = c3[i[0]]*w + c3[i[1]]*bu + c3[i[2]]*bv; V3 g = norm(cross(B.V[i[1]] - B.V[i[0]], B.V[i[2]] - B.V[i[0]])); if (dot(g, d) > 0) g = g * -1.f; if (dot(n, d) > 0.2f) n = n * -1.f; V3 o = p + g * 1e-4f; float dif = 0; float a1, a2, a3; int a4; V3 l2 = norm(ld + V3{hashf(sd*7)-.5f, hashf(sd*11)-.5f, hashf(sd*13)-.5f} * .08f); float nl = dot(n, l2); if (nl > 0 && dot(g, l2) > 0 && !ray(B, o, l2, 1e9, true, a1, a4, a2, a3)) dif = nl; float sky = 0; for (int q = 0; q < nao; q++) { V3 dd = cosdir(n, hashf(sd*17+q*3), hashf(sd*19+q*7)); if (!ray(B, o, dd, 2.f, true, a1, a4, a2, a3)) sky += .7f + .5f * dd.y; } sky /= std::max(1, nao); V3 hv = norm(l2 - d); float sp = dif > 0 ? std::pow(std::max(0.f, dot(n, hv)), 40.f) * .06f : 0; col = V3{c.x * (dif * 2.6f + sky * .55f) + sp, c.y * (dif * 2.45f + sky * .58f) + sp, c.z * (dif * 2.2f + sky * .65f) + sp}; }
        acc = acc + col; } ((V3*)out)[y * W + x] = acc * (1.f / ss); } }, 4);
}

// ---------------------------------------------------------------- XPBD cloth
struct Cloth {
  int n; vector<V3> x, v, px; vector<float> im;
  vector<int> e; vector<float> eL, eC, eCc;           // edges: rest, compliance (tension), compliance (compression)
  vector<int> b; vector<float> bw, bC;                // bending: 4 ids, 4 weights, compliance
  vector<int> tri; vector<float> thick;               // own triangles; per vertex collision offset
  vector<int> pin; vector<int> pinT; vector<float> pinW, pinO, pinC;   // pins to the body: triangle, bary, normal offset, compliance
  vector<int> st; vector<float> stL, stC;             // extra links (buttons, straps): pair, rest, compliance
  vector<char> selfOff;
  float drag = 0.6f, rdamp = 0.02f, mu = 0.45f, selfT = 0.004f; int selfOn = 1; float g = -9.81f;
};
void* cloth_new(int n, const float* x, const float* mass) { Cloth* c = new Cloth; c->n = n; c->x.assign((V3*)x, (V3*)x + n); c->px = c->x; c->v.assign(n, {0,0,0}); c->im.resize(n); for (int i = 0; i < n; i++) c->im[i] = mass[i] > 0 ? 1 / mass[i] : 0; c->thick.assign(n, .004f); c->selfOff.assign(n, 0); return c; }
void cloth_free(void* h) { delete (Cloth*)h; }
void cloth_edges(void* h, int m, const int* e, const float* L, const float* C, const float* Cc) { Cloth* c = (Cloth*)h; c->e.assign(e, e + 2*m); c->eL.assign(L, L + m); c->eC.assign(C, C + m); c->eCc.assign(Cc, Cc + m); }
void cloth_bend(void* h, int m, const int* b, const float* w, const float* C) { Cloth* c = (Cloth*)h; c->b.assign(b, b + 4*m); c->bw.assign(w, w + 4*m); c->bC.assign(C, C + m); }
void cloth_tris(void* h, int m, const int* t, const float* thick, const char* off) { Cloth* c = (Cloth*)h; c->tri.assign(t, t + 3*m); c->thick.assign(thick, thick + c->n); c->selfOff.assign(off, off + c->n); }
void cloth_pins(void* h, int m, const int* id, const int* t, const float* w, const float* o, const float* C) { Cloth* c = (Cloth*)h; c->pin.assign(id, id + m); c->pinT.assign(t, t + m); c->pinW.assign(w, w + 3*m); c->pinO.assign(o, o + m); c->pinC.assign(C, C + m); }
void cloth_links(void* h, int m, const int* p, const float* L, const float* C) { Cloth* c = (Cloth*)h; c->st.assign(p, p + 2*m); c->stL.assign(L, L + m); c->stC.assign(C, C + m); }
void cloth_params(void* h, float drag, float rdamp, float mu, float selfT, int selfOn, float g) { Cloth* c = (Cloth*)h; c->drag = drag; c->rdamp = rdamp; c->mu = mu; c->selfT = selfT; c->selfOn = selfOn; c->g = g; }
void cloth_get(void* h, float* x) { Cloth* c = (Cloth*)h; memcpy(x, c->x.data(), 12 * c->n); }
void cloth_set(void* h, const float* x) { Cloth* c = (Cloth*)h; memcpy(c->x.data(), x, 12 * c->n); std::fill(c->v.begin(), c->v.end(), V3{0,0,0}); }

// Advance one frame: collider moves linearly from A to B (nv verts, faces F). maxPush limits depenetration per substep.
void cloth_frame(void* h, const float* A, const float* Bv, int nv, const int* F, int nf, float dt, int sub, int iters, float maxPush) {
  Cloth& c = *(Cloth*)h; float dts = dt / sub; float idt2 = 1 / (dts * dts); const V3 *a = (V3*)A, *b = (V3*)Bv;
  static thread_local BVH B; vector<V3> cur(nv), prv(nv); int n = c.n; vector<int> ct(n, -1); vector<float> cw(3*n);
  bool same = (int)B.F.size() == 3*nf && (int)B.V.size() == nv && memcmp(B.F.data(), F, 12 * nf) == 0; if (!same) B.init(A, nv, F, nf);
  // self collision candidates, once per frame
  struct SC { int p, t; float side; }; vector<SC> sc; BVH S; const int Q = 3;
  vector<V3> tn;
  auto selfFind = [&] { sc.clear(); int nt = (int)c.tri.size() / 3; S.init((float*)c.x.data(), n, c.tri.data(), nt); vector<vector<SC>> loc(n); parfor(n, [&](int s, int e) { for (int i = s; i < e; i++) { if (c.selfOff[i] == 1) continue; V3 p = c.x[i]; float R = c.selfT * 2.2f; int stk[64], sp = 0; stk[sp++] = 0; int found = 0; while (sp && found < Q * 2) { const Node& nd = S.nodes[stk[--sp]]; if (boxd2(nd.b, p) > R * R) continue; if (nd.l < 0) { for (int k = 0; k < nd.count; k++) { int t = S.idx[nd.start + k]; const int* f = &c.tri[3*t]; if (f[0] == i || f[1] == i || f[2] == i) continue; if (c.selfOff[f[0]] == 1) continue; float w[3]; V3 q = closestTri(p, c.x[f[0]], c.x[f[1]], c.x[f[2]], w); V3 d = p - q; float l2 = dot(d, d); if (l2 > R * R) continue; V3 nn = norm(cross(c.x[f[1]] - c.x[f[0]], c.x[f[2]] - c.x[f[0]])); float sd = dot(d, nn); if (std::fabs(sd) < .35f * std::sqrt(l2)) continue; // sideways neighbour in the same sheet
              loc[i].push_back({i, t, sd >= 0 ? 1.f : -1.f}); found++; } } else { stk[sp++] = nd.l; stk[sp++] = nd.r; } } } });
    for (auto& l : loc) for (auto& s : l) sc.push_back(s); };
  int ne = (int)c.eL.size(), nb = (int)c.bC.size(), np = (int)c.pin.size(), ns = (int)c.stL.size();
  float damp = std::exp(-c.drag * dts);
  for (int i = 0; i < nv; i++) cur[i] = a[i];
  for (int s = 0; s < sub; s++) {
    prv = cur; float al = (float)(s + 1) / sub; for (int i = 0; i < nv; i++) cur[i] = a[i] * (1 - al) + b[i] * al;
    if (s % 4 == 0) { memcpy(B.V.data(), cur.data(), 12 * nv); B.refit(); parfor(n, [&](int st, int en) { for (int i = st; i < en; i++) { V3 q; float w[3]; ct[i] = closest(B, c.x[i], .06f, q, w, [](int) { return false; }); if (ct[i] >= 0) memcpy(&cw[3*i], w, 12); } }, 512); if (c.selfOn && (s % 8 == 0)) selfFind(); }
    for (int i = 0; i < n; i++) { c.px[i] = c.x[i]; if (c.im[i] == 0) continue; c.v[i] = c.v[i] * damp; c.v[i].y += c.g * dts; c.x[i] = c.x[i] + c.v[i] * dts; }
    for (int it = 0; it < iters; it++) {
      for (int k = 0; k < ne; k++) { int i = c.e[2*k], j = c.e[2*k+1]; V3 d = c.x[i] - c.x[j]; float l = len(d); if (l < 1e-9f) continue; float C = l - c.eL[k]; float w = c.im[i] + c.im[j]; float co = (C > 0 ? c.eC[k] : c.eCc[k]) * idt2; float lam = -C / (w + co); V3 g = d * (lam / l); c.x[i] = c.x[i] + g * c.im[i]; c.x[j] = c.x[j] - g * c.im[j]; }
      for (int k = 0; k < nb; k++) { const int* i = &c.b[4*k]; const float* w = &c.bw[4*k]; V3 s2 = c.x[i[0]]*w[0] + c.x[i[1]]*w[1] + c.x[i[2]]*w[2] + c.x[i[3]]*w[3]; float C = len(s2); if (C < 1e-9f) continue; float ws = c.im[i[0]]*w[0]*w[0] + c.im[i[1]]*w[1]*w[1] + c.im[i[2]]*w[2]*w[2] + c.im[i[3]]*w[3]*w[3]; float lam = -1.f / (ws + c.bC[k] * idt2); for (int q = 0; q < 4; q++) c.x[i[q]] = c.x[i[q]] + s2 * (lam * c.im[i[q]] * w[q]); }
      for (int k = 0; k < ns; k++) { int i = c.st[2*k], j = c.st[2*k+1]; V3 d = c.x[i] - c.x[j]; float l = len(d); if (l < 1e-9f) continue; float C = l - c.stL[k]; if (C <= 0) continue; float lam = -C / (c.im[i] + c.im[j] + c.stC[k] * idt2); V3 g = d * (lam / l); c.x[i] = c.x[i] + g * c.im[i]; c.x[j] = c.x[j] - g * c.im[j]; }
      for (int k = 0; k < np; k++) { int i = c.pin[k]; const int* f = F + 3 * c.pinT[k]; const float* w = &c.pinW[3*k]; V3 q = cur[f[0]]*w[0] + cur[f[1]]*w[1] + cur[f[2]]*w[2]; V3 nn = norm(cross(cur[f[1]] - cur[f[0]], cur[f[2]] - cur[f[0]])); q = q + nn * c.pinO[k]; V3 d = q - c.x[i]; float r = c.im[i] / (c.im[i] + c.pinC[k] * idt2); c.x[i] = c.x[i] + d * r; }
      for (auto& q : sc) { const int* f = &c.tri[3*q.t]; float w[3]; V3 p = c.x[q.p]; V3 cp = closestTri(p, c.x[f[0]], c.x[f[1]], c.x[f[2]], w); V3 nn = norm(cross(c.x[f[1]] - c.x[f[0]], c.x[f[2]] - c.x[f[0]])) * q.side; float d = dot(p - cp, nn); float lat = len((p - cp) - nn * d); if (lat > c.selfT * 1.5f) continue; float C = c.selfT - d; if (C <= 0) continue; C = std::min(C, maxPush); float ws = c.im[q.p] + c.im[f[0]]*w[0]*w[0] + c.im[f[1]]*w[1]*w[1] + c.im[f[2]]*w[2]*w[2]; if (ws <= 0) continue; float lam = C / ws; c.x[q.p] = c.x[q.p] + nn * (lam * c.im[q.p]); for (int j = 0; j < 3; j++) c.x[f[j]] = c.x[f[j]] - nn * (lam * c.im[f[j]] * w[j]);
        // friction between layers
        V3 rel = (c.x[q.p] - c.px[q.p]) - ((c.x[f[0]] - c.px[f[0]])*w[0] + (c.x[f[1]] - c.px[f[1]])*w[1] + (c.x[f[2]] - c.px[f[2]])*w[2]); rel = rel - nn * dot(rel, nn); float rl = len(rel); if (rl > 1e-9f) { float m = std::min(1.f, c.mu * C / rl); c.x[q.p] = c.x[q.p] - rel * (m * c.im[q.p] / ws); } }
      for (int i = 0; i < n; i++) { if (ct[i] < 0 || c.im[i] == 0) continue; const int* f = F + 3*ct[i]; const float* w = &cw[3*i]; V3 q = cur[f[0]]*w[0] + cur[f[1]]*w[1] + cur[f[2]]*w[2]; V3 nn = norm(cross(cur[f[1]] - cur[f[0]], cur[f[2]] - cur[f[0]])); V3 dv = c.x[i] - q; float d = dot(dv, nn); if (d < -.05f) continue; float C = c.thick[i] - d; if (C <= 0) continue; float push = std::min(C, maxPush); c.x[i] = c.x[i] + nn * push;
        V3 q0 = prv[f[0]]*w[0] + prv[f[1]]*w[1] + prv[f[2]]*w[2]; V3 rel = (c.x[i] - c.px[i]) - (q - q0); rel = rel - nn * dot(rel, nn); float rl = len(rel); if (rl > 1e-9f) { float m = std::min(1.f, c.mu * push / rl + (push > 0 ? .02f : 0)); c.x[i] = c.x[i] - rel * m; } }
    }
    for (int i = 0; i < n; i++) { c.v[i] = (c.x[i] - c.px[i]) * (1 / dts); float l = len(c.v[i]); if (l > 6) c.v[i] = c.v[i] * (6 / l); }
    // internal damping: relative velocity along edges
    if (c.rdamp > 0) for (int k = 0; k < ne; k++) { int i = c.e[2*k], j = c.e[2*k+1]; V3 d = (c.v[i] - c.v[j]) * (c.rdamp * .5f); c.v[i] = c.v[i] - d; c.v[j] = c.v[j] + d; }
  }
}
}
