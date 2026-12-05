'use strict';
/* ---------- クリーチャーステージ: 世界と体 ----------
   世界の単位は 1 = 約 0.42 mm(手のひら大の生き物が 250 前後)。左が水、右へ陸が広がる浜辺。
   体はすべて楕円体の並び(1 個 = 16 個の数): x, y, z, つぶれ / 横半径, 縦半径, 向き, 材質 / 色 r, g, b, 体に沿った位置 / 種, 中心の横ずれ, 部分の値, 体の半径 */
const CRW = (() => {
  const WW = 3584, WH = 2560, TILE = 512;
  const SHORE = [980, .3];
  // GPU と同じ雑音(水ぎわを歩く判定を絵と合わせる)
  const h21 = (x, y) => { const qx = (Math.floor(x) + 65536) >>> 0, qy = (Math.floor(y) + 65536) >>> 0; let h = (Math.imul(qx, 1597334677) ^ Math.imul(qy, 3812015801)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; return (h >>> 0) / 4294967295; };
  const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = h21(ix, iy), b = h21(ix + 1, iy), c = h21(ix, iy + 1), d = h21(ix + 1, iy + 1); return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy; };
  const fbm = (x, y, o) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += vn(x, y) * a; t += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.3; a *= .5; } return s / t; };
  const shoreF = (x, y) => x - (SHORE[0] - SHORE[1] * y) + (fbm(x / 180, y / 180, 3) - .5) * 70;
  const depthAt = (x, y) => { const f = shoreF(x, y); if (f >= 0) return 0; return -(f * .085 + (fbm(x / 220, y / 220, 4) - .5) * 10); };

  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  class Inst {
    constructor(cap) { this.a = new Float32Array(cap * 16); this.n = 0; this.cap = cap; }
    push(x, y, z, flat, rx, ry, ang, mat, c, s = 0, seed = 0, lat0 = 0, p1 = 0, p2 = 1) {
      if (this.n >= this.cap) { const b = new Float32Array(this.cap * 2 * 16); b.set(this.a); this.a = b; this.cap *= 2; }
      const o = this.n++ * 16, a = this.a;
      a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = flat; a[o + 4] = rx; a[o + 5] = ry; a[o + 6] = ang; a[o + 7] = mat;
      a[o + 8] = c[0]; a[o + 9] = c[1]; a[o + 10] = c[2]; a[o + 11] = s; a[o + 12] = seed; a[o + 13] = lat0; a[o + 14] = p1; a[o + 15] = p2;
    }
    clear() { this.n = 0; }
  }
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  // 2 点を球の列でつなぐ
  function capsule(I, A, B, ra, rb, flat, mat, col, seed, lu0 = 0, lu1 = 1) {
    const L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), n = Math.max(2, Math.ceil(L / Math.max(.9, Math.min(ra, rb) * .5)));
    const ang = Math.atan2(B[1] - A[1], B[0] - A[0]);
    for (let i = 0; i <= n; i++) { const t = i / n, P = lerp3(A, B, t), r = ra + (rb - ra) * t; I.push(P[0], P[1], P[2], flat, r, r, ang, mat, col, L * t, seed, 0, lu0 + (lu1 - lu0) * t, r); }
  }

  /* ---------- 動かない小物 ---------- */
  function buildProps() {
    const R = rng(12345), P = new Inst(140000);
    const moss = [], grassC = [], nests = [{ x: 1500, y: 1350, r: 62, home: true }, { x: 2720, y: 820, r: 58 }], bushes = [];
    const land = (x, y, fmin) => shoreF(x, y) > fmin;
    const nearNest = (x, y, m) => nests.some(n => Math.hypot(x - n.x, y - n.y) < n.r + m);
    while (moss.length < 22) { const x = R() * WW, y = R() * WH; if (land(x, y, 170) && !nearNest(x, y, 120)) moss.push([x, y, 50 + R() * 75]); }
    // 草の株
    const grass = (cx, cy, n, lean, dry) => {
      for (let b = 0; b < n; b++) {
        let a = R() < .3 ? R() * Math.PI * 2 : lean + (R() + R() + R() - 1.5) * 1.3;
        const L = 30 + R() * 85, curl = (R() < .5 ? -1 : 1) * (.003 + R() * .01), peak = 3 + R() * 10, w0 = 1 + R() * .7, dead = R() < dry, g = .85 + R() * .3;
        const c0 = dead ? [.50, .43, .28] : [.20, .30, .12], c1 = dead ? [.72, .64, .45] : [.50, .54, .26];
        let x = cx + (R() - .5) * 8, y = cy + (R() - .5) * 8; const steps = Math.floor(L / 2), seed = R() * 50;
        for (let i = 0; i < steps; i++) {
          const t = i / steps; a += curl * 2 * (1 + 1.6 * t); x += Math.cos(a) * 2; y += Math.sin(a) * 2;
          const z = peak * Math.sin(Math.PI * Math.min(1, t * 1.25)) * (1 - .55 * t) + 1.2, r = w0 * (1 - .75 * t) + .4;
          const c = [(c0[0] + (c1[0] - c0[0]) * t) * g, (c0[1] + (c1[1] - c0[1]) * t) * g, (c0[2] + (c1[2] - c0[2]) * t) * g];
          P.push(x, y, z - r * .5, .5, r * 1.15, r, a, 52, c, 0, seed);
        }
      }
    };
    while (grassC.length < 34) { const x = R() * WW, y = R() * WH; if (land(x, y, 190) && !nearNest(x, y, 140)) { grassC.push([x, y]); grass(x, y, 50 + (R() * 35 | 0), R() * Math.PI * 2, .35); } }
    // 実のなる株
    while (bushes.length < 11) { const x = 300 + R() * (WW - 600), y = 200 + R() * (WH - 400); if (land(x, y, 230) && !nearNest(x, y, 160)) { bushes.push({ x, y }); grass(x, y, 40, R() * 6.3, .15); } }
    // 小石: 水ぎわに多い
    let k = 0;
    while (k < 300) {
      const x = R() * WW, y = R() * WH, f = shoreF(x, y);
      if (f < 4 || (f > 260 && R() < .8) || nearNest(x, y, 30)) continue; k++;
      const rx = (3 + R() * 12) * (R() < .1 ? 1.7 : 1), ry = rx * (.55 + R() * .4);
      const pal = [[.58, .56, .52], [.44, .41, .37], [.66, .60, .50], [.36, .37, .37], [.72, .70, .66], [.52, .42, .34]][R() * 6 | 0];
      P.push(x, y, -rx * .12, .62, rx, ry, R() * Math.PI, 50, pal, 0, R() * 100, 0, f < 60 ? .3 : .08);
    }
    // 小枝・落ち葉・細かいくず
    const twig = (x, y, a, L, r, col, mat = 51) => { const n = Math.ceil(L / Math.max(.9, r * .6)); for (let i = 0; i <= n; i++) { const t = i / n; P.push(x + Math.cos(a) * L * t, y + Math.sin(a) * L * t, r * .2, .9, r * (1 - .3 * t), r * (1 - .3 * t), a, mat, col, L * t, x % 50); } };
    for (let i = 0; i < 46; i++) { const x = R() * WW, y = R() * WH; if (!land(x, y, 40)) continue; twig(x, y, R() * Math.PI, 50 + R() * 110, 1.8 + R() * 1.8, [.40 * (.94 + R() * .12), .30, .20]); }
    for (let i = 0; i < 40; i++) {
      const x = R() * WW, y = R() * WH; if (!land(x, y, 120)) continue; const L = 42 + R() * 36, a = R() * Math.PI * 2;
      P.push(x, y, 0, 1, L / 2, L * .22, a, 53, [[.50, .32, .17], [.62, .46, .24], [.44, .36, .22], [.56, .38, .18]][i % 4], 0, R() * 100);
      twig(x - Math.cos(a) * L * .5, y - Math.sin(a) * L * .5, a + Math.PI, L * .16, .8, [.4, .3, .2]);
    }
    for (let i = 0; i < 1500; i++) {
      const x = R() * WW, y = R() * WH, f = shoreF(x, y); if (f < 20) continue;
      const c = [[.26, .20, .14], [.36, .30, .20], [.18, .16, .12], [.55, .50, .40]][R() * 4 | 0];
      if (R() < .5) twig(x, y, R() * Math.PI, 3 + R() * 7, .4 + R() * .4, c); else { const r = .8 + R() * 1.6; P.push(x, y, 0, .5, r, r * (.6 + R() * .4), R() * 3, 50, c, 0, R() * 100, 0, .05); }
    }
    // 巣: 盛り土の輪に沿って寝かせた枯れ草と、卵
    for (const n of nests) {
      for (let i = 0; i < 170; i++) { const a = R() * Math.PI * 2, rr = n.r + (R() + R() - 1) * 14, L = 18 + R() * 22, ta = a + Math.PI / 2 + (R() - .5) * .7;
        twig(n.x + Math.cos(a) * rr - Math.cos(ta) * L / 2, n.y + Math.sin(a) * rr - Math.sin(ta) * L / 2, ta, L, .9 + R() * .7, [.62 + R() * .1, .52, .34], 56); }
      if (n.home) for (let e = 0; e < 4; e++) { const a = e * 1.57 + R() * .4, d = 6 + R() * 16; P.push(n.x + Math.cos(a) * d, n.y + Math.sin(a) * d, 2, .95, 12, 9, a, 54, [.86, .82, .70], 0, R() * 100); }
      else for (let e = 0; e < 3; e++) { const a = e * 2.1 + R() * .4, d = 8 + R() * 14; P.push(n.x + Math.cos(a) * d, n.y + Math.sin(a) * d, 2, .9, 15, 12, a, 54, [.80, .78, .66], 0, R() * 100); }
    }
    return { P, moss, nests, bushes };
  }

  /* ---------- 体の形 ----------
     prof: 頭の先(0)からしっぽの先(1)までの、半径(体長に対する比)と、上下のつぶれ */
  const AMPH = [[0, 8, .55], [.037, 16, .55], [.080, 23, .55], [.123, 27, .58], [.173, 25, .62], [.228, 31, .62], [.302, 36, .62], [.383, 37, .62], [.463, 35, .62], [.531, 30, .64], [.586, 23, .7], [.667, 16, .8], [.759, 10, .9], [.852, 6, .9], [.938, 3.6, .9], [1, 2, .9]].map(([t, r, f]) => [t, r / 324, f]);
  const PRED = [[0, 9, .7], [.035, 17, .72], [.07, 22, .75], [.11, 20, .8], [.15, 16, .82], [.2, 20, .8], [.26, 29, .78], [.33, 34, .78], [.40, 34, .78], [.47, 30, .8], [.54, 22, .85], [.64, 14, .9], [.75, 9, .9], [.86, 5, .9], [1, 2, .9]].map(([t, r, f]) => [t, r / 324, f]);
  const SPECIES = {
    amph: { len: 250, prof: AMPH, body: 10, limb: 11, col: [.36, .34, .21], limbCol: [.42, .38, .25], eye: [.42, .32, .10], eyeR: .02, spine: [.56, .52, .40], spines: [.23, .62], fore: .25, hind: .56, toes: [4, 5] },
    pred: { len: 430, prof: PRED, body: 40, limb: 41, col: [.24, .23, .21], limbCol: [.22, .21, .19], eye: [.55, .40, .08], eyeR: .011, spine: [.36, .32, .26], spines: [.18, .58], fore: .27, hind: .5, toes: [3, 3] },
  };
  const prof = (P, t) => { for (let i = 1; i < P.length; i++) if (t <= P[i][0]) { const a = P[i - 1], b = P[i], k = (t - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; } return [P[P.length - 1][1], P[P.length - 1][2]]; };
  /* 姿勢: lift = 腰の高さ(体長比)、pitch = 胴の起き上がり、biped = 前脚を腕にする */
  const POSES = {
    sprawl: { lift: 0, pitch: 0, biped: 0, tailUp: 0 },
    balance: { lift: .26, pitch: .12, biped: 1, tailUp: .7 },
    upright: { lift: .23, pitch: 1.35, biped: 1, tailUp: .35 },
  };

  function mkTetra(kind, x, y, a, pose) {
    const S = SPECIES[kind], len = S.len, N = 18, gap = len / (N - 1);
    const c = { kind, S, x, y, a, v: 0, len, nodes: [], pose, pp: Object.assign({}, POSES[pose]), legs: [], t: Math.random() * 10, seed: Math.random() * 100, walk: 0 };
    for (let i = 0; i < N; i++) c.nodes.push({ x: x - Math.cos(a) * gap * i, y: y - Math.sin(a) * gap * i });
    const L = S.fore, H = S.hind;
    for (const [gt, side, fore] of [[L, 1, 1], [L, -1, 1], [H, 1, 0], [H, -1, 0]]) c.legs.push({ gt, side, fore, foot: null, from: null, to: null, st: 0, stepping: false, lastPrint: 0 });
    return c;
  }
  // 体の芯をたどる(頭が先頭)。節と節の角度に上限を設けて、折れ重ならないようにする
  function followChain(c) {
    const n = c.nodes, gap = c.len / (n.length - 1), bend = .32;
    n[0].x = c.x; n[0].y = c.y; let prev = c.a + Math.PI;
    for (let i = 1; i < n.length; i++) {
      let a = Math.atan2(n[i].y - n[i - 1].y, n[i].x - n[i - 1].x); let d = a - prev; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      if (Math.abs(d) > bend) a = prev + Math.sign(d) * bend;
      n[i].x = n[i - 1].x + Math.cos(a) * gap; n[i].y = n[i - 1].y + Math.sin(a) * gap; prev = a;
    }
  }
  const chainAt = (c, t) => { const n = c.nodes, f = t * (n.length - 1), i = Math.min(n.length - 2, Math.floor(f)), k = f - i; return { x: n[i].x + (n[i + 1].x - n[i].x) * k, y: n[i].y + (n[i + 1].y - n[i].y) * k, a: Math.atan2(n[i].y - n[i + 1].y, n[i].x - n[i + 1].x) }; };

  // 体の点(t): 姿勢に応じて、腰より前は起こし、しっぽは後ろへ流す
  function bodyPoint(c, t) {
    const S = c.S, len = c.len, pp = c.pp, th = S.hind, hip = chainAt(c, th), P = chainAt(c, t), [rr, fl] = prof(S.prof, t);
    const r = rr * len, und = c.pp.biped < .5 ? Math.sin(t * 7 - c.walk * 1.2) * len * .014 * (1 - pp.biped) : 0;
    let x, y, z;
    const lift = pp.lift * len;
    if (t < th) {
      const l = (th - t) * len, cp = Math.cos(pp.pitch), sp = Math.sin(pp.pitch);
      x = hip.x + (P.x - hip.x) * cp; y = hip.y + (P.y - hip.y) * cp;
      z = lift + l * sp + r * .3 + 1 + (pp.pitch > .5 ? 0 : Math.max(0, .12 - t) * len * .3 * pp.biped);
    } else {
      x = P.x; y = P.y;
      const k = (t - th) / (1 - th);
      z = lift * (1 - k * (1 - pp.tailUp * .6)) + r * .3 + 1;
    }
    x += -Math.sin(P.a) * und; y += Math.cos(P.a) * und;
    return { x, y, z, r, fl, a: P.a };
  }

  // 2 本の骨で、付け根から足先へ届く関節の位置を求める
  function ik(A, F, L1, L2, hint) {
    let dx = F[0] - A[0], dy = F[1] - A[1], dz = F[2] - A[2], d = Math.hypot(dx, dy, dz);
    const mx = (L1 + L2) * .995; if (d > mx) { const k = mx / d; F = [A[0] + dx * k, A[1] + dy * k, A[2] + dz * k]; dx *= k; dy *= k; dz *= k; d = mx; }
    d = Math.max(d, .001); const ux = dx / d, uy = dy / d, uz = dz / d;
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(L1 * L1 - a * a, 0));
    let hx = hint[0], hy = hint[1], hz = hint[2]; const dd = hx * ux + hy * uy + hz * uz; hx -= ux * dd; hy -= uy * dd; hz -= uz * dd;
    const hl = Math.hypot(hx, hy, hz) || 1; hx /= hl; hy /= hl; hz /= hl;
    return [[A[0] + ux * a + hx * h, A[1] + uy * a + hy * h, A[2] + uz * a + hz * h], F];
  }

  // 脚: 地面に足を置いたまま体が進み、元の位置から離れすぎたら一歩出す
  function updateLegs(c, dt, onStep) {
    const len = c.len, pp = c.pp, sp = Math.abs(c.v), dur = Math.max(.13, Math.min(.3, .32 - sp / len * .25));
    const ca = Math.cos(c.a), sa = Math.sin(c.a);
    for (const L of c.legs) {
      const isArm = L.fore && pp.biped > .5;
      const g = bodyPoint(c, L.gt), ga = Math.cos(g.a), gs = Math.sin(g.a);
      let fwd, lat;
      if (pp.biped > .5) { fwd = .015; lat = .135; } else { fwd = L.fore ? .075 : -.05; lat = L.fore ? .24 : .26; }
      L.rest = [g.x + ga * fwd * len - gs * lat * len * L.side, g.y + gs * fwd * len + ga * lat * len * L.side];
      if (isArm) { L.foot = null; L.stepping = false; continue; }
      if (!L.foot) L.foot = [L.rest[0], L.rest[1], 0];
      if (L.stepping) {
        L.st += dt / dur; const k = Math.min(1, L.st), e = k * k * (3 - 2 * k);
        L.foot = [L.from[0] + (L.to[0] - L.from[0]) * e, L.from[1] + (L.to[1] - L.from[1]) * e, Math.sin(Math.PI * k) * len * (.035 + pp.biped * .03)];
        if (k >= 1) { L.stepping = false; L.foot[2] = 0; if (onStep) onStep(c, L); }
      } else {
        const d = Math.hypot(L.foot[0] - L.rest[0], L.foot[1] - L.rest[1]), lim = len * (pp.biped > .5 ? .1 : .085) + sp * dur * .35;
        if (d > lim || (sp < 2 && d > len * .03)) {
          const others = c.legs.filter(o => o !== L && !(o.fore && pp.biped > .5));
          const pair = pp.biped > .5 ? others : others.filter(o => o.fore !== L.fore && o.side === L.side || o.fore === L.fore && o.side !== L.side);
          if (!pair.some(o => o.stepping)) {
            L.stepping = true; L.st = 0; L.from = L.foot.slice();
            L.to = [L.rest[0] + ca * c.v * dur * .55, L.rest[1] + sa * c.v * dur * .55, 0];
          }
        }
      }
    }
  }

  // 1 体ぶんの楕円体を並べる
  function emitTetra(I, c) {
    const S = c.S, len = c.len, pp = c.pp, col = S.col.slice();
    if (c.hurt > 0) { col[0] += c.hurt * .25; }
    let s = 0, prev = null;
    const nb = Math.ceil(len / 1.6);
    for (let i = 0; i <= nb; i++) {
      const t = i / nb, b = bodyPoint(c, t);
      if (prev) s += Math.hypot(b.x - prev.x, b.y - prev.y);
      prev = b;
      const head = Math.max(0, Math.min(1, (.17 - t) / .07));
      I.push(b.x, b.y, b.z, b.fl, b.r, b.r, b.a, S.body, col, s, c.seed, 0, head, b.r);
    }
    // 目
    const hb = bodyPoint(c, .074), ha = hb.a;
    for (const sd of [1, -1]) {
      const ex = hb.x - Math.sin(ha) * len * .052 * sd + Math.cos(ha) * len * .01, ey = hb.y + Math.cos(ha) * len * .052 * sd + Math.sin(ha) * len * .01;
      I.push(ex, ey, hb.z + hb.r * hb.fl * .7, 1, len * S.eyeR, len * S.eyeR, ha, 12, S.eye, 0, c.seed);
    }
    // 背中のとげ
    for (let t = S.spines[0]; t <= S.spines[1]; t += .045) {
      const b = bodyPoint(c, t), top = b.z + b.r * b.fl - 2, h = len * .036, r0 = len * .0105, tx = -Math.cos(b.a) * len * .02, ty = -Math.sin(b.a) * len * .02;
      for (let k = 0; k <= 7; k++) { const q = k / 7; I.push(b.x + tx * q, b.y + ty * q, top + h * q, .55, Math.max(.6, r0 * (1 - q)), Math.max(.6, r0 * (1 - q)), b.a, 13, S.spine, 0, c.seed); }
    }
    // 脚と腕
    const up = [0, 0, 1];
    for (const L of c.legs) {
      const g = bodyPoint(c, L.gt), ga = Math.cos(g.a), gs = Math.sin(g.a);
      const lat = [-gs * L.side, ga * L.side, 0], fw = [ga, gs, 0];
      const A = [g.x + lat[0] * g.r * .55, g.y + lat[1] * g.r * .55, g.z];
      const isArm = L.fore && pp.biped > .5;
      let L1, L2, r1, r2, r3, F, hint;
      if (isArm) {
        L1 = L2 = len * .075; r1 = len * .022; r2 = len * .017; r3 = len * .014;
        const sw = Math.sin(c.walk * 2 + (L.side > 0 ? 0 : Math.PI)) * .2;
        F = [A[0] + fw[0] * len * (.09 + sw * .05) + lat[0] * len * .03, A[1] + fw[1] * len * (.09 + sw * .05) + lat[1] * len * .03, Math.max(4, A[2] - len * .07)];
        hint = [-fw[0] * .6 + lat[0] * .6, -fw[1] * .6 + lat[1] * .6, -.2];
      } else {
        const tall = pp.biped > .5;
        L1 = tall ? Math.max(len * .14, (A[2]) * .62) : len * (L.fore ? .13 : .145); L2 = tall ? Math.max(len * .14, A[2] * .62) : L1;
        r1 = len * (L.fore ? .033 : .039); r2 = len * (L.fore ? .026 : .03); r3 = len * .021;
        F = L.foot ? L.foot.slice() : [L.rest[0], L.rest[1], 0];
        F[2] = Math.max(F[2], r3 * .5);
        hint = tall ? [fw[0] + lat[0] * .55, fw[1] + lat[1] * .55, .25] : [lat[0], lat[1], .9];
      }
      const [K, F2] = ik(A, F, L1, L2, hint);
      capsule(I, A, K, r1, r2, .9, S.limb, S.limbCol, c.seed, 0, 1);
      capsule(I, K, F2, r2, r3, .9, S.limb, S.limbCol, c.seed, 1, 2);
      // 手のひら・足の裏と指
      const nt = isArm ? 3 : S.toes[L.fore ? 0 : 1], dir = isArm ? c.a : (pp.biped > .5 ? c.a : g.a + (L.fore ? .35 : -.3) * L.side * .7);
      const pz = Math.max(F2[2] * .5 + 1.5, 1.5);
      I.push(F2[0], F2[1], pz - r3 * .4, .5, r3 * 1.2, r3 * 1.05, dir, S.limb, S.limbCol, 0, c.seed, 0, 2.5, r3);
      for (let k = 0; k < nt; k++) {
        const spread = (k - (nt - 1) / 2) * (nt === 3 ? .45 : .42), d = dir + spread, Lt = len * (isArm ? .03 : (pp.biped > .5 ? .07 : (L.fore ? .045 : .055))) * (1 - Math.abs(k - (nt - 1) / 2) * .12);
        const P0 = [F2[0] + Math.cos(d) * r3 * .6, F2[1] + Math.sin(d) * r3 * .6, pz], P1 = [F2[0] + Math.cos(d) * Lt, F2[1] + Math.sin(d) * Lt, Math.max(1.2, pz - 3)];
        capsule(I, P0, P1, len * .0095, len * .0065, .8, S.limb, S.limbCol, c.seed, 3, 3.9);
        I.push(P1[0] + Math.cos(d) * 1.5, P1[1] + Math.sin(d) * 1.5, P1[2] - .5, .8, len * .006, len * .006, d, 13, [.30, .26, .20], 0, c.seed);
      }
    }
    // 口の位置(食べる判定に使う)
    const m = bodyPoint(c, 0); c.mouth = { x: m.x + Math.cos(m.a) * 3, y: m.y + Math.sin(m.a) * 3, z: m.z };
    c.center = bodyPoint(c, S.hind * .8);
  }

  /* ---------- 小さな甲虫と、甲羅のある草食 ---------- */
  function emitBeetle(I, b) {
    const ca = Math.cos(b.a), sa = Math.sin(b.a), sc = b.sc, T = (lx, ly, z) => [b.x + (lx * ca - ly * sa) * sc, b.y + (lx * sa + ly * ca) * sc, z * sc];
    const body = [.30, .12, .08], leg = [.14, .08, .06];
    for (const [lx, z, r] of [[26, 5, 6], [16, 6, 9]]) { const p = T(lx, 0, z); I.push(p[0], p[1], p[2], .7, r * sc, r * sc, b.a, 20, body, lx * sc, 0, 0, 1, r * sc); }
    for (let i = 0; i <= 16; i++) { const lx = 8 - i * 2.1, rr = 10 * Math.sqrt(Math.max(.05, 1 - ((lx + 8) / 22) ** 2)), p = T(lx, 0, 6); I.push(p[0], p[1], p[2], .85, rr * sc, rr * sc, b.a, 20, body, lx * sc, 0, 0, 0, rr * sc); }
    const ph = b.walk * 9;
    [[[16, 6, 5], [20, 16, 7], [30, 22, 1]], [[2, 8, 5], [0, 19, 7], [-2, 28, 1]], [[-8, 8, 5], [-16, 19, 7], [-27, 25, 1]]].forEach((Lg, j) => {
      for (const sd of [1, -1]) {
        const tri = ((j % 2 === 0) === (sd > 0)) ? 0 : Math.PI, sw = Math.sin(ph + tri) * 4, lf = Math.max(0, Math.cos(ph + tri)) * 3 * (b.v > 5 ? 1 : 0);
        const A = T(Lg[0][0], Lg[0][1] * sd, Lg[0][2]), B = T(Lg[1][0] + sw * .5, Lg[1][1] * sd, Lg[1][2] + lf), C = T(Lg[2][0] + sw, Lg[2][1] * sd, Lg[2][2] + lf);
        capsule(I, A, B, 1.8 * sc, 1.5 * sc, .9, 21, leg, 0); capsule(I, B, C, 1.5 * sc, 1.1 * sc, .9, 21, leg, 0);
      }
    });
    const aw = Math.sin(b.t * 7) * 2;
    for (const sd of [1, -1]) { capsule(I, T(30, 3 * sd, 6), T(40, (10 + aw) * sd, 7), 1 * sc, .9 * sc, .9, 21, leg, 0); capsule(I, T(40, (10 + aw) * sd, 7), T(50, (12 + aw) * sd, 6), .9 * sc, .8 * sc, .9, 21, leg, 0); }
    b.mouthR = 26 * sc;
  }
  function emitGrazer(I, g) {
    const ca = Math.cos(g.a), sa = Math.sin(g.a), sc = g.sc, T = (lx, ly, z) => [g.x + (lx * ca - ly * sa) * sc, g.y + (lx * sa + ly * ca) * sc, z * sc];
    const shell = [.62, .56, .43], skin = [.46, .44, .38];
    for (const [lx, r, z] of [[46, 40, 14], [30, 52, 16], [10, 58, 17], [-10, 58, 17], [-30, 52, 16], [-46, 40, 14]]) { const p = T(lx, 0, z); I.push(p[0], p[1], p[2], .6, r * sc, r * sc, g.a, 30, shell, (lx + 60) * sc, g.seed, 0, 0, r * sc); }
    const bob = Math.sin(g.t * 1.3) * 4 + (g.graze ? Math.sin(g.t * 6) * 3 : 0);
    capsule(I, T(48, 0, 18), T(80 + bob, 0, 16), 13 * sc, 11 * sc, .9, 31, skin, g.seed);
    let p = T(92 + bob, 0, 16); I.push(p[0], p[1], p[2], .8, 15 * sc, 15 * sc, g.a, 31, skin, 0, g.seed, 0, 1, 15 * sc);
    p = T(106 + bob, 0, 12); I.push(p[0], p[1], p[2], .8, 8 * sc, 8 * sc, g.a, 31, skin, 0, g.seed, 0, 4, 8 * sc);
    for (const sd of [1, -1]) {
      p = T(97 + bob, sd * 10, 22); I.push(p[0], p[1], p[2], 1, 2.4 * sc, 2.4 * sc, g.a, 12, [.16, .11, .07], 0, 0);
      for (const fx of [36, -34]) {
        const ph = g.walk * 3 + ((fx > 0) === (sd > 0) ? 0 : Math.PI);
        const A = T(fx, sd * 44, 12), B = T(fx + 8 + 8 * Math.sin(ph), sd * 62, 3 + Math.max(0, Math.cos(ph)) * 4 * (g.v > 3 ? 1 : 0));
        capsule(I, A, B, 13 * sc, 11 * sc, .8, 31, skin, g.seed, 2, 2);
        for (const k of [-1, 0, 1]) { const d = g.a + k * .35; I.push(B[0] + Math.cos(d) * 10 * sc, B[1] + Math.sin(d) * 10 * sc, 3 * sc, .7, 2.6 * sc, 2.6 * sc, d, 13, [.30, .26, .20], 0, 0); }
      }
    }
    capsule(I, T(-58, 0, 10), T(-76, 0, 4), 7 * sc, 3 * sc, .9, 31, skin, g.seed);
  }

  return { WW, WH, TILE, SHORE, shoreF, depthAt, fbm, rng, Inst, buildProps, mkTetra, followChain, updateLegs, emitTetra, emitBeetle, emitGrazer, bodyPoint, POSES, SPECIES };
})();
