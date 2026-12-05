'use strict';
/* ---------- ゲームの進行 ---------- */
const fx = o => { o.t = 0; G.fx.push(o); return o; };
const eatsMeat = b => b.mouth === 'stylet' || b.mouth === 'pump';
const eatsPlant = b => b.mouth === 'filter' || b.mouth === 'pump';
/* DNA は食べた量だけ増える。上限は最後の段階に入るころに届く */
const DNA_PER_FOOD = 1, DNA_MAX = 140;
const dnaTotal = () => Math.min(DNA_MAX, START_DNA + Math.floor(G.total * DNA_PER_FOOD));
const dnaFree = () => dnaTotal() - partCost(G.build);

const PL = () => PLAYABLE[G.species] || PLAYABLE.tardi;
/* 泳ぐ速さ(1秒に体の半径の何倍ぶん進むか)。スピード1で約2.3、5で約5.3。移動パーツがないとかろうじて動ける程度 */
const swimSpeed = sp => sp > 0 ? 1.5 + .75 * sp : .9;
/* ほかの生き物の速さの基準。自分の移動パーツの伸びの6割だけついてくるので、速くなるほど追いつきやすく逃げやすい */
const worldSpeed = sp => STAGES[G.stage].R * swimSpeed(1 + (Math.max(1, sp) - 1) * .6);
function newGame(species, keep) {
  Object.assign(G, { ms: null, hurt: 0, killer: null, epicT: null, epicRepel: 0, t: 0, playT: 0, stage: 0, pts: 0, total: 0, plantPts: 0, meatPts: 0, kills: 0, gen: 1, deaths: 0, grow: null, creatures: [], plants: [], chunks: [], orbs: [], fx: [], clouds: [], mate: null, callCd: 0, orbT: 10, newPart: false, hover: null, spikeGift: false, hints: {}, motes: [] });
  G.species = PLAYABLE[species] ? species : 'tardi';
  G.build = startBuild(G.species);
  G.unlocked = { stylet: 1, filter: 1, flagella: 1, eye: 1, [G.build.mouth]: 1 };
  G.startDiet = PL().diet;
  if (keep) Object.assign(G, keep);
  const p = G.player = mkCreature(G.species, 0, 0, { R: STAGES[G.stage].R, exact: true, build: G.build, a: -.4 });
  p.isPlayer = true; p.showParts = true; p.maxHp = p.hp = PL().hp; p.inv = 4; p.v = 0; p.latch = null; p.biteCd = 0; p.sndT = 0; p.globT = 0;
  G.creatures.push(p);
  G.cam.x = 0; G.cam.y = 0; G.cam.zoom = zoomFor(p.R); G.pSpeed = p.R * swimSpeed(1); G.ref = worldSpeed(1);
  populate(0, true);
}

function addFood(n, kind) {
  if (G.mode !== 'play' || G.grow) return;
  if (G.perk === 'omni') n *= 1.15;   // 受け継いだ特性「しなやかな胃袋」
  G.pts += n; G.total += n; if (kind === 'plant') G.plantPts += n; else G.meatPts += n;
  const p = G.player; p.hp = Math.min(p.maxHp, p.hp + n * .7);
  if (G.pts >= STAGES[G.stage].need) startGrow();
}
function startGrow() {
  const p = G.player;
  if (G.stage >= STAGES.length - 1) { G.pts = STAGES[G.stage].need; startMilestone(); return; }
  releaseLatch();
  G.grow = { t: 0, mix: 0, from: p.R, to: STAGES[G.stage + 1].R, z0: G.cam.zoom, old: G.stage };
  G.stage++; G.pts = 0; G.spikeGift = false; p.inv = 4;
  SFX.play('grow'); toast(tt('toast.grow'), tt('toast.grow.d', { lens: STAGES[G.stage].lens }));
}
function updateGrow(dt) {
  const g = G.grow, p = G.player; g.t += dt;
  p.R = lerp(g.from, g.to, ease(clamp(g.t / 1.2, 0, 1)));
  G.cam.zoom = lerp(g.z0, zoomFor(g.to), ease(clamp((g.t - .9) / 1.8, 0, 1)));
  g.mix = clamp((g.t - .9) / 1.8, 0, 1);
  if (g.t > 2.8) { p.R = g.to; G.grow = null; }
}

/* ---------- 細胞ステージの節目 ----------
   最後のゲージが満ちたら、動物(クマムシ・ワムシ)は脳が発達し、原生生物は仲間と寄り集まって多細胞へ向かう。
   その場面を数秒見せてから結果に進む。この間、まわりの時間は止める */
const ANIMAL = { tardi: 1, roti: 1 };
const MS_KEY = { brain: ['res.ms.brain', 'res.ms.brain.d'], colony: ['res.ms.colony', 'res.ms.colony.d'] };
function startMilestone() {
  if (G.mode === 'milestone') return;
  const p = G.player, kind = ANIMAL[G.species] ? 'brain' : 'colony';
  releaseLatch(); G.grow = null; G.mode = 'milestone'; p.inv = 0; p.vx *= .3; p.vy *= .3;
  G.ms = { t: 0, dur: 4.6, kind, z0: G.cam.zoom, mates: [], chimed: false };
  if (kind === 'colony') for (let i = 0; i < 6; i++) {
    const m = mkCreature(G.species, p.x, p.y, { R: p.R * .9, exact: true, build: Object.assign({}, p.build), a: p.a + rnd(-.6, .6) });
    m.ang = i / 6 * TAU + rnd(-.2, .2); m.d0 = p.R * rnd(5, 6.5); m.showParts = true; m.fade = 0;
    G.ms.mates.push(m);
  }
  SFX.play('grow');
  const [h, d] = MS_KEY[kind]; toast(tt(h), tt(d), G.ms.dur * 1000);
}
/* 節目の進み具合(0〜1)。描画からも使う */
const msEase = () => G.ms ? ease(clamp((G.ms.t - .4) / 2.2, 0, 1)) : 0;
function updateMilestone(dt) {
  const s = G.ms, p = G.player; s.t += dt; G.t += dt;
  p.t += dt; p.walk += dt * .5; p.vx *= Math.exp(-dt * 3); p.vy *= Math.exp(-dt * 3); p.x += p.vx * dt; p.y += p.vy * dt;
  if (p.nodes) updateChain(p);
  const e = msEase();
  for (const m of s.mates) {
    const a = m.ang + s.t * .22, d = lerp(m.d0, p.R * 1.62, e);
    m.x = p.x + Math.cos(a) * d; m.y = p.y + Math.sin(a) * d; m.a += angDiff(m.a, p.a) * Math.min(1, dt * 1.5);
    m.t += dt; m.walk += dt; m.fade = clamp(s.t / .9, 0, 1) * .9;
  }
  if (!s.chimed && e >= 1) { s.chimed = true; SFX.play('mile'); G.cam.shake = 3; }
  for (const f of G.fx) f.t += dt; G.fx = G.fx.filter(f => f.t < f.life);
  updateMotes(dt);
  const ox = G.cam.x, oy = G.cam.y, k = 1 - Math.exp(-dt * 3);
  const focus = s.kind === 'brain' ? brainAt(p) : p;
  G.cam.x = lerp(G.cam.x, focus.x, k); G.cam.y = lerp(G.cam.y, focus.y, k);
  G.cam.zoom = lerp(s.z0, zoomFor(p.R) * (s.kind === 'brain' ? 1.75 : .95), ease(clamp(s.t / 1.8, 0, 1)));
  G.cam.shake *= Math.exp(-dt * 9);
  G.par.x += (G.cam.x - ox) * G.cam.zoom; G.par.y += (G.cam.y - oy) * G.cam.zoom;
  if (s.t >= s.dur) finishGame();
}
/* 脳ができる場所: 頭の少し後ろ */
function brainAt(c) {
  if (c.nodes) { const n = c.nodes[0]; return { x: n.x - Math.cos(c.a) * c.R * .08, y: n.y - Math.sin(c.a) * c.R * .08 }; }
  const m = mouthOf(c); return { x: lerp(c.x, m.x, .45), y: lerp(c.y, m.y, .45) };
}

