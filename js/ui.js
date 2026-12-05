'use strict';
/* ---------- 画面への描き出し ---------- */
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
function render() {
  const { W, H, dpr, cam } = G, p = G.player, z = cam.zoom, px = 1 / z;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBackground();
  const sh = REDUCED ? 0 : cam.shake, sx = (Math.random() - .5) * sh, sy = (Math.random() - .5) * sh;
  { const fz = z * .78, fx = cam.x * .78 + 4100, fy = cam.y * .78 - 2700; ctx.setTransform(dpr * fz, 0, 0, dpr * fz, dpr * (W / 2 - fx * fz), dpr * (H / 2 - fy * fz)); if (!G.lite) { ctx.globalAlpha = .7; drawFarMoss(G.stage, fx, fy, fz); ctx.globalAlpha = 1; } }
  ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cam.x * z + sx), dpr * (H / 2 - cam.y * z + sy));
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  if (G.grow && G.grow.mix < 1) {
    ctx.globalAlpha = 1 - G.grow.mix; drawDecor(G.grow.old, px);
    if (G.grow.mix > 0) { ctx.globalAlpha = G.grow.mix; drawDecor(G.stage, px); }
    ctx.globalAlpha = 1;
  } else drawDecor(G.stage, px);
  const vr = viewRadius(), seen = o => Math.abs(o.x - cam.x) < W / 2 / z + (o.R || o.r) * 3.2 && Math.abs(o.y - cam.y) < H / 2 / z + (o.R || o.r) * 3.2;
  if (G.motes) drawMotes(px);
  for (const cl of G.clouds) drawCloud(cl);
  for (const q of G.plants) if (seen(q)) drawPlant(q, px);
  for (const m of G.chunks) if (seen(m)) drawChunk(m, px);
  const list = G.creatures.filter(c => c !== p && seen(c)).sort((a, b) => (a.dead ? 1 : 0) !== (b.dead ? 1 : 0) ? (b.dead ? 1 : 0) - (a.dead ? 1 : 0) : b.R - a.R);
  for (const c of list) drawCreature(c, px);
  if (!p.dead) p.fade = p.engulf ? .5 + .12 * Math.sin(G.t * 7) : p.inv > 0 && G.mode === 'play' ? .6 + .4 * Math.sin(G.t * 22) : undefined;
  if (!p.dead || p.fade > 0) drawCreature(p, px);
  for (const o of G.orbs) drawOrb(o, px);
  for (const f of G.fx) drawFx(f, px);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBokeh(G.fore);
  drawLens();
  post();
  drawMarks(seen);
}
/* 画面外の案内(追ってくる相手、パーツ)は、レンズの仕上げをかけない別の層にくっきり描く */
function drawMarks(seen) {
  const { W, H, cam } = G, p = G.player, k = mctx, d = G.mdpr || 1;
  k.setTransform(d, 0, 0, d, 0, 0); k.clearRect(0, 0, W, H);
  if (G.mode !== 'play' || !p || p.dead) return;
  const edge = (x, y, m) => { const a = Math.atan2(y - cam.y, x - cam.x), c = Math.cos(a), s = Math.sin(a), t = Math.min((W / 2 - m) / Math.abs(c || 1e-6), (H / 2 - m) / Math.abs(s || 1e-6)); return { a, x: W / 2 + c * t, y: H / 2 + s * t }; };
  const halo = () => { k.lineWidth = 4; k.strokeStyle = 'rgba(236,240,240,.7)'; k.stroke(); };
  for (const c of G.creatures) if (c.state === 'chase' && c.target === p && !c.dead && !seen(c)) {
    const e = edge(c.x, c.y, 24); k.save(); k.translate(e.x, e.y); k.rotate(e.a);
    k.beginPath(); k.moveTo(14, 0); k.lineTo(-7, -10); k.lineTo(-3, 0); k.lineTo(-7, 10); k.closePath(); halo(); k.fillStyle = 'rgba(150,40,30,.9)'; k.fill(); k.restore();
  }
  for (const o of G.orbs) if (!seen(o)) {
    const e = edge(o.x, o.y, 34), pu = 1 + .12 * Math.sin(G.t * 6);
    k.save(); k.translate(e.x, e.y);
    k.beginPath(); k.arc(0, 0, 16 * pu, 0, TAU); halo(); k.lineWidth = 1.6; k.strokeStyle = 'rgba(30,110,140,.9)'; k.stroke();
    k.beginPath(); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + G.t * .5, rr = i % 2 ? 7 : 9; i ? k.lineTo(Math.cos(q) * rr, Math.sin(q) * rr) : k.moveTo(Math.cos(q) * rr, Math.sin(q) * rr); } k.closePath();
    k.fillStyle = 'rgba(240,248,252,.95)'; k.fill(); k.lineWidth = 1.4; k.strokeStyle = 'rgba(30,90,110,.95)'; k.stroke();
    k.rotate(e.a); k.beginPath(); k.moveTo(25, 0); k.lineTo(18, -6); k.lineTo(18, 6); k.closePath(); k.fillStyle = 'rgba(30,110,140,.95)'; k.fill();
    k.restore();
  }
}

