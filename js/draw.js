'use strict';
/* ---------- 描画: 明視野顕微鏡の写真に寄せる ----------
   輪郭線で描くのをやめ、起動時に「屈折する半透明の体」を高解像度の画像として焼き込む。
   体のふちは暗い線と内側の明るい線(ベッケ線)、中身はふちが暗く中心が明るい粒で表す。 */
const PAL = {
  gut:   ['rgba(152,140,124,.5)', 'rgba(128,118,106,.5)', 'rgba(174,164,148,.45)', 'rgba(108,100,92,.42)'],
  green: ['rgba(128,140,104,.55)', 'rgba(150,160,122,.5)', 'rgba(104,116,86,.5)'],
  pale:  ['rgba(242,244,232,.4)', 'rgba(228,232,214,.36)'],
  tox:   ['rgba(130,118,140,.5)', 'rgba(112,100,124,.45)'],
  blue:  ['rgba(118,132,134,.4)', 'rgba(140,152,152,.36)'],
};
const C = { or: [176, 104, 44], or2: [202, 142, 64], br: [126, 66, 34], rd: [152, 58, 40], ye: [216, 192, 98], gr: [122, 150, 36], gr2: [162, 182, 62], dg: [76, 108, 26], pale: [238, 234, 216], gy: [112, 110, 104], bl: [70, 136, 150], pu: [140, 70, 170], ink: [48, 42, 38] };
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const lite = (c, f) => [c[0] + (255 - c[0]) * f, c[1] + (255 - c[1]) * f, c[2] + (255 - c[2]) * f];
const dark = (c, f) => [c[0] * (1 - f), c[1] * (1 - f), c[2] * (1 - f)];
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(2, Math.ceil(w)); c.height = Math.max(2, Math.ceil(h)); return c; };
const HAS_FILTER = (() => { try { const x = mk(2, 2).getContext('2d'); x.filter = 'blur(1px)'; return x.filter === 'blur(1px)'; } catch (e) { return false; } })();
function blurred(src, r) {
  if (r < .25) return src;
  const out = mk(src.width, src.height), o = out.getContext('2d');
  if (HAS_FILTER) { o.filter = `blur(${r}px)`; o.drawImage(src, 0, 0); o.filter = 'none'; return out; }
  const s = Math.max(1.5, r * 1.6), t = mk(src.width / s, src.height / s), x = t.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, t.width, t.height); o.imageSmoothingQuality = 'high'; o.drawImage(t, 0, 0, out.width, out.height); return out;
}
function circ(k, x, y, r) { k.beginPath(); k.arc(x, y, r, 0, TAU); }
function ell(k, x, y, rx, ry, rot = 0) { k.beginPath(); k.ellipse(x, y, rx, ry, rot, 0, TAU); }
/* 線は細い芯と淡いにじみの2度描きにして、ベクター特有の硬さを消す */
function soft(k, lw, a, col = '46,40,36') { k.lineWidth = lw * 3.4; k.strokeStyle = `rgba(${col},${a * .2})`; k.stroke(); k.lineWidth = lw; k.strokeStyle = `rgba(${col},${a})`; k.stroke(); }
/* 体の中身を焼くあいだは色を抜いて透かす(明視野では中身はほぼ灰色に透けて見える)。0〜1 */
let MUTE = 0;
const mute = c => { const L = c[0] * .3 + c[1] * .59 + c[2] * .11; return [lerp(c[0], L + 5, MUTE), lerp(c[1], L + 3, MUTE), lerp(c[2], L, MUTE)]; };
/* 眼点のように、色に意味があるものだけはそのまま残す */
function vivid(f) { const m = MUTE; MUTE = 0; f(); MUTE = m; }
/* 屈折する粒: ふちが暗く、中心が明るい */
function drop(k, x, y, r, c, a = 1) {
  if (MUTE) { c = mute(c); a *= 1 - .4 * MUTE; }
  const g = k.createRadialGradient(x - r * .18, y - r * .18, r * .04, x, y, r);
  g.addColorStop(0, rgba(lite(c, .38), .5 * a)); g.addColorStop(.5, rgba(c, .66 * a)); g.addColorStop(.8, rgba(dark(c, .32), .78 * a)); g.addColorStop(1, rgba(dark(c, .4), 0));
  k.fillStyle = g; circ(k, x, y, r); k.fill();
}
function drops(k, rng, cx, cy, rx, ry, n, pal, r0, r1, a = 1) { for (let i = 0; i < n; i++) { const t = rng() * TAU, d = Math.sqrt(rng()), r = r0 + rng() * rng() * (r1 - r0) * 1.6; k.save(); k.translate(cx + Math.cos(t) * d * rx, cy + Math.sin(t) * d * ry); k.rotate(rng() * 3.14); k.scale(1, .62 + rng() * .38); drop(k, 0, 0, r, pal[(rng() * pal.length) | 0], a * (.7 + rng() * .5)); k.restore(); } }
/* 臓器: やわらかい袋 */
function sac(k, x, y, rx, ry, rot, c, a) {
  if (MUTE) { c = mute(c); a *= 1 - .45 * MUTE; }
  k.save(); k.translate(x, y); k.rotate(rot); k.scale(rx, ry);
  const g = k.createRadialGradient(-.2, -.2, .1, 0, 0, 1); g.addColorStop(0, rgba(lite(c, .35), a * .65)); g.addColorStop(.68, rgba(c, a)); g.addColorStop(.92, rgba(dark(c, .4), a)); g.addColorStop(1, rgba(dark(c, .4), 0));
  k.fillStyle = g; circ(k, 0, 0, 1); k.fill(); k.restore();
}
/* 透明な液胞 */
function vac(k, x, y, r) {
  const g = k.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(252,252,250,.6)'); g.addColorStop(.7, 'rgba(240,240,236,.35)'); g.addColorStop(.88, 'rgba(50,46,42,.6)'); g.addColorStop(1, 'rgba(50,46,42,0)');
  k.fillStyle = g; circ(k, x, y, r); k.fill();
}
function line(k, pts, lw, col, a) { k.beginPath(); k.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) k.lineTo(pts[i], pts[i + 1]); k.lineWidth = lw; k.strokeStyle = rgba(col, a); k.stroke(); }

/* ---------- ノイズ ---------- */
const NOISE = {};
function buildNoise() {
  const r = seeded(4242), cl = mk(256, 256), k = cl.getContext('2d'); k.imageSmoothingQuality = 'high';
  for (const [n, al] of [[5, .5], [11, .4], [28, .34], [70, .26]]) { const t = mk(n, n), x = t.getContext('2d'), d = x.createImageData(n, n); for (let i = 0; i < d.data.length; i += 4) { const v = r() < .5 ? 20 : 250; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = r() * 255 * al; } x.putImageData(d, 0, 0); k.drawImage(t, 0, 0, 256, 256); }
  NOISE.cloud = cl;
  const fn = mk(256, 256), f = fn.getContext('2d'), d = f.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const v = r() < .5 ? 10 : 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = r() * r() * 150; } f.putImageData(d, 0, 0);
  NOISE.fine = blurred(fn, .6);
}

/* ---------- 体を焼き込む ---------- */
function bakeBody(o) {
  const S = o.S || 96, pad = 16, W = Math.ceil((o.x1 - o.x0) * S + pad * 2), H = Math.ceil((o.y1 - o.y0) * S + pad * 2), ox = pad - o.x0 * S, oy = pad - o.y0 * S;
  const rng = seeded(o.seed || 1);
  const layer = () => { const c = mk(W, H), k = c.getContext('2d'); k.setTransform(S, 0, 0, S, ox, oy); k.lineCap = 'round'; k.lineJoin = 'round'; return [c, k]; };
  const flat = k => k.setTransform(1, 0, 0, 1, 0, 0);
  const [m, mx] = layer(); o.path(mx); mx.fillStyle = '#000'; mx.fill();
  // 厚み: 中央ほど厚く、ふちで薄い
  const th = blurred(m, S * (o.dome || .2)); { const t = th.getContext('2d'); t.globalCompositeOperation = 'destination-in'; t.drawImage(m, 0, 0); }
  const tintC = mk(W, H); { const t = tintC.getContext('2d'); t.fillStyle = rgba(o.tint, 1); t.fillRect(0, 0, W, H); t.globalCompositeOperation = 'destination-in'; t.drawImage(th, 0, 0); }
  const [sh, k] = layer();
  if (o.under) o.under(k, rng);
  o.path(k); k.fillStyle = rgba(o.tint, o.base === undefined ? .1 : o.base); k.fill();
  k.save(); flat(k); k.globalAlpha = o.dens === undefined ? .3 : o.dens; k.drawImage(tintC, 0, 0);
  k.globalCompositeOperation = 'source-atop'; k.globalAlpha = o.noise === undefined ? .2 : o.noise; k.drawImage(NOISE.cloud, 0, 0, W, H); k.globalAlpha = .5; k.drawImage(NOISE.fine, 0, 0, W, H);
  k.restore();
  if (o.shell) { k.save(); o.path(k); k.clip(); o.shell(k, rng); k.restore(); }
  // ふち: 内側の明るい線 → 暗い線 → 色のにじみ
  k.save(); flat(k);
  const [b1, bk] = layer(); o.path(bk); bk.lineWidth = (o.glowW || 10) / S; bk.strokeStyle = 'rgba(255,255,255,' + (o.glow === undefined ? .55 : o.glow) + ')'; bk.stroke(); flat(bk); bk.globalCompositeOperation = 'destination-in'; bk.drawImage(m, 0, 0);
  k.drawImage(blurred(b1, 3.2), 0, 0);
  const [d1, dk] = layer(); o.path(dk); dk.lineWidth = (o.rimW || 3.2) / S; dk.strokeStyle = rgba(o.rimCol || C.ink, o.rim === undefined ? .56 : o.rim); dk.stroke();
  k.drawImage(blurred(d1, 1.7), 0, 0);
  { const [h1, hk] = layer(); o.path(hk); hk.lineWidth = 9 / S; hk.strokeStyle = 'rgba(255,255,255,.3)'; hk.stroke(); flat(hk); hk.globalCompositeOperation = 'destination-out'; hk.drawImage(m, 0, 0); k.drawImage(blurred(h1, 2.4), 0, 0); }
  // 明視野にそろえる: 位相差・DIC のような色のにじみは弱く(レンズの色収差は仕上げのシェーダーで足す)
  if (o.fringe) for (const [dx, dy, col] of [[1.8, 1.3, [226, 60, 170]], [-1.8, -1.3, [50, 200, 150]]]) { const [f, fk] = layer(); fk.translate(dx / S, dy / S); o.path(fk); fk.lineWidth = 3 / S; fk.strokeStyle = rgba(col, o.fringe * .3); fk.stroke(); k.drawImage(blurred(f, 1.5), 0, 0); }
  k.restore();
  if (o.over) o.over(k, rng);
  const [ct, ck] = layer();
  if (o.inside) { MUTE = o.mute == null ? .88 : o.mute; o.inside(ck, rng); MUTE = 0; flat(ck); ck.globalCompositeOperation = 'destination-in'; ck.drawImage(o.hardClip ? m : th, 0, 0); if (!o.hardClip) { ck.globalCompositeOperation = 'source-over'; } }
  return { shell: blurred(sh, .8), cont: blurred(ct, o.contBlur || 1.3), S, ox, oy, W, H };
}
/* しぼんだ体のしわ: 体の長さに沿った細い波線(中身が抜けるほど濃く) */
function wrinkles(k, c, sp, e, lw) {
  const x0 = -sp.ox / sp.S * .8, x1 = (sp.W - sp.ox) / sp.S * .8, hh = sp.oy / sp.S * .55, sd = c.seed * 17;
  k.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const y0 = (i - 2) / 2 * hh * .8, a = .2 + .5 * ((sd * (i + 3)) % 1);
    k.beginPath();
    for (let j = 0; j <= 10; j++) { const u = j / 10, x = lerp(x0 * a + x0 * .2, x1 * a + x1 * .2, u), y = y0 * (1 - .5 * Math.abs(u - .5)) + Math.sin(u * 9 + sd + i * 2) * hh * .06; j ? k.lineTo(x, y) : k.moveTo(x, y); }
    k.lineWidth = lw * 1.2; k.strokeStyle = `rgba(48,42,38,${.22 * e})`; k.stroke();
    k.lineWidth = lw * .6; k.strokeStyle = `rgba(245,244,236,${.16 * e})`; k.stroke();
  }
}
function put(k, sp, img) { k.drawImage(img, -sp.ox / sp.S, -sp.oy / sp.S, sp.W / sp.S, sp.H / sp.S); }
function fold(k, x, w, bend = .1) { // 節のくびれ: 暗い線と、その隣の明るい線
  k.beginPath(); k.moveTo(x, w); k.quadraticCurveTo(x - bend, 0, x, -w); k.lineWidth = .08; k.strokeStyle = 'rgba(50,44,40,.13)'; k.stroke(); k.lineWidth = .02; k.strokeStyle = 'rgba(50,44,40,.34)'; k.stroke();
  k.beginPath(); k.moveTo(x + .05, w); k.quadraticCurveTo(x + .05 - bend, 0, x + .05, -w); k.lineWidth = .035; k.strokeStyle = 'rgba(255,255,255,.22)'; k.stroke();
}