/* ---------- 攻撃・ダメージ ---------- */
const hasSpike = c => (c.build.spike || 0) > 0 || c.has.spike;
function spikeFacing(t, att) {
  const arc = t.isPlayer ? [0, .75, 1.5, 2.1][Math.min(3, t.build.spike || 0)] : (t.sp.spikeArc || 1);
  return Math.abs(angDiff(t.a + Math.PI, Math.atan2(att.y - t.y, att.x - t.x))) < arc;
}
function knock(c, from, f) { const a = Math.atan2(c.y - from.y, c.x - from.x); c.vx += Math.cos(a) * f; c.vy += Math.sin(a) * f; }
function releaseLatch() { const p = G.player; if (p.latch) { p.latch.held = null; p.latch.flee = 2; p.latch = null; } p.sucking = false; }
function damage(c, d, src) {
  if (c.dead) return;
  if (c.isPlayer) {
    if (c.inv > 0 || G.mode !== 'play') return;
    c.hp -= d; c.inv = 1; G.hurt = (G.hurt || 0) + 1; releaseLatch(); G.cam.shake = 10; SFX.play('hurt');
    const w = $('wrap'); w.classList.remove('hit'); void w.offsetWidth; w.classList.add('hit');
    if (c.hp <= 0) killPlayer(src);
  } else {
    c.hp -= d; fx({ k: 'ring', x: c.x, y: c.y, r0: c.R * .4, r1: c.R * 1.3, life: .3 });
    if (c.hp <= 0) kill(c, 'bitten', src);
  }
}
function kill(c, how, by) {
  if (c.dead) return;
  c.dead = true; c.fade = how === 'eaten' ? 0 : 1; c.state = 'dead';
  if (G.player.latch === c) { G.player.latch = null; G.player.sucking = false; } c.held = null;
  if (how === 'drained') c.fill = 0;
  else if (how === 'bitten') {
    const n = 2 + (rnd(3) | 0), col = (c.inn[0] && c.inn[0].c) || PAL.gut[0];
    for (let i = 0; i < n; i++) G.chunks.push({ x: c.x + rnd(-1, 1) * c.R * .6, y: c.y + rnd(-1, 1) * c.R * .6, vx: rnd(-1, 1) * c.R, vy: rnd(-1, 1) * c.R, r: c.R * rnd(.16, .26), col, life: 26, worth: classOf(c) >= 1 ? 1 : .5 });
    c.fill *= .3;
  }
  if (how !== 'eaten' && classOf(c) >= 1) for (const h in c.has) if (!G.unlocked[h] && !G.orbs.some(o => o.part === h)) G.orbs.push({ x: c.x, y: c.y, r: G.player.R * .34, part: h });
  if (by === G.player) G.kills++;
}
/* 食べられたら、その個体の旅は終わり(少し見せてから記録を出し、最初からやり直す) */
function killPlayer(by) {
  const p = G.player; if (p.dead) return;
  G.killer = by && by.id ? (by.epic ? 'epic' : by.id) : null;
  releaseLatch(); p.engulf = null; p.dead = true; p.fade = 1; p.respawn = 1.9; p.hp = 0; G.deaths++; SFX.play('die');
  toast(tt('toast.eaten'), tt('toast.eaten.d'));
}
function shock(o, radius) {
  SFX.play('shock'); fx({ k: 'arc', x: o.x, y: o.y, r: radius, a0: rnd(TAU), life: .28 });
  for (const c of G.creatures) {
    if (c === o || c.dead || c === G.mate || (c.build.electric || 0) > 0 || c.has.electric) continue;
    if (hyp(c.x - o.x, c.y - o.y) > radius + c.R * .6) continue;
    const big = c.R / o.R >= 2.6;
    c.stun = Math.max(c.stun, big ? (c.epic ? 1.4 : .5) : c.isPlayer ? 1 : 1.7);
    if (c.epic && o.isPlayer) repelEpic(c, o, tt('fx.epic.shock'));   // ヌシの弱点: しびれて、逃げていく
    if (!big) damage(c, 1, o);
  }
}
function emitPoison(o, radius, pow) { SFX.play('poison'); G.clouds.push({ x: o.x, y: o.y, r: radius, t: 0, life: 4.4, owner: o, pow: pow || 1 }); }
function updateClouds(dt) {
  for (const cl of G.clouds) {
    cl.t += dt; const r = cl.r * (.35 + .65 * Math.min(1, cl.t / cl.life * 3));
    for (const c of G.creatures) {
      if (c === cl.owner || c.dead || c === G.mate || (c.build.poison || 0) > 0 || c.has.poison) continue;
      if (hyp(c.x - cl.x, c.y - cl.y) > r * .85) continue;
      c.flinch = 1.4; c.fleeFrom = cl;
      if (c.epic && cl.owner.isPlayer && c.flee <= 0) repelEpic(c, cl.owner, tt('fx.epic.poison'));   // ヌシの弱点: 毒の雲から逃げていく
      if (c.R / cl.owner.R >= 1.35) continue;
      c.pt = (c.pt || 0) - dt; if (c.pt <= 0) { c.pt = 1.1 / cl.pow; damage(c, 1, cl.owner); }
    }
  }
  G.clouds = G.clouds.filter(c => c.t < c.life);
}