/* ---------- 仕上げ: レンズと撮像素子のくせをシェーダーで足す ----------
   色収差、周辺ほど甘くなるピント、明部のにじみ、周辺減光、粒状感。WebGLが使えなければそのまま写す。 */
const POST = { gl: null, c2: null };
const POST_FS = `precision highp float;
uniform sampler2D T; uniform vec2 R; uniform float t; uniform float px; varying vec2 v;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec3 tap(vec2 u, vec2 d, float ca){ return vec3(texture2D(T,u+d*ca).r, texture2D(T,u).g, texture2D(T,u-d*ca).b); }
void main(){
  vec2 d=v-.5; vec2 c=d; c.x*=R.x/R.y; float r2=dot(c,c);
  float ca=.0012+.0075*r2;
  vec2 b=vec2(px/R.x,px/R.y)*(.75+3.4*r2);
  vec3 c0=tap(v,d,ca);
  vec3 s=tap(v+b*vec2(1.,1.),d,ca)+tap(v+b*vec2(-1.,1.),d,ca)+tap(v+b*vec2(1.,-1.),d,ca)+tap(v+b*vec2(-1.,-1.),d,ca);
  vec3 col=mix(c0,s*.25,.62);
  vec2 w=b*5.5;
  vec3 g=(texture2D(T,v+w*vec2(1.,.3)).rgb+texture2D(T,v+w*vec2(-.3,1.)).rgb+texture2D(T,v+w*vec2(-1.,-.3)).rgb+texture2D(T,v+w*vec2(.3,-1.)).rgb)*.25;
  col=mix(col,max(col,g),.2);
  col=(col-.5)*1.07+.5; col*=vec3(1.005,.995,1.012);
  col*=1.-.4*smoothstep(.18,1.0,r2*1.15);
  float n1=h(gl_FragCoord.xy+fract(t)*91.7)-.5, n2=h(floor(gl_FragCoord.xy*.5)+fract(t*1.3)*37.1)-.5;
  col+=n1*.04+n2*.022+vec3(n2,-n2,n1)*.008;
  gl_FragColor=vec4(col,1.);
}`;
function initPost() {
  try {
    const gl = cv.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl');
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 v; void main(){ v=p*.5+.5; gl_Position=vec4(p,0.,1.); }')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, POST_FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link'); gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    POST.w = POST.h = 0; POST.gl = gl; POST.u = { R: gl.getUniformLocation(pr, 'R'), t: gl.getUniformLocation(pr, 't'), px: gl.getUniformLocation(pr, 'px') };
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); POST.gl = null; });
    cv.addEventListener('webglcontextrestored', () => initPost());
  } catch (e) { POST.gl = null; if (!POST.c2) { try { POST.c2 = cv.getContext('2d'); } catch (e2) { /* 表示できない */ } } }
}
function post() {
  const gl = POST.gl;
  if (gl) {
    gl.viewport(0, 0, cv.width, cv.height);
    if (POST.w !== scene.width || POST.h !== scene.height) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, scene); POST.w = scene.width; POST.h = scene.height; }
    else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGB, gl.UNSIGNED_BYTE, scene);
    gl.uniform2f(POST.u.R, cv.width, cv.height); gl.uniform1f(POST.u.t, (G.t * .37) % 1); gl.uniform1f(POST.u.px, G.dpr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  } else if (POST.c2) { POST.c2.setTransform(1, 0, 0, 1, 0, 0); POST.c2.drawImage(scene, 0, 0); }
}

