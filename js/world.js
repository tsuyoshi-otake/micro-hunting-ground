'use strict';
/* ---------- 種の定義 ----------
   R: 体の半径(絶対値)。プレイヤーとの比で 小/中/大/特大 が決まるので、育つと同じ種が獲物に変わる。
   spd: 逃げる速さ、wk / gk: うろつく・藻を食べるときの速さ(spd に対する倍率)、chase: 追う速さ。
   swim 'spiral': 繊毛虫のようにらせんを描いて泳ぐ。ar: 前端が何かに当たると後ずさりして向きを変える(回避反応)。
   sense 'touch': 目がなく、水の揺れで相手に気づく。ゆっくり近づくと気づかれにくい。
   lurk: 追ってこないで這い回り、体に触れたものを包みこむ(アメーバ)。 */
const SP = {
  tardi:   { R: 14,  diet: 'omni', hp: MAX_HP, chain: 'tardi', gap: .62, hOff: 1.5, n: 6 },
  para:    { R: 12,  diet: 'herb', hp: 2, spd: 1.75, wk: .55, gk: .22, turn: 3.6, sc: .9, swim: 'spiral', sense: 'touch', ar: true, draw: dPara,    has: ['cilia'],    inn: [[-.2, 0, .9, .42, 14, 'green', .05, .11], [.3, 0, .6, .3, 5, 'pale', .05, .1]] },
  rotiS:   { R: 13,  diet: 'herb', hp: 2, spd: .7,  turn: 4,   sc: .82, draw: dRoti,    has: [],           inn: [[-.42, 0, .5, .4, 12, 'gut', .08, .2], [-.5, .08, .42, .36, 9, 'green', .07, .17], [-.2, -.1, .5, .5, 5, 'pale', .04, .09]] },
  didi:    { R: 20,  diet: 'carn', hp: 3, spd: 1.6, wk: .5, chase: 1.08, turn: 3, sc: .85, swim: 'spiral', sense: 'touch', ar: true, draw: dDidi, has: [],         inn: [[-.1, 0, .6, .5, 13, 'gut', .06, .15]] },
  gastro:  { R: 20,  diet: 'herb', hp: 3, spd: .72, turn: 3,   sc: .8,  draw: dGastro,  has: ['spike'], spikeArc: 1.1, inn: [[-.4, 0, .5, .34, 10, 'green', .05, .12], [.6, 0, .3, .2, 4, 'pale', .04, .08]] },
  roti:    { R: 32,  diet: 'herb', hp: 4, spd: .8,  turn: 5,   sc: .82, draw: dRoti,    has: ['cilia'], eggs: true,    inn: [[-.42, 0, .5, .4, 15, 'gut', .08, .2], [-.5, .08, .42, .36, 9, 'green', .07, .17], [-.2, -.1, .5, .5, 6, 'pale', .04, .09]] },
  nema:    { R: 34,  diet: 'omni', hp: 4, spd: .78, chase: .94, turn: 2.4, chain: 'nema', gap: .42, hOff: 2.2, n: 13, has: ['pump'] },
  amoeba:  { R: 50,  diet: 'carn', hp: 6, spd: .18, wk: .45, turn: 1.2, sc: 1, lurk: true, sense: 'touch',   draw: dAmoeba,  has: ['poison'],   inn: [[0, 0, .62, .62, 18, 'pale', .04, .1], [0, 0, .55, .55, 7, 'tox', .07, .13], [.1, -.1, .5, .5, 6, 'gut', .06, .12]] },
  stentor: { R: 50,  diet: 'herb', hp: 5, spd: .55, turn: 2.2, sc: .8,  draw: dStentor, has: ['electric'], inn: [[.1, 0, .6, .5, 12, 'blue', .06, .14], [.2, 0, .5, .45, 8, 'green', .06, .13]] },
  cope:    { R: 80,  diet: 'carn', hp: 6, spd: .9,  chase: 1.0, turn: 2.4, sc: .72, draw: dCope,  has: ['jet'],      inn: [[.2, 0, .7, .32, 14, 'gut', .07, .16], [.5, 0, .4, .3, 6, 'pale', .05, .1]] },
  daph:    { R: 80,  diet: 'herb', hp: 6, spd: .76, turn: 2.6, sc: .85, draw: dDaph,    has: [],           inn: [[-.35, .38, .45, .28, 5, 'gut', .13, .18], [-.2, -.3, .6, .4, 8, 'pale', .05, .11]] },
  milne:   { R: 125, diet: 'carn', hp: 8, spd: .82, chase: .98, turn: 2.2, chain: 'tardi', gap: .62, hOff: 1.5, n: 6, has: ['spike'], spikeArc: 1.9, build: { mouth: 'stylet', spike: 3, eye: 2 }, tint: 'rgba(224,196,168,.46)' },
};
for (const id in SP) SP[id].id = id;
const NPC_IDS = Object.keys(SP).filter(i => i !== 'tardi');
/* 自キャラに選べる生き物。最初の口、体力、生まれつきの速さ(移動パーツと合わせて上限5)と旋回、得意なこと。
   len は体長(体の半径に対する倍率)、cyst は乾くと殻をつくる(原生生物)かどうか */