/* ---------- プレイヤー ---------- */
function tryDash() {
  const p = G.player; if (!p || p.dead || !p.build.jet || p.dashCd > 0 || G.mode !== 'play') return;
  releaseLatch(); p.dashT = .42; p.dashCd = 1.5; SFX.play('dash');
  for (let i = 0; i < 3; i++) fx({ k: 'ring', x: p.x - Math.cos(p.a) * p.R * (1.6 + i * .5), y: p.y - Math.sin(p.a) * p.R * (1.6 + i * .5), r0: p.R * .2, r1: p.R * (.7 + i * .3), life: .5 + i * .12 });
}
function updatePlayer(dt) {
  const p = G.player, K = G.keys;
  p.t += dt;
  if (p.dead) { p.fade -= dt / 1.6; p.respawn -= dt; if (p.respawn <= 0 && G.mode === 'play') gameOver(); return; }
  p.inv -= dt; p.stun -= dt; p.biteCd -= dt; p.dashT -= dt; p.dashCd -= dt; p.pcd -= dt; p.ecd -= dt;
  p.gutGreen = Math.max(0, p.gutGreen - dt * .012);
  if (p.inv < -4) p.hp = Math.min(p.maxHp, p.hp + dt * .07);
  let want = p.a, thr = 0;
  const kx = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0), ky = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0);
  if (G.mode === 'title') {
    // タイトルの背後では、自動で獲物を探して吸ってみせる
    let best = null, bd = 1e9;
    if (!p.latch) for (const c of G.creatures) { if (c === p || c.dead || c.held || hasSpike(c) || c.R / p.R >= 1.35) continue; const d = hyp(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = c; } }
    if (best) { want = Math.atan2(best.y - p.y, best.x - p.x); thr = .7; } else { p.wa += rnd(-1, 1) * dt * 1.6; want = p.wa; thr = .42; }
  }
  else if (kx || ky) { want = Math.atan2(ky, kx); thr = 1; }
  else if (G.ptr.active) { const w = toWorld(G.ptr.sx, G.ptr.sy), d = hyp(w.x - p.x, w.y - p.y), mo = mouthOf(p), reach = hyp(mo.x - p.x, mo.y - p.y); want = Math.atan2(w.y - p.y, w.x - p.x); thr = clamp((d - reach * .9) / (p.R * .9), 0, 1); }
  const sp = speedPts(p.build, G.species);
  let vmax = p.R * swimSpeed(sp) * PL().slow * (G.perk === 'carn' ? 1.1 : 1), turn = (p.build.cilia || PL().turn) ? 7.5 : sp > 0 ? 4.2 : 2;
  G.pSpeed = p.R * swimSpeed(Math.max(1, sp)); G.ref = worldSpeed(sp);
  p.onMoss = lerp(p.onMoss || 0, mossAt(p.x, p.y, p.R * .4) ? 1 : 0, 1 - Math.exp(-dt * 6));
  vmax *= mossMul(p, p.onMoss);
  if (p.onMoss > .8 && G.mode === 'play' && G.playT > 4) hintOnce('moss', '', tt(p.sp.chain === 'tardi' ? 'toast.moss.tardi.d' : 'toast.moss.d'));
  if (p.latch) { vmax *= .4; turn *= .5; }
  if (G.species === 'amoeba') vmax *= 1 + .35 * Math.sin(p.t * 2.2);   // 仮足を伸ばしては体が追いつく(平均の速さは同じ)
  if (p.stun > 0 || G.grow) thr = 0;
  if (p.dashT > 0) { vmax *= 2.5; thr = 1; }
  if (p.engulf) vmax *= struggle(p, thr, dt);
  const diff = angDiff(p.a, want);
  if (thr > 0) p.a += clamp(diff, -turn * dt, turn * dt);
  const tv = vmax * thr * (.3 + .7 * Math.max(0, Math.cos(diff)));
  p.v = lerp(p.v, tv, 1 - Math.exp(-dt * 5));
  p.x += (Math.cos(p.a) * p.v + p.vx) * dt; p.y += (Math.sin(p.a) * p.v + p.vy) * dt;
  p.vx *= Math.exp(-dt * 4); p.vy *= Math.exp(-dt * 4);
  p.walk += p.v * dt / p.R;
  if (p.nodes) updateChain(p);
  if ((G.mode !== 'play' && G.mode !== 'title') || G.grow) { p.jab = Math.max(0, p.jab - dt * 4); return; }
  feed(p, dt);
  // 自動で働く武器
  const b = p.build;
  if (b.poison && p.pcd <= 0) for (const c of G.creatures) if (!c.dead && c.state === 'chase' && c.target === p && hyp(c.x - p.x, c.y - p.y) < p.R * 4 + c.R) { emitPoison(p, p.R * 4.4 * (b.poison > 1 ? 1.4 : 1), b.poison); p.pcd = 5; break; }
  if (b.electric && p.ecd <= 0) for (const c of G.creatures) if (c !== p && c !== G.mate && !c.dead && !c.held && c.R / p.R > .5 && !c.has.electric && hyp(c.x - p.x, c.y - p.y) < p.R * 2.3 + c.R) { shock(p, p.R * 3.4); p.ecd = [6, 3, .3][b.electric - 1]; break; }
}
/* アメーバに包みこまれている間。泳ぎ続けると抜け出せる。そのあいだ少しずつ消化される */
function struggle(p, thr, dt) {
  const h = p.engulf;
  if (!h || h.dead || G.grow || G.mode !== 'play') { p.engulf = null; return 1; }
  p.engT -= dt; if (p.engT <= 0) { p.engT = 1.15; p.inv = 0; damage(p, 1, h); if (p.dead) return 0; }
  p.esc += dt * thr * (p.dashT > 0 ? 3 : 1);
  const k = 1 - Math.exp(-dt * 1.6); p.x += (h.x - p.x) * k * .35; p.y += (h.y - p.y) * k * .35;
  if (p.esc >= 1.25) {
    const r = h.R * amoebaR(h, p.a) + p.R * 1.2;
    p.x = h.x + Math.cos(p.a) * r; p.y = h.y + Math.sin(p.a) * r; p.engulf = null; p.inv = 1.4; h.rest = 3.5; h.reach = 0;
    knock(p, h, p.R * 6); SFX.play('dash'); fx({ k: 'ring', x: p.x, y: p.y, r0: p.R * .5, r1: p.R * 2.6, life: .6, w: 2 });
    return 1;
  }
  return .3;
}
function engulf(c, o) {
  const p = G.player;
  fx({ k: 'ring', x: o.x, y: o.y, r0: o.R * .3, r1: o.R * 1.6, life: .5, col: '120,110,96', w: 2 });
  if (o === p) {
    if (p.R / c.R < .5) { p.hp = 0; G.cam.shake = 14; killPlayer(c); p.fade = .25; c.rest = 2; return; }
    releaseLatch(); p.engulf = c; p.engT = .3; p.esc = 0; G.cam.shake = 8; SFX.play('bite');
    hintOnce('engulf', tt('toast.engulf'), tt('toast.engulf.d'));
    return;
  }
  if (p.latch === o) releaseLatch();
  o.inside = c; o.ix = o.x - c.x; o.iy = o.y - c.y; o.state = 'inside'; o.target = null; SFX.play('eat'); c.hunger = Math.max(0, (c.hunger || 0) - .6);
}
/* o の体が c(アメーバ)の輪郭に触れているか。節のある体は節ごとに調べる */
const bodyTouch = (c, o, pad) => {
  const at = (x, y, r) => hyp(x - c.x, y - c.y) < c.R * amoebaR(c, Math.atan2(y - c.y, x - c.x)) + r;
  if (o.nodes) { const w = (o.sp.chain === 'tardi' ? .78 : .45) * o.R * pad * 1.3; for (const n of o.nodes) if (at(n.x, n.y, w)) return true; return false; }
  return at(o.x, o.y, o.R * pad);
};
function feed(p, dt) {
  const b = p.build, m = mouthOf(p);
  // 吸っている最中
  if (p.latch) {
    const v = p.latch, T = (v.worth < 4 ? .5 : 2.4 * (v.R / p.R) ** 2 + .4) / PL().drain;
    v.fill -= dt / T; addFood(v.worth * dt / T, 'meat');
    p.jab = .75 + .25 * Math.sin(p.t * 26); p.sucking = true;
    if (v.sp.diet !== 'carn') p.gutGreen = Math.min(1, p.gutGreen + dt * .16);
    p.globT -= dt; if (p.globT <= 0) {
      p.globT = .06; const col = v.inn.length ? v.inn[(rnd(v.inn.length)) | 0].c : PAL.gut[0], a = rnd(TAU), d = rnd(.6) * v.R;
      const gr = p.R * rnd(.07, .15);
      fx({ k: 'glob', x: v.x + Math.cos(a) * d, y: v.y + Math.sin(a) * d, tx: () => mouthOf(p).x, ty: () => mouthOf(p).y, r: gr, col, life: .4 });
      fx({ k: 'glob', sx: () => mouthOf(p).x, sy: () => mouthOf(p).y, tx: () => (p.nodes ? p.nodes[2] : p).x, ty: () => (p.nodes ? p.nodes[2] : p).y, r: gr * .8, col, life: .34 }).t = -.4;
    }
    p.sndT -= dt; if (p.sndT <= 0) { p.sndT = .15; SFX.play('suck'); }
    if (v.fill <= 0) { fx({ k: 'text', x: v.x, y: v.y - v.R, s: '+' + v.worth, life: 1 }); kill(v, 'drained', p); p.sucking = false; }
    return;
  }
  p.sucking = false; p.jab = Math.max(0, p.jab - dt * 5);
  if (p.engulf) return;
  if (eatsMeat(b) && p.biteCd <= 0) for (const v of G.creatures) {
    if (v === p || v === G.mate || v.dead || v.held || v.inside) continue;
    if (v.sp.lurk && p.R / v.R < .8) continue;   // 大きなアメーバは刺しても跳ね返らない。触れれば包みこまれる
    // アメーバの自分は、体のどこで触れても包みこめる。ただし自分より小さい相手(小)だけ。それより大きい相手は口で
    if (!hitsBody(v, m.x, m.y, p.R * .12) && !(G.species === 'amoeba' && v.R / p.R < .75 && bodyTouch(p, v, .25))) continue;
    const ratio = v.R / p.R;
    if (ratio >= 2.6) break;
    p.jab = 1; SFX.play('pierce');
    if (hasSpike(v) && spikeFacing(v, p)) { damage(p, 1, v); knock(p, v, p.R * 9); p.biteCd = .8; fx({ k: 'text', x: p.x, y: p.y - p.R * 1.5, s: tt('fx.spike'), life: .9 }); break; }
    if (v.has.electric && !b.electric && v.ecd <= 0) { v.ecd = 4; shock(v, v.R * 2.2); knock(p, v, p.R * 8); p.biteCd = .8; break; }
    if (ratio >= 1.35) { damage(v, 1, p); knock(p, v, p.R * 7); p.biteCd = .8; if (v.sp.diet !== 'herb') { v.rest = 0; } else v.flee = 2; break; }
    p.latch = v; v.held = p; v.heldRel = angDiff(p.a, v.a); v.worth = v.junior ? 0 : ratio < .75 ? 2 : 4;   // かえったばかりの子は DNA にならない
    if (v.has.poison && v.pcd <= 0) { v.pcd = 7; emitPoison(v, v.R * 3); }
    break;
  }
  // 緑藻を吸い寄せる
  if (eatsPlant(b)) for (const q of G.plants) {
    if (hyp(q.x - m.x, q.y - m.y) > q.r + p.R * 3.2 * PL().reach) continue;
    for (const c of q.cells) {
      if (c.gone) continue;
      const dx = q.x + c.x - m.x, dy = q.y + c.y - m.y, d = hyp(dx, dy);
      if (d < p.R * .5 + c.r * .5) { c.gone = true; q.left--; addFood(.26, 'plant'); p.gutGreen = Math.min(1, p.gutGreen + .06); SFX.play('eat'); fx({ k: 'ring', x: m.x, y: m.y, r0: p.R * .1, r1: p.R * .5, life: .25 }); }
      else if (d < p.R * 2.7 * PL().reach && Math.abs(angDiff(p.a, Math.atan2(dy, dx))) < .85) { const f = p.R * 5.5 * PL().reach * dt / d; c.x -= dx * f; c.y -= dy * f; }
    }
  }
  // 漂う内容物(咽頭ポンプだけ)
  if (b.mouth === 'pump') for (const c of G.chunks) if (!c.egg && hyp(c.x - m.x, c.y - m.y) < p.R * .55 + c.r) { c.life = 0; addFood(c.worth, 'meat'); SFX.play('eat'); }
  // 卵はどの口でも食べられる
  for (const c of G.chunks) if (c.egg && c.life > 0 && hyp(c.x - m.x, c.y - m.y) < p.R * .55 + c.r) { c.life = 0; addFood(c.worth, 'meat'); SFX.play('eat'); fx({ k: 'ring', x: m.x, y: m.y, r0: p.R * .1, r1: p.R * .5, life: .25 }); }
  if (!G.hints || !G.hints.egg) for (const c of G.chunks) if (c.egg && hyp(c.x - p.x, c.y - p.y) < viewRadius() * .7) { hintOnce('egg', '', tt('toast.egg.d')); break; }
}