/* ---------- HUD ---------- */
const UI = { last: {} };
function setText(id, v) { if (UI.last[id] !== v) { UI.last[id] = v; $(id).textContent = v; } }
function setHTML(id, v) { if (UI.last[id] !== v) { UI.last[id] = v; $(id).innerHTML = v; } }
function initHud() {
  const tr = document.querySelector('#gauge .track'); for (let i = 1; i < STAGES.length; i++) { const t = document.createElement('div'); t.className = 'tick'; t.style.left = (i / STAGES.length * 100) + '%'; tr.appendChild(t); }
}
function hud() {
  const p = G.player; if (!p || G.mode === 'title') return;
  if (UI.hpN !== p.maxHp) { UI.hpN = p.maxHp; $('hp').innerHTML = '<i></i>'.repeat(p.maxHp); UI.last.hp = -1; }
  setText('pname', spName(G.species));
  const hp = Math.max(0, Math.ceil(p.hp - .001));
  if (UI.last.hp !== hp) { UI.last.hp = hp; [...$('hp').children].forEach((e, i) => e.classList.toggle('off', i >= hp)); }
  const prog = Math.min(1, (G.stage + Math.min(1, G.pts / STAGES[G.stage].need)) / STAGES.length);
  $('gfill').style.width = (prog * 100).toFixed(1) + '%';
  setText('stagev', `${G.stage + 1}/${STAGES.length}`);
  setText('dnav', `${dnaFree()} / ${dnaTotal()}`);
  const tot = G.plantPts + G.meatPts; $('dietv').style.width = (tot ? G.plantPts / tot * 100 : (G.startDiet === 'herb' ? 100 : 0)).toFixed(0) + '%';
  setText('lensv', STAGES[G.stage].lens);
  const s = Math.floor(G.playT); setText('clock', String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'));
  setText('gen', tt('hud.gen', { n: G.gen }));
  let um = 5; for (const u of [5, 10, 20, 50, 100, 200, 500, 1000]) if (u / UM_PER_UNIT * G.cam.zoom <= 120) um = u;
  $('scalebar').style.width = (um / UM_PER_UNIT * G.cam.zoom).toFixed(0) + 'px'; setText('scalev', um + ' µm');
  const ready = !G.mate && (G.newPart || dnaFree() >= 15);
  $('bCall').classList.toggle('glow', ready);
  if (ready && G.mode === 'play' && !G.grow) hintOnce('dna', '', tt('toast.dna.d'));
  $('bCall').disabled = G.callCd > 0 || p.dead || !!G.grow;
  $('bDash').hidden = !p.build.jet; $('bDash').disabled = p.dashCd > 0;
  const c = G.hover, tip = $('tip');
  if (c) {
    const cl = classOf(c), meat = eatsMeat(p.build), herb = c.sp.diet === 'herb', parts = Object.keys(c.has).map(partName).join(tt('tip.sep')) || tt('tip.none');
    const hint = c.sp.lurk && c.R / p.R > 1.25 ? 'tip.lurk' : cl === 3 ? (herb ? 'tip.huge.herb' : 'tip.huge.carn') : cl === 2 ? (herb ? 'tip.big.herb' : 'tip.big.carn') : meat ? (cl === 0 ? 'tip.small.meat' : 'tip.mid.meat') : (herb ? 'tip.harmless' : 'tip.rival');
    setHTML('tip', `<b>${esc(spName(c.sp.id))}</b> ${esc(tt('tip.kind', { cls: className(cl), diet: dietName(c.sp.diet) }))}<br>${esc(tt('tip.parts', { list: parts }))}<br>${esc(tt(hint))}`);
  }
  tip.classList.toggle('on', !!c);
}
function hintOnce(key, title, sub) { G.hints = G.hints || {}; if (G.hints[key]) return; G.hints[key] = 1; toast(title, sub); }
let toastTimer = 0;
function toast(title, sub) {
  const t = $('toast'); t.innerHTML = `${title}<small>${sub || ''}</small>`; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3400);
}
function show(id, on) { $(id).classList.toggle('on', on); }