const PLAYABLE_IDS = ['tardi', 'roti', 'para', 'didi', 'amoeba'];
const PLAYABLE = {
  tardi:  { mouth: 'stylet', diet: 'carn', hp: 6, speed: 1, turn: false, slow: 1,  reach: 1,    drain: 1,   len: 3.3, cyst: false },
  roti:   { mouth: 'filter', diet: 'herb', hp: 5, speed: 2, turn: true,  slow: 1,  reach: 1.7,  drain: 1,   len: 2.5, cyst: false },
  para:   { mouth: 'filter', diet: 'herb', hp: 4, speed: 3, turn: true,  slow: 1,  reach: 1.15, drain: 1,   len: 2.6, cyst: true },
  didi:   { mouth: 'stylet', diet: 'carn', hp: 5, speed: 2, turn: true,  slow: 1,  reach: 1,    drain: 1.7, len: 2.1, cyst: true },
  amoeba: { mouth: 'pump',   diet: 'omni', hp: 8, speed: 1, turn: false, slow: .55, reach: 1,    drain: 1.3, len: 2.2, cyst: true },
};
const startBuild = id => ({ mouth: PLAYABLE[id].mouth, eye: 2 });
const CLASS_KEY = ['cls.0', 'cls.1', 'cls.2', 'cls.3'];
const DIET_KEY = { herb: 'diet.herb', carn: 'diet.carn', omni: 'diet.omni' };
const className = i => tt(CLASS_KEY[i]);
const dietName = d => tt(DIET_KEY[d]);
const classByRatio = r => r < .75 ? 0 : r < 1.35 ? 1 : r < 2.6 ? 2 : 3;
const classOf = (c, ref) => classByRatio(c.R / (ref || G.player).R);