/* ---------- ほかの生き物 ---------- */
/* 目のない生き物(sense 'touch')は、相手が水を揺らす強さで気づく。ゆっくり近づけば、ぶつかる寸前まで気づかない */
function senseR(c, o, base) {
  if (c.sp.sense !== 'touch') return base;
  const v = Math.abs(o.v || 0) + hyp(o.vx || 0, o.vy || 0) * .5 + (o.dashT > 0 ? o.R * 4 : 0), vn = clamp(v / (o.R * 2.6), 0, 1);
  return Math.max(c.R, o.R) * (.7 + 3.3 * vn) * (c.target === o ? 1.8 : 1);
}
function decide(c) {
  const p = G.player, play = G.mode === 'play' && !p.dead && !G.grow, pR = p.R;
  const sight = Math.max(c.R * 6, pR * 9);
  let threat = null, td = 1e9, food = null, fd = 1e9;
  const meat = c.sp.diet !== 'herb', isLurk = c.sp.lurk;
  for (const o of G.creatures) {
    if (o === c || o.dead || o === G.mate || c === G.mate || o.inside) continue;
    if (o.isPlayer && !play) continue;
    const d = hyp(o.x - c.x, o.y - c.y) - o.R; if (d > sight) continue;
    const ratio = o.R / c.R;
    const oMeat = o.isPlayer ? eatsMeat(o.build) : o.sp.diet !== 'herb';
    if (oMeat && !o.sp.lurk && (ratio >= 1.35 || (o.isPlayer && ratio > .74 && !meat)) && d < td && d < senseR(c, o, Math.max(c.R, o.R) * 4.5)) { threat = o; td = d; }
    if (isLurk) { if (!o.held && ratio <= .8 && ratio > .12 && c.rest <= 0 && !(o.isPlayer && p.inv > 0) && d < c.R * 1.5 && d < fd) { food = o; fd = d; } continue; }
    // 空腹の肉食はほかの生き物も狩る(とても空腹なら遠くまで探す)。満腹のあいだは、ほかの生き物は狙わない
    // 満腹の肉食は休み、あなたも狙わない(少しだけ空腹なら、あなただけは狙う)
    const hk = o.isPlayer ? (c.hunger == null || c.hunger > .2 ? 1 : 0) : c.hunger > .7 ? 1.5 : c.hunger > .35 ? 1 : 0;
    const smell = !o.isPlayer && hk > 0 ? sight * .55 * hk : 0;   // 空腹なら、目のない種も近くの獲物のにおいをたどる
    if (meat && hk > 0 && !o.held && ratio <= .96 && ratio > .2 && c.rest <= 0 && !(o.isPlayer && ((c.R / pR >= 2.6 && !c.epic) || p.inv > 0)) && d < Math.max(senseR(c, o, sight * hk), smell) * (o.isPlayer && G.perk === 'herb' ? .72 : 1)) { const w = o.isPlayer ? d * .7 : d; if (w < fd) { food = o; fd = w; } }
  }
  // 肉の破片も食べに行く(あなたと取り合いになる)
  if (meat && !isLurk && c.hunger > .25 && c.rest <= 0) for (const m of G.chunks) { if (m.life <= 0 || m.r < c.R * .06) continue; const d = hyp(m.x - c.x, m.y - c.y); if (d < sight * .8 && d * 1.1 < fd) { food = m; fd = d * 1.1; } }
  if (c.sp.diet !== 'carn' && !food) for (const q of G.plants) { const d = hyp(q.x - c.x, q.y - c.y); if (d < sight && d < fd) { food = q; fd = d; } }
  c.mossT = mossAt(c.x, c.y, c.R * .4) ? 1 : 0;
  const was = c.state, wasT = c.target;
  if (c.flinch > 0 && c.fleeFrom) { c.state = 'flee'; c.target = c.fleeFrom; }
  else if (c.flee > 0 && play) { c.state = 'flee'; c.target = p; }
  else if (threat) { c.state = 'flee'; c.target = threat; }
  else if (food) { c.state = isLurk ? 'reach' : food.cells ? 'graze' : food.worth != null ? 'scav' : 'chase'; c.target = food; }
  else { c.state = 'wander'; c.target = null; }
  if (c.state === 'flee' && c.target === p && was !== 'flee' && c.sp.ar && eatsMeat(p.build)) hintOnce('sneak', '', tt('toast.sneak.d'));
  if (c.state === 'chase' && c.target === p && !(was === 'chase' && wasT === p)) { c.chaseT = 0; hintOnce('chase', tt('toast.chase'), tt('toast.chase.d')); const m = mouthOf(c); SFX.play('alert'); for (let i = 0; i < 2; i++) fx({ k: 'ring', x: m.x, y: m.y, r0: c.R * .2, r1: c.R * (1 + i * .6), life: .5 + i * .2, col: '150,40,30', w: 2 }); }
}
/* 回避反応: 前端が何かに当たると、繊毛を逆に打って後ずさりし、向きを変えてから泳ぎ直す */
function startAR(c) { if (!c.sp.ar || c.arT > 0 || (c.arCd || 0) > 0 || c.held || c.inside || c.stun > 0) return; c.arT = .62; c.arTurn = (rnd() < .5 ? -1 : 1) * rnd(1.3, 2.5); }
const AR_TURN = .24;
function updateNPC(c, dt) {
  const p = G.player, pR = STAGES[G.stage].R;
  c.t += dt * (c.stun > 0 ? .15 : 1);
  if (c.dead) { c.fade -= dt / 14; c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= .98; c.vy *= .98; c.a += dt * .1; if (c.nodes) updateChain(c); return; }
  // アメーバの中で消化されている
  if (c.inside) {
    const h = c.inside;
    if (h.dead || h.held) { c.inside = null; c.fade = undefined; c.flee = 2; }
    else {
      const k = 1 - Math.exp(-dt * .7); c.ix *= 1 - k * .6; c.iy *= 1 - k * .6; c.x = h.x + c.ix; c.y = h.y + c.iy; c.a += dt * .4;
      c.fill -= dt / 3.2; c.fade = .3 + .5 * clamp(c.fill, 0, 1); if (c.nodes) updateChain(c);
      if (c.fill <= 0) kill(c, 'eaten', h);
      return;
    }
  }
  if (c.held) {
    const h = c.held, m = mouthOf(h); c.wig = Math.sin(G.t * 34) * .09 * c.fill; c.a = h.a + c.heldRel + c.wig;
    if (c.nodes) { c.x = m.x - Math.cos(c.a) * c.sp.hOff * c.R * .6; c.y = m.y - Math.sin(c.a) * c.sp.hOff * c.R * .6; updateChain(c); }
    else { c.x = m.x + Math.cos(h.a) * c.R * .78; c.y = m.y + Math.sin(h.a) * c.R * .78; }
    return;
  }
  c.wig = 0; c.cd -= dt; c.rest -= dt; c.flinch -= dt; c.pcd -= dt; c.ecd -= dt; c.dashT -= dt; c.dashCd -= dt; c.arCd = (c.arCd || 0) - dt; if (c.flee > 0) c.flee -= dt;
  if (c.stun > 0) { c.stun -= dt; return; }
  if (c === G.mate) { updateMate(c, dt); return; }
  if (c.sp.diet !== 'herb') c.hunger = Math.min(1, (c.hunger == null ? rnd(.3, .9) : c.hunger) + dt / 45);   // 肉食はだんだん腹が減る
  c.think -= dt; if (c.think <= 0) { c.think = .22 + rnd(.16); decide(c); }
  const sp = c.sp, sf = clamp(Math.sqrt(c.R / pR), .7, 1.5), ref = G.ref || G.pSpeed;
  if (sp.swim === 'spiral') c.a -= c.wob || 0;   // らせん泳ぎの揺れを除いた向きで舵を切る
  let want = c.a, v = 0; const t = c.target;
  if (c.state === 'flee' && t) { want = Math.atan2(c.y - t.y, c.x - t.x) + Math.sin(c.t * 3) * .4; v = ref * sp.spd * Math.min(1, sf); }
  else if (c.state === 'chase' && t && !t.dead) {
    want = Math.atan2(t.y - c.y, t.x - c.x); v = c.epic ? ref * .82 : ref * (sp.chase || .8) * Math.min(1.1, sf);   // ヌシはあなたより少し遅い(逃げ切れる)
    if (t === p) { c.chaseT += dt; if (c.chaseT > 9) { c.rest = 3.5; c.state = 'wander'; } }
    if (c.has.jet && c.dashCd <= 0 && hyp(t.x - c.x, t.y - c.y) < c.R * 6 && Math.abs(angDiff(c.a, want)) < .4) { c.dashT = .35; c.dashCd = 2.6; }
    if (c.dashT > 0) v *= 2;
    const m = mouthOf(c);
    if (c.cd <= 0 && hitsBody(t, m.x, m.y, c.R * .15)) bite(c, t);
  } else if (c.state === 'reach' && t && !t.dead) {
    // 這い寄って、仮足を相手へ伸ばす
    want = Math.atan2(t.y - c.y, t.x - c.x); v = ref * sp.spd * .9; c.reachA = want;
  } else if (c.state === 'scav' && t) {
    want = Math.atan2(t.y - c.y, t.x - c.x); v = ref * (sp.chase || .8) * .8 * Math.min(1.1, sf);
    if (t.life <= 0) c.state = 'wander';
    else if (hyp(t.x - c.x, t.y - c.y) < c.R * .9 + t.r) { t.life = 0; c.hunger = Math.max(0, c.hunger - .3); c.rest = .5; c.state = 'wander'; }
  } else if (c.state === 'graze' && t) {
    want = Math.atan2(t.y - c.y, t.x - c.x); const d = hyp(t.x - c.x, t.y - c.y); v = ref * sp.spd * (sp.gk || .5) * Math.min(1, sf);
    if (d < c.R * 1.2 + t.r * .5) { v = 0; if (c.cd <= 0 && t.left > 0) { c.cd = .9; const cell = t.cells.find(q => !q.gone); if (cell) { cell.gone = true; t.left--; c.fed = (c.fed || 0) + 1; } } }
  } else {
    // 空腹の肉食は、獲物を探してまっすぐ速めに泳ぎ回る(目のない種は、ぶつかって獲物に気づく)
    const search = sp.diet !== 'herb' && !sp.lurk && c.hunger > .5;
    c.wa += rnd(-1, 1) * dt * (search ? 1.1 : c.id === 'didi' ? .5 : 2.2); want = c.wa; v = ref * sp.spd * (sp.wk || .3) * Math.min(1, sf) * (search ? 1.9 : 1);
  }
  if (c.rest > 0 && c.state !== 'flee') { v *= .5; }
  c.onMoss = lerp(c.onMoss || 0, c.mossT || 0, 1 - Math.exp(-dt * 6)); v *= mossMul(c, c.onMoss);
  // 種ごとの動きの癖。平均の速さはほぼ変えずに、時間の使い方を実物に寄せる(落ち着いているときだけ)
  const calm = c.state === 'wander' || c.state === 'graze';
  if (c.id === 'roti' || c.id === 'rotiS') {   // ワムシ: コケに足でくっついて止まり、繊毛冠で餌を集める(泳いでは止まる)
    c.stickCd = (c.stickCd == null ? rnd(2, 8) : c.stickCd) - dt;
    if (!calm) c.stick = 0;
    else if (c.stick > 0) { c.stick -= dt; v = 0; want = c.a; }
    else if (c.stickCd <= 0 && c.mossT) { c.stick = rnd(3, 7); c.stickCd = rnd(7, 13); }
  } else if (sp.chain === 'tardi' && calm) {   // クマムシ: 歩いては立ち止まる
    if (c.pauseT > 0) { c.pauseT -= dt; v = 0; }
    else if ((c.goT = (c.goT == null ? rnd(1, 4) : c.goT) - dt) <= 0) { c.pauseT = rnd(.6, 1.6); c.goT = rnd(2.5, 5); }
  } else if (c.id === 'didi' && c.state === 'wander') {   // ディディニウム: 速くまっすぐ泳ぎ、急に向きを変える
    if ((c.runT = (c.runT || 0) - dt) <= 0) { c.runT = rnd(.7, 1.8); c.wa += rnd(1.2, 2.4) * (rnd() < .5 ? -1 : 1); }
  } else if (sp.lurk) v *= 1 + .35 * Math.sin(c.t * 2.2 + c.seed * 9);   // アメーバ: 仮足を伸ばしては体が追いつく(脈打つように進む)
  // 前端でさわって確かめ、コケに当たったら回避反応
  if (sp.ar && c.arT <= 0 && c.arCd <= 0) { c.feel = (c.feel || 0) - dt; if (c.feel <= 0) { c.feel = .1; const f = c.R * (sp.sc * 1.2 + .1); if (mossAt(c.x + Math.cos(c.a) * f, c.y + Math.sin(c.a) * f, c.R * .05)) startAR(c); } }
  if (c.arT > 0) {
    c.arT -= dt; want = c.a;
    if (c.arT > AR_TURN) v = -ref * sp.spd * .55;
    else { c.a += c.arTurn * dt / AR_TURN; v = 0; c.wa = c.a; }
    if (c.arT <= 0) c.arCd = .9;
  }
  if (sp.lurk) lurk(c, dt);
  // 特大の肉食は追ってこないが、口に近づくと一口
  if (!sp.lurk && sp.diet !== 'herb' && c.cd <= 0 && G.mode === 'play' && !p.dead && !G.grow && c.R / p.R >= 2.6) { const m = mouthOf(c); if (hitsBody(p, m.x, m.y, c.R * .12)) bite(c, p); }
  // 卵: よく食べたツボワムシの成体は、卵を産む(ワムシは実際に卵を産む)。卵の中の子は育ち、やがてかえる
  if (sp.eggs && !c.junior) { c.layCd = (c.layCd || rnd(6, 14)) - dt; if (c.fed >= 4 && c.layCd <= 0 && G.chunks.filter(m => m.egg).length < 6) { layEgg(c); c.fed = 0; c.layCd = rnd(18, 28); } }
  if (c.junior) { c.R = Math.min(c.adultR, c.R + c.adultR * dt / 75); if (c.R >= c.adultR * .98) c.junior = false; }
  // 自衛の武器
  if (c.has.poison && c.pcd <= 0 && G.mode === 'play' && !p.dead && hyp(p.x - c.x, p.y - c.y) < c.R * 2.6 + p.R && c.R / p.R < 2.6 && !(sp.lurk && p.R / c.R < .8)) { c.pcd = 7; emitPoison(c, c.R * 3); }
  if (c.has.electric && c.ecd <= 0 && G.mode === 'play' && !p.dead && eatsMeat(p.build) && !p.build.electric && hyp(p.x - c.x, p.y - c.y) < c.R * 1.5 + p.R && c.R / p.R < 2.6 && p.inv <= 0) { c.ecd = 5; shock(c, c.R * 2.2); }
  const turn = sp.turn || 3;
  c.a += clamp(angDiff(c.a, want), -turn * dt, turn * dt);
  const cv = v * (.35 + .65 * Math.max(0, Math.cos(angDiff(c.a, want))));
  c.v = lerp(c.v || 0, cv, 1 - Math.exp(-dt * (c.arT > 0 ? 9 : 4)));
  if (sp.swim === 'spiral') { c.wob = Math.sin(c.t * 6.5 + c.seed * 9) * .3; c.a += c.wob; }
  c.x += (Math.cos(c.a) * c.v + c.vx) * dt; c.y += (Math.sin(c.a) * c.v + c.vy) * dt;
  c.vx *= Math.exp(-dt * 4); c.vy *= Math.exp(-dt * 4);
  c.walk += c.v * dt / c.R;
  if (c.nodes) updateChain(c);
}
/* アメーバ: 獲物へ仮足を伸ばし、体に触れたものは大きすぎなければ何でも包みこむ */
function lurk(c, dt) {
  const p = G.player;
  c.reach = lerp(c.reach || 0, c.state === 'reach' ? .5 : 0, 1 - Math.exp(-dt * 1.5));
  if (c.rest > 0 || c.cd > 0) return;
  for (const o of G.creatures) {
    if (o === c || o.dead || o.held || o.inside || o === G.mate || o.R / c.R > .8) continue;
    if (o === p && (G.mode !== 'play' || p.dead || p.inv > 0 || p.engulf || G.grow)) continue;
    const d = hyp(o.x - c.x, o.y - c.y); if (d > c.R * 1.9 + o.R) continue;
    if (bodyTouch(c, o, .55)) { engulf(c, o); c.cd = 1.2; return; }
  }
  if (p.R / c.R < .8 && G.mode === 'play' && !p.dead && hyp(p.x - c.x, p.y - c.y) < c.R * 3 + p.R) hintOnce('lurk', '', tt('toast.lurk.d'));
}
function bite(c, t) {
  c.cd = 1.5; SFX.play('bite');
  const m = mouthOf(c);
  if (c.epic && t.isPlayer && hasSpike(t) && spikeFacing(t, c)) { repelEpic(c, t, tt('fx.epic.spike')); knock(c, t, c.R * 3); return; }   // ヌシの弱点: スパイクにかみつくと、ひるんで逃げる
  fx({ k: 'ring', x: m.x, y: m.y, r0: c.R * .15, r1: c.R * .7, life: .3, col: '150,40,30', w: 2 });
  if (hasSpike(t) && spikeFacing(t, c) && c.R / t.R < 2.6 && t.R / c.R < 2.6) { damage(c, 1, t); knock(c, t, c.R * 8); c.rest = 2.5; fx({ k: 'text', x: m.x, y: m.y - c.R, s: tt('fx.spike'), life: .9 }); return; }
  if (t.isPlayer && t.inv > 0) return;
  const ratio = t.R / c.R;
  if (ratio < .5 || (ratio < .75 && !t.isPlayer)) {
    if (t.isPlayer) { t.hp = 0; G.cam.shake = 14; killPlayer(c); t.fade = .25; } else kill(t, ratio > .4 ? 'bitten' : 'eaten', c);   // ある程度大きい獲物は、肉の破片になって飛び散る(破片はあなたも横取りできる)
    c.rest = 2; c.hunger = Math.max(0, (c.hunger || 0) - .75); return;
  }
  damage(t, c.R / t.R >= 1.35 ? Math.ceil(t.maxHp / 2) : 1, c); knock(t, c, t.R * 9); c.rest = 1.3;
  for (let i = 0; i < 6; i++) fx({ k: 'drop', x: m.x, y: m.y, vx: rnd(-1, 1) * t.R * 3, vy: rnd(-1, 1) * t.R * 3, r: t.R * rnd(.06, .14), col: pick(PAL.gut), life: .5 });
}
function separate() {
  const L = G.creatures;
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j];
    if (a.dead || b.dead || a.held || b.held || a.inside || b.inside || a === G.mate || b === G.mate || a.sp.lurk || b.sp.lurk) continue;
    if (G.player.latch === a || G.player.latch === b) continue;
    const dx = b.x - a.x, dy = b.y - a.y, min = (a.R + b.R) * .78, d2 = dx * dx + dy * dy;
    if (d2 >= min * min || d2 < 1e-4) continue;
    const d = Math.sqrt(d2), o = (min - d) / d, ma = a.R * a.R, mb = b.R * b.R, fa = mb / (ma + mb), fb = 1 - fa;
    if (a.sp.ar && !a.isPlayer && (dx * Math.cos(a.a) + dy * Math.sin(a.a)) / d > .5) startAR(a);
    if (b.sp.ar && !b.isPlayer && -(dx * Math.cos(b.a) + dy * Math.sin(b.a)) / d > .5) startAR(b);
    a.x -= dx * o * fa; a.y -= dy * o * fa; b.x += dx * o * fb; b.y += dy * o * fb;
  }
}