/* ---------- 世代交代エディタ ---------- */
const ED = { build: null, c: null };
function openEditor() {
  G.mode = 'editor'; G.keys = {};
  ED.build = Object.assign({}, G.build);
  ED.c = mkCreature(G.species, 0, 0, { R: 60, exact: true, build: ED.build, a: 0 }); ED.c.showParts = true;
  renderParts(); show('editor', true);
}
function renderParts() {
  const b = ED.build, left = dnaTotal() - partCost(b), sp = speedPts(b, G.species), el = $('partlist');
  let h = '';
  for (const g of GROUPS) {
    h += `<div class="grp"><h3>${esc(tt(GROUP_KEY[g], { max: SPEED_CAP }))}</h3>`;
    for (const id in PARTS) {
      const P = PARTS[id]; if (P.g !== g) continue;
      const ok = !!G.unlocked[id], n = g === 'mouth' ? (b.mouth === id ? 1 : 0) : (b[id] || 0);
      let ctl;
      const nm = esc(partName(id));
      if (!ok) ctl = `<span class="cap">${esc(tt('ed.locked'))}</span>`;
      else if (g === 'mouth') ctl = `<button class="step ${n ? 'sel' : ''}" type="button" data-set="${id}" aria-label="${esc(tt('ed.choose', { name: partName(id) }))}" aria-pressed="${!!n}">${n ? '●' : '○'}</button>`;
      else {
        const sv = id === 'jet' ? 2 : 1, capped = g === 'move' && sp + sv > SPEED_CAP;
        ctl = `<span class="steps"><button class="step" type="button" data-dec="${id}" aria-label="${esc(tt('ed.dec', { name: partName(id) }))}" ${n ? '' : 'disabled'}>−</button><span class="num">${n}</span><button class="step" type="button" data-inc="${id}" aria-label="${esc(tt('ed.inc', { name: partName(id) }))}" ${n >= P.max || left < P.cost || capped ? 'disabled' : ''}>+</button></span>`;
      }
      h += `<div class="part ${ok ? '' : 'locked'}"><span class="nm">${nm}</span><span class="num cap">${esc(tt('ed.cost', { n: P.cost }))}</span>${ctl}<span class="ds">${esc(partDesc(id))}</span></div>`;
    }
    h += '</div>';
  }
  el.innerHTML = h;
  const dl = $('dnaLeft'); dl.textContent = left; dl.classList.toggle('over', left < 0);
  $('spdv').textContent = tt('ed.speed', { n: sp, max: SPEED_CAP });
  $('bDone').disabled = left < 0;
  $('bDone').textContent = tt(left < 0 ? 'ed.short' : 'ed.done');
}
$('partlist').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const b = ED.build;
  if (t.dataset.set) b.mouth = t.dataset.set;
  if (t.dataset.inc) b[t.dataset.inc] = (b[t.dataset.inc] || 0) + 1;
  if (t.dataset.dec) b[t.dataset.dec] = Math.max(0, (b[t.dataset.dec] || 0) - 1);
  const key = t.dataset.set ? `[data-set="${t.dataset.set}"]` : t.dataset.inc ? `[data-inc="${t.dataset.inc}"]` : `[data-dec="${t.dataset.dec}"]`;
  renderParts();
  const again = $('partlist').querySelector(key); if (again && !again.disabled) again.focus();
});
$('bDone').addEventListener('click', () => { if (dnaTotal() - partCost(ED.build) < 0) return; hatch(ED.build); show('editor', false); G.mode = 'play'; toast(tt('hud.gen', { n: G.gen }), tt('toast.hatch.d')); });
function drawPreview(dt) {
  const pc = $('preview'), d = Math.min(devicePixelRatio || 1, 2), w = Math.round(pc.clientWidth * d), h = Math.round(pc.clientHeight * d);
  if (!w || !h) return;
  if (pc.width !== w || pc.height !== h) { pc.width = w; pc.height = h; }
  const k = pc.getContext('2d'), c = ED.c; c.build = ED.build;
  k.setTransform(1, 0, 0, 1, 0, 0); k.fillStyle = '#aab2ba'; k.fillRect(0, 0, w, h);
  c.t += dt; c.walk += dt * 1.6; c.a = Math.sin(c.t * .9) * .3; c.sucking = false; c.jab = Math.max(0, Math.sin(c.t * 1.5)) ** 8;
  drawSpecimen(k, c, w, h, d);
}