/* ---------- 節のある体(クマムシ・線虫)の骨格 ---------- */
function chainGeom(nodes, widths, lobe, wave) {
  const P = [], n = nodes.length;
  for (let i = 0; i < n; i++) {
    const a = nodes[Math.max(0, i - 1)], b = nodes[Math.min(n - 1, i + 1)];
    let tx = a.x - b.x, ty = a.y - b.y; const l = hyp(tx, ty) || 1; tx /= l; ty /= l;
    const off = wave ? wave(i) : 0;
    P.push({ x: nodes[i].x - ty * off, y: nodes[i].y + tx * off, tx, ty, w: widths[i] });
    if (lobe && i < n - 1) { const m = nodes[i + 1]; P.push({ x: (nodes[i].x + m.x) / 2, y: (nodes[i].y + m.y) / 2, tx, ty, w: (widths[i] + widths[i + 1]) / 2 * lobe, mid: 1 }); }
  }
  return P;
}
function chainPath(k, P, nose, tail) {
  const f = P[0], l = P[P.length - 1], pts = [], nx = f.x + f.tx * nose, ny = f.y + f.ty * nose;
  for (const p of P) pts.push(p.x - p.ty * p.w, p.y + p.tx * p.w);
  pts.push(l.x - l.tx * tail, l.y - l.ty * tail);
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; pts.push(p.x + p.ty * p.w, p.y - p.tx * p.w); }
  k.beginPath(); k.moveTo(nx, ny);
  for (let i = 0; i < pts.length; i += 2) { const bx = i + 2 < pts.length ? pts[i + 2] : nx, by = i + 2 < pts.length ? pts[i + 3] : ny; k.quadraticCurveTo(pts[i], pts[i + 1], (pts[i] + bx) / 2, (pts[i + 1] + by) / 2); }
  k.closePath();
}
function chainFrame(nodes, t) {
  const n = nodes.length, i = clamp(Math.floor(t), 0, n - 2), f = t - i, a = nodes[i], b = nodes[i + 1];
  const tang = j => { const p = nodes[Math.max(0, j - 1)], q = nodes[Math.min(n - 1, j + 1)]; return Math.atan2(p.y - q.y, p.x - q.x); };
  const a0 = tang(i), a1 = tang(i + 1);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, a: a0 + angDiff(a0, a1) * clamp(f, 0, 1) };
}
/* まっすぐ焼いた体の画像を、節の並びに沿って短冊ごとに曲げて描く。短冊は境界線を共有するので重ね塗りにならない */
function drawSkinned(k, sp, img, nodes, R, hOff, gap, N, wave, wsc = 1, shift = 0) {
  const x0 = -sp.ox / sp.S, x1 = (sp.W - sp.ox) / sp.S, h = sp.oy / sp.S * R * 1.02 * wsc, fr = [];
  for (let j = 0; j <= N; j++) { const x = x1 + (x0 - x1) * j / N, t = (hOff - x) / gap, f = chainFrame(nodes, t); if (wave) { const o = wave(t); f.x -= Math.sin(f.a) * o; f.y += Math.cos(f.a) * o; } f.ux = x; fr.push(f); }
  for (let j = 0; j <= N; j++) { const p = fr[Math.max(0, j - 1)], q = fr[Math.min(N, j + 1)], f = fr[j]; f.a = Math.atan2(p.y - q.y, p.x - q.x); f.sx = Math.sin(f.a) * h; f.cy = Math.cos(f.a) * h; }
  for (let j = 0; j < N; j++) {
    const A = fr[j], B = fr[j + 1];
    k.save(); k.beginPath(); k.moveTo(A.x - A.sx, A.y + A.cy); k.lineTo(A.x + A.sx, A.y - A.cy); k.lineTo(B.x + B.sx, B.y - B.cy); k.lineTo(B.x - B.sx, B.y + B.cy); k.closePath(); k.clip();
    k.translate((A.x + B.x) / 2, (A.y + B.y) / 2); k.rotate(A.a + angDiff(A.a, B.a) / 2); k.scale(R, R * wsc);
    k.drawImage(img, -sp.ox / sp.S - (A.ux + B.ux) / 2 + shift, -sp.oy / sp.S, sp.W / sp.S, sp.H / sp.S);
    k.restore();
  }
}
const TW_W = [.56, .75, .85, .87, .79, .56];
const TARDI = { gap: .62, hOff: 1.5, nose: .4, tail: .42 };
function tardiNodes() { const n = []; for (let i = 0; i < 6; i++) n.push({ x: TARDI.hOff - TARDI.gap * i, y: 0 }); return n; }
function bakeTardi(tint, seed) {
  const P = chainGeom(tardiNodes(), TW_W, .85), wAt = x => { const t = (TARDI.hOff - x) / TARDI.gap, i = clamp(Math.floor(t), 0, 4), f = clamp(t - i, 0, 1); return lerp(TW_W[i], TW_W[i + 1], f); };
  const mkGut = (pal, base, dense) => (k, r) => {
    for (let i = 0; i < 7; i++) sac(k, .8 - i * .38 + (r() - .5) * .1, (r() - .5) * .2, .34 + r() * .16, .4 + r() * .16, r() * 3, base, dense ? .66 : .22);
    if (dense) for (let i = 0; i < 5; i++) sac(k, .5 - i * .36, (r() - .5) * .16, .3, .36, 0, dark(base, .35), .4);
    drops(k, r, -.25, 0, 1.5, .52, dense ? 70 : 64, pal, .035, .1, 1.15);
    drops(k, r, -.2, 0, 1.6, .6, 16, [dark(base, .5), C.br], .02, .04, 1.2);
    drops(k, r, -.2, 0, 1.6, .6, 30, [C.ye, C.pale, C.or2], .025, .06, .7);
    sac(k, -1.45, .05, .26, .3, 0, C.pale, .3);
  };
  const o = {
    S: 104, seed, x0: -2.2, x1: 2.1, y0: -1.08, y1: 1.08, tint, dens: .4, base: .34, dome: .22, noise: .4, rim: .62, rimW: 3.4, glow: .7, glowW: 15, fringe: .14, contBlur: 1.05,
    path: k => chainPath(k, P, TARDI.nose, TARDI.tail),
    shell: (k, r) => {
      for (const p of P) if (p.mid) { k.beginPath(); k.moveTo(p.x, p.w * 1.1); k.quadraticCurveTo(p.x - .13, 0, p.x, -p.w * 1.1); k.lineWidth = .26; k.strokeStyle = 'rgba(60,52,44,.1)'; k.stroke(); }
      for (let i = 0; i < 6; i++) sac(k, TARDI.hOff - TARDI.gap * i, 0, .3, TW_W[i] * .8, 0, [255, 255, 255], .13);
      for (const p of P) if (p.mid) fold(k, p.x, p.w * .96, .2);
      for (let i = 0; i < 120; i++) { const x = -1.95 + r() * 3.7, w = wAt(x) * .9; drop(k, x, (r() * 2 - 1) * w, .03 + r() * .045, r() < .2 ? C.or2 : C.pale, .5 + r() * .4); }
      for (let i = 0; i < 46; i++) { const x = -1.9 + r() * 3.5, w = wAt(x) * .9; vac(k, x, (r() * 2 - 1) * w, .028 + r() * .04); }
      // 口器: 口管・咽頭球・吻針
      line(k, [1.88, .045, 1.28, .045], .016, C.ink, .6); line(k, [1.88, -.045, 1.28, -.045], .016, C.ink, .6);
      for (const s of [1, -1]) { line(k, [1.3, s * .24, 1.6, s * .1, 1.86, s * .02], .02, C.ink, .62); line(k, [1.3, s * .24, 1.22, s * .3], .03, C.ink, .4); }
      sac(k, 1.12, 0, .24, .19, 0, [200, 190, 160], .62); for (const s of [-1, 0, 1]) line(k, [1.2, s * .07, 1.04, s * .07], .022, C.ink, .5);
      ell(k, 1.86, 0, .05, .13); k.lineWidth = .022; k.strokeStyle = 'rgba(48,42,38,.6)'; k.stroke();
      // 干渉色
      const ir = (x, y, rx, ry, c, a) => { k.save(); k.translate(x, y); k.scale(rx, ry); const g = k.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, rgba(c, a)); g.addColorStop(1, rgba(c, 0)); k.fillStyle = g; circ(k, 0, 0, 1); k.fill(); k.restore(); };
      // (頭の干渉色は偏光・DIC の見え方なので、明視野では描かない)
    },
  };
  const a = bakeBody(Object.assign({ inside: mkGut([C.or, C.or2, C.br, C.rd, C.or, C.br], [150, 96, 50]) }, o));
  const b = bakeBody(Object.assign({ mute: .6, inside: mkGut([[96, 150, 20], [50, 104, 12], [60, 118, 14], [140, 180, 40], [40, 84, 10]], [44, 104, 10], true) }, o));
  a.green = b.cont; return a;
}
function bakeLeg(tint) {
  return bakeBody({ S: 100, seed: 5, x0: -.2, x1: .86, y0: -.42, y1: .42, tint, dens: .34, base: .28, dome: .14, rim: .6, glow: .6, glowW: 9, noise: .36,
    path: k => { k.beginPath(); k.moveTo(-.05, .3); k.bezierCurveTo(.3, .27, .52, .2, .56, 0); k.bezierCurveTo(.52, -.2, .3, -.27, -.05, -.3); k.closePath(); },
    shell: (k, r) => { for (let i = 0; i < 9; i++) drop(k, r() * .45, (r() - .5) * .34, .03 + r() * .04, r() < .4 ? C.or2 : C.pale, .7); },
    over: k => { for (let j = -1.5; j <= 1.5; j++) { k.beginPath(); k.moveTo(.52, j * .09); k.quadraticCurveTo(.68, j * .13, .74, j * .13 + .1); k.lineWidth = .028; k.strokeStyle = 'rgba(40,32,26,.82)'; k.stroke(); } } });
}
function bakeNema(seed) {
  const N = 13, gap = .42, hOff = 2.2, nodes = []; for (let i = 0; i < N; i++) nodes.push({ x: hOff - gap * i, y: 0 });
  const W = nodes.map((_, i) => i === 0 ? .26 : i < N - 4 ? .4 : .4 * (N - i) / 4.4), P = chainGeom(nodes, W, 0);
  return bakeBody({ S: 84, seed, x0: -3.5, x1: 2.7, y0: -.62, y1: .62, tint: [124, 116, 100], dens: .2, base: .1, dome: .14, rim: .74, glow: .6, glowW: 9, hardClip: true,
    path: k => chainPath(k, P, .3, .5),
    shell: (k, r) => { for (let x = -3.2; x < 2.4; x += .07) line(k, [x, -.5, x, .5], .012, C.ink, .07); line(k, [2.46, 0, 1.4, 0], .03, C.ink, .4); sac(k, 1.95, 0, .15, .12, 0, [214, 206, 180], .55); sac(k, 1.42, 0, .2, .17, 0, [214, 206, 180], .6); },
    inside: (k, r) => { for (let x = 1.1; x > -2.7; x -= .3) sac(k, x, 0, .26, .24, 0, [150, 112, 50], .4); drops(k, r, -.8, 0, 1.9, .2, 90, [[150, 112, 50], C.br, C.gr, C.ye, C.or], .05, .12); } });
}