/* しずくのヌシ(Spore のエピックにあたる): 段階1から、ときどき1匹だけ現れる巨大なオニクマムシ。一口で食べる。
   スパイク・ポイズン・エレクトリックが弱点で、追い払える */
function epicTick(dt) {
  const p = G.player; if (G.mode !== 'play' || G.grow || G.stage < 1) return;
  const pR = STAGES[G.stage].R, ep = G.creatures.find(c => c.epic && !c.dead);
  if (ep) {
    if (ep.R / pR < 2.4) ep.epic = false;   // 育ったあなたには、もうヌシではない
    else if (!ep.warned && hyp(ep.x - p.x, ep.y - p.y) < viewRadius() * 1.25) { ep.warned = true; SFX.play('alert'); SFX.play('bite'); G.cam.shake = 6; hintOnce('epic', tt('toast.epic'), tt('toast.epic.d')); }
    return;
  }
  G.epicT = (G.epicT == null ? rnd(45, 75) : G.epicT) - dt; if (G.epicT > 0) return;
  G.epicT = rnd(100, 140);
  const q = spawnPos(false), c = mkCreature('milne', q.x, q.y, { R: pR * 3.4, exact: true });
  c.epic = true; c.hp = c.maxHp = 40; c.hunger = 1; c.a = Math.atan2(p.y - q.y, p.x - q.x); c.wa = c.a; G.creatures.push(c);
}
function repelEpic(c, from, msg) {
  if (c.flee > 0) return;
  c.flee = 5; c.rest = 6; c.fleeFrom = from; c.state = 'flee'; c.target = from;
  G.epicRepel = (G.epicRepel || 0) + 1; SFX.play('hurt');
  fx({ k: 'text', x: c.x, y: c.y - c.R, s: msg, life: 1.4 });
}
function layEgg(c) {
  const r = c.R * .24, b = c.R * .9;
  G.chunks.push({ x: c.x - Math.cos(c.a) * b, y: c.y - Math.sin(c.a) * b, vx: -Math.cos(c.a) * c.R * .3, vy: -Math.sin(c.a) * c.R * .3, r, a: rnd(TAU), col: 'rgb(200,190,150)', life: 999, worth: .5, egg: { sp: c.id, R: c.sp.R, born: G.t, dur: rnd(22, 30) } });
}
function hatchEgg(m) {
  const j = mkCreature(m.egg.sp, m.x, m.y, { R: m.egg.R * .42, exact: true });
  j.junior = true; j.adultR = m.egg.R; j.fed = 0; G.creatures.push(j);
  fx({ k: 'ring', x: m.x, y: m.y, r0: m.r * .5, r1: m.r * 2.4, life: .5 });
}