/* ---------- タイトル・一時停止・結果 ---------- */
document.querySelectorAll('.choice').forEach(b => b.addEventListener('click', () => startGame(b.dataset.sp)));
/* 生き物を、キャンバスの中央に収まる大きさで描く(エディタの見本とタイトルのカード) */
function drawSpecimen(k, c, w, h, d) {
  const L = PLAYABLE[c.id].len, R = Math.min(w / (L * 1.45 + .9), h / 2.7); c.R = R;
  if (c.nodes) { c.x = -Math.cos(c.a) * R * .1; c.y = 0; updateChain(c); } else { c.x = c.id === 'roti' ? R * .25 : 0; c.y = 0; }
  k.setTransform(1, 0, 0, 1, w / 2, h / 2); k.lineJoin = 'round';
  drawCreature(c, d, k, true);
}
function drawMinis() {
  document.querySelectorAll('.choice canvas.mini').forEach(cv2 => {
    const id = cv2.closest('.choice').dataset.sp, d = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv2.clientWidth * d), h = Math.round(cv2.clientHeight * d);
    if (!w || !h) return; cv2.width = w; cv2.height = h;
    const k = cv2.getContext('2d'), c = mkCreature(id, 0, 0, { R: 10, exact: true, build: startBuild(id), a: 0 });
    c.showParts = true; c.t = 1.3; c.fill = 1; c.walk = .6;
    drawSpecimen(k, c, w, h, d);
  });
}
const START_KEY = { carn: ['toast.start.carn', 'toast.start.carn.d'], herb: ['toast.start.herb', 'toast.start.herb.d'], omni: ['toast.start.omni', 'toast.start.omni.d'] };
function startGame(species, keep) {
  SFX.init(); if (SFX.ac && SFX.ac.state === 'suspended') SFX.ac.resume().catch(() => {});
  newGame(species, keep); G.mode = 'play';
  document.body.classList.add('playing'); show('title', false); show('result', false); show('pause', false); show('editor', false);
  UI.last = {};
  if (!keep) { const [t1, t2] = START_KEY[PL().diet]; toast(tt(t1, { name: spName(G.species) }), tt(t2)); }
}
function togglePause() {
  if (G.mode === 'play') { G.mode = 'pause'; show('pause', true); $('bResume').focus(); }
  else if (G.mode === 'pause') { G.mode = 'play'; show('pause', false); G.keys = {}; }
  else if (G.mode === 'creature') { G.mode = 'crpause'; show('pause', true); $('bResume').focus(); }
  else if (G.mode === 'crpause') { G.mode = 'creature'; show('pause', false); G.keys = {}; }
}
function toTitle() {
  if (G.phase === 'creature') CR.exit();
  document.body.classList.remove('playing'); show('pause', false); show('result', false); show('editor', false); show('title', true);
  clearTimeout(toastTimer); $('toast').classList.remove('on');
  newGame(G.species || 'tardi'); G.mode = 'title';
}
$('bPause').addEventListener('click', togglePause);
$('bResume').addEventListener('click', togglePause);
$('bRestart').addEventListener('click', toTitle);
$('bAgain').addEventListener('click', toTitle);
$('bMute').addEventListener('click', toggleMute);
$('bCall').addEventListener('click', callMate);
$('bDash').addEventListener('click', tryDash);
/* クリーチャーステージ(試作) */
// 細胞ステージの終わりの形質を受け継ぐ。タイトルから入ったときは、選んだ生き物の最初の形
const crInfo = fromResult => {
  if (fromResult && G.res && G.build) return { species: G.res.species, diet: G.res.diet, build: Object.assign({}, G.build) };
  const sp = G.species;
  return { species: sp, diet: PLAYABLE[sp].diet, build: startBuild(sp) };
};
const crStart = info => { SFX.init(); if (SFX.ac && SFX.ac.state === 'suspended') SFX.ac.resume().catch(() => {}); CR.start(info); };
$('bCreature').addEventListener('click', () => crStart(crInfo(false)));
$('bLand').addEventListener('click', () => crStart(crInfo(true)));
$('bAb').addEventListener('click', () => CR.ability());
$('bJump').addEventListener('click', () => CR.dash());
$('bPose').addEventListener('click', () => CR.cyclePose());
$('bCrBack').addEventListener('click', toTitle);
$('bCrMute').addEventListener('click', toggleMute);
{ const crv = $('crv');
  crv.addEventListener('pointermove', ptrMove);
  crv.addEventListener('pointerdown', e => { ptrMove(e); G.ptr.down = true; G.ptr.touch = e.pointerType === 'touch'; });
  crv.addEventListener('pointerleave', () => { if (!G.ptr.touch) G.ptr.active = false; }); }