/* ---------- 種ごとの輪郭 ---------- */
const PATHS = {
  para: k => { k.beginPath(); k.moveTo(1.36, 0); k.bezierCurveTo(1.3, .5, .3, .6, -.6, .66); k.bezierCurveTo(-1.2, .68, -1.45, .3, -1.4, 0); k.bezierCurveTo(-1.45, -.3, -1.2, -.68, -.6, -.66); k.bezierCurveTo(.3, -.6, 1.3, -.5, 1.36, 0); k.closePath(); },
  didi: k => ell(k, 0, 0, .98, .8),
  gastro: k => { k.beginPath(); k.moveTo(1.2, 0); k.bezierCurveTo(1.2, .38, .75, .42, .55, .3); k.quadraticCurveTo(.4, .2, .25, .32); k.bezierCurveTo(-.1, .6, -.7, .62, -1, .36); k.lineTo(-1.62, .32); k.lineTo(-1.18, .08); k.lineTo(-1.18, -.08); k.lineTo(-1.62, -.32); k.lineTo(-1, -.36); k.bezierCurveTo(-.7, -.62, -.1, -.6, .25, -.32); k.quadraticCurveTo(.4, -.2, .55, -.3); k.bezierCurveTo(.75, -.42, 1.2, -.38, 1.2, 0); k.closePath(); },
  roti: k => { k.beginPath(); k.moveTo(.94, .42); k.quadraticCurveTo(.8, 0, .94, -.42); k.bezierCurveTo(.6, -.74, -.1, -.94, -.7, -.8); k.bezierCurveTo(-1.15, -.68, -1.3, -.3, -1.3, 0); k.bezierCurveTo(-1.3, .3, -1.15, .68, -.7, .8); k.bezierCurveTo(-.1, .94, .6, .74, .94, .42); k.closePath(); },
  stentor: k => { k.beginPath(); k.moveTo(.8, .92); k.bezierCurveTo(1.05, .7, 1.14, .3, 1.08, 0); k.bezierCurveTo(1.14, -.3, 1.05, -.7, .8, -.92); k.bezierCurveTo(.45, -1.1, -.1, -.6, -.8, -.3); k.bezierCurveTo(-1.3, -.12, -1.7, -.12, -1.78, 0); k.bezierCurveTo(-1.7, .12, -1.3, .12, -.8, .3); k.bezierCurveTo(-.1, .6, .45, 1.1, .8, .92); k.closePath(); },
  cope: k => { k.beginPath(); k.moveTo(1.25, 0); k.bezierCurveTo(1.2, .5, .6, .68, 0, .62); k.bezierCurveTo(-.4, .58, -.55, .4, -.6, .28); k.lineTo(-1.3, .14); k.lineTo(-1.3, -.14); k.lineTo(-.6, -.28); k.bezierCurveTo(-.55, -.4, -.4, -.58, 0, -.62); k.bezierCurveTo(.6, -.68, 1.2, -.5, 1.25, 0); k.closePath(); },
  daph: k => { k.beginPath(); k.moveTo(1.15, 0); k.bezierCurveTo(1.1, .55, .6, .9, -.2, .9); k.bezierCurveTo(-.9, .9, -1.2, .45, -1.25, .1); k.lineTo(-1.8, 0); k.lineTo(-1.25, -.1); k.bezierCurveTo(-1.2, -.45, -.9, -.9, -.2, -.9); k.bezierCurveTo(.6, -.9, 1.1, -.55, 1.15, 0); k.closePath(); },
};
const SPRITE = {};
function bakeSpecies(v) {
  const s = 100 + v * 37, B = [124, 118, 106];
  return {
    para: bakeBody({ seed: s, x0: -1.6, x1: 1.55, y0: -.85, y1: .85, tint: B, dens: .22, path: PATHS.para,
      shell: (k, r) => { for (let i = -5; i <= 5; i++) { k.beginPath(); k.moveTo(1.3, i * .04); k.quadraticCurveTo(0, i * .16, -1.36, i * .1); k.lineWidth = .012; k.strokeStyle = 'rgba(50,46,40,.13)'; k.stroke(); }
        k.beginPath(); k.moveTo(.8, .46); k.quadraticCurveTo(.15, .04, -.25, .3); k.lineWidth = .07; k.strokeStyle = 'rgba(50,44,40,.2)'; k.stroke();
        for (const [x, y] of [[.8, -.1], [-.92, -.08]]) { for (let j = 0; j < 7; j++) line(k, [x, y, x + Math.cos(j * .9) * .26, y + Math.sin(j * .9) * .26], .02, C.ink, .2); vac(k, x, y, .13); } },
      inside: (k, r) => { sac(k, -.05, .05, .34, .22, .1, C.gy, .4); drops(k, r, -.2, 0, .95, .42, 20, [C.gr, C.gr2, C.dg, C.ye], .05, .12); drops(k, r, .1, 0, 1, .45, 24, [C.pale, C.gy], .025, .05, .7); } }),
    roti: bakeBody({ seed: s, x0: -2, x1: 1.1, y0: -1.05, y1: 1.05, tint: [128, 124, 114], dens: .1, base: .05, noise: .1, rim: .8, rimW: 3, glow: .66, glowW: 12, fringe: .34, path: PATHS.roti,
      under: k => { k.beginPath(); k.moveTo(-1.2, .17); k.lineTo(-1.6, .08); k.lineTo(-1.92, .17); k.lineTo(-1.66, 0); k.lineTo(-1.92, -.17); k.lineTo(-1.6, -.08); k.lineTo(-1.2, -.17); k.closePath(); k.fillStyle = 'rgba(128,124,114,.16)'; k.fill(); k.lineWidth = .028; k.strokeStyle = 'rgba(48,42,38,.6)'; k.stroke(); },
      shell: k => { k.save(); k.scale(.9, .87); PATHS.roti(k); k.lineWidth = .022; k.strokeStyle = 'rgba(48,42,38,.24)'; k.stroke(); k.restore(); for (const sgn of [1, -1]) { circ(k, .74, sgn * .25, .2); k.lineWidth = .02; k.strokeStyle = 'rgba(48,42,38,.3)'; k.stroke(); } },
      inside: (k, r) => { sac(k, -.46, 0, .47, .44, 0, C.or, .5); drops(k, r, -.46, 0, .4, .38, 26, [C.or, C.br, C.rd, C.ye, C.or2], .05, .14); drops(k, r, -.52, .06, .38, .34, 11, [C.gr, C.gr2, C.dg], .05, .12);
        for (const sgn of [1, -1]) sac(k, .04, sgn * .3, .14, .12, 0, C.pale, .5);
        sac(k, -.12, .5, .28, .17, .25, C.gy, .3); for (let i = 0; i < 4; i++) drop(k, -.3 + i * .12, .5 + (r() - .5) * .08, .035, [50, 46, 44], .9);
        sac(k, .42, 0, .22, .19, 0, [216, 208, 180], .66); line(k, [.33, -.1, .5, 0, .33, .1], .024, C.ink, .55); sac(k, .66, 0, .13, .11, 0, C.pale, .4);
        vac(k, -.98, -.18, .12); vivid(() => drop(k, .68, .06, .055, [170, 30, 30], 1.2)); drops(k, r, -.2, -.2, .6, .5, 10, [C.pale, C.ye], .03, .06, .7); } }),
    didi: bakeBody({ seed: s, x0: -1.15, x1: 1.6, y0: -.95, y1: .95, tint: [138, 116, 92], dens: .3, base: .14, path: PATHS.didi,
      under: k => { k.beginPath(); k.moveTo(.8, .32); k.quadraticCurveTo(1.25, .18, 1.44, 0); k.quadraticCurveTo(1.25, -.18, .8, -.32); k.closePath(); k.fillStyle = 'rgba(138,116,92,.34)'; k.fill(); k.lineWidth = .028; k.strokeStyle = 'rgba(48,42,38,.6)'; k.stroke(); },
      shell: k => { for (const gx of [.5, -.38]) fold(k, gx, .9, -.08); for (let i = -4; i <= 4; i++) { k.beginPath(); k.moveTo(.95, i * .06); k.quadraticCurveTo(0, i * .21, -.95, i * .08); k.lineWidth = .012; k.strokeStyle = 'rgba(50,46,40,.1)'; k.stroke(); } },
      inside: (k, r) => { k.beginPath(); k.arc(-.2, 0, .42, .9, TAU - .9); k.lineWidth = .18; k.strokeStyle = 'rgba(100,98,92,.4)'; k.stroke(); drops(k, r, -.1, 0, .62, .52, 16, [C.or, C.br, C.or2], .06, .15); drops(k, r, 0, 0, .7, .6, 16, [C.pale], .03, .06, .7); } }),
    gastro: bakeBody({ seed: s, x0: -1.9, x1: 1.4, y0: -.95, y1: .95, tint: B, dens: .22, path: PATHS.gastro,
      under: k => { k.beginPath(); for (const sgn of [1, -1]) for (let i = 0; i < 9; i++) { const x = .25 - i * .15, y = sgn * (.3 + .28 * Math.sin((i + 1) / 10 * Math.PI)); k.moveTo(x, y); k.lineTo(x - .26, y + sgn * .3); } k.lineWidth = .03; k.strokeStyle = 'rgba(48,42,38,.7)'; k.stroke(); },
      shell: k => { for (let x = -.9; x < .3; x += .14) for (let y = -.5; y <= .5; y += .14) { k.beginPath(); k.arc(x + (Math.round(y / .14) & 1) * .07, y, .06, -1, 1); k.lineWidth = .012; k.strokeStyle = 'rgba(50,46,40,.2)'; k.stroke(); } line(k, [1.1, 0, .3, 0], .03, C.ink, .3); },
      inside: (k, r) => { sac(k, -.4, 0, .58, .2, 0, [120, 130, 50], .5); drops(k, r, -.4, 0, .5, .18, 14, [C.gr, C.dg, C.ye, C.or], .04, .1); drops(k, r, .7, 0, .3, .2, 6, [C.pale], .03, .06, .7); } }),
    stentor: bakeBody({ seed: s, x0: -1.95, x1: 1.3, y0: -1.15, y1: 1.15, tint: [104, 126, 128], dens: .2, base: .07, noise: .5, rimCol: [46, 62, 66], path: PATHS.stentor,
      shell: (k, r) => { for (let i = -5; i <= 5; i++) { k.beginPath(); k.moveTo(1.02, i * .17); k.quadraticCurveTo(-.2, i * .11, -1.72, i * .016); k.lineWidth = .022; k.strokeStyle = 'rgba(40,66,74,.16)'; k.stroke();
          for (let j = 0; j < 14; j++) { const u = j / 13 + (r() - .5) * .03, x = lerp(1.02, -1.72, u), y = lerp(i * .17, i * .016, u) + (r() - .5) * .02; drop(k, x, y, .018 + r() * .014, [70, 96, 104], .7); } }
        ell(k, .72, 0, .2, .68); k.lineWidth = .04; k.strokeStyle = 'rgba(40,58,64,.22)'; k.stroke();
        for (let i = 0; i < 8; i++) drop(k, .52 - i * .2, .24 - i * .03, .085, [226, 230, 226], .7); },
      inside: (k, r) => { drops(k, r, .2, 0, .55, .5, 12, [C.gr, C.gr2, C.dg], .06, .14); drops(k, r, 0, 0, .7, .5, 14, [C.bl, [120, 180, 180]], .04, .1, .8); } }),
    cope: bakeBody({ seed: s, x0: -2.5, x1: 1.4, y0: -.85, y1: .85, tint: [140, 128, 100], dens: .26, path: PATHS.cope,
      under: (k, r) => { k.beginPath(); for (const sgn of [1, -1]) { k.moveTo(-1.3, sgn * .1); k.lineTo(-1.56, sgn * .14); k.lineTo(-2.3, sgn * .34); k.moveTo(-1.56, sgn * .14); k.lineTo(-2.4, sgn * .08); } k.lineWidth = .028; k.strokeStyle = 'rgba(48,42,38,.62)'; k.stroke();
        for (const sgn of [1, -1]) for (let i = 0; i < 7; i++) drop(k, -.86 - (i % 4) * .14, sgn * (.4 + (i > 3 ? .15 : 0)), .1, [92, 80, 58], 1); },
      shell: k => { for (const x of [.3, -.15, -.6, -.85, -1.08]) fold(k, x, .7, .08); },
      inside: (k, r) => { sac(k, .1, 0, .78, .2, 0, [150, 122, 60], .5); drops(k, r, .25, 0, .62, .3, 11, [C.or, C.ye, C.or2], .07, .16); drops(k, r, .1, 0, .9, .4, 16, [C.pale], .03, .06, .7); vivid(() => drop(k, .98, 0, .09, [150, 26, 26], 1.25)); } }),
    daph: bakeBody({ seed: s, x0: -1.95, x1: 1.3, y0: -1.02, y1: 1.02, tint: [126, 124, 108], dens: .16, base: .07, noise: .12, glow: .6, fringe: .12, path: PATHS.daph,
      shell: k => { k.lineWidth = .012; k.strokeStyle = 'rgba(50,46,40,.1)'; for (let i = -6; i <= 6; i++) { k.beginPath(); k.moveTo(-1.3, i * .16 - .5); k.lineTo(.5, i * .16 + .5); k.stroke(); k.beginPath(); k.moveTo(-1.3, i * .16 + .5); k.lineTo(.5, i * .16 - .5); k.stroke(); } k.beginPath(); k.moveTo(.45, -.82); k.quadraticCurveTo(.28, 0, .45, .82); k.lineWidth = .03; k.strokeStyle = 'rgba(48,42,38,.26)'; k.stroke(); },
      inside: (k, r) => { for (let i = 0; i <= 14; i++) { const u = i / 14, x = lerp(.62, -.98, u), y = -.3 * Math.sin(u * Math.PI) + .05; drop(k, x, y, .1, i % 3 ? C.gr : C.dg, 1); }
        for (const [x, y] of [[-.35, .42], [-.64, .3], [-.08, .5]]) { drop(k, x, y, .18, [160, 160, 96], .9); drop(k, x + .03, y + .02, .08, [70, 66, 40], .9); }
        vac(k, .2, .36, .1); drops(k, r, -.2, -.3, .6, .4, 12, [C.pale, C.ye], .03, .07, .7);
        sac(k, .82, 0, .19, .19, 0, [14, 12, 12], 1.1); for (let i = 0; i < 8; i++) drop(k, .82 + Math.cos(i * .8) * .2, Math.sin(i * .8) * .2, .045, [236, 238, 236], .9); } }),
    amoeba: bakeBody({ seed: s, x0: -1.05, x1: 1.05, y0: -1.05, y1: 1.05, tint: B, dens: 0, base: 0, rim: 0, glow: 0, noise: 0, dome: .12, path: k => circ(k, 0, 0, 1),
      inside: (k, r) => { drops(k, r, 0, 0, .95, .95, 150, [C.gy, C.pale, [150, 146, 136]], .015, .045, .8); drops(k, r, 0, 0, .7, .7, 9, [C.gr, C.or, C.dg], .06, .13); drops(k, r, 0, 0, .7, .7, 7, [C.pu, [110, 50, 150]], .06, .12);
        sac(k, -.12, .05, .25, .24, 0, C.gy, .5); drop(k, -.1, .06, .09, [70, 68, 66], .9); vac(k, -.48, .24, .16); vac(k, .4, -.36, .09); } }),
  };
}
function bakeAll() {
  buildNoise();
  for (let v = 0; v < 2; v++) { const set = bakeSpecies(v); for (const id in set) (SPRITE[id] = SPRITE[id] || []).push(set[id]); }
  SPRITE.tardi = [bakeTardi([146, 134, 114], 11)]; SPRITE.milne = [bakeTardi([158, 112, 84], 12)];
  SPRITE.leg = bakeLeg([146, 134, 114]); SPRITE.legM = bakeLeg([158, 112, 84]);
  SPRITE.nema = [bakeNema(21), bakeNema(22)];
  bakeProps(); buildBokeh(); bakeParts(); buildOutlines();
}