/* ---------- 求愛と世代交代 ---------- */
function callMate() {
  const p = G.player; if (G.mode !== 'play' || p.dead || G.grow || G.callCd > 0) return;
  G.callCd = 2.5; SFX.play('call');
  for (let i = 0; i < 5; i++) fx({ k: 'heart', x: p.x + rnd(-1, 1) * p.R, y: p.y - p.R, r: p.R * rnd(.3, .5), life: 1 + rnd(.6) });
  fx({ k: 'ring', x: p.x, y: p.y, r0: p.R, r1: p.R * 7, life: 1, col: '196,70,96', w: 2 });
  if (!G.mate) {
    const vr = viewRadius(), a = rnd(TAU);
    const m = G.mate = mkCreature(G.species, p.x + Math.cos(a) * vr * .8, p.y + Math.sin(a) * vr * .8, { R: p.R, exact: true, build: Object.assign({}, p.build) });
    m.showParts = true; G.creatures.push(m);
    toast('', tt('toast.mate.d'));
  }
}
function updateMate(m, dt) {
  const p = G.player, d = hyp(p.x - m.x, p.y - m.y), want = Math.atan2(p.y - m.y, p.x - m.x);
  m.a += clamp(angDiff(m.a, want), -5 * dt, 5 * dt);
  const v = d > p.R * 2.4 ? G.pSpeed * 1.15 : 0;
  m.x += Math.cos(m.a) * v * dt; m.y += Math.sin(m.a) * v * dt; m.walk += v * dt / m.R; m.R = p.R; if (m.nodes) updateChain(m);
  if (Math.random() < dt * 2) fx({ k: 'heart', x: m.x, y: m.y - m.R, r: m.R * .35, life: 1 });
  if (d < p.R * 2.9 && !p.dead && !G.grow) openEditor();
}
function hatch(build) {
  const p = G.player; G.build = p.build = build; G.gen++; G.newPart = false; p.hp = p.maxHp; p.inv = 2.5;
  G.creatures = G.creatures.filter(c => c !== G.mate); G.mate = null;
  for (let i = 0; i < 3; i++) fx({ k: 'ring', x: p.x, y: p.y, r0: p.R * .4, r1: p.R * (3 + i * 1.5), life: .7 + i * .25, w: 2 });
  SFX.play('grow');
}