function finishGame() {
  G.mode = 'result'; releaseLatch();
  const tot = G.plantPts + G.meatPts || 1, pr = G.plantPts / tot;
  G.res = { pr, diet: pr > .7 ? 'herb' : pr < .3 ? 'carn' : 'omni', got: ['pump', 'spike', 'poison', 'electric', 'cilia', 'jet'].filter(k => G.unlocked[k]).length, sec: Math.floor(G.playT), um: Math.round(G.player.R * PL().len * UM_PER_UNIT / 10) * 10, species: G.species, cyst: PL().cyst, gen: G.gen, kills: G.kills, deaths: G.deaths };
  renderResult();
  show('result', true); SFX.play('grow'); $('bAgain').focus();
}

const GROUP_KEY = { mouth: 'grp.mouth', weapon: 'grp.weapon', move: 'grp.move', eye: 'grp.eye' };
const RESULT_KEY = { herb: 'res.h.herb', carn: 'res.h.carn', omni: 'res.h.omni' };
function renderResult() {
  const r = G.res; if (!r) return;
  const p = Math.round(r.pr * 100), SPEED_MIN = 8;
  $('rTitle').textContent = tt(RESULT_KEY[r.diet], { name: spName(r.species) });
  $('rLead').textContent = tt(r.cyst ? 'res.lead.cyst' : 'res.lead', { um: r.um });
  const row = (k, v, num) => `<dt>${esc(tt(k))}</dt><dd${num ? ' class="num"' : ''}>${esc(v)}</dd>`;
  $('rStats').innerHTML = row('res.time', tt('res.time.v', { m: Math.floor(r.sec / 60), s: String(r.sec % 60).padStart(2, '0') }), true) + row('res.gen', tt('res.gen.v', { n: r.gen })) + row('res.diet', tt('res.diet.v', { p, a: 100 - p })) + row('res.kills', r.kills, true) + row('res.deaths', r.deaths, true) + row('res.parts', `${r.got} / 6`, true);
  const badge = (ok, k, v) => `<li class="${ok ? '' : 'no'}" title="${esc(tt(k + '.d', v))}">${esc(tt(k))}</li>`;
  $('rBadges').innerHTML = badge(r.kills === 0, 'b.pacifist') + badge(r.sec < SPEED_MIN * 60, 'b.speed', { min: SPEED_MIN }) + badge(r.got === 6, 'b.complete') + badge(r.deaths === 0, 'b.flawless');
}
/* 言語を切り替えたら、その場で作る表示を描き直す */
function fillLangMenus() {
  const auto = `<option value="auto">${esc(tt('lang.auto', { name: LANGS.find(l => l.code === browserLang()).name }))}</option>`;
  const opts = auto + LANGS.map(l => `<option value="${l.code}" lang="${l.code}">${esc(l.name)}</option>`).join('');
  const value = langFromHash() ? LANG : LANG_PREF;
  document.querySelectorAll('select.lang').forEach(s => { s.innerHTML = opts; s.value = value; });
}
function onLangChange() {
  UI.last = {}; muteLabel(); fillLangMenus();
  if (G.mode === 'editor') renderParts();
  if (G.mode === 'result') renderResult();
  if (!G.res) $('rTitle').textContent = tt('res.h');
}