function makeInn(regions) {
  const out = [];
  for (const [cx, cy, rx, ry, n, pal, r0, r1] of regions) for (let i = 0; i < n; i++) {
    const a = rnd(TAU), d = Math.sqrt(rnd());
    out.push({ x: cx + Math.cos(a) * d * rx, y: cy + Math.sin(a) * d * ry, r: rnd(r0, r1), c: pick(PAL[pal]) });
  }
  return out.sort(() => rnd() - .5);
}
function tardiInn() {
  const out = [];
  for (let i = 0; i < 34; i++) { const s = rnd(1.25, 4.5); out.push({ s, lat: rnd(-.46, .46) * Math.sin((s - .8) / 4.2 * Math.PI), r: rnd(.06, .17), c: pick(PAL.gut), g: pick(PAL.green) }); }
  for (let i = 0; i < 20; i++) { const s = rnd(.5, 4.9); out.push({ s, lat: rnd(-.66, .66), r: rnd(.045, .085), c: pick(PAL.pale), p: 1 }); }
  return out.sort(() => rnd() - .5);
}
function mkCreature(id, x, y, o = {}) {
  const sp = SP[id];
  const c = {
    sp, id, x, y, a: o.a === undefined ? rnd(TAU) : o.a, vx: 0, vy: 0, R: (o.R || sp.R) * (o.exact ? 1 : rnd(.94, 1.06)),
    hp: sp.hp, maxHp: sp.hp, t: rnd(10), seed: rnd(10), fill: 1, state: 'wander', think: rnd(.3), wa: rnd(TAU), cd: rnd(1), stun: 0, flinch: 0,
    walk: 0, build: o.build || sp.build || { mouth: 'stylet', eye: 2 }, tint: sp.tint || 'rgba(224,226,216,.44)', jab: 0, gutGreen: 0,
    pcd: rnd(2), ecd: rnd(2), chaseT: 0, rest: 0, dashT: 0, dashCd: 0, arT: 0, arCd: 0, wob: 0, reach: 0, reachA: 0,
  };
  c.has = {}; for (const h of sp.has || []) c.has[h] = 1;
  if (sp.chain) { c.nodes = []; for (let i = 0; i < sp.n; i++) c.nodes.push({ x: x + Math.cos(c.a) * (sp.hOff - sp.gap * i) * c.R, y: y + Math.sin(c.a) * (sp.hOff - sp.gap * i) * c.R }); }
  c.inn = sp.chain === 'tardi' ? tardiInn() : makeInn(sp.inn || []);
  return c;
}
const MAX_BEND = { tardi: .3, nema: .55 };
function updateChain(c) {
  const sp = c.sp, n = c.nodes, gap = sp.gap * c.R, bend = MAX_BEND[sp.chain] || .4;
  n[0].x = c.x + Math.cos(c.a) * sp.hOff * c.R; n[0].y = c.y + Math.sin(c.a) * sp.hOff * c.R;
  // 節と節の角度を bend 以内に収める。急に向きを変えても体が折れ重ならない
  let prev = c.a + Math.PI;
  for (let i = 1; i < n.length; i++) {
    let a = Math.atan2(n[i].y - n[i - 1].y, n[i].x - n[i - 1].x);
    const d = angDiff(prev, a); if (Math.abs(d) > bend) a = prev + Math.sign(d) * bend;
    n[i].x = n[i - 1].x + Math.cos(a) * gap; n[i].y = n[i - 1].y + Math.sin(a) * gap; prev = a;
  }
}
/* 口の位置 */
function mouthOf(c) {
  if (c.nodes) { const k = c.sp.chain === 'tardi' ? .5 : .3; return { x: c.nodes[0].x + Math.cos(c.a) * k * c.R, y: c.nodes[0].y + Math.sin(c.a) * k * c.R }; }
  const m = c.id === 'amoeba' ? .95 : c.sp.sc * 1.25;
  return { x: c.x + Math.cos(c.a) * m * c.R, y: c.y + Math.sin(c.a) * m * c.R };
}
/* 点が体に当たっているか */
function hitsBody(c, x, y, pad = 0) {
  if (c.nodes) { const w = (c.sp.chain === 'tardi' ? .78 : .45) * c.R + pad; for (const n of c.nodes) if ((n.x - x) ** 2 + (n.y - y) ** 2 < w * w) return true; return false; }
  return (c.x - x) ** 2 + (c.y - y) ** 2 < (c.R + pad) ** 2;
}