/* ---------- パーツの結晶 ---------- */
const METEOR_EVERY = 36, LOCKABLE = ['spike', 'cilia', 'poison', 'electric', 'jet', 'pump'];
function updateOrbs(dt) {
  const p = G.player, pR = STAGES[G.stage].R;
  for (const o of G.orbs) if (!p.dead && hitsBody(p, o.x, o.y, o.r + p.R * .5)) {
    o.got = true; G.unlocked[o.part] = 1; G.newPart = true; SFX.play('part');
    toast(tt('toast.part'), tt('toast.part.d', { name: partName(o.part) }));
    fx({ k: 'ring', x: o.x, y: o.y, r0: o.r, r1: o.r * 6, life: .7, col: '60,170,200', w: 2 });
  }
  G.orbs = G.orbs.filter(o => !o.got && hyp(o.x - p.x, o.y - p.y) < viewRadius() * 4);
  if (G.mode !== 'play') return;
  // ステージ2で3つ食べるとスパイクが流れてくる
  if (G.stage === 1 && G.pts >= 3 && !G.spikeGift && !G.unlocked.spike && !G.orbs.some(o => o.part === 'spike')) {
    G.spikeGift = true; G.orbs.push({ x: p.x + Math.cos(p.a) * p.R * 9, y: p.y + Math.sin(p.a) * p.R * 9, r: p.R * .34, part: 'spike' });
    toast('', tt('toast.meteor.d'));
  }
  G.orbT -= dt;
  if (G.orbT <= 0 && !G.grow && !p.dead) {
    G.orbT = METEOR_EVERY;
    if (G.orbs.length >= 2) return;
    const cand = LOCKABLE.filter(h => !G.unlocked[h] && !G.orbs.some(o => o.part === h));
    if (!cand.length) return;
    // 進行方向の、画面に見えている範囲に流れてくる
    const half = Math.min(G.W, G.H) / 2 / G.cam.zoom, a = p.a + rnd(-1, 1), d = half * rnd(.5, .78);
    G.orbs.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, r: p.R * .34, part: pick(cand) });
    SFX.play('meteor'); hintOnce('meteor', '', tt('toast.meteor.d'));
  }
}

/* ---------- 水流 ----------
   顕微鏡では水そのものは見えないので、水に浮いた粒の動きで流れを見せる。
   体が動くと周りの水を引きずる(粘性が支配する遅い流れ: ストークス流)。繊毛や口は摂食流を、ジェットは噴流を作る。 */