/* ---------- 起動 ---------- */
let lastTs = 0, slowAcc = .016, slowAt = 0;
function frame(ts) {
  const raw = (ts - lastTs) / 1000 || 0, dt = Math.min(.05, raw); lastTs = ts;
  // 重い環境では描画解像度を一段ずつ下げる
  if (raw < .5) { slowAcc = lerp(slowAcc, raw, .03); if (slowAcc > .03 && ts - slowAt > 4000) { if ((G.dprCap || 2) > 1) { G.dprCap = Math.max(1, (G.dprCap || 2) - .5); resize(); } else G.lite = true; slowAt = ts; } }
  // 1回の例外で画面全体が止まらないよう、次の画面は必ず予約する
  requestAnimationFrame(frame);
  try {
    if (G.phase === 'creature') { CR.frame(dt); return; }
    if (G.mode === 'play' || G.mode === 'title') update(dt);
    render(); hud();
    if (G.mode === 'editor') drawPreview(dt);
  } catch (e) { if (!frame.warned) { frame.warned = true; console.error(e); } }
}
function boot(saved) {
  bakeAll(); initPost(); resize(); initHud(); initLang(); drawMinis();
  if (saved && saved.build && (saved.species || saved.diet)) startGame(saved.species || 'tardi', { stage: saved.stage, pts: saved.pts, total: saved.total, plantPts: saved.plantPts, meatPts: saved.meatPts, kills: saved.kills, gen: saved.gen, deaths: saved.deaths, playT: saved.playT, build: saved.build, unlocked: saved.unlocked });
  else { newGame('tardi'); G.mode = 'title'; }
  requestAnimationFrame(frame);
}
const HOT = window.claude && window.claude.hot;
if (HOT && HOT.snapshot) HOT.snapshot(() => (G.mode === 'title' || G.mode === 'result') ? {} : { species: G.species, stage: G.stage, pts: G.pts, total: G.total, plantPts: G.plantPts, meatPts: G.meatPts, kills: G.kills, gen: G.gen, deaths: G.deaths, playT: G.playT, build: G.build, unlocked: G.unlocked });
if (HOT && HOT.ready) HOT.ready(boot); else boot((HOT && HOT.data) || {});