/* ---------- 背景の小物(コケ・デトリタス・珪藻・気泡) ---------- */
const DECOR = { map: new Map() };
const levelScale = l => STAGES[l].R / 14;
const CHUNK = 380;
function genChunk(level, cx, cy, salt) {
  const S = levelScale(level), cs = CHUNK * S, r = seeded(hash2(cx, cy, level + 11 + salt)), ox = cx * cs, oy = cy * cs;
  const d = { moss: [], specks: [], diatoms: [], bubbles: [], clumps: [], threads: [], rods: [] };
  for (let m = r() < .3 ? 2 : 1; m > 0; m--) {
    let x = ox + r() * cs, y = oy + r() * cs, a = r() * TAU; const len = 46 + (r() * 50 | 0), w = (8 + r() * 5) * S, step = w * .72, curl = (r() - .5) * .07, pts = [];
    let x0 = x, x1 = x, y0 = y, y1 = y;
    for (let i = 0; i < len; i++) { pts.push({ x, y, a, v: r() }); a += curl + (r() - .5) * .07; x += Math.cos(a) * step; y += Math.sin(a) * step; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    d.moss.push({ pts, w, bb: [x0 - w * 4, y0 - w * 4, x1 + w * 4, y1 + w * 4] });
    for (let b = 0; b < 4; b++) { const q = pts[(r() * pts.length) | 0]; d.bubbles.push({ x: q.x + (r() - .5) * w * 4.5, y: q.y + (r() - .5) * w * 4.5, r: (1.6 + r() * r() * 7) * S }); }
    for (let b = 0; b < 10; b++) { const q = pts[(r() * pts.length) | 0]; d.specks.push({ x: q.x + (r() - .5) * w * 5, y: q.y + (r() - .5) * w * 5, r: (.5 + r() * 1.6) * S }); }
  }
  if (r() < .3) d.clumps.push({ x: ox + r() * cs, y: oy + r() * cs, rad: (46 + r() * 60) * S, v: (r() * 3) | 0, rot: r() * TAU });
  for (let i = 0; i < 7; i++) d.specks.push({ x: ox + r() * cs, y: oy + r() * cs, r: (.4 + r() * r() * 2.4) * S });
  for (let i = 0; i < 2; i++) { const a = r() * TAU; d.rods.push({ x: ox + r() * cs, y: oy + r() * cs, dx: Math.cos(a) * (1.5 + r() * 2.5) * S, dy: Math.sin(a) * (1.5 + r() * 2.5) * S }); }
  for (let i = 0; i < 2; i++) d.diatoms.push({ x: ox + r() * cs, y: oy + r() * cs, a: r() * TAU, l: (7 + r() * 10) * S, v: (r() * 2) | 0 });
  if (r() < .5) d.bubbles.push({ x: ox + r() * cs, y: oy + r() * cs, r: (3 + r() * 9) * S });
  if (r() < .45) { const x = ox + r() * cs, y = oy + r() * cs, a = r() * TAU, l = (80 + r() * 200) * S; d.threads.push({ x, y, x2: x + Math.cos(a) * l, y2: y + Math.sin(a) * l, w: (1.8 + r() * 1.8) * S }); }
  return d;
}
function chunkAt(level, cx, cy, salt) {
  const key = level + ':' + cx + ':' + cy + ':' + salt; let d = DECOR.map.get(key);
  if (!d) { if (DECOR.map.size > 700) DECOR.map.clear(); d = genChunk(level, cx, cy, salt); DECOR.map.set(key, d); }
  return d;
}
function chunksIn(level, x0, y0, x1, y1, salt) {
  const S = levelScale(level), cs = CHUNK * S, mg = 760 * S, list = [];
  for (let cy = Math.floor((y0 - mg) / cs); cy <= Math.floor((y1 + mg) / cs); cy++) for (let cx = Math.floor((x0 - mg) / cs); cx <= Math.floor((x1 + mg) / cs); cx++) list.push(chunkAt(level, cx, cy, salt));
  return list;
}
/* その場所がコケの上かどうか(葉の広がりまで含める) */
function mossAt(x, y, rad) {
  for (const d of chunksIn(G.stage, x, y, x, y, 0)) for (const m of d.moss) {
    if (x < m.bb[0] - rad || x > m.bb[2] + rad || y < m.bb[1] - rad || y > m.bb[3] + rad) continue;
    const lim = (m.w * 1.25 + rad) ** 2;
    for (const p of m.pts) if ((p.x - x) ** 2 + (p.y - y) ** 2 < lim) return true;
  }
  return false;
}
/* コケの上での速さの倍率。泳ぐ生き物は体が大きいほど葉に絡まって遅くなる。
   クマムシは逆で、爪でコケをつかんで歩くのでコケの上が速く、水の中では泳ぎが苦手で遅い */
const mossMul = (c, on) => c.sp.chain === 'tardi' ? lerp(.66, 1.2, on) : 1 - clamp(.15 + .28 * c.R / STAGES[G.stage].R, .2, .75) * on;
function drawMoss(m, far) {
  const k = ctx, P = m.pts, segs = far ? PROP.mossFar : PROP.moss, last = P.length - 1;
  for (let i = 0; i < last; i += 4) {
    const q = P[Math.min(last, i + 4)], p = P[i], g = segs[((i >> 2) + ((P[0].v * 4) | 0)) & 3], sc = m.w / g.w;
    k.save(); k.translate(p.x, p.y); k.rotate(Math.atan2(q.y - p.y, q.x - p.x)); k.scale(sc, sc); k.drawImage(g.c, -g.ox, -g.oy); k.restore();
  }
}
/* 奥のピントが外れたコケ(当たり判定なし) */
function drawFarMoss(level, cx, cy, z) {
  const hw = G.W / 2 / z, hh = G.H / 2 / z, x0 = cx - hw, x1 = cx + hw, y0 = cy - hh, y1 = cy + hh;
  for (const d of chunksIn(level, x0, y0, x1, y1, 53)) for (const m of d.moss) if (m.bb[2] > x0 && m.bb[0] < x1 && m.bb[3] > y0 && m.bb[1] < y1) drawMoss(m, true);
}
function drawDecor(level, px) {
  const k = ctx, S = levelScale(level), cam = G.cam;
  const hw = G.W / 2 / cam.zoom, hh = G.H / 2 / cam.zoom, x0 = cam.x - hw, x1 = cam.x + hw, y0 = cam.y - hh, y1 = cam.y + hh;
  const list = chunksIn(level, x0, y0, x1, y1, 0), vis = (x, y, r) => x + r > x0 && x - r < x1 && y + r > y0 && y - r < y1;
  for (const d of list) for (const t of d.threads) {
    k.beginPath(); k.moveTo(t.x, t.y); k.lineTo(t.x2, t.y2); k.lineWidth = t.w + px * 2.4; k.strokeStyle = 'rgba(60,70,50,.36)'; k.stroke(); k.lineWidth = t.w; k.strokeStyle = 'rgba(196,208,150,.7)'; k.stroke();
    k.setLineDash([px * 1.2, t.w * 2.6]); k.lineWidth = t.w; k.strokeStyle = 'rgba(60,76,40,.5)'; k.stroke(); k.setLineDash([]);
  }
  for (const d of list) for (const c of d.clumps) if (vis(c.x, c.y, c.rad * 2)) { const s = c.rad * 2.5; k.save(); k.translate(c.x, c.y); k.rotate(c.rot); k.drawImage(PROP.clump[c.v], -s / 2, -s / 2, s, s); k.restore(); }
  for (const d of list) for (const m of d.moss) if (m.bb[2] > x0 && m.bb[0] < x1 && m.bb[3] > y0 && m.bb[1] < y1) drawMoss(m, false);
  for (const d of list) {
    for (const t of d.diatoms) if (vis(t.x, t.y, t.l)) { k.save(); k.translate(t.x, t.y); k.rotate(t.a); k.drawImage(PROP.diatom[t.v], -t.l, -t.l * .273, t.l * 2, t.l * .546); k.restore(); }
    k.beginPath(); for (const b of d.rods) { k.moveTo(b.x, b.y); k.lineTo(b.x + b.dx, b.y + b.dy); } k.lineCap = 'round'; k.lineWidth = Math.max(px * 2.6, 1.8 * S); k.strokeStyle = 'rgba(56,56,60,.14)'; k.stroke(); k.lineWidth = Math.max(px * 1.1, .8 * S); k.strokeStyle = 'rgba(52,52,56,.5)'; k.stroke(); k.lineCap = 'butt';
    for (const s of d.specks) if (vis(s.x, s.y, s.r * 3)) k.drawImage(PROP.speck, s.x - s.r * 2.6, s.y - s.r * 2.6, s.r * 5.2, s.r * 5.2);
    for (const b of d.bubbles) if (vis(b.x, b.y, b.r * 1.2)) k.drawImage(PROP.bubble, b.x - b.r * 1.18, b.y - b.r * 1.18, b.r * 2.36, b.r * 2.36);
  }
}

/* ---------- 出現管理 ---------- */
const TARGET = [5, 6, 3, 1];
function spawnPos(near) {
  const p = G.player, vr = viewRadius();
  const a = near ? rnd(TAU) : (Math.random() < .6 ? p.a + rnd(-1.8, 1.8) : rnd(TAU)), d = near ? rnd(.3, 1.3) * vr : rnd(1.08, 1.5) * vr;
  return { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d };
}
function mkPlant(x, y) {
  const pr = STAGES[G.stage].R, cr = pr * rnd(.2, .29), n = 5 + (rnd(5) | 0), cells = [];
  for (let i = 0; i < n; i++) { const a = i * 2.4, d = cr * 1.5 * Math.sqrt(i); cells.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: cr * rnd(.8, 1.15) }); }
  return { x, y, r: cr * 4, cells, left: n, vx: rnd(-1, 1), vy: rnd(-1, 1) };
}
function populate(dt, initial) {
  G.spawnT = (G.spawnT || 0) - dt; if (!initial && G.spawnT > 0) return; G.spawnT = .3;
  const p = G.player, vr = viewRadius(), pR = STAGES[G.stage].R;
  G.creatures = G.creatures.filter(c => c === p || c === G.mate || c.held || !((c.dead && c.fade <= 0) || hyp(c.x - p.x, c.y - p.y) > vr * 3.2 || c.R / pR < .3));
  G.plants = G.plants.filter(q => q.left > 0 && hyp(q.x - p.x, q.y - p.y) < vr * 3.2 && q.cells[0].r / pR > .1);
  G.chunks = G.chunks.filter(m => m.life > 0 && hyp(m.x - p.x, m.y - p.y) < vr * 3);
  const cnt = [0, 0, 0, 0]; let carn = 0;
  for (const c of G.creatures) if (c !== p && c !== G.mate && !c.dead) { const cl = classByRatio(c.R / pR); cnt[cl]++; if (cl >= 2 && c.sp.diet !== 'herb') carn++; }
  for (let rep = 0; rep < (initial ? 40 : 1); rep++) {
    for (const cls of [1, 0, 2, 3]) {
      if (cnt[cls] >= TARGET[cls] - (cls === 2 && G.stage === 0 ? 1 : 0)) continue;
      let ids = NPC_IDS.filter(id => { const r = SP[id].R / pR; return classByRatio(r) === cls && r < 4.4 && r > .42; });
      if (cls >= 2 && carn >= 3) ids = ids.filter(id => SP[id].diet === 'herb');   // 大きな肉食は3匹まで(満腹のものは休むので、狩りの場面が見えやすい)
      if (!ids.length) continue;
      const w = ids.map(i => SP[i].diet !== 'herb' && carn < 3 ? 2 : 1), wt = w.reduce((a, b) => a + b, 0); let r = rnd(wt), k = 0; while (k < ids.length - 1 && (r -= w[k]) > 0) k++;   // 肉食を選びやすく(狩りの場面を増やす)
      const id = ids[k], sp = SP[id]; let q = spawnPos(initial), tries = 0;
      while (initial && cls >= 2 && hyp(q.x - p.x, q.y - p.y) < vr * .8 + sp.R && tries++ < 12) q = spawnPos(true);
      if (initial && hyp(q.x - p.x, q.y - p.y) < (cls >= 2 ? vr * .8 : 0) + sp.R + p.R * 4) continue;
      G.creatures.push(mkCreature(id, q.x, q.y)); cnt[cls]++; if (cls >= 2 && sp.diet !== 'herb') carn++;
      break;
    }
    if (G.plants.length < 8 - G.stage) { const q = spawnPos(initial); G.plants.push(mkPlant(q.x, q.y)); }
  }
}