function buildFlow() {
  const F = G.flow = { bodies: [], sinks: [] };
  for (const c of G.creatures) {
    if (c.dead) continue;
    const h = c.held, sp = h ? (h.v || 0) : (c.v || 0), a = h ? h.a : c.a;
    const vx = Math.cos(a) * sp + (c.vx || 0), vy = Math.sin(a) * sp + (c.vy || 0);
    if (vx * vx + vy * vy > 1) F.bodies.push({ x: c.x, y: c.y, R: c.R, vx, vy });
    if (h || c.stun > 0) continue;
    // 摂食流: 口の前の水を吸い込み、左右に渦を巻く
    let k = c.id === 'roti' || c.id === 'rotiS' ? 3.2 : c.id === 'stentor' ? 3.4 : c.id === 'para' ? 1.3 : c.id === 'daph' ? 1.6 : 0;
    if (c.isPlayer || c === G.mate) k = eatsPlant(c.build) ? 3.6 * PL().reach : c.sucking ? 2.2 : 0;
    if (k) { const m = mouthOf(c); F.sinks.push({ x: m.x, y: m.y, ax: Math.cos(c.a), ay: Math.sin(c.a), R: c.R, k: k * c.R, eat: true }); }
    // 推進: 尾の後ろへ水を押し出す。ジェット噴射中は強い噴流
    const push = c.dashT > 0 ? 9 : (c.isPlayer && sp > c.R) ? .9 * sp / (c.R * 4) : 0;
    if (push) F.sinks.push({ x: c.x - Math.cos(c.a) * c.R * 2, y: c.y - Math.sin(c.a) * c.R * 2, ax: -Math.cos(c.a), ay: -Math.sin(c.a), R: c.R, k: -push * c.R, eat: false });
  }
}
function flowAt(x, y, o) {
  let ux = 0, uy = 0; o.eaten = false;
  for (const b of G.flow.bodies) {
    const dx = x - b.x, dy = y - b.y, d2 = dx * dx + dy * dy, lim = b.R * 10; if (d2 > lim * lim) continue;
    const r = Math.max(Math.sqrt(d2), b.R * .9), nx = dx / r, ny = dy / r, vn = b.vx * nx + b.vy * ny, q = b.R / r, A = .75 * q + .25 * q * q * q, B = .75 * q - .75 * q * q * q;
    ux += A * b.vx + B * vn * nx; uy += A * b.vy + B * vn * ny;
  }
  for (const s of G.flow.sinks) {
    const dx = x - s.x, dy = y - s.y, d2 = dx * dx + dy * dy, lim = s.R * 6; if (d2 > lim * lim) continue;
    const r = Math.sqrt(d2) + 1e-3, nx = dx / r, ny = dy / r, f = s.k * s.R * s.R / (d2 + s.R * s.R * .3), front = nx * s.ax + ny * s.ay;
    if (s.k > 0) { // 吸い込み + 渦
      const w = .35 + .65 * Math.max(0, front), side = nx * s.ay - ny * s.ax > 0 ? 1 : -1;
      ux += (-nx * w + ny * side * .7 * (1 - Math.abs(front))) * f; uy += (-ny * w - nx * side * .7 * (1 - Math.abs(front))) * f;
      if (s.eat && r < s.R * .35) o.eaten = true;
    } else if (front > .2) { ux += -nx * f * front; uy += -ny * f * front; }
  }
  o.x = ux; o.y = uy; return o;
}
const FLOW_TMP = {};
function spawnMote(m, anywhere) {
  const vr = viewRadius(), S = levelScale(G.stage), a = rnd(TAU), d = anywhere ? Math.sqrt(rnd()) * vr * 1.3 : vr * rnd(1.02, 1.3), t = rnd();
  m.x = G.cam.x + Math.cos(a) * d; m.y = G.cam.y + Math.sin(a) * d; m.vx = m.vy = 0; m.rot = rnd(TAU); m.sa = rnd(TAU); m.st = rnd(2);
  m.kind = t < .52 ? 0 : t < .8 ? 1 : 2;                       // 0: 粒  1: 桿菌  2: ピントの外れた粒
  m.z = m.kind === 2 ? rnd(.75, 1) * (rnd() < .5 ? -1 : 1) : (rnd() * 2 - 1) * rnd();   // 焦点面からの距離(-1 奥 〜 1 手前)
  m.r = (m.kind === 2 ? rnd(2.5, 6) : m.kind === 1 ? rnd(1.6, 3.4) : .5 + rnd() * rnd() * 2.2) * S; m.al = m.kind === 2 ? rnd(.16, .34) : rnd(.6, 1);
  return m;
}
function updateMotes(dt) {
  if (!G.motes || !G.motes.length) { G.motes = []; for (let i = 0; i < 170; i++) G.motes.push(spawnMote({}, true)); }
  buildFlow();
  const vr = viewRadius(), S = levelScale(G.stage), k = 1 - Math.exp(-dt * 14), sq = Math.sqrt(dt);
  for (const m of G.motes) {
    const f = flowAt(m.x, m.y, FLOW_TMP);
    if (f.eaten || hyp(m.x - G.cam.x, m.y - G.cam.y) > vr * 1.4 || m.r < S * .3) { spawnMote(m, false); continue; }
    m.vx = lerp(m.vx, f.x, k); m.vy = lerp(m.vy, f.y, k);
    let sx = 0, sy = 0;
    if (m.kind === 1) { m.st -= dt; if (m.st <= 0) { m.st = rnd(.4, 2.2); m.sa += rnd(-2.4, 2.4); } const sw = 9 * S; sx = Math.cos(m.sa) * sw; sy = Math.sin(m.sa) * sw; m.rot = m.sa; }   // 細菌は自分でも泳ぐ
    const br = (m.kind === 2 ? 1.2 : 3.4) * S * sq / Math.sqrt(m.r / S);                                                             // ブラウン運動
    m.x += (m.vx + sx) * dt + rnd(-1, 1) * br; m.y += (m.vy + sy) * dt + rnd(-1, 1) * br;
    if (m.kind === 0) m.rot += rnd(-1, 1) * dt * 3;
  }
  // 藻や漂う内容物も流される
  for (const q of G.plants) { const f = flowAt(q.x, q.y, FLOW_TMP); q.x += f.x * dt * .6; q.y += f.y * dt * .6; }
  for (const c of G.chunks) { const f = flowAt(c.x, c.y, FLOW_TMP); c.x += f.x * dt * .8; c.y += f.y * dt * .8; }
}

/* ---------- 1フレーム ---------- */
function update(dt) {
  G.t += dt;
  const p = G.player, ox = G.cam.x, oy = G.cam.y;
  if (G.mode === 'play') { G.playT += dt; G.callCd -= dt; }
  if (G.grow) updateGrow(dt);
  updatePlayer(dt);
  for (const c of G.creatures) if (c !== p) updateNPC(c, dt);
  separate();
  for (const q of G.plants) { q.x += q.vx * dt; q.y += q.vy * dt; }
  for (const m of G.chunks) { m.life -= dt; m.x += m.vx * dt; m.y += m.vy * dt; m.vx *= .96; m.vy *= .96; if (m.egg && m.life > 0 && G.t - m.egg.born >= m.egg.dur) { m.life = 0; hatchEgg(m); } }
  updateClouds(dt); updateOrbs(dt); updateMotes(dt);
  for (const f of G.fx) f.t += dt; G.fx = G.fx.filter(f => f.t < f.life);
  populate(dt, false); epicTick(dt);
  // カメラ
  const lead = G.mode === 'title' ? 0 : p.R * 1.4, k = 1 - Math.exp(-dt * 4);
  const off = G.mode === 'title' && G.W > 640 ? G.W * .2 / G.cam.zoom : 0;
  G.cam.x = lerp(G.cam.x, p.x + Math.cos(p.a) * lead - off, k); G.cam.y = lerp(G.cam.y, p.y + Math.sin(p.a) * lead, k);
  if (!G.grow) G.cam.zoom = lerp(G.cam.zoom, zoomFor(p.R), k);
  G.cam.shake *= Math.exp(-dt * 9);
  G.par.x += (G.cam.x - ox) * G.cam.zoom; G.par.y += (G.cam.y - oy) * G.cam.zoom;
  // カーソル下の相手
  G.hover = null;
  // 指で操作するときは、指を相手に重ねている間だけ出す
  if (G.mode === 'play' && G.ptr.active) { const w = toWorld(G.ptr.sx, G.ptr.sy); for (const c of G.creatures) if (c !== p && !c.dead && hitsBody(c, w.x, w.y, 4 / G.cam.zoom)) { G.hover = c; break; } }
}