/* ---------- コケ・藻・気泡などの小物 ---------- */
const PROP = {};
function bakeProps() {
  // コケの葉: 一層の細胞でできた透ける葉。細胞壁の網目、ふちの小さな細胞、中肋、細胞ごとの葉緑体、先端の鋸歯を描く
  PROP.leaf = []; PROP.leafFar = [];
  for (let v = 0; v < 5; v++) {
    const W = 240, H = 88, c = mk(W, H), k = c.getContext('2d'), r = seeded(300 + v), m = H / 2, tipY = m + (r() - .5) * 10;
    const cols = [[78, 108, 22], [62, 94, 18], [96, 124, 30], [70, 100, 20], [88, 114, 26]], col = cols[v];
    // 葉の半幅: 付け根は細く、3分の1あたりで最も広く、先はとがる
    const hw = u => H * .45 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(u, .78))), .72) + .6;
    const X = u => 5 + u * (W - 10), Y = (u, vv) => m + (tipY - m) * u * u + vv * hw(u);
    const shape = () => { k.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40; i ? k.lineTo(X(u), Y(u, -1)) : k.moveTo(X(u), Y(u, -1)); } for (let i = 40; i >= 0; i--) { const u = i / 40; k.lineTo(X(u), Y(u, 1)); } k.closePath(); };
    const g = k.createLinearGradient(0, 0, W, 0); g.addColorStop(0, rgba(dark(col, .3), .9)); g.addColorStop(.3, rgba(col, .74)); g.addColorStop(.85, rgba(lite(col, .22), .62)); g.addColorStop(1, rgba(lite(col, .4), .5));
    shape(); k.fillStyle = g; k.fill(); k.save(); k.clip();
    k.globalAlpha = .22; k.drawImage(NOISE.cloud, 0, 0, W, H); k.globalAlpha = 1;
    // 細胞: 葉の長さに沿った列。付け根の細胞は細長く、先とふちは短い。列ごとに半分ずらす(れんが積み)
    const rows = 8;
    for (let j = 0; j < rows; j++) {
      const v0 = -1 + 2 * j / rows, v1 = v0 + 2 / rows, edge = Math.abs((v0 + v1) / 2) > .7;
      let u = .012 + (j & 1 ? .03 : 0) * (.6 + r() * .8);
      while (u < .99) {
        const du = lerp(.1, .045, u) * (edge ? .6 : 1) * (.75 + r() * .5), u1 = Math.min(.995, u + du);
        const jit = () => (r() - .5) * .05, q = [[u, v0 + jit()], [u1, v0 + jit()], [u1, v1 + jit()], [u, v1 + jit()]].map(([a, b]) => [X(a), Y(a, b)]);
        const poly = (ins) => { const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4; k.beginPath(); q.forEach(([x, y], i) => { const px = lerp(x, cx, ins), py = lerp(y, cy, ins); i ? k.lineTo(px, py) : k.moveTo(px, py); }); k.closePath(); return [cx, cy]; };
        const [cx, cy] = poly(.08); k.fillStyle = rgba(lite(col, .3 + r() * .2), .12 + r() * .1); k.fill();
        // 葉緑体: 細胞の内側、壁ぎわに多い円盤
        const n = 5 + (r() * 9 | 0), cw = Math.abs(q[1][0] - q[0][0]), ch = Math.abs(q[3][1] - q[0][1]);
        for (let i = 0; i < n; i++) {
          const a = r() * TAU, rr = .55 + .4 * Math.sqrt(r()), x = cx + Math.cos(a) * cw * .36 * rr, y = cy + Math.sin(a) * ch * .34 * rr, s2 = 1.5 + r() * 1.2;
          k.beginPath(); k.ellipse(x, y, s2, s2 * (.7 + r() * .3), r() * 3, 0, TAU); k.fillStyle = rgba(dark(col, .12 + r() * .2), .62); k.fill();
          k.beginPath(); k.arc(x - s2 * .3, y - s2 * .3, s2 * .35, 0, TAU); k.fillStyle = 'rgba(214,232,150,.35)'; k.fill();
        }
        // 細胞壁: 暗い線の内側に明るい線(明視野で見える壁)
        poly(0); k.lineJoin = 'round'; k.lineWidth = 1.5; k.strokeStyle = 'rgba(24,40,6,.3)'; k.stroke(); k.lineWidth = .6; k.strokeStyle = 'rgba(232,242,186,.5)'; k.stroke();
        u = u1;
      }
    }
    // 中肋: 細長い細胞が束になった少し厚い帯
    k.beginPath(); for (let i = 0; i <= 30; i++) { const u = i / 30 * .9; i ? k.lineTo(X(u), Y(u, 0)) : k.moveTo(X(u), Y(u, 0)); }
    k.lineCap = 'round'; k.lineWidth = 6; k.strokeStyle = 'rgba(40,62,10,.26)'; k.stroke(); k.lineWidth = 2.2; k.strokeStyle = 'rgba(214,226,140,.3)'; k.stroke(); k.lineWidth = .7; k.strokeStyle = 'rgba(30,48,6,.35)'; k.stroke();
    k.restore();
    // ふち: 外側の暗い線と内側の明るい線、先端近くに小さな鋸歯
    shape(); k.lineWidth = 1.4; k.strokeStyle = 'rgba(22,36,4,.6)'; k.stroke();
    shape(); k.save(); k.clip(); k.lineWidth = 4; k.strokeStyle = 'rgba(220,232,150,.22)'; k.stroke(); k.restore();
    for (const sd of [-1, 1]) for (let u = .55; u < .97; u += .045 + r() * .03) {
      const x = X(u), y = Y(u, sd), y2 = Y(u + .025, sd); k.beginPath(); k.moveTo(x - 2, y); k.lineTo(x + 3.5, y2 + sd * 2.2); k.lineTo(x + 5, y2); k.closePath(); k.fillStyle = rgba(col, .6); k.fill(); k.lineWidth = .8; k.strokeStyle = 'rgba(22,36,4,.5)'; k.stroke();
    }
    PROP.leaf.push(blurred(c, .5)); PROP.leafFar.push(blurred(c, 12));
  }
  // コケの茎: 葉4対ぶんを1枚にまとめておく(1フレームの描画枚数を減らす)
  PROP.moss = []; PROP.mossFar = [];
  for (let v = 0; v < 4; v++) {
    const w = 64, step = w * .72, n = 4, ox = w * 1.1, W = n * step + w * 4.2, H = w * 4, c = mk(W, H), k = c.getContext('2d'), r = seeded(340 + v);
    // 茎: 隣の画像と重なっても継ぎ目が出ないよう、端は丸めず不透明に。中心に少し明るい通道
    k.lineCap = 'butt'; k.beginPath(); k.moveTo(ox - step * .06, H / 2); k.lineTo(ox + n * step + step * .06, H / 2); k.lineWidth = w * .8; k.strokeStyle = 'rgb(62,82,22)'; k.stroke();
    k.lineWidth = w * .3; k.strokeStyle = 'rgba(128,124,60,.45)'; k.stroke(); k.lineWidth = w * .08; k.strokeStyle = 'rgba(40,46,12,.5)'; k.stroke();
    for (let i = 0; i < n; i++) for (const s of (i & 1 ? [1, -1] : [-1, 1])) {
      const pv = r(), L = w * (1.9 + pv * .7), ta = s * (.3 + pv * .2);
      k.save(); k.translate(ox + i * step, H / 2 + s * w * .2); k.rotate(ta); k.scale(1, s); k.drawImage(PROP.leaf[(r() * 5) | 0], -L * .04, -L * .27, L * 1.06, L * .54); k.restore();
    }
    PROP.moss.push({ c, ox, oy: H / 2, w }); PROP.mossFar.push({ c: blurred(c, 15), ox, oy: H / 2, w });
  }
  // デトリタスの塊
  PROP.clump = [];
  for (let v = 0; v < 3; v++) {
    const N = 300, c = mk(N, N), k = c.getContext('2d'), r = seeded(500 + v);
    const cols = [[96, 70, 34], [120, 96, 44], [60, 44, 24], [134, 120, 60], [58, 78, 24], [36, 28, 20], [150, 110, 50]];
    k.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const a = r() * TAU, l = 60 + r() * 80; k.beginPath(); k.moveTo(N / 2, N / 2); k.lineTo(N / 2 + Math.cos(a) * l, N / 2 + Math.sin(a) * l); k.lineWidth = 2.5 + r() * 2; k.strokeStyle = 'rgba(160,176,96,.6)'; k.stroke(); k.lineWidth = .8; k.strokeStyle = 'rgba(50,60,30,.5)'; k.stroke(); }
    for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.pow(r(), .8) * 70; sac(k, N / 2 + Math.cos(a) * d, N / 2 + Math.sin(a) * d, 14 + r() * 26, 10 + r() * 20, r() * 3, cols[(r() * cols.length) | 0], .3); }
    for (let i = 0; i < 520; i++) { const a = r() * TAU, d = Math.pow(r(), .7) * 100, rad = 1.4 + r() * r() * 8; k.save(); k.translate(N / 2 + Math.cos(a) * d, N / 2 + Math.sin(a) * d); k.rotate(r() * 3); k.scale(1, .5 + r() * .5); drop(k, 0, 0, rad, cols[(r() * cols.length) | 0], .5 + r() * .6); k.restore(); }
    for (let i = 0; i < 90; i++) { const a = r() * TAU, d = Math.pow(r(), .6) * 104; k.fillStyle = 'rgba(30,24,18,.6)'; circ(k, N / 2 + Math.cos(a) * d, N / 2 + Math.sin(a) * d, .6 + r() * 1.8); k.fill(); }
    PROP.clump.push(blurred(c, 1.1));
  }
  // 気泡
  { const N = 128, c = mk(N, N), k = c.getContext('2d'), g = k.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2 - 3);
    g.addColorStop(0, 'rgba(252,252,254,.7)'); g.addColorStop(.42, 'rgba(238,240,244,.4)'); g.addColorStop(.6, 'rgba(120,122,128,.5)'); g.addColorStop(.72, 'rgba(30,32,36,.92)'); g.addColorStop(.9, 'rgba(26,28,32,.94)'); g.addColorStop(.96, 'rgba(70,72,76,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    k.fillStyle = g; circ(k, N / 2, N / 2, N / 2 - 3); k.fill(); k.beginPath(); k.arc(N / 2, N / 2, N * .39, 3.6, 4.5); k.lineWidth = 3; k.strokeStyle = 'rgba(255,255,255,.3)'; k.stroke(); PROP.bubble = blurred(c, .8); }
  // 珪藻
  PROP.diatom = [];
  for (let v = 0; v < 2; v++) {
    const W = 220, H = 60, c = mk(W, H), k = c.getContext('2d'), m = H / 2, shape = () => { k.beginPath(); k.moveTo(8, m); k.quadraticCurveTo(W / 2, m - 22 - v * 6, W - 8, m); k.quadraticCurveTo(W / 2, m + 22 + v * 6, 8, m); k.closePath(); };
    for (const [dx, col] of [[2, 'rgba(230,70,170,.4)'], [-2, 'rgba(60,200,160,.4)']]) { k.save(); k.translate(dx, dx * .6); shape(); k.lineWidth = 3; k.strokeStyle = col; k.stroke(); k.restore(); }
    shape(); k.fillStyle = 'rgba(214,208,150,.5)'; k.fill(); k.save(); k.clip();
    for (const sgn of [1, -1]) sac(k, W / 2, m + sgn * 7, W * .36, 6, 0, [170, 140, 50], .6);
    for (let x = 12; x < W - 12; x += 3.4) { k.beginPath(); k.moveTo(x, 0); k.lineTo(x, H); k.lineWidth = .7; k.strokeStyle = 'rgba(40,40,24,.2)'; k.stroke(); }
    k.restore(); shape(); k.lineWidth = 1.6; k.strokeStyle = 'rgba(40,40,26,.78)'; k.stroke(); line(k, [14, m, W - 14, m], 1, [40, 40, 26], .4);
    PROP.diatom.push(blurred(c, .7));
  }
  // 緑藻の細胞
  PROP.alga = [];
  for (let v = 0; v < 3; v++) {
    const N = 80, c = mk(N, N), k = c.getContext('2d'), r = seeded(700 + v), h = N / 2, R = h - 6;
    const tone = [[150, 172, 52], [124, 156, 40], [164, 170, 64]][v], g = k.createRadialGradient(h - 5, h - 5, 2, h, h, R); g.addColorStop(0, rgba(lite(tone, .3), .8)); g.addColorStop(.55, rgba(tone, .84)); g.addColorStop(.86, rgba(dark(tone, .42), .88)); g.addColorStop(.95, 'rgba(34,50,10,.8)'); g.addColorStop(1, 'rgba(34,50,10,0)');
    k.fillStyle = g; circ(k, h, h, R); k.fill(); k.save(); circ(k, h, h, R - 2); k.clip();
    k.beginPath(); k.arc(h + 4, h + 5, R * .7, .2 + v, 3.6 + v); k.lineWidth = R * .42; k.strokeStyle = 'rgba(52,96,12,.5)'; k.stroke();
    for (let i = 0; i < 16; i++) drop(k, h + (r() - .5) * R * 1.4, h + (r() - .5) * R * 1.4, 2 + r() * 3.4, r() < .5 ? [200, 220, 110] : [60, 100, 14], .7);
    k.restore(); k.fillStyle = 'rgba(248,252,214,.22)'; circ(k, h - R * .3, h - R * .32, R * .2); k.fill();
    PROP.alga.push(blurred(c, 1.3));
  }
  // 漂う内容物の粒
  PROP.glob = {};
  { const N = 40, c = mk(N, N), k = c.getContext('2d'); const g = k.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2); g.addColorStop(0, 'rgba(40,40,38,.8)'); g.addColorStop(.3, 'rgba(46,46,44,.7)'); g.addColorStop(.5, 'rgba(236,238,238,.4)'); g.addColorStop(.72, 'rgba(236,238,238,0)'); k.fillStyle = g; circ(k, N / 2, N / 2, N / 2); k.fill(); PROP.speck = c; }
}

