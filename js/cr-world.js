'use strict';
/* ---------- クリーチャーステージ: 世界と体 ----------
   世界の単位は 1 = 約 0.42 mm(手のひら大の生き物が 250 前後)。細胞ステージと同じく果てがなく、
   水ぎわ・池・苔・草・小石は、歩いた先で区画(512 単位)ごとに同じ規則で作る。
   体はすべて楕円体の並び(1 個 = 16 個の数): x, y, z, つぶれ / 横半径, 縦半径, 向き, 材質 / 色 r, g, b, 体に沿った位置 / 種, 中心の横ずれ, 部分の値, 体の半径 */
const CRW = (() => {
  const TILE = 512, MARGIN = 16;
  // GPU と同じ雑音(水ぎわを歩く判定を絵と合わせる)
  const h21 = (x, y) => { const qx = (Math.floor(x) + 1048576) >>> 0, qy = (Math.floor(y) + 1048576) >>> 0; let h = (Math.imul(qx, 1597334677) ^ Math.imul(qy, 3812015801)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; return (h >>> 0) / 4294967295; };
  const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = h21(ix, iy), b = h21(ix + 1, iy), c = h21(ix, iy + 1), d = h21(ix + 1, iy + 1); return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy; };
  const fbm = (x, y, o) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += vn(x, y) * a; t += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.3; a *= .5; } return s / t; };
  // 水ぎわからの距離(正が陸)。大きなうねりで海岸・入り江・池ができ、細かいうねりで岸が入り組む
  const shoreF = (x, y) => (fbm(x / 1300, y / 1300, 3) - .43) * 1700 + (fbm(x / 180, y / 180, 3) - .5) * 70;
  const depthAt = (x, y) => { const f = shoreF(x, y); if (f >= 0) return 0; return Math.max(.06, -(f * .085 + (fbm(x / 220, y / 220, 4) - .5) * 10)); };

  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const hashT = (tx, ty, k) => (Math.imul(tx, 73856093) ^ Math.imul(ty, 19349663) ^ Math.imul(k, 83492791)) >>> 0;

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

  /* ---------- 巣: 水ぎわに近い陸を、決まった手順で探す ---------- */
  const HOME = (() => {
    for (let r = 0; r < 20000; r += 90) for (let k = 0; k < 24; k++) {
      const a = k / 24 * Math.PI * 2, x = 1500 + Math.cos(a) * r, y = 1350 + Math.sin(a) * r, f = shoreF(x, y);
      if (f < 260 || f > 430) continue;
      if ([0, 1, 2, 3, 4, 5].every(j => shoreF(x + Math.cos(j) * 170, y + Math.sin(j) * 170) > 90)) return { x, y };
    }
    return { x: 1500, y: 1350 };
  })();

  /* ---------- 区画ごとの小物 ---------- */
  function genTile(tx, ty) {
    const R = rng(hashT(tx, ty, 7)), I = new Inst(5000), ox = tx * TILE, oy = ty * TILE;
    const moss = [], bushes = [], nests = [];
    const rp = () => [ox + R() * TILE, oy + R() * TILE];
    const nearHome = (x, y, m) => Math.hypot(x - HOME.x, y - HOME.y) < 62 + m;
    if (HOME.x >= ox && HOME.x < ox + TILE && HOME.y >= oy && HOME.y < oy + TILE) nests.push({ x: HOME.x, y: HOME.y, r: 62, home: true });
    { const [x, y] = rp(); if (R() < .08 && shoreF(x, y) > 330 && Math.hypot(x - HOME.x, y - HOME.y) > 1100) nests.push({ x, y, r: 58, id: tx + ',' + ty }); }
    const nearNest = (x, y, m) => nearHome(x, y, m) || nests.some(n => Math.hypot(x - n.x, y - n.y) < n.r + m);
    for (let k = (R() < .5 ? 1 : 0) + (R() < .15 ? 1 : 0); k > 0; k--) { const [x, y] = rp(); if (shoreF(x, y) > 170 && !nearNest(x, y, 120)) moss.push([x, y, 50 + R() * 75]); }
    const grass = (cx, cy, n, lean, dry) => {
      for (let b = 0; b < n; b++) {
        let a = R() < .3 ? R() * Math.PI * 2 : lean + (R() + R() + R() - 1.5) * 1.3;
        const L = 30 + R() * 85, curl = (R() < .5 ? -1 : 1) * (.003 + R() * .01), peak = 3 + R() * 10, w0 = 1 + R() * .7, dead = R() < dry, g = .85 + R() * .3;
        const c0 = dead ? [.50, .43, .28] : [.20, .30, .12], c1 = dead ? [.72, .64, .45] : [.50, .54, .26];
        let x = cx + (R() - .5) * 8, y = cy + (R() - .5) * 8; const steps = Math.floor(L / 2), seed = R() * 50;
        for (let i = 0; i < steps; i++) {
          const t = i / steps; a += curl * 2 * (1 + 1.6 * t); x += Math.cos(a) * 2; y += Math.sin(a) * 2;
          const z = peak * Math.sin(Math.PI * Math.min(1, t * 1.25)) * (1 - .55 * t) + 1.2, r = w0 * (1 - .75 * t) + .4;
          I.push(x, y, z - r * .5, .5, r * 1.15, r, a, 52, [(c0[0] + (c1[0] - c0[0]) * t) * g, (c0[1] + (c1[1] - c0[1]) * t) * g, (c0[2] + (c1[2] - c0[2]) * t) * g], 0, seed);
        }
      }
    };
    for (let k = (R() < .7 ? 1 : 0) + (R() < .3 ? 1 : 0); k > 0; k--) { const [x, y] = rp(); if (shoreF(x, y) > 190 && !nearNest(x, y, 140)) grass(x, y, 50 + (R() * 35 | 0), R() * Math.PI * 2, .35); }
    if (R() < .4) { const [x, y] = rp(); if (shoreF(x, y) > 230 && !nearNest(x, y, 160)) { bushes.push({ x, y, id: tx + ',' + ty, k: R() * 3 | 0 }); grass(x, y, 40, R() * 6.3, .15); } }
    // 小石: 水ぎわに多い
    // (水の底にも沈む。底の石は藻をかぶって緑がかる)
    for (let k = 0; k < 34; k++) {
      const [x, y] = rp(), f = shoreF(x, y), under = f < 0;
      if ((f >= 0 && f < 4) || (under && (f < -380 || R() < .45)) || (f > 260 && R() < .8) || nearNest(x, y, 30)) continue;
      const rx = (3 + R() * 12) * (R() < .1 ? 1.7 : 1), ry = rx * (.55 + R() * .4), zb = under ? -depthAt(x, y) : 0;
      const pc = [[.58, .56, .52], [.44, .41, .37], [.66, .60, .50], [.36, .37, .37], [.72, .70, .66], [.52, .42, .34]][R() * 6 | 0];
      I.push(x, y, zb - rx * .12, .62, rx, ry, R() * Math.PI, 50, under ? [pc[0] * .78, pc[1] * .86, pc[2] * .7] : pc, 0, R() * 100, 0, under ? .2 : (f < 60 ? .3 : .08));
    }
    const twig = (x, y, a, L, r, col, mat = 51, zb = 0) => { const n = Math.ceil(L / Math.max(.9, r * .6)); for (let i = 0; i <= n; i++) { const t = i / n; I.push(x + Math.cos(a) * L * t, y + Math.sin(a) * L * t, zb + r * .2, .9, r * (1 - .3 * t), r * (1 - .3 * t), a, mat, col, L * t, x % 50); } };
    for (let k = 0; k < 2; k++) { const [x, y] = rp(); if (R() < .65 && shoreF(x, y) > 40) twig(x, y, R() * Math.PI, 50 + R() * 110, 1.8 + R() * 1.8, [.40 * (.94 + R() * .12), .30, .20]); }
    for (let k = 0; k < 2; k++) {
      const [x, y] = rp(); if (R() > .6 || shoreF(x, y) < 120) continue; const L = 42 + R() * 36, a = R() * Math.PI * 2;
      I.push(x, y, 0, 1, L / 2, L * .22, a, 53, [[.50, .32, .17], [.62, .46, .24], [.44, .36, .22], [.56, .38, .18]][R() * 4 | 0], 0, R() * 100);
      twig(x - Math.cos(a) * L * .5, y - Math.sin(a) * L * .5, a + Math.PI, L * .16, .8, [.4, .3, .2]);
    }
    for (let k = 0; k < 45; k++) {
      const [x, y] = rp(), f = shoreF(x, y); if (f < 20 && (f > -3 || R() < .55)) continue;
      const zb = f < 0 ? -depthAt(x, y) : 0, c0 = [[.26, .20, .14], [.36, .30, .20], [.18, .16, .12], [.55, .50, .40]][R() * 4 | 0], c = f < 0 ? c0.map(v => v * .72) : c0;
      if (R() < .5) twig(x, y, R() * Math.PI, 3 + R() * 7, .4 + R() * .4, c, 51, zb); else { const r = .8 + R() * 1.6; I.push(x, y, zb, .5, r, r * (.6 + R() * .4), R() * 3, 50, c, 0, R() * 100, 0, .05); }
    }
    // 水の底: 沈んで黒ずんだ落ち葉と、流れになびく水草
    for (let k = 0; k < 3; k++) {
      const [x, y] = rp(), f = shoreF(x, y); if (f > -8 || f < -420 || R() < .4) continue;
      const L = 34 + R() * 34; I.push(x, y, -depthAt(x, y) + .3, 1, L / 2, L * .22, R() * 6.3, 53, [[.32, .22, .12], [.40, .30, .15], [.26, .20, .12]][R() * 3 | 0], 0, R() * 100);
    }
    if (R() < .5) {
      const [cx, cy] = rp(), f = shoreF(cx, cy);
      if (f < -45 && f > -340) {
        const zb = -depthAt(cx, cy) + 1.2, lean = R() * 6.3, n = 14 + (R() * 12 | 0);
        for (let b = 0; b < n; b++) {
          let a = lean + (R() - .5) * 1.1, x = cx + (R() - .5) * 16, y = cy + (R() - .5) * 16;
          const L = 40 + R() * 80, curl = (R() < .5 ? -1 : 1) * (.004 + R() * .01), g = .8 + R() * .4, seed = R() * 50, steps = Math.floor(L / 2.2);
          for (let i = 0; i < steps; i++) {
            const t = i / steps, r = 1.5 * (1 - .6 * t) + .4; a += curl * 2; x += Math.cos(a) * 2.2; y += Math.sin(a) * 2.2;
            I.push(x, y, zb + Math.sin(t * 9 + seed) * .4, .5, r * 1.2, r, a, 52, [(.09 + .12 * t) * g, (.18 + .14 * t) * g, (.06 + .05 * t) * g], 0, seed);
          }
        }
      }
    }
    // 水面に浮かぶもの(毎フレーム、ゆっくり流して描く): 落ち葉と浮き草の群れ
    const floats = [];
    for (let k = 0; k < 3; k++) { const [x, y] = rp(), f = shoreF(x, y); if (f < -30 && R() < .5) floats.push({ x, y, k: 0, a: R() * 6.3, L: 22 + R() * 26, c: [[.62, .46, .22], [.50, .32, .16], [.70, .58, .30]][R() * 3 | 0], s: R() * 100, j: 0 }); }
    if (R() < .45) {
      const [cx, cy] = rp(), f = shoreF(cx, cy);
      if (f < -14 && f > -170) { const n = 18 + (R() * 26 | 0), s = R() * 100; for (let i = 0; i < n; i++) { const a = R() * 6.3, d = Math.sqrt(R()) * 34; floats.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, k: 1, a: R() * 6.3, L: 1.8 + R() * 1.7, c: [.28 + R() * .1, .48 + R() * .1, .11], s, j: R() * 6.3 }); } }
    }
    // 巣: 盛り土の輪に沿って寝かせた枯れ草と、卵
    for (const n of nests) {
      for (let i = 0; i < 170; i++) { const a = R() * Math.PI * 2, rr = n.r + (R() + R() - 1) * 14, L = 18 + R() * 22, ta = a + Math.PI / 2 + (R() - .5) * .7;
        twig(n.x + Math.cos(a) * rr - Math.cos(ta) * L / 2, n.y + Math.sin(a) * rr - Math.sin(ta) * L / 2, ta, L, .9 + R() * .7, [.62 + R() * .1, .52, .34], 56); }
      const ne = n.home ? 4 : 3;
      for (let e = 0; e < ne; e++) { const a = e * (6.28 / ne) + R() * .4, d = 6 + R() * 16; I.push(n.x + Math.cos(a) * d, n.y + Math.sin(a) * d, 2, .92, n.home ? 12 : 15, n.home ? 9 : 12, a, 54, n.home ? [.86, .82, .70] : [.80, .78, .66], 0, R() * 100); }
    }
    return { I, moss, bushes, nests, floats, tx, ty };
  }

  /* ---------- 体の形 ----------
     prof: 頭の先(0)からしっぽの先(1)までの、半径(体長に対する比)と、上下のつぶれ */
  const AMPH = [[0, 8, .55], [.037, 16, .55], [.080, 23, .55], [.123, 27, .58], [.173, 25, .62], [.228, 31, .62], [.302, 36, .62], [.383, 37, .62], [.463, 35, .62], [.531, 30, .64], [.586, 23, .7], [.667, 16, .8], [.759, 10, .9], [.852, 6, .9], [.938, 3.6, .9], [1, 2, .9]].map(([t, r, f]) => [t, r / 324, f]);
  const PRED = [[0, 9, .7], [.035, 17, .72], [.07, 22, .75], [.11, 20, .8], [.15, 16, .82], [.2, 20, .8], [.26, 29, .78], [.33, 34, .78], [.40, 34, .78], [.47, 30, .8], [.54, 22, .85], [.64, 14, .9], [.75, 9, .9], [.86, 5, .9], [1, 2, .9]].map(([t, r, f]) => [t, r / 324, f]);
  // クマムシの子孫: ずんぐりした樽形で、しっぽはない。節のくびれがある
  const BEAR = [[0, 16, .72], [.035, 34, .74], [.08, 46, .76], [.14, 54, .78], [.24, 60, .8], [.36, 64, .82], [.5, 65, .82], [.64, 63, .82], [.76, 58, .82], [.86, 50, .84], [.94, 37, .86], [.985, 20, .9], [1, 10, .9]].map(([t, r, f]) => [t, r / 324, f]);
  const SPECIES = {
    bear: { len: 225, prof: BEAR, body: 10, limb: 11, col: [.76, .52, .45], limbCol: [.78, .55, .48], ownCol: true, eye: [.10, .06, .05], eyeR: .011, pupil: [0, .7], lid: false, skinV: 5, tube: true, spine: [.56, .52, .40], spines: [.25, .7], fore: .18, hind: .76, toes: [4, 4],
      legT: [.2, .4, .6, .78], und: .2, linR: false, creases: [.12, .29, .46, .63, .79, .92],
      // 8 本足 → 前の 1 対を上げて 6 本で歩く → 後ろの 1 対で立ち、前の 1 対は腕、間の 2 対はおなかにたたむ
      poses: { sprawl: { lift: 0, pitch: 0, biped: 0, tailUp: 0 }, balance: { lift: .02, pitch: .17, biped: 1, tailUp: 0 }, upright: { lift: .11, pitch: 1.2, biped: 1, tailUp: 0 } } },
    amph: { len: 250, prof: AMPH, body: 10, limb: 11, col: [.36, .34, .21], limbCol: [.42, .38, .25], eye: [.66, .48, .14], eyeR: .02, pupil: [1, .34], spine: [.56, .52, .40], spines: [.23, .62], fore: .25, hind: .56, toes: [4, 5] },
    pred: { len: 430, prof: PRED, body: 40, limb: 41, col: [.24, .23, .21], limbCol: [.22, .21, .19], eye: [.78, .58, .12], eyeR: .013, pupil: [2, .3], spine: [.36, .32, .26], spines: [.18, .58], fore: .27, hind: .5, toes: [3, 3] },
  };
  /* 細胞ステージの生き物の名残: 体つき、色、模様(v)、指の長さ */
  const LINEAGE = {
    tardi:  { len: .95, r: 1.15, head: 1, fl: 1, toe: 1.35, v: 0, col: [.46, .32, .16], limb: [.52, .38, .22] },
    roti:   { len: 1, r: .95, head: 1.05, fl: 1, toe: 1, v: 1, col: [.58, .58, .48], limb: [.60, .60, .50], crown: true },
    para:   { len: 1.1, r: .85, head: .95, fl: 1, toe: 1, v: 2, col: [.46, .50, .26], limb: [.52, .54, .32] },
    didi:   { len: .95, r: 1, head: 1.25, fl: 1, toe: 1, v: 3, col: [.50, .42, .28], limb: [.54, .46, .32] },
    amoeba: { len: 1.05, r: 1.1, head: 1, fl: .88, toe: .9, v: 4, col: [.46, .42, .46], limb: [.50, .46, .50] },
  };
  const prof = (P, t) => { for (let i = 1; i < P.length; i++) if (t <= P[i][0]) { const a = P[i - 1], b = P[i], k = (t - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; } return [P[P.length - 1][1], P[P.length - 1][2]]; };
  /* 姿勢: lift = 腰の高さ(体長比)、pitch = 胴の起き上がり、biped = 前脚を腕にする */
  const POSES = {
    sprawl: { lift: 0, pitch: 0, biped: 0, tailUp: 0 },
    balance: { lift: .26, pitch: .12, biped: 1, tailUp: .7 },
    upright: { lift: .23, pitch: 1.35, biped: 1, tailUp: .35 },
  };

  /* tr: 受け継いだ形質 { species, diet, mouth, spike, poison, electric, flag, cilia, jet, eye } */
  function mkTetra(kind, x, y, a, pose, tr, scale = 1) {
    const S = SPECIES[kind], lin = tr ? LINEAGE[tr.species] || LINEAGE.tardi : null, N = 18;
    const len = S.len * scale * (lin ? lin.len * (1 + .05 * (tr.flag || 0)) : 1), gap = len / (N - 1);
    const c = { kind, S, lin, tr, x, y, a, v: 0, len, nodes: [], pose, pp: Object.assign({}, (S.poses || POSES)[pose]), legs: [], t: Math.random() * 10, seed: Math.random() * 100, walk: 0, scale };
    for (let i = 0; i < N; i++) c.nodes.push({ x: x - Math.cos(a) * gap * i, y: y - Math.sin(a) * gap * i });
    if (S.legT) S.legT.forEach((gt, i) => { for (const side of [1, -1]) c.legs.push({ gt, side, fore: i === 0 ? 1 : 0, pair: i, foot: null, from: null, to: null, st: 0, stepping: false }); });
    else for (const [gt, side, fore] of [[S.fore, 1, 1], [S.fore, -1, 1], [S.hind, 1, 0], [S.hind, -1, 0]]) c.legs.push({ gt, side, fore, foot: null, from: null, to: null, st: 0, stepping: false });
    return c;
  }
  // 脚の役目: 歩く / 腕 / たたむ(クマムシの子孫が立ったときの、間の 2 対)
  function legRole(c, L) {
    const pp = c.pp;
    if (c.S.legT) { if (L.pair === 0 && pp.biped > .5) return 'arm'; if ((L.pair === 1 || L.pair === 2) && pp.pitch > .6) return 'tuck'; return 'walk'; }
    return L.fore && pp.biped > .5 ? 'arm' : 'walk';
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
    const S = c.S, len = c.len, pp = c.pp, th = S.hind, hip = chainAt(c, th), P = chainAt(c, t), [rr, fl0] = prof(S.prof, t), L = c.lin;
    const rs = L ? (t < .17 ? L.head : (S.linR === false ? 1 : L.r)) : 1, r = rr * len * rs, fl = fl0 * (L ? L.fl : 1);
    const und = pp.biped < .5 ? Math.sin(t * 7 - c.walk * 1.2) * len * .014 * (S.und == null ? 1 : S.und) * (1 - pp.biped) * (1 + 2.2 * (c.swim || 0) * t) : 0;   // 泳ぐときは、しっぽを大きく振る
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
    const many = !!c.S.legT;
    for (const L of c.legs) {
      const role = legRole(c, L);
      const g = bodyPoint(c, L.gt), ga = Math.cos(g.a), gs = Math.sin(g.a);
      let fwd, lat;
      if (many) { if (pp.pitch > .6) { fwd = .015; lat = .15; } else { fwd = [.05, .02, -.01, -.06][L.pair]; lat = g.r / len + .09; } }
      else if (pp.biped > .5) { fwd = .015; lat = .135; } else { fwd = L.fore ? .075 : -.05; lat = L.fore ? .24 : .26; }
      L.rest = [g.x + ga * fwd * len - gs * lat * len * L.side, g.y + gs * fwd * len + ga * lat * len * L.side];
      if (role !== 'walk') { L.foot = null; L.stepping = false; continue; }
      if (!L.foot) L.foot = [L.rest[0], L.rest[1], 0];
      if (L.stepping) {
        L.st += dt / dur; const k = Math.min(1, L.st), e = k * k * (3 - 2 * k);
        L.foot = [L.from[0] + (L.to[0] - L.from[0]) * e, L.from[1] + (L.to[1] - L.from[1]) * e, Math.sin(Math.PI * k) * len * (many ? .028 : .035 + pp.biped * .03)];
        if (k >= 1) { L.stepping = false; L.foot[2] = 0; if (onStep) onStep(c, L); }
      } else {
        const d = Math.hypot(L.foot[0] - L.rest[0], L.foot[1] - L.rest[1]), lim = len * (many ? (pp.pitch > .6 ? .08 : .055) : pp.biped > .5 ? .1 : .085) + sp * dur * .35;
        if (d > lim || (sp < 2 && d > len * .03)) {
          const others = c.legs.filter(o => o !== L && legRole(c, o) === 'walk');
          // 8 本足は波のように: 同じ側のとなりの脚と、反対側の同じ対の脚が上がっている間は待つ
          const pair = many ? others.filter(o => (o.side === L.side && Math.abs(o.pair - L.pair) === 1) || (o.side !== L.side && o.pair === L.pair))
            : pp.biped > .5 ? others : others.filter(o => o.fore !== L.fore && o.side === L.side || o.fore === L.fore && o.side !== L.side);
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
    const S = c.S, len = c.len, pp = c.pp, L = c.lin, tr = c.tr || {};
    let col = (L && !S.ownCol ? L.col : S.col).slice(), limbCol = (L && !S.ownCol ? L.limb : S.limbCol).slice();
    if (c.hide > 0) { const k = Math.min(1, c.hide); col = col.map((v, i) => v + ([.66, .58, .44][i] - v) * k * .8); limbCol = limbCol.map((v, i) => v + ([.62, .55, .42][i] - v) * k * .8); }
    if (c.hurt > 0) col[0] += c.hurt * .25;
    const wetK = L ? Math.min(1, c.wet || 0) : 0, bodyMat = S.body + (S.skinV != null ? S.skinV * .05 : L ? L.v * .05 : 0) + wetK * .0125, limbMat = S.limb + wetK * .24;   // 材質の端数でぬれ具合を渡す
    let s = 0, prev = null;
    const nb = Math.ceil(len / 1.6);
    for (let i = 0; i <= nb; i++) {
      const t = i / nb, b = bodyPoint(c, t);
      if (prev) s += Math.hypot(b.x - prev.x, b.y - prev.y);
      prev = b;
      const head = Math.max(0, Math.min(1, (.17 - t) / .07));
      let r = b.r, cc = col;
      if (S.creases) {   // 肉のひだ: 節ごとにふくらみ、節の間は谷になる(谷を細い球だけで作ると、となりの太い球に隠れるので、節の中ほどを太らせる)
        const cz = S.creases; let w = 0, bump = 1;
        for (const tb of cz) w += Math.exp(-(((t - tb) / .016) ** 2));
        for (let i = 0; i < cz.length - 1; i++) if (t >= cz[i] && t < cz[i + 1]) bump = Math.pow(Math.sin(Math.PI * (t - cz[i]) / (cz[i + 1] - cz[i])), .7);
        r *= .86 + .17 * bump; cc = col.map(v => v * (1 - .3 * Math.min(1, w)));
      }   // 節のくびれ(細く、暗く)
      I.push(b.x, b.y, b.z, b.fl, r, r, b.a, bodyMat, cc, s, c.seed, 0, head, b.r);
    }
    const side = (b, d, sd) => [b.x - Math.sin(b.a) * d * sd, b.y + Math.cos(b.a) * d * sd];
    const top = b => b.z + b.r * b.fl;
    // 目: 眼点の数で大きさが変わる
    const hb = bodyPoint(c, .074), ha = hb.a, eyeK = c.tr ? .7 + .15 * (tr.eye || 0) : 1;
    for (const sd of [1, -1]) {
      const off = len * .052 * (L ? L.head : 1), [ex0, ey0] = side(hb, off, sd), ex = ex0 + Math.cos(ha) * len * .01, ey = ey0 + Math.sin(ha) * len * .01;
      // 目は体の表面に置く(頭のうしろの太い所にも隠れないよう、近くの体の高さの一番高い所)
      let ez = 0; for (let t = 0; t <= .22; t += .02) { const b = bodyPoint(c, t), d2 = (ex - b.x) ** 2 + (ey - b.y) ** 2; if (d2 < b.r * b.r) ez = Math.max(ez, b.z + b.r * b.fl * Math.sqrt(1 - d2 / (b.r * b.r))); }
      ez -= len * S.eyeR * eyeK * .3;
      const er = len * S.eyeR * eyeK, pu = S.pupil || [0, .4];
      if (S.lid !== false) I.push(ex, ey, ez - er * .5, .6, er * 1.34, er * 1.22, ha, limbMat, col.map(v => v * .78), 0, c.seed);   // まぶた: 目玉がくぼみに収まって見える
      I.push(ex, ey, ez, 1, er, er, ha, 12, S.eye, 0, c.seed, 0, pu[0], pu[1]);
    }
    // 口の形(細胞ステージの口): 吻針 → 牙、ろ過口 → ひげ、咽頭ポンプ → 吸いつく唇
    const snout = bodyPoint(c, .01), sa = snout.a;
    if (S.tube) {
      // クマムシの子孫: 前へ突き出た管の口。先は輪のようにふくらみ、ひだが放射状に並び、中央に暗い穴(吻針があれば中に 2 本の針)
      const fx = Math.cos(sa), fy = Math.sin(sa), tz = snout.z + snout.r * snout.fl * .15, tr0 = len * .05;
      for (let k = 0; k <= 6; k++) { const q = k / 6, d = snout.r * .55 + q * len * .045; I.push(snout.x + fx * d, snout.y + fy * d, tz, .85, tr0 * (1 - .12 * q), tr0 * (1 - .12 * q), sa, limbMat, limbCol, 0, c.seed); }
      const tx = snout.x + fx * (snout.r * .55 + len * .05), ty = snout.y + fy * (snout.r * .55 + len * .05);
      for (let k = 0; k < 14; k++) {   // 輪のふち(縦の輪を上から見るので、横に並ぶこぶと、上のこぶになる)
        const a = k / 14 * Math.PI * 2, lx = Math.cos(a) * tr0 * .95, lz = Math.sin(a) * tr0 * .95;
        I.push(tx - fy * lx + fx * 1.2, ty + fx * lx + fy * 1.2, tz + lz * .8, .8, len * .012, len * .012, sa, limbMat, limbCol.map(v => v * (k % 2 ? .86 : 1.05)), 0, c.seed);
      }
      I.push(tx + fx * 1.5, ty + fy * 1.5, tz + tr0 * .55, .5, tr0 * .38, tr0 * .55, sa, 16, [.30, .12, .12], 0, c.seed);   // 穴
      if (tr.mouth === 'stylet') for (const sd of [1, -1]) I.push(tx + fx * 2.5 - fy * tr0 * .18 * sd, ty + fy * 2.5 + fx * tr0 * .18 * sd, tz + tr0 * .62, .7, len * .009, len * .004, sa, 13, [.88, .84, .74], 0, c.seed);
    } else if (tr.mouth === 'stylet') for (const sd of [1, -1]) {
      const [fx, fy] = side(snout, snout.r * .55, sd), z0 = snout.z;
      for (let k = 0; k <= 5; k++) { const q = k / 5; I.push(fx + Math.cos(sa) * (len * .012 + q * len * .03), fy + Math.sin(sa) * (len * .012 + q * len * .03), z0 - q * 3, .8, Math.max(.6, len * .008 * (1 - q * .7)), Math.max(.6, len * .008 * (1 - q * .7)), sa, 13, [.86, .82, .70], 0, c.seed); }
    } else if (tr.mouth === 'filter') for (let k = -6; k <= 6; k++) {
      const a = sa + k * .13, d = snout.r * .9 + len * .02;
      I.push(snout.x + Math.cos(a) * d, snout.y + Math.sin(a) * d, snout.z - 1, .7, len * .004, len * .004, a, 13, [.70, .66, .52], 0, c.seed);
      I.push(snout.x + Math.cos(a) * (d + len * .015), snout.y + Math.sin(a) * (d + len * .015), snout.z - 2, .7, len * .003, len * .003, a, 13, [.74, .70, .56], 0, c.seed);
    } else if (tr.mouth === 'pump') for (let k = 0; k < 10; k++) {
      const a = k / 10 * Math.PI * 2, cx = snout.x + Math.cos(sa) * snout.r * .55, cy = snout.y + Math.sin(sa) * snout.r * .55;
      I.push(cx + Math.cos(a) * snout.r * .55, cy + Math.sin(a) * snout.r * .55, top(snout) - 2, .8, len * .009, len * .009, a, 16, [.62, .42, .40], 0, c.seed);
    }
    // ワムシの名残: 頭の両脇の、繊毛の冠のなごりのこぶ
    // ワムシの名残: 鼻先の左右に張り出した丸いこぶ(車輪のような冠の名残)。頭に隠れないよう、鼻先より前に出す
    if (L && L.crown) { const b = bodyPoint(c, .02); for (const sd of [1, -1]) for (let k = 0; k < 2; k++) { const [x, y] = side(b, b.r * (.62 + k * .4), sd), fw = b.r * (1.05 - k * .35); I.push(x + Math.cos(b.a) * fw, y + Math.sin(b.a) * fw, b.z + b.r * b.fl * .45, .7, len * (.021 - k * .004), len * (.017 - k * .003), b.a + sd * .7, 16, [.76, .66, .52], 0, c.seed); } }
    // 背中のとげ(スパイクの段階で、数と長さが増える)
    const spike = c.tr ? (tr.spike || 0) : 2;
    if (spike > 0) {
      const t0 = c.tr ? [.3, .25, .2][spike - 1] : S.spines[0], t1 = c.tr ? [.5, .62, .8][spike - 1] : S.spines[1], hK = c.tr ? [.7, 1, 1.35][spike - 1] : 1;
      // 上から見て分かるよう、後ろへ寝かせる。段階 2 からは左右 2 列にして外へ開く
      const rows = c.tr && spike >= 2 ? [-1, 1] : [0], col = c.tr ? [.80, .75, .60] : S.spine, lean = c.tr ? .036 : .02;
      for (let t = t0; t <= t1; t += .045) for (const rw of rows) {
        const b = bodyPoint(c, t), [bx, by] = rw ? side(b, b.r * .32, rw) : [b.x, b.y], tp = top(b) - 2 - (rw ? b.r * b.fl * .06 : 0), h = len * .036 * hK * (t > S.hind ? .7 : 1), r0 = len * (c.tr ? .0125 : .0105) * (hK > 1 ? 1.15 : 1);
        const tx = -Math.cos(b.a) * len * lean - Math.sin(b.a) * len * .012 * rw, ty = -Math.sin(b.a) * len * lean + Math.cos(b.a) * len * .012 * rw;
        for (let k = 0; k <= 7; k++) { const q = k / 7; I.push(bx + tx * q, by + ty * q, tp + h * q, .55, Math.max(.6, r0 * (1 - q)), Math.max(.6, r0 * (1 - q)), b.a, 13, col, 0, c.seed); }
      }
    }
    // 毒腺: 背に、目立つ警告色の斑点
    if (tr.poison) {
      const R = rng(Math.floor(c.seed * 1000)), n = tr.poison > 1 ? 18 : 10, pc = tr.poison > 1 ? [.80, .30, .06] : [.86, .62, .10];
      for (let k = 0; k < n; k++) { const t = .12 + R() * .62, b = bodyPoint(c, t), [x, y] = side(b, b.r * (R() * 1.3 - .65), 1), rr = len * (.012 + R() * .01) * (tr.poison > 1 ? 1.2 : 1); I.push(x, y, top(b) - rr * .6, .5, rr, rr * (.8 + R() * .3), b.a, 15, pc, 0, c.seed); }
    }
    // 発電器官: わき腹に、かすかに光る帯
    // (体の上側に少し出して、上から見える高さに置く。段階が上がるほど後ろへ増える)
    for (let e = 0; e < (tr.electric || 0) * 2; e++) {
      const t = .27 + e * .055, b = bodyPoint(c, t);
      for (const sd of [1, -1]) { const [x, y] = side(b, b.r * .6, sd); I.push(x, y, b.z + b.r * b.fl * .78, .45, len * .019, len * .009, b.a + sd * .25, 14, [.55, .72, .82], 0, c.seed + e); }
    }
    // フラジェラ: しっぽに薄いひれ
    // (真上からは縦のひれが線にしか見えないので、イモリの尾のように左右へ薄く張り出させる)
    const f0 = S.legT ? .8 : .6;
    if (tr.flag) for (let t = f0; t <= .985; t += .014) {
      const b = bodyPoint(c, t), env = Math.sin(Math.PI * (t - f0) / (.985 - f0)), w = env * len * .017 * (1 + tr.flag * .35), ray = Math.round(t / .014) % 2 ? .82 : 1; if (w < .4) continue;
      for (const sd of [1, -1]) { const [x, y] = side(b, b.r * .62 + w * .5, sd); I.push(x, y, b.z + b.r * b.fl * .1, .3, len * .009, w, b.a, 16, [.66 * ray, .44 * ray, .26 * ray], 0, c.seed); }
    }
    // 脚と腕
    if (S.legT) { emitBearLegs(I, c, limbMat, limbCol, tr); const m = bodyPoint(c, 0), k = S.tube ? m.r * .55 + len * .05 : 3; c.mouth = { x: m.x + Math.cos(m.a) * k, y: m.y + Math.sin(m.a) * k, z: m.z }; c.center = bodyPoint(c, .5); return; }   // 口は管の先
    for (const Lg of c.legs) {
      const g = bodyPoint(c, Lg.gt), ga = Math.cos(g.a), gs = Math.sin(g.a);
      const lat = [-gs * Lg.side, ga * Lg.side, 0], fw = [ga, gs, 0];
      const A = [g.x + lat[0] * g.r * .55, g.y + lat[1] * g.r * .55, g.z];
      const isArm = Lg.fore && pp.biped > .5, jump = !Lg.fore && tr.jet ? 1.2 : 1;
      let L1, L2, r1, r2, r3, F, hint;
      if (isArm) {
        L1 = L2 = len * .075; r1 = len * .022; r2 = len * .017; r3 = len * .014;
        const sw = Math.sin(c.walk * 2 + (Lg.side > 0 ? 0 : Math.PI)) * .2;
        F = [A[0] + fw[0] * len * (.09 + sw * .05) + lat[0] * len * .03, A[1] + fw[1] * len * (.09 + sw * .05) + lat[1] * len * .03, Math.max(4, A[2] - len * .07)];
        hint = [-fw[0] * .6 + lat[0] * .6, -fw[1] * .6 + lat[1] * .6, -.2];
      } else {
        const tall = pp.biped > .5;
        L1 = tall ? Math.max(len * .14, A[2] * .62) : len * (Lg.fore ? .13 : .145) * jump; L2 = tall ? Math.max(len * .14, A[2] * .62) : L1;
        r1 = len * (Lg.fore ? .033 : .039) * jump; r2 = len * (Lg.fore ? .026 : .03) * jump; r3 = len * .021;
        F = Lg.foot ? Lg.foot.slice() : [Lg.rest[0], Lg.rest[1], 0];
        F[2] = Math.max(F[2], r3 * .5);
        hint = tall ? [fw[0] + lat[0] * .55, fw[1] + lat[1] * .55, .25] : [lat[0], lat[1], .9];
      }
      const [K, F2] = ik(A, F, L1, L2, hint);
      capsule(I, A, K, r1, r2, .9, limbMat, limbCol, c.seed, 0, 1);
      capsule(I, K, F2, r2, r3, .9, limbMat, limbCol, c.seed, 1, 2);
      const nt = isArm ? 3 : S.toes[Lg.fore ? 0 : 1], dir = isArm ? c.a : (pp.biped > .5 ? c.a : g.a + (Lg.fore ? .35 : -.3) * Lg.side * .7);
      const pz = Math.max(F2[2] * .5 + 1.5, 1.5), toeK = L ? L.toe : 1;
      I.push(F2[0], F2[1], pz - r3 * .4, .5, r3 * 1.2, r3 * 1.05, dir, limbMat, limbCol, 0, c.seed, 0, 2.5, r3);
      for (let k = 0; k < nt; k++) {
        const spread = (k - (nt - 1) / 2) * (nt === 3 ? .45 : .42), d = dir + spread, Lt = len * (isArm ? .03 : (pp.biped > .5 ? .07 : (Lg.fore ? .045 : .055))) * (1 - Math.abs(k - (nt - 1) / 2) * .12) * toeK;
        const P0 = [F2[0] + Math.cos(d) * r3 * .6, F2[1] + Math.sin(d) * r3 * .6, pz], P1 = [F2[0] + Math.cos(d) * Lt, F2[1] + Math.sin(d) * Lt, Math.max(1.2, pz - 3)];
        capsule(I, P0, P1, len * .0095, len * .0065, .8, limbMat, limbCol, c.seed, 3, 3.9);
        const cl = len * .006 * (toeK > 1.2 ? 1.5 : 1);
        I.push(P1[0] + Math.cos(d) * 1.5 * toeK, P1[1] + Math.sin(d) * 1.5 * toeK, P1[2] - .5, .8, cl * (toeK > 1.2 ? 1.6 : 1), cl, d, 13, [.30, .26, .20], 0, c.seed);
      }
    }
    // 口の位置(食べる判定に使う)
    const m = bodyPoint(c, 0); c.mouth = { x: m.x + Math.cos(m.a) * 3, y: m.y + Math.sin(m.a) * 3, z: m.z };
    c.center = bodyPoint(c, S.hind * .8);
  }

  // クマムシの子孫の脚: 短く太い 4 対。先に曲がった 4 本の爪。立つと前の 1 対は腕、間の 2 対はおなかにたたむ
  function emitBearLegs(I, c, limbMat, limbCol, tr) {
    const len = c.len, pp = c.pp, up = pp.pitch > .6;
    for (const Lg of c.legs) {
      const role = legRole(c, Lg), g = bodyPoint(c, Lg.gt), ga = Math.cos(g.a), gs = Math.sin(g.a);
      const lat = [-gs * Lg.side, ga * Lg.side], fw = [ga, gs];
      const A = [g.x + lat[0] * g.r * .62, g.y + lat[1] * g.r * .62, Math.max(3, g.z - g.r * g.fl * .25)];
      const jump = Lg.pair === 3 && tr.jet ? 1.2 : 1;
      let L1 = len * .072 * jump, L2 = L1, F, hint;
      if (role === 'arm') {
        const sw = Math.sin(c.walk * 2 + (Lg.side > 0 ? 0 : Math.PI)) * .2;
        F = [A[0] + fw[0] * len * (.085 + sw * .04) + lat[0] * len * .03, A[1] + fw[1] * len * (.085 + sw * .04) + lat[1] * len * .03, Math.max(4, A[2] - len * .03)];
        hint = [-fw[0] * .5 + lat[0] * .7, -fw[1] * .5 + lat[1] * .7, -.1];
      } else if (role === 'tuck') {
        F = [A[0] + fw[0] * len * .035 + lat[0] * len * .012, A[1] + fw[1] * len * .035 + lat[1] * len * .012, Math.max(3, A[2] - len * .05)];
        hint = [lat[0], lat[1], .5];
      } else {
        if (up) L1 = L2 = Math.max(len * .072, A[2] * .6) * jump;
        F = Lg.foot ? Lg.foot.slice() : [Lg.rest[0], Lg.rest[1], 0];
        hint = up ? [fw[0] + lat[0] * .5, fw[1] + lat[1] * .5, .25] : [lat[0] * .9, lat[1] * .9, .8];
      }
      const r1 = len * .064 * jump, r2 = len * .055 * jump, r3 = len * .044;
      F[2] = Math.max(F[2], r3 * .5);
      const [K, F2] = ik(A, F, L1, L2, hint);
      capsule(I, A, K, r1, r2, .9, limbMat, limbCol, c.seed, 0, 1);
      capsule(I, K, F2, r2, r3, .9, limbMat, limbCol, c.seed, 1, 2);
      const dir = role === 'arm' || up ? c.a : g.a + Lg.side * [.9, 1.3, 1.7, 2.3][Lg.pair] * .55;   // 後ろの対ほど外・後ろを向く
      const pz = Math.max(F2[2] * .5 + 1.5, 1.5);
      I.push(F2[0], F2[1], pz - r3 * .3, .55, r3 * 1.15, r3 * 1.05, dir, limbMat, limbCol, 0, c.seed, 0, 2.5, r3);
      for (let k = 0; k < 4; k++) {   // 曲がった爪(付け根は太く、先は細く下へ曲がる)
        const d = dir + (k - 1.5) * .36;
        for (let q = 0; q <= 6; q++) { const u = q / 6, rr = len * (.0085 - .006 * u); I.push(F2[0] + Math.cos(d) * (r3 * .75 + u * len * .04), F2[1] + Math.sin(d) * (r3 * .75 + u * len * .04), Math.max(.8, pz + 2 - u * u * 5), .8, rr, rr, d, 13, [.16, .11, .08], 0, c.seed); }
      }
    }
  }

  /* ---------- スライム(アメーバの子孫): 脚はなく、ゼリーの体が流れるように進む ----------
     体のふちを 12 個の点で表し、ばねで追わせる。進むと前へのび、ときどき仮足を出す。
     ゼリーそのものは「場」として別に描き(c.field)、中の核や目や食べた物は、透けて見えるように普通に描く */
  function mkSlime(x, y, a, tr, scale = 1) {
    const len = 185 * scale * (1 + .04 * (tr.flag || 0)), R = len * .3;
    const c = { kind: 'slime', S: { len, hind: .5, slime: true }, lin: LINEAGE[tr.species] || LINEAGE.amoeba, tr, x, y, a, v: 0, len, R, nodes: [], legs: [], pose: 'sprawl', pp: Object.assign({}, POSES.sprawl), t: Math.random() * 10, seed: Math.random() * 100, walk: 0, scale, ring: [], pods: [], trail: [], field: [] };
    for (let k = 0; k < 12; k++) c.ring.push({ e: R, ve: 0 });
    for (let i = 0; i < 8; i++) c.nodes.push({ x, y });
    for (let i = 0; i < 7; i++) c.trail.push({ x, y });
    const rnd = rng(Math.floor(c.seed * 977));
    c.bits = Array.from({ length: 9 }, () => ({ a: rnd() * 6.3, d: .18 + rnd() * .45, s: (rnd() - .5) * .5, r: .045 + rnd() * .05, k: rnd() }));
    resetSlime(c);
    return c;
  }
  function resetSlime(c) {
    for (const r of c.ring) { r.e = c.R; r.ve = 0; }
    c.pods = []; c.nuc = { x: c.x, y: c.y };
    c.trail.forEach((p, i) => { p.x = c.x - Math.cos(c.a) * c.R * .32 * i; p.y = c.y - Math.sin(c.a) * c.R * .32 * i; });
    slimeNodes(c);
  }
  const ringAt = (c, th) => { const n = c.ring.length, f = (((th / (2 * Math.PI)) % 1) + 1) % 1 * n, i = Math.floor(f) % n, k = f - Math.floor(f); return c.ring[i].e * (1 - k) + c.ring[(i + 1) % n].e * k; };
  function slimeNodes(c) { const ca = Math.cos(c.a), sa = Math.sin(c.a); for (let i = 0; i < 8; i++) { const f = (1 - i / 7 * 2) * c.R * .85; c.nodes[i].x = c.x + ca * f; c.nodes[i].y = c.y + sa * f; } }
  function tickSlime(c, dt) {
    c.t += dt; c.walk += Math.abs(c.v) * dt / c.len * 6;
    const mv = Math.min(1, Math.abs(c.v) / 120), R = c.R, n = c.ring.length;
    if (Math.random() < dt * (mv > .2 ? 2.2 : .7)) c.pods.push({ a: c.a + (Math.random() - .5) * (mv > .2 ? 1.5 : 6.3), t: 0, life: .7 + Math.random() * .8, s: .18 + Math.random() * .28 });
    for (const p of c.pods) p.t += dt;
    c.pods = c.pods.filter(p => p.t < p.life);
    for (let k = 0; k < n; k++) {
      const th = k / n * 2 * Math.PI, rg = c.ring[k], ca = Math.cos(th - c.a);
      let tgt = R * (1 + .30 * mv * Math.max(0, ca) - .14 * mv * Math.max(0, -ca) - .07 * mv * (1 - Math.abs(ca)) + .05 * Math.sin(c.t * 2.1 + k * 1.9));
      for (const p of c.pods) { const d = Math.atan2(Math.sin(th - p.a), Math.cos(th - p.a)); tgt += R * p.s * Math.sin(Math.PI * p.t / p.life) * Math.exp(-d * d / .16); }
      rg.ve += ((tgt - rg.e) * 60 - rg.ve * 6) * dt; rg.e += rg.ve * dt;
    }
    const k3 = Math.min(1, dt * 3);
    c.nuc.x += (c.x - Math.cos(c.a) * R * .15 - c.nuc.x) * k3; c.nuc.y += (c.y - Math.sin(c.a) * R * .15 - c.nuc.y) * k3;
    c.trail[0].x = c.x; c.trail[0].y = c.y;
    for (let i = 1; i < c.trail.length; i++) { const p = c.trail[i], q = c.trail[i - 1], d = Math.hypot(p.x - q.x, p.y - q.y), gap = R * .32; if (d > gap) { p.x = q.x + (p.x - q.x) / d * gap; p.y = q.y + (p.y - q.y) / d * gap; } }
    slimeNodes(c);
  }
  function emitSlime(I, c) {
    const R = c.R, len = c.len, tr = c.tr || {}, F = c.field = [], n = c.ring.length, ca = Math.cos(c.a), sa = Math.sin(c.a);
    F.push([c.x, c.y, R * 1.05, 1.5]);
    for (let k = 0; k < n; k++) { const th = k / n * 2 * Math.PI, e = c.ring[k].e; F.push([c.x + Math.cos(th) * e * .58, c.y + Math.sin(th) * e * .58, R * .36 + e * .14, .6]); }
    if (tr.flag) for (let i = 1; i < c.trail.length; i++) { const p = c.trail[i], k = 1 - i / c.trail.length; F.push([p.x, p.y, R * (.3 + .25 * k) * (.8 + .2 * tr.flag), .25 + .55 * k]); }   // フラジェラ: ゼリーの尾がたなびく
    if (tr.spike) { const m = 6 + tr.spike * 4; for (let j = 0; j < m; j++) { const th = j / m * 2 * Math.PI + c.seed, e = ringAt(c, th) + R * .12; F.push([c.x + Math.cos(th) * e, c.y + Math.sin(th) * e, R * (.08 + .025 * tr.spike), .9]); } }   // スパイク: ふちのとげ
    // 中に透けて見えるもの: 核、食べた物の粒、目、口
    I.push(c.nuc.x, c.nuc.y, 2, .7, R * .24, R * .2, c.a, 16, [.36, .26, .44], 0, c.seed);
    I.push(c.nuc.x + ca * R * .05, c.nuc.y + sa * R * .05, 3.6, .7, R * .085, R * .075, c.a, 16, [.22, .14, .28], 0, c.seed);
    for (const b of c.bits) { const a = b.a + c.t * b.s, d = b.d * R; I.push(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 1.5, .8, R * b.r, R * b.r, a, 16, b.k > .5 ? [.74, .66, .44] : [.52, .62, .38], 0, c.seed); }
    const eyeK = .75 + .15 * (tr.eye || 0);
    if ((tr.eye || 0) > 0) for (const sd of [1, -1]) {   // 白目の大きな目と、黒い瞳(進む向きを見る)
      const ex = c.x + ca * R * .46 - sa * R * .27 * sd, ey = c.y + sa * R * .46 + ca * R * .27 * sd, er = len * .058 * eyeK;
      I.push(ex, ey, 7, 1, er, er, c.a, 12, [.96, .95, .92], 0, c.seed, 0, 3, .46);
      F.push([ex, ey, er, -1]);   // この丸の中はゼリーで覆わない(目はゼリーの表面にある)
    }
    const front = ringAt(c, c.a), mx = c.x + ca * front * .78, my = c.y + sa * front * .78;
    if (tr.mouth === 'stylet') for (const sd of [1, -1]) I.push(mx - sa * R * .1 * sd, my + ca * R * .1 * sd, 2.5, .8, R * .09, R * .032, c.a - sd * .25, 13, [.86, .82, .70], 0, c.seed);
    else if (tr.mouth === 'pump') for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; I.push(mx + Math.cos(a) * R * .13, my + Math.sin(a) * R * .13, 2.5, .8, R * .045, R * .045, a, 16, [.66, .40, .42], 0, c.seed); }
    else if (tr.mouth === 'filter') for (let k = -4; k <= 4; k++) { const a = c.a + k * .2; I.push(c.x + Math.cos(a) * front * .82, c.y + Math.sin(a) * front * .82, 2, .7, R * .03, R * .03, a, 13, [.76, .72, .58], 0, c.seed); }
    if (tr.poison) { const r2 = rng(Math.floor(c.seed * 331)); for (let k = 0; k < 5 * tr.poison; k++) { const a = r2() * 6.3, d = (.25 + r2() * .55) * R; I.push(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 3, .6, R * .06, R * .06, a, 15, tr.poison > 1 ? [.82, .32, .06] : [.88, .66, .12], 0, c.seed); } }
    if (tr.electric) for (let k = 0; k < 3 * tr.electric; k++) { const a = k * 2.1 + c.t * (1.2 + k * .3), d = (.3 + .25 * Math.sin(c.t * 2 + k)) * R; I.push(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 3, .5, R * .07, R * .035, a, 14, [.55, .72, .82], 0, c.seed + k); }
    c.mouth = { x: c.x + ca * front * .9, y: c.y + sa * front * .9, z: 2 };
    c.center = { x: c.x, y: c.y };
  }
  // 細胞ステージの生き物から、体のつくりを決める
  const PLAN = { tardi: 'bear', amoeba: 'slime' };
  function mkCreature(tr, x, y, a, pose, scale = 1) { const k = PLAN[tr.species] || 'amph'; return k === 'slime' ? mkSlime(x, y, a, tr, scale) : mkTetra(k, x, y, a, pose, tr, scale); }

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
  }
  function emitGrazer(I, g) {
    const ca = Math.cos(g.a), sa = Math.sin(g.a), sc = g.sc, T = (lx, ly, z) => [g.x + (lx * ca - ly * sa) * sc, g.y + (lx * sa + ly * ca) * sc, z * sc];
    // tuck: 首と脚を甲羅に引っこめた度合い。dead: 食べ残し(甲羅と、残った肉だけ)
    const tk = g.dead ? 1 : (g.tuck || 0), shell = g.dead ? [.42, .38, .30] : [.62, .56, .43], skin = [.46, .44, .38];
    for (const [lx, r, z] of [[46, 40, 14], [30, 52, 16], [10, 58, 17], [-10, 58, 17], [-30, 52, 16], [-46, 40, 14]]) { const p = T(lx, 0, z * (g.dead ? .85 : 1)); I.push(p[0], p[1], p[2], .6, r * sc, r * sc, g.a, 30, shell, (lx + 60) * sc, g.seed, 0, 0, r * sc); }
    if (g.dead) {
      const m = Math.max(0, Math.min(1, g.meat / 10));
      // 首のあった所から肉がのぞく(甲羅に隠れない位置)。食べられるほど小さく、暗くなる
      if (m > 0) for (const [lx, ly, r, z, pale] of [[86, 0, 19, 10, 0], [99, 13, 12, 6, 0], [97, -14, 11, 6, 0], [74, 18, 7, 9, 1], [80, -17, 6, 9, 1]]) {
        const p = T(lx, ly, z), k = .45 + .55 * m, col = pale ? [.56, .36, .30] : [.34 * (.75 + .25 * m), .09, .07];
        I.push(p[0], p[1], p[2], .45, r * k * 1.35 * sc, r * k * .9 * sc, g.a + lx * .07, 31, col, 0, g.seed + lx, 0, 0, r * sc);
      }
      else for (const [lx, ly] of [[86, 4], [96, -8]]) { const p = T(lx, ly, 3); I.push(p[0], p[1], p[2], .6, 6 * sc, 2.4 * sc, g.a + lx, 13, [.78, .74, .64], 0, 0); }   // 食べ尽くされたあとの骨
      return;
    }
    const bob = (Math.sin(g.t * 1.3) * 4 + (g.graze ? Math.sin(g.t * 6) * 3 : 0)) * (1 - tk), hx = -34 * tk;
    capsule(I, T(48, 0, 18), T(80 + bob + hx, 0, 16), 13 * sc, 11 * sc, .9, 31, skin, g.seed);
    let p = T(92 + bob + hx, 0, 16); I.push(p[0], p[1], p[2], .8, 15 * sc, 15 * sc, g.a, 31, skin, 0, g.seed, 0, 1, 15 * sc);
    p = T(106 + bob + hx, 0, 12); I.push(p[0], p[1], p[2], .8, 8 * sc, 8 * sc, g.a, 31, skin, 0, g.seed, 0, 4, 8 * sc);
    for (const sd of [1, -1]) {
      p = T(97 + bob + hx, sd * 10, 22); I.push(p[0], p[1], p[2], 1, 2.8 * sc, 2.8 * sc, g.a, 12, [.22, .15, .08], 0, 0, 0, 0, .52);
      for (const fx of [36, -34]) {
        const ph = g.walk * 3 + ((fx > 0) === (sd > 0) ? 0 : Math.PI);
        const A = T(fx, sd * 44, 12), B = T(fx + 8 + 8 * Math.sin(ph), sd * (62 - 22 * tk), 3 + Math.max(0, Math.cos(ph)) * 4 * (g.v > 3 ? 1 : 0));
        capsule(I, A, B, 13 * sc, 11 * sc, .8, 31, skin, g.seed, 2, 2);
        for (const k of [-1, 0, 1]) { const d = g.a + k * .35; I.push(B[0] + Math.cos(d) * 10 * sc, B[1] + Math.sin(d) * 10 * sc, 3 * sc, .7, 2.6 * sc, 2.6 * sc, d, 13, [.30, .26, .20], 0, 0); }
      }
    }
    capsule(I, T(-58, 0, 10), T(-76, 0, 4), 7 * sc, 3 * sc, .9, 31, skin, g.seed);
  }

  return { TILE, MARGIN, HOME, shoreF, depthAt, fbm, rng, Inst, genTile, mkTetra, mkCreature, mkSlime, tickSlime, resetSlime, emitSlime, followChain, updateLegs, emitTetra, emitBeetle, emitGrazer, bodyPoint, POSES, SPECIES, LINEAGE };
})();