/* ---------- 背景: ピントの外れた粒 ---------- */
const SPR = {};
function blurSprite(w, h, blur, color, shape) {
  const c = mk(w, h), x = c.getContext('2d'); x.shadowColor = color; x.shadowBlur = blur; x.shadowOffsetX = w * 2; x.fillStyle = '#000'; x.strokeStyle = '#000'; x.translate(-w * 2, 0); shape(x, w, h); return c;
}
function buildBokeh() {
  SPR.dot = blurSprite(96, 96, 14, 'rgba(60,60,66,.8)', (x, w, h) => { x.beginPath(); x.arc(w / 2, h / 2, 12, 0, TAU); x.fill(); });
  SPR.dot2 = blurSprite(96, 96, 26, 'rgba(74,74,80,.62)', (x, w, h) => { x.beginPath(); x.arc(w / 2, h / 2, 16, 0, TAU); x.fill(); });
  SPR.rod = blurSprite(160, 96, 13, 'rgba(62,62,66,.72)', (x, w, h) => { x.lineCap = 'round'; x.lineWidth = 12; x.beginPath(); x.moveTo(42, h / 2); x.lineTo(w - 42, h / 2); x.stroke(); });
  SPR.ring = blurSprite(128, 128, 8, 'rgba(52,52,58,.82)', (x, w, h) => { x.lineWidth = 6; x.beginPath(); x.arc(w / 2, h / 2, 30, 0, TAU); x.stroke(); });
  SPR.moss = blurSprite(256, 128, 22, 'rgba(58,84,16,.86)', (x, w, h) => { x.lineCap = 'round'; x.lineWidth = 30; x.beginPath(); x.moveTo(50, 72); x.quadraticCurveTo(128, 34, 206, 62); x.stroke(); });
  SPR.brown = blurSprite(160, 160, 30, 'rgba(100,70,34,.72)', (x, w, h) => { x.beginPath(); x.arc(w / 2, h / 2, 34, 0, TAU); x.fill(); });
  { const c = mk(128, 128), k = c.getContext('2d'), g = k.createRadialGradient(64, 64, 0, 64, 64, 60); g.addColorStop(0, 'rgba(236,236,242,.34)'); g.addColorStop(.5, 'rgba(210,210,218,.16)'); g.addColorStop(.74, 'rgba(70,70,78,.4)'); g.addColorStop(1, 'rgba(70,70,78,0)'); k.fillStyle = g; circ(k, 64, 64, 60); k.fill(); SPR.donut = c; }
  const r = seeded(77); G.bokeh = []; G.fore = [];
  const kinds = ['dot', 'dot', 'dot2', 'rod', 'dot', 'ring', 'dot2', 'brown', 'donut', 'dot', 'donut', 'dot2'];
  for (let i = 0; i < 64; i++) G.bokeh.push({ u: r(), v: r(), s: kinds[i % kinds.length], size: 14 + r() * r() * 150, rot: r() * TAU, par: .3 + r() * .4, al: .2 + r() * .4 });
  const fk = ['moss', 'dot2', 'rod', 'brown', 'moss', 'donut', 'dot2'];
  for (let i = 0; i < 8; i++) G.fore.push({ u: r(), v: r(), s: fk[i % fk.length], size: 180 + r() * 300, rot: r() * TAU, par: 1.45 + r() * .5, al: .2 + r() * .18 });
  G.par = { x: 0, y: 0 };
}
function drawBackground() {
  const { W, H } = G;
  const g = ctx.createRadialGradient(W * .54, H * .42, 0, W / 2, H / 2, hyp(W, H) * .62);
  g.addColorStop(0, '#bdbcc6'); g.addColorStop(.55, '#b4b3bd'); g.addColorStop(1, '#a3a3ad');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // 照明むら
  const TW = W + 900, TH = H + 900;
  for (let i = 0; i < 3; i++) { const x = ((i * .37 * TW - G.par.x * .16) % TW + TW) % TW - 450, y = ((i * .61 * TH - G.par.y * .16) % TH + TH) % TH - 450; ctx.globalAlpha = .16; ctx.drawImage(SPR.dot2, x - 380, y - 380, 760, 760); }
  ctx.globalAlpha = 1;
  drawBokeh(G.bokeh);
}
function drawBokeh(list) {
  const TW = G.W + 500, TH = G.H + 500, zf = lerp(1, G.cam.zoom / zoomFor(STAGES[G.stage].R), .7);
  for (const b of list) {
    const x = ((b.u * TW - G.par.x * b.par) % TW + TW) % TW - 250, y = ((b.v * TH - G.par.y * b.par) % TH + TH) % TH - 250, s = SPR[b.s], sz = b.size * zf, h = sz * s.height / s.width;
    ctx.globalAlpha = b.al; ctx.translate(x, y); ctx.rotate(b.rot); ctx.drawImage(s, -sz / 2, -h / 2, sz, h); ctx.rotate(-b.rot); ctx.translate(-x, -y);
  }
  ctx.globalAlpha = 1;
}
/* 眼点がないと視野が狭まる(周辺減光と粒状感は仕上げのシェーダー側) */
function drawLens() {
  const { W, H } = G, p = G.player;
  if (!p || G.mode === 'title') return;
  const eyes = p.build.eye || 0; if (eyes >= 2) return;
  const rad = Math.min(W, H) * (eyes ? .46 : .27), cx = W / 2 + (p.x - G.cam.x) * G.cam.zoom, cy = H / 2 + (p.y - G.cam.y) * G.cam.zoom;
  const m = ctx.createRadialGradient(cx, cy, rad * .55, cx, cy, rad * 1.25);
  m.addColorStop(0, 'rgba(150,150,160,0)'); m.addColorStop(1, 'rgba(120,120,130,.97)'); ctx.fillStyle = m; ctx.fillRect(0, 0, W, H);
}

/* ---------- 動く毛 ---------- */
/* 透ける付属肢: 先細りの帯を、暗いふちと明るい芯で描く(棒線の線画に見えないように) */
function limb(k, pts, w0, w1, lw, a = 1) {
  const n = pts.length / 2, L = [], Q = [];
  for (let i = 0; i < n; i++) {
    const j0 = Math.max(0, i - 1), j1 = Math.min(n - 1, i + 1); let tx = pts[j1 * 2] - pts[j0 * 2], ty = pts[j1 * 2 + 1] - pts[j0 * 2 + 1]; const l = hyp(tx, ty) || 1; tx /= l; ty /= l;
    const w = lerp(w0, w1, i / (n - 1)) / 2, x = pts[i * 2], y = pts[i * 2 + 1];
    L.push(x - ty * w, y + tx * w); Q.push(x + ty * w, y - tx * w);
  }
  k.beginPath(); k.moveTo(L[0], L[1]); for (let i = 1; i < n; i++) k.lineTo(L[i * 2], L[i * 2 + 1]); for (let i = n - 1; i >= 0; i--) k.lineTo(Q[i * 2], Q[i * 2 + 1]); k.closePath();
  k.fillStyle = `rgba(146,140,126,${.2 * a})`; k.fill(); k.lineJoin = 'round'; soft(k, lw * .55, .3 * a);
  k.beginPath(); k.moveTo(pts[0], pts[1]); for (let i = 1; i < n; i++) k.lineTo(pts[i * 2], pts[i * 2 + 1]);
  k.lineWidth = Math.max(lw * .5, w0 * .22); k.strokeStyle = `rgba(250,248,238,${.2 * a})`; k.stroke();
  // 節: 少し暗い横線
  for (let i = 1; i < n - 1; i++) { const w = lerp(w0, w1, i / (n - 1)) * .5; k.beginPath(); k.moveTo(L[i * 2], L[i * 2 + 1]); k.lineTo(Q[i * 2], Q[i * 2 + 1]); k.lineWidth = lw * .45; k.strokeStyle = `rgba(48,42,38,${.18 * a})`; k.stroke(); }
}
/* 剛毛: とても細く淡い毛を束で */
function setae(k, x, y, a, n, len, spread, lw, al = .26) {
  k.beginPath();
  for (let i = 0; i < n; i++) { const b = a + (i / (n - 1 || 1) - .5) * spread, l = len * (.8 + .2 * Math.sin(i * 2.3)); k.moveTo(x, y); k.quadraticCurveTo(x + Math.cos(b) * l * .5, y + Math.sin(b) * l * .5, x + Math.cos(b + .12) * l, y + Math.sin(b + .12) * l); }
  k.lineWidth = lw * .45; k.strokeStyle = `rgba(48,42,38,${al})`; k.stroke();
}
function hairs(k, ax, by, n, len, ph, lw, a0 = 0, a1 = TAU) {
  k.beginPath();
  for (let i = 0; i < n; i++) {
    const th = a0 + (a1 - a0) * i / n, x = ax * Math.cos(th), y = by * Math.sin(th);
    let nx = Math.cos(th) * by, ny = Math.sin(th) * ax; const l = hyp(nx, ny); nx /= l; ny /= l;
    const sw = Math.sin(ph + i * .9) * .6, c = Math.cos(sw), s = Math.sin(sw);
    k.moveTo(x, y); k.lineTo(x + (nx * c - ny * s) * len, y + (nx * s + ny * c) * len);
  }
  soft(k, lw * .7, .42);
}


/* ---------- パーツ: 体と同じ質感で焼き込み、根元を体の輪郭の内側に埋めて付ける ---------- */
const PART = {};
function bakeParts() {
  // スパイク: 半透明のキチン質のとげ。縦に筋が通る
  PART.spike = bakeBody({ S: 140, seed: 41, x0: -.12, x1: 1.04, y0: -.26, y1: .26, tint: [146, 140, 126], dens: .26, base: .1, dome: .08, noise: .26, rim: .62, rimW: 2.4, glow: .55, glowW: 7, fringe: .1,
    path: k => { k.beginPath(); k.moveTo(-.08, .2); k.bezierCurveTo(.25, .19, .62, .1, 1, 0); k.bezierCurveTo(.62, -.1, .25, -.19, -.08, -.2); k.closePath(); },
    shell: (k, r) => { for (let i = -2; i <= 2; i++) { k.beginPath(); k.moveTo(0, i * .055); k.quadraticCurveTo(.5, i * .03, .95, 0); k.lineWidth = .01; k.strokeStyle = 'rgba(70,62,50,.16)'; k.stroke(); } for (let i = 0; i < 5; i++) drop(k, .05 + r() * .3, (r() - .5) * .2, .03 + r() * .03, C.pale, .55); } });
  // ジェット: 筋肉の輪が並ぶ、後ろに開いた漏斗
  PART.jet = bakeBody({ S: 140, seed: 42, x0: -.12, x1: 1, y0: -.4, y1: .4, tint: [136, 134, 126], dens: .24, base: .08, dome: .1, noise: .26, rim: .6, rimW: 2.6, glow: .6, glowW: 8, fringe: .1,
    path: k => { k.beginPath(); k.moveTo(-.08, .14); k.bezierCurveTo(.35, .15, .66, .22, .94, .34); k.quadraticCurveTo(.84, 0, .94, -.34); k.bezierCurveTo(.66, -.22, .35, -.15, -.08, -.14); k.closePath(); },
    shell: k => { for (const x of [.28, .5, .7]) { const w = .15 + x * .2; k.beginPath(); k.moveTo(x, w); k.quadraticCurveTo(x - .05, 0, x, -w); k.lineWidth = .02; k.strokeStyle = 'rgba(50,46,40,.3)'; k.stroke(); } ell(k, .9, 0, .045, .28); k.fillStyle = 'rgba(60,56,50,.22)'; k.fill(); } });
  // ポイズン: 紫の粒が詰まった袋
  PART.sac = bakeBody({ S: 120, seed: 43, x0: -1.05, x1: 1.05, y0: -1.05, y1: 1.05, tint: [130, 122, 136], dens: .2, base: .06, dome: .3, noise: .26, rim: .5, rimW: 2.6, rimCol: [70, 60, 76], glow: .55, glowW: 12,
    path: k => circ(k, 0, 0, 1),
    inside: (k, r) => { drops(k, r, 0, 0, .78, .78, 24, [[132, 112, 142], [116, 100, 128], [150, 138, 156]], .08, .2, .62); drops(k, r, 0, 0, .8, .8, 12, [[78, 66, 82]], .04, .08, .6); vac(k, -.3, -.25, .22); } });
  // エレクトリック: 板状の発電細胞が積み重なった器官
  PART.organ = bakeBody({ S: 120, seed: 44, x0: -1.05, x1: 1.05, y0: -.62, y1: .62, tint: [124, 132, 136], dens: .2, base: .06, dome: .2, noise: .24, rim: .5, rimW: 2.4, rimCol: [56, 66, 72], glow: .6, glowW: 10,
    path: k => ell(k, 0, 0, 1, .56),
    shell: k => { for (let i = -3; i <= 3; i++) { const x = i * .26, w = .56 * Math.sqrt(Math.max(0, 1 - x * x)); k.beginPath(); k.moveTo(x, w); k.quadraticCurveTo(x + .06, 0, x, -w); k.lineWidth = .035; k.strokeStyle = 'rgba(50,64,72,.24)'; k.stroke(); } },
    inside: (k, r) => drops(k, r, 0, 0, .85, .42, 16, [[182, 196, 202], [214, 224, 228]], .04, .09, .55) });
  // 眼点: 赤褐色の色素の杯と、その前の透明なレンズ
  { const N = 72, c = mk(N, N), k = c.getContext('2d'), r = seeded(45), h = N / 2;
    for (let i = 0; i < 18; i++) { const a = Math.PI * (.55 + r() * .9), d = 9 + r() * 13; drop(k, h + Math.cos(a) * d, h + Math.sin(a) * d * 1.1, 4 + r() * 5, r() < .6 ? [92, 58, 46] : [62, 44, 38], .95); }
    vac(k, h + 5, h, 12); PART.eye = blurred(c, .9); }
}
/* 体の輪郭: 中心から見た各方向の半径を表にしておき、パーツの根元を輪郭の内側に置く */
const OUTLINE = {};
function buildOutlines() {
  const k = mk(8, 8).getContext('2d');
  for (const id in PATHS) {
    const tab = [];
    for (let i = 0; i < 90; i++) {
      const th = i / 90 * TAU, ct = Math.cos(th), st = Math.sin(th); let lo = 0, hi = 2.6;
      k.setTransform(100, 0, 0, 100, 0, 0); PATHS[id](k);
      for (let it = 0; it < 18; it++) { const m = (lo + hi) / 2; if (k.isPointInPath(ct * m * 100, st * m * 100)) lo = m; else hi = m; }
      tab.push(lo);
    }
    OUTLINE[id] = tab;
  }
}
/* アメーバの輪郭。進む向きに仮足が張り出し、獲物に気づくとそちらへ細い仮足を伸ばす */
function amoebaR(c, th) { const t = c.t; return .8 + .2 * Math.sin(2 * th + t * .6 + c.seed) + .13 * Math.sin(3 * th - t * .8 + c.seed * 2) + .07 * Math.sin(5 * th + t * 1.1) + .34 * Math.max(0, Math.cos(th - c.a)) ** 4 + (c.reach || 0) * Math.max(0, Math.cos(th - (c.reachA || 0))) ** 10; }
function outlineR(c, th) {
  if (c.id === 'amoeba') return amoebaR(c, th + c.a);
  const tab = OUTLINE[c.id === 'rotiS' ? 'roti' : c.id]; if (!tab) return 1;
  const u = ((th % TAU) + TAU) % TAU / TAU * tab.length, i = Math.floor(u) % tab.length;
  return lerp(tab[i], tab[(i + 1) % tab.length], u - Math.floor(u));
}
function putPart(k, spr, x, y, ang, size, withCont) {
  k.save(); k.translate(x, y); k.rotate(ang); k.scale(size, size); put(k, spr, spr.shell); if (withCont) put(k, spr, spr.cont); k.restore();
}
/* 鞭毛: 先へ細る半透明の鞭。ふちは暗く、芯は明るい */
function drawWhip(k, pts, w0, lw) {
  const L = [], Rt = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 1, w = w0 * (1 - i / n * .85);
    L.push([pts[i].x - dy / d * w, pts[i].y + dx / d * w]); Rt.push([pts[i].x + dy / d * w, pts[i].y - dx / d * w]);
  }
  k.beginPath(); k.moveTo(L[0][0], L[0][1]); for (const p of L) k.lineTo(p[0], p[1]); for (let i = n - 1; i >= 0; i--) k.lineTo(Rt[i][0], Rt[i][1]); k.closePath();
  k.fillStyle = 'rgba(150,146,136,.18)'; k.fill(); k.lineJoin = 'round'; k.lineWidth = lw * .9; k.strokeStyle = 'rgba(48,44,40,.42)'; k.stroke();
  k.beginPath(); k.moveTo(pts[0].x, pts[0].y); for (const p of pts) k.lineTo(p.x, p.y); k.lineWidth = Math.max(lw * .6, w0 * .5); k.strokeStyle = 'rgba(255,255,255,.16)'; k.stroke();
}
function organGlow(k, x, y, r, t, e) {
  const fl = .55 + .45 * Math.sin(t * 20 + e * 2), g = k.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(236,244,248,${.24 * fl})`); g.addColorStop(.5, `rgba(176,206,222,${.1 * fl})`); g.addColorStop(1, 'rgba(176,206,222,0)'); k.fillStyle = g; circ(k, x, y, r); k.fill();
}
/* クマムシ以外の体に付けるパーツ。単位は体の画像の座標(前が +x)。layer: 'under' は体の下、'over' は体の上 */
function drawBodyParts(c, k, lw, layer) {
  const b = c.build, U = 1 / c.sp.sc, P = (th, inset) => { const r = outlineR(c, th) * (1 - inset); return [Math.cos(th) * r, Math.sin(th) * r]; };
  if (layer === 'under') {
    const nf = b.flagella || 0;
    for (let f = 0; f < nf; f++) {
      const th = Math.PI + (f - (nf - 1) / 2) * .34, [x, y] = P(th, .1), pts = [];
      for (let s = 0; s <= 12; s++) { const d = s * .17 * U, o = Math.sin(c.t * 9 - s * .9 + f) * .14 * U * (s / 12); pts.push({ x: x + Math.cos(th) * d - Math.sin(th) * o, y: y + Math.sin(th) * d + Math.cos(th) * o }); }
      drawWhip(k, pts, .045 * U, lw);
    }
    if (b.jet) for (const s of [1, -1]) { const th = Math.PI + s * .42, [x, y] = P(th, .14); putPart(k, PART.jet, x, y, th, .46 * U); }
    const spk = Math.min(3, b.spike || 0), slots = [[Math.PI, .8], [Math.PI - 1.05, .62], [Math.PI + 1.05, .62]];
    for (let i = 0; i < spk; i++) { const [th, len] = slots[i], [x, y] = P(th, .12); putPart(k, PART.spike, x, y, th, len * U); }
    return;
  }
  const jab = c.jab || 0, [mx, my] = P(0, .06);
  if (b.mouth === 'stylet' && jab > .02) { k.beginPath(); for (const s of [1, -1]) { k.moveTo(mx - .12 * U, s * .05 * U); k.lineTo(mx + jab * .5 * U, 0); } soft(k, lw * 1.2, .8); }
  if (b.mouth === 'filter' && c.id !== 'roti' && c.id !== 'para') { k.beginPath(); for (let i = -4; i <= 4; i++) { const a = i * .24 + Math.sin(c.t * 12 + i) * .12; k.moveTo(mx - .05 * U, 0); k.lineTo(mx + Math.cos(a) * .42 * U, Math.sin(a) * .42 * U); } soft(k, lw * .8, .55); }
  if (b.mouth === 'pump') { const pu = 1 + (c.sucking ? Math.sin(c.t * 22) * .15 : 0); putPart(k, PART.organ, mx - .14 * U, my, 0, .16 * U * pu, true); }
  if (b.cilia && c.id !== 'para') { k.beginPath(); for (let i = 0; i < 40; i++) { const th = i / 40 * TAU, [x, y] = P(th, 0), a = th + Math.sin(c.t * 16 + i) * .5; k.moveTo(x, y); k.lineTo(x + Math.cos(a) * .2 * U, y + Math.sin(a) * .2 * U); } soft(k, lw * .7, .45); }
  for (let e = 0; e < (b.poison || 0); e++) { const th = (e ? -1 : 1) * 1.95, [x, y] = P(th, .38); putPart(k, PART.sac, x, y, th, .2 * U, true); }
  const ne = b.electric || 0, front = outlineR(c, 0), back = outlineR(c, Math.PI);
  for (let e = 0; e < ne; e++) { const x = lerp(front * .35, -back * .5, ne > 1 ? e / (ne - 1) : .5); putPart(k, PART.organ, x, 0, 0, .22 * U, true); organGlow(k, x, 0, .3 * U, c.t, e); }
  for (let e = 0; e < (b.eye || 0); e++) { const th = (e ? -1 : 1) * .55, [x, y] = P(th, .22), s = .17 * U; k.save(); k.translate(x, y); k.rotate(th * .4); k.drawImage(PART.eye, -s / 2, -s / 2, s, s); k.restore(); }
}

/* ---------- クマムシ ---------- */
function drawTardi(c, k, px, live) {
  const R = c.R, b = c.build, n = c.nodes, lw = px, mil = c.id === 'milne';
  const P = chainGeom(n, TW_W.map(w => w * R), .85), head = P[0], tailP = P[P.length - 1];
  const at = (i, lat, fwd = 0) => { const p = P[i * 2]; return [p.x - p.ty * lat * R + p.tx * fwd * R, p.y + p.tx * lat * R + p.ty * fwd * R]; };
  const dirA = Math.atan2(head.ty, head.tx), ta = Math.atan2(-tailP.ty, -tailP.tx);
  for (let f = 0; f < (b.flagella || 0); f++) {
    const sp = (f - ((b.flagella - 1) / 2)) * .5, [x, y] = at(5, sp * .5, -.28), pts = [];
    for (let s = 0; s <= 12; s++) { const d = s * .18 * R, o = Math.sin(c.t * 9 - s * .9 + f) * .15 * R * (s / 12) + sp * d * .45; pts.push({ x: x - tailP.tx * d - tailP.ty * o, y: y - tailP.ty * d + tailP.tx * o }); }
    drawWhip(k, pts, .05 * R, lw);
  }
  if (b.jet) for (const s of [1, -1]) { const [x, y] = at(5, s * .3, -.14); putPart(k, PART.jet, x, y, ta + s * .28, .44 * R); }
  const spk = b.spike || 0;
  if (spk > 0) { const [x, y] = at(5, 0, -.26); putPart(k, PART.spike, x, y, ta, .8 * R); }
  if (spk > 1) { const [x, y] = at(4, .6, 0); putPart(k, PART.spike, x, y, ta - 1.05, .62 * R); }
  if (spk > 2) { const [x, y] = at(4, -.6, 0); putPart(k, PART.spike, x, y, ta + 1.05, .62 * R); }
  // 脚(4対)
  const legAt = [[1, 1.25], [2, 1.5], [3, 1.75], [5, 2.5]], leg = mil ? SPRITE.legM : SPRITE.leg;
  // コケの上では足先を地面に止めて踏みかえる(胴体の動きはそのまま、脚が後からついていく)。水の中では脚をかく
  const walk = live && !c.dead && !(c.dashT > 0) && (c.onMoss || 0) > .5, dt = clamp(G.t - (c.legT == null ? G.t : c.legT), 0, .05);
  if (walk && (!c.feet || G.t - c.legT > .3)) c.feet = [];
  c.legT = G.t; if (!walk) c.feet = null;
  for (let i = 0; i < 4; i++) for (const s of [1, -1]) {
    const [ni, base] = legAt[i], p = P[ni * 2], w = TW_W[ni] * R * .8, hx = p.x - p.ty * s * w, hy = p.y + p.tx * s * w;
    let a, len;
    if (walk) {
      const id = i * 2 + (s > 0 ? 0 : 1), ra = Math.atan2(p.ty, p.tx) + s * base, rx = hx + Math.cos(ra) * R * .6, ry = hy + Math.sin(ra) * R * .6;
      let f = c.feet[id]; if (!f) f = c.feet[id] = { x: rx, y: ry, e: 1, fx: rx, fy: ry, tx: rx, ty: ry };
      if (f.e < 1) { f.e = Math.min(1, f.e + dt / .14); const u = ease(f.e); f.x = lerp(f.fx, f.tx, u); f.y = lerp(f.fy, f.ty, u); }
      else {
        const lx = rx - f.x, ly = ry - f.y, d = hyp(lx, ly);
        // 隣の脚(同じ側の前後と、反対側の同じ対)が浮いている間は踏みかえない
        const busy = [[i, -s], [i - 1, s], [i + 1, s]].some(([j, t]) => { const g = j >= 0 && j < 4 && c.feet[j * 2 + (t > 0 ? 0 : 1)]; return g && g.e < 1; });
        if (d > R * .28 && !busy) { f.e = 0; f.fx = f.x; f.fy = f.y; f.tx = rx + lx / d * R * .14; f.ty = ry + ly / d * R * .14; }
      }
      const vx = f.x - hx, vy = f.y - hy, lift = f.e < 1 ? Math.sin(Math.PI * f.e) * .18 : 0;
      a = Math.atan2(vy, vx); len = clamp(hyp(vx, vy) / (R * .6), .7, 1.35) * (1 - lift);
    } else {
      const ph = c.walk * 2.4 + i * 1.5 + (s > 0 ? 0 : Math.PI), sw = Math.sin(ph) * .3;
      len = .92 + .16 * Math.cos(ph); a = Math.atan2(p.ty, p.tx) + s * (base + sw);
    }
    k.save(); k.translate(hx, hy); k.rotate(a); k.scale(R * len, R * s); put(k, leg, leg.shell); k.restore();
  }
  if (b.cilia) {
    k.beginPath();
    for (let i = 1; i < P.length - 1; i++) for (const s of [1, -1]) for (let j = 0; j < 2; j++) { const p = P[i], x = p.x - p.ty * s * p.w + p.tx * j * .14 * R, y = p.y + p.tx * s * p.w + p.ty * j * .14 * R, a = Math.atan2(p.ty, p.tx) + s * (1.9 + Math.sin(c.t * 16 + i + j) * .5); k.moveTo(x, y); k.lineTo(x + Math.cos(a) * .26 * R, y + Math.sin(a) * .26 * R); }
    soft(k, lw * .7, .45);
  }
  const nose = TARDI.nose * R, jab = c.jab || 0;
  if (b.mouth === 'filter') { k.beginPath(); for (let i = -4; i <= 4; i++) { const a = dirA + i * .24 + Math.sin(c.t * 12 + i) * .12, x = head.x + head.tx * nose * .9, y = head.y + head.ty * nose * .9; k.moveTo(x, y); k.lineTo(x + Math.cos(a) * .42 * R, y + Math.sin(a) * .42 * R); } soft(k, lw * .8, .55); }
  else if (jab > .02) { const tx = head.x + head.tx * (nose + jab * .52 * R), ty = head.y + head.ty * (nose + jab * .52 * R); k.beginPath(); for (const s of [1, -1]) { k.moveTo(head.x + head.tx * nose * .7 - head.ty * s * .06 * R, head.y + head.ty * nose * .7 + head.tx * s * .06 * R); k.lineTo(tx, ty); } soft(k, lw * 1.2, .8); }
  // 体: まっすぐ焼いた画像を節に沿って曲げる
  const sp = (mil ? SPRITE.milne : SPRITE.tardi)[0], al = k.globalAlpha, fill = clamp(c.fill, 0, 1), g = clamp(c.gutGreen || 0, 0, 1);
  const wsc = c.isPlayer ? 1 : 1 - .2 * (1 - fill), slosh = c.dead ? 0 : Math.sin(c.t * 1.7 + c.seed * 5) * .045 + Math.sin(c.t * .63 + c.seed) * .03;
  drawSkinned(k, sp, sp.shell, n, R, TARDI.hOff, TARDI.gap, 16, null, wsc);
  if (fill > .02) { if (g < .98) { k.globalAlpha = al * fill * (1 - g); drawSkinned(k, sp, sp.cont, n, R, TARDI.hOff, TARDI.gap, 16, null, wsc, slosh); } if (g > .02) { k.globalAlpha = al * fill * g; drawSkinned(k, sp, sp.green, n, R, TARDI.hOff, TARDI.gap, 16, null, wsc, slosh); } k.globalAlpha = al; }
  if (!c.dead) {   // 咽頭球の脈動(吸っている間は速く)
    const [x, y] = at(0, 0, -.38), pu = 1 + (c.sucking ? .12 * Math.sin(c.t * 24) : .05 * Math.sin(c.t * 5 + c.seed * 9));
    k.save(); k.translate(x, y); k.rotate(dirA); k.scale(pu, pu); k.beginPath(); k.ellipse(0, 0, .24 * R, .19 * R, 0, 0, TAU);
    k.fillStyle = 'rgba(250,246,236,.07)'; k.fill(); k.lineWidth = lw * .9; k.strokeStyle = 'rgba(60,52,44,.22)'; k.stroke(); k.restore();
  }
  if (b.mouth === 'pump') { const [x, y] = at(0, 0, .18), pu = 1 + (c.sucking ? Math.sin(c.t * 22) * .15 : 0); putPart(k, PART.organ, x, y, dirA, .15 * R * pu, true); }
  for (let e = 0; e < (b.eye || 0); e++) { const s = e ? -1 : 1, [x, y] = at(0, s * .27, -.12), z = .17 * R; k.save(); k.translate(x, y); k.rotate(dirA + s * .4); k.drawImage(PART.eye, -z / 2, -z / 2, z, z); k.restore(); }
  for (let e = 0; e < (b.poison || 0); e++) { const s = e ? -1 : 1, [x, y] = at(3, s * .5, .05); putPart(k, PART.sac, x, y, dirA, .2 * R, true); }
  for (let e = 0; e < (b.electric || 0); e++) { const p = P[(2 + e) * 2], [x, y] = at(2 + e, 0, .05); putPart(k, PART.organ, x, y, Math.atan2(p.ty, p.tx), .22 * R, true); organGlow(k, x, y, .3 * R, c.t, e); }
}
function drawNema(c, k, px) {
  const R = c.R, sp = SPRITE.nema[c.var], al = k.globalAlpha, wave = t => Math.sin(c.t * 7 - t * .75) * .2 * R * Math.min(1, Math.max(0, t) / 3);
  const f = clamp(c.fill, 0, 1), wsc = 1 - .38 * (1 - f), slosh = c.dead ? 0 : Math.sin(c.t * 2.1 + c.seed * 5) * .06;
  drawSkinned(k, sp, sp.shell, c.nodes, R, 2.2, .42, 22, wave, wsc);
  if (c.fill > .02) { k.globalAlpha = al * f; drawSkinned(k, sp, sp.cont, c.nodes, R, 2.2, .42, 22, wave, wsc, slosh); k.globalAlpha = al; }
}

/* ---------- 剛体の生き物: 焼いた体の下で動く部分だけを描く ---------- */
function dPara(c, k, lw) { hairs(k, 1.33, .64, 44, .16, c.t * 14, lw); }
function dDidi(c, k, lw) {
  k.beginPath();
  for (const gx of [.5, -.38]) for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const x = gx + (i - 3) * .045, y = s * Math.sqrt(Math.max(0, 1 - (x / .98) ** 2)) * .8, a = s * (1.9 + Math.sin(c.t * 18 + i * .8 + gx) * .5); k.moveTo(x, y); k.lineTo(x + Math.cos(a) * .32, y + Math.sin(a) * .32); }
  soft(k, lw * .8, .5);
}
function dGastro(c, k, lw) { hairs(k, 1.05, .12, 6, .24, c.t * 15, lw, -.9, .9); }
function dRoti(c, k, lw) {
  if (c.dead) return;
  { const ch = .5 + .5 * Math.sin(c.t * 8 + c.seed * 5); k.beginPath(); for (const s of [1, -1]) { k.moveTo(.33, s * (.02 + .07 * ch)); k.quadraticCurveTo(.44, s * (.04 + .05 * ch), .5, s * .01); } soft(k, lw * .8, .4); }   // 咀嚼器があごを動かす
  for (const s of [1, -1]) { const g = k.createRadialGradient(.9, s * .3, .05, .9, s * .3, .85); g.addColorStop(0, 'rgba(60,56,52,.2)'); g.addColorStop(1, 'rgba(60,56,52,0)'); k.fillStyle = g; k.beginPath(); k.moveTo(.9, s * .3); k.arc(.9, s * .3, .85, s * .55 - .95, s * .55 + .95); k.closePath(); k.fill(); }
  k.beginPath();
  for (const s of [1, -1]) for (let i = 0; i < 12; i++) { const a = s * .55 + (i - 5.5) * .16 + Math.sin(c.t * 19 + i * .7 + s) * .2, len = .68 + .14 * Math.sin(i * 1.9); k.moveTo(.9, s * .3); k.quadraticCurveTo(.9 + Math.cos(a) * len * .5, s * .3 + Math.sin(a) * len * .5, .9 + Math.cos(a + s * .3) * len, s * .3 + Math.sin(a + s * .3) * len); }
  soft(k, lw * .7, .48);
}
function dStentor(c, k, lw) {
  k.beginPath();
  for (let i = 0; i < 24; i++) { const y = -.9 + i * (1.8 / 23), x = .86 + .2 * (1 - (y / .9) ** 2), a = y * .7 + Math.sin(c.t * 16 + i * .8) * .6; k.moveTo(x, y); k.lineTo(x + Math.cos(a) * .32, y + Math.sin(a) * .32); }
  soft(k, lw * .8, .5, '30,52,60');
}
function dCope(c, k, lw) {
  const fl = Math.sin(c.t * 2.2) * .12 - (c.dashT > 0 ? .9 : 0);
  for (const s of [1, -1]) {
    // 長い第1触角: 先細りの透けた肢に、外側へ細い毛
    const pts = []; for (let i = 0; i <= 8; i++) { const u = i / 8, x = lerp(.9, .25 + fl, u) + Math.sin(u * Math.PI) * .12, y = s * (.3 + (1.55 - .3) * (1 - (1 - u) ** 1.6)); pts.push(x, y); }
    limb(k, pts, .085, .02, lw);
    for (let i = 2; i <= 8; i += 1) setae(k, pts[i * 2], pts[i * 2 + 1], s > 0 ? .5 : -.5, 2, .16 + i * .012, .5, lw, .2);
  }
}
function dDaph(c, k, lw) {
  const row = Math.sin(c.t * 5) * .35;
  for (const s of [1, -1]) {
    // 第2触角: 太い柄から2本の枝が分かれ、枝先に羽のような長い毛
    const ex = .78, ey = s * 1.02;
    limb(k, [.58, s * .38, .66, s * .66, ex, ey], .17, .11, lw);
    for (const br of [-1, 1]) {
      const a = s * (1.57 + br * .55 - row * br * .2) - row * s * .5, pts = [];
      for (let i = 0; i <= 3; i++) { const d = .62 * i / 3; pts.push(ex + Math.cos(a) * d, ey + Math.sin(a) * d); }
      limb(k, pts, .075, .045, lw);
      const tx = pts[6], ty = pts[7];
      setae(k, tx, ty, a, 5, .42, .9, lw, .24);
      for (let i = 1; i <= 2; i++) setae(k, pts[i * 2], pts[i * 2 + 1], a + s * br * .9, 2, .2, .4, lw, .16);
    }
  }
}
function dAmoeba(c, k, lw) {
  const sp = SPRITE.amoeba[c.var], t = c.t;
  k.beginPath();
  for (let i = 0; i <= 44; i++) { const th = i / 44 * TAU, r = amoebaR(c, th); i ? k.lineTo(Math.cos(th) * r, Math.sin(th) * r) : k.moveTo(Math.cos(th) * r, Math.sin(th) * r); }
  k.closePath(); k.fillStyle = 'rgba(124,118,106,.2)'; k.fill();
  k.save(); k.clip(); const al = k.globalAlpha; k.globalAlpha = al * clamp(c.fill, 0, 1); k.save(); k.rotate(c.seed + Math.sin(t * .3) * .3); k.scale(.9, .9); put(k, sp, sp.cont); k.restore(); k.globalAlpha = al;
  k.lineWidth = .16; k.strokeStyle = 'rgba(255,255,255,.3)'; k.stroke(); k.restore();
  soft(k, lw * 1.5, .36);
}
const LIVE = { para: dPara, rotiS: dRoti, roti: dRoti, didi: dDidi, gastro: dGastro, stentor: dStentor, cope: dCope, daph: dDaph };

function drawCreature(c, px, k = ctx, force) {
  const sr = force ? 42 : c.R * G.cam.zoom; if (sr < 1.2) return;
  if (c.var === undefined) { c.var = c.showParts ? 0 : (c.seed * 7 | 0) % 2; c.flip = c.showParts ? 1 : (c.seed * 13 | 0) % 2 ? 1 : -1; }
  k.globalAlpha = c.fade === undefined ? 1 : clamp(c.fade, 0, 1);
  px *= clamp(sr / 42, .9, 1.9);
  if (c.sp.chain === 'tardi') drawTardi(c, k, px, k === ctx && !force);
  else if (c.sp.chain === 'nema') drawNema(c, k, px);
  else {
    const sc = c.R * c.sp.sc, lw = px / sc;
    k.save(); k.translate(c.x, c.y);
    const parts = c.showParts && c.build;
    if (c.id === 'amoeba') {
      const ds = c.isPlayer ? 1 : 1 - .3 * (1 - clamp(c.fill, 0, 1)); k.scale(sc * ds, sc * ds);
      if (parts) { k.save(); k.rotate(c.a); drawBodyParts(c, k, lw, 'under'); k.restore(); }
      dAmoeba(c, k, lw);
      if (parts) { k.save(); k.rotate(c.a); drawBodyParts(c, k, lw, 'over'); k.restore(); }
    } else {
      // らせん泳ぎでは体が長軸のまわりに回るので、横幅がわずかに伸び縮みして見える
      const roll = c.sp.swim === 'spiral' && !c.dead ? .86 + .14 * Math.cos(c.t * 6.5 + c.seed * 9 - .8) : 1;
      // 吸われて中身が減るほど、体がしぼむ(幅が先に縮む)。見た目だけで、当たり判定はそのまま
      const ef = c.isPlayer ? 1 : clamp(c.fill, 0, 1), dl = 1 - .1 * (1 - ef), dw = 1 - .36 * (1 - ef) ** .8;
      k.rotate(c.a + (c.wig || 0)); k.scale(sc * dl, sc * c.flip * roll * dw);
      const sp = SPRITE[c.id === 'rotiS' ? 'roti' : c.id][c.var], al = k.globalAlpha;
      if (sr > 6) LIVE[c.id](c, k, lw);
      if (parts) drawBodyParts(c, k, lw, 'under');
      put(k, sp, sp.shell);
      if (ef < .8) wrinkles(k, c, sp, 1 - ef, lw);
      if (c.fill > .02) {   // 中身は殻の中でゆっくり揺れる(原形質流動)
        const dx = c.dead ? 0 : Math.sin(c.t * 1.3 + c.seed * 7) * .028, dy = c.dead ? 0 : Math.cos(c.t * 1.05 + c.seed * 3) * .02;
        k.globalAlpha = al * clamp(c.fill, 0, 1); k.translate(dx, dy); put(k, sp, sp.cont); k.translate(-dx, -dy); k.globalAlpha = al;
      }
      if (parts) drawBodyParts(c, k, lw, 'over');
    }
    k.restore();
  }
  k.globalAlpha = 1;
}

/* ---------- 水に浮いた粒: 速く流れるものは流れの向きに伸ばす(露光中のぶれ) ---------- */
const DOF_K = [1.35, 1.2, 1.05, .9, .75];   // 対物レンズごとの被写界深度の浅さ(×100 が最も浅い)
function drawMotes(px) {
  const k = ctx, z = G.cam.zoom;
  for (const m of G.motes) {
    const sp = hyp(m.vx, m.vy) * z, st = Math.min(4.5, sp / 150), r = m.r;
    k.save(); k.translate(m.x, m.y); k.globalAlpha = m.al / (1 + st * .35);
    if (st > .25) { k.rotate(Math.atan2(m.vy, m.vx)); k.scale(1 + st, 1); if (m.kind === 1) k.rotate(m.rot - Math.atan2(m.vy, m.vx)); } else if (m.kind === 1) k.rotate(m.rot);
    // 焦点面から離れた粒ほど大きくにじむ(倍率が高いほど被写界深度が浅い)
    const dz = Math.abs(m.z || 0) * DOF_K[G.stage], soft = clamp((dz - .28) / .5, 0, 1);
    if (m.kind === 0) { if (soft < 1) k.drawImage(PROP.speck, -r * 2.6, -r * 2.6, r * 5.2, r * 5.2); if (soft > 0) { const q = r * (2.6 + 3 * soft); k.globalAlpha *= soft * .55; k.drawImage(SPR.dot, -q, -q, q * 2, q * 2); } }
    else if (m.kind === 1 && soft > .55) { const q = r * (1 + soft); k.globalAlpha *= .6; k.drawImage(SPR.rod, -q * 1.6, -q, q * 3.2, q * 2); }
    else if (m.kind === 2) k.drawImage(SPR.dot, -r * 2.4, -r * 2.4, r * 4.8, r * 4.8);
    else { k.beginPath(); k.moveTo(-r, 0); k.lineTo(r, 0); k.lineCap = 'round'; k.lineWidth = Math.max(px * 2.4, r * .7); k.strokeStyle = 'rgba(56,56,60,.16)'; k.stroke(); k.lineWidth = Math.max(px, r * .3); k.strokeStyle = 'rgba(50,50,54,.6)'; k.stroke(); k.lineCap = 'butt'; }
    k.restore();
  }
  k.globalAlpha = 1;
}

/* ---------- 緑藻・内容物・パーツ・効果 ---------- */
function drawPlant(p) {
  const k = ctx; let i = 0;
  for (const c of p.cells) { i++; if (c.gone) continue; const d = c.r * 2.5; k.drawImage(PROP.alga[i % 3], p.x + c.x - d / 2, p.y + c.y - d / 2, d, d); }
}
function drawChunk(m) { if (m.egg) return drawEgg(m); const c = m.col.match(/\d+/g).map(Number); drop(ctx, m.x, m.y, m.r * 1.15, c, 1.15); }
/* ワムシの卵: すけた殻の中で子が育つ。かえる前はぴくぴく動く */
function drawEgg(m) {
  const k = ctx, e = m.egg, pr = clamp((G.t - e.born) / e.dur, 0, 1), r = m.r, tw = pr > .8 ? Math.sin(G.t * 9 + m.a) * .06 * (pr - .8) / .2 : 0;
  k.save(); k.translate(m.x, m.y); k.rotate(m.a + tw);
  k.beginPath(); k.ellipse(0, 0, r * 1.3, r * .92, 0, 0, TAU);
  const g = k.createRadialGradient(-r * .35, -r * .3, r * .1, 0, 0, r * 1.35); g.addColorStop(0, 'rgba(240,236,220,.78)'); g.addColorStop(1, 'rgba(198,188,156,.5)');
  k.fillStyle = g; k.fill(); soft(k, Math.max(r * .07, .6), .55, '110,100,74');
  const er = r * (.32 + .5 * pr);
  k.beginPath(); k.ellipse(r * .08, 0, er * 1.18, er * .82, 0, 0, TAU); k.fillStyle = `rgba(150,124,86,${.22 + .38 * pr})`; k.fill();
  if (pr > .45) { k.beginPath(); k.arc(r * .08 + er * .8, -er * .2, er * .14, 0, TAU); k.arc(r * .08 + er * .8, er * .2, er * .14, 0, TAU); k.fillStyle = `rgba(90,60,40,${(pr - .45) * 1.2})`; k.fill(); }   // 目の点
  k.beginPath(); k.ellipse(-r * .5, -r * .38, r * .32, r * .14, -.5, 0, TAU); k.fillStyle = 'rgba(255,255,255,.4)'; k.fill();
  k.restore();
}
function drawOrb(o, px) {
  const k = ctx, r = o.r, pu = 1 + .12 * Math.sin(G.t * 5 + o.x);
  const g = k.createRadialGradient(o.x, o.y, r * .6, o.x, o.y, r * 2.6 * pu); g.addColorStop(0, 'rgba(250,252,255,.5)'); g.addColorStop(1, 'rgba(250,252,255,0)'); k.fillStyle = g; circ(k, o.x, o.y, r * 2.6 * pu); k.fill();
  k.save(); k.translate(o.x, o.y); k.rotate(G.t * .5 + o.x);
  const hex = s => { k.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, rr = r * s * (i % 2 ? .82 : 1); i ? k.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : k.moveTo(rr, 0); } k.closePath(); };
  for (const [dx, col] of [[px * 1.6, 'rgba(230,70,170,.55)'], [-px * 1.6, 'rgba(50,200,170,.55)']]) { k.save(); k.translate(dx, dx * .6); hex(1); k.lineWidth = px * 2; k.strokeStyle = col; k.stroke(); k.restore(); }
  hex(1); const cg = k.createLinearGradient(-r, -r, r, r); cg.addColorStop(0, 'rgba(250,250,252,.85)'); cg.addColorStop(.5, 'rgba(190,220,236,.6)'); cg.addColorStop(1, 'rgba(250,236,200,.8)'); k.fillStyle = cg; k.fill(); soft(k, px * 1.2, .75);
  hex(.5); soft(k, px, .4);
  k.restore();
  const label = partName(o.part); k.font = `700 ${12 * px}px ${UIFONT}`; k.textAlign = 'center'; k.lineWidth = px * 3; k.strokeStyle = 'rgba(236,236,240,.85)'; k.strokeText(label, o.x, o.y + r * 2.3 + 12 * px); k.fillStyle = '#1a2024'; k.fillText(label, o.x, o.y + r * 2.3 + 12 * px);
}
function drawCloud(cl) {
  const k = ctx, u = cl.t / cl.life, r = cl.r * (.35 + .65 * Math.min(1, u * 3)), al = (1 - u) * .5;
  const g = k.createRadialGradient(cl.x, cl.y, 0, cl.x, cl.y, r);
  g.addColorStop(0, `rgba(128,60,160,${al})`); g.addColorStop(.7, `rgba(140,80,170,${al * .6})`); g.addColorStop(1, 'rgba(140,80,170,0)');
  k.fillStyle = g; circ(k, cl.x, cl.y, r); k.fill();
}
function drawFx(f, px) {
  if (f.t < 0) return;
  const k = ctx, u = f.t / f.life;
  if (f.k === 'ring') { circ(k, f.x, f.y, lerp(f.r0, f.r1, u)); k.lineWidth = px * (f.w || 1.4) * 2.4; k.strokeStyle = `rgba(${f.col || '40,40,46'},${(1 - u) * .2})`; k.stroke(); k.lineWidth = px * (f.w || 1.4); k.strokeStyle = `rgba(${f.col || '40,40,46'},${(1 - u) * .5})`; k.stroke(); }
  else if (f.k === 'glob') { const e = f.sx ? u : u * u, x = lerp(f.sx ? f.sx() : f.x, f.tx(), e), y = lerp(f.sy ? f.sy() : f.y, f.ty(), e); drop(k, x, y, f.r * (1.25 - u * .4), f.col.match(/\d+/g).map(Number), 1.2); }
  else if (f.k === 'drop') { drop(k, f.x + f.vx * f.t, f.y + f.vy * f.t, f.r * (1.2 - u), f.col.match(/\d+/g).map(Number), 1.1); }
  else if (f.k === 'arc') {
    k.beginPath();
    for (let i = 0; i < 7; i++) { const a = f.a0 + i * .9; k.moveTo(f.x, f.y); for (let s = 1; s <= 5; s++) k.lineTo(f.x + Math.cos(a + (Math.random() - .5) * .5) * f.r * s / 5, f.y + Math.sin(a + (Math.random() - .5) * .5) * f.r * s / 5); }
    k.lineWidth = px * 5; k.strokeStyle = `rgba(150,225,255,${(1 - u) * .3})`; k.stroke(); k.lineWidth = px * 1.8; k.strokeStyle = `rgba(150,225,255,${1 - u})`; k.stroke(); k.lineWidth = px * .7; k.strokeStyle = `rgba(250,255,255,${1 - u})`; k.stroke();
  } else if (f.k === 'text') {
    k.font = /^[+\-\d]/.test(f.s) ? `500 ${13 * px}px "DM Mono",monospace` : `700 ${13 * px}px ${UIFONT}`; k.textAlign = 'center'; k.lineWidth = px * 3; k.strokeStyle = `rgba(236,236,240,${(1 - u) * .8})`; k.strokeText(f.s, f.x, f.y - u * 26 * px); k.fillStyle = `rgba(26,32,36,${1 - u})`; k.fillText(f.s, f.x, f.y - u * 26 * px);
  } else if (f.k === 'heart') {
    const s = f.r * (.6 + u * .8), x = f.x + Math.sin(u * 5 + f.r) * s, y = f.y - u * f.r * 5;
    k.beginPath(); k.moveTo(x, y + s * .5); k.bezierCurveTo(x - s, y - s * .2, x - s * .45, y - s, x, y - s * .35); k.bezierCurveTo(x + s * .45, y - s, x + s, y - s * .2, x, y + s * .5);
    k.fillStyle = `rgba(196,70,96,${(1 - u) * .6})`; k.fill();
  }
}
