'use strict';
/* ---------- クリーチャーステージ(試作): 進行と描画 ---------- */
const CR = (() => {
  const W = CRW;
  let R = null, ok = null, world = null, cam = { x: 0, y: 0 }, zoom = 1, T = 0;
  const S = { player: null, preds: [], beetles: [], grazers: [], berries: [], prints: [], hp: 6, dna: 0, inv: 0, dead: 0, deaths: 0, hints: {}, mute: false };
  const poseName = p => p === 'sprawl' ? tt('cr.pose.sprawl') : p === 'balance' ? tt('cr.pose.balance') : tt('cr.pose.upright');

  /* ---------- 描画の準備 ---------- */
  function initGL() {
    if (ok !== null) return ok;
    const cvs = $('crv');
    let g;
    try { g = CRGL.init(cvs); } catch (e) { console.error(e); g = null; }
    if (!g) { ok = false; return ok; }
    const { gl } = g;
    R = Object.assign(g, { cvs });
    R.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    // 動かない小物: 区画ごとに並べ替えて、区画単位で描けるようにする
    world = W.buildProps();
    const nx = Math.ceil(W.WW / W.TILE), ny = Math.ceil(W.WH / W.TILE), P = world.P, buckets = Array.from({ length: nx * ny }, () => []);
    for (let i = 0; i < P.n; i++) { const x = P.a[i * 16], y = P.a[i * 16 + 1]; const bx = Math.max(0, Math.min(nx - 1, Math.floor(x / W.TILE))), by = Math.max(0, Math.min(ny - 1, Math.floor(y / W.TILE))); buckets[by * nx + bx].push(i); }
    const sorted = new Float32Array(P.n * 16); R.ranges = []; let k = 0;
    buckets.forEach(b => { const s = k; for (const i of b) { sorted.set(P.a.subarray(i * 16, i * 16 + 16), k * 16); k++; } R.ranges.push([s, k - s]); });
    R.nx = nx; R.ny = ny;
    R.propBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R.propBuf); gl.bufferData(gl.ARRAY_BUFFER, sorted, gl.STATIC_DRAW);
    R.dyn = new W.Inst(24000); R.dynBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R.dynBuf); gl.bufferData(gl.ARRAY_BUFFER, R.dyn.a.byteLength, gl.DYNAMIC_DRAW);
    R.printBuf = gl.createBuffer(); R.printArr = new Float32Array(200 * 8);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.printBuf); gl.bufferData(gl.ARRAY_BUFFER, R.printArr.byteLength, gl.DYNAMIC_DRAW);
    R.vaoImp = mkImpVAO(R.propBuf); R.vaoDyn = mkImpVAO(R.dynBuf);
    R.vaoPrint = gl.createVertexArray(); gl.bindVertexArray(R.vaoPrint);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.printBuf);
    for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
    R.vaoQuad = gl.createVertexArray(); gl.bindVertexArray(R.vaoQuad);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    // 区画: 1 単位あたりの画素数は画面の細かさに合わせる(上限 1.5)
    R.dens = Math.min(matchMedia('(pointer:coarse)').matches ? 1.2 : 1.5, Math.max(1, (window.devicePixelRatio || 1) * 1.1));
    R.TEX = Math.round(W.TILE * R.dens);
    R.tileDepth = R.depthRb(R.TEX, R.TEX);
    R.SHM = 96;                                   // 区画の影の地図は、上と左へ広めに取る
    R.shTexSize = Math.round((W.TILE + R.SHM + 32) * R.dens);
    R.shTex = R.tex(R.shTexSize, R.shTexSize, gl.NEAREST); R.shFbo = R.fbo([R.shTex]);
    R.tiles = new Map();
    R.mossU = new Float32Array(24 * 3); world.moss.slice(0, 24).forEach((m, i) => R.mossU.set(m, i * 3));
    R.nestU = new Float32Array(4 * 3); world.nests.forEach((n, i) => R.nestU.set([n.x, n.y, n.r], i * 3));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    ok = true; return ok;
  }
  function mkImpVAO(buf) {
    const gl = R.gl, v = gl.createVertexArray(); gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
    gl.bindVertexArray(null); return v;
  }
  // 区画単位で小物を描く(一部だけを指して描く)
  function drawPropRange(start, count) {
    if (!count) return; const gl = R.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, R.propBuf);
    for (let i = 0; i < 4; i++) gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 64, start * 64 + i * 16);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  }
  function drawPropsAround(tx, ty) {
    for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) { if (x < 0 || y < 0 || x >= R.nx || y >= R.ny) continue; const [s, n] = R.ranges[y * R.nx + x]; drawPropRange(s, n); }
  }
  function setShadowUniforms(prog, tex, ox, oy, size, unit) {
    const gl = R.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(prog.u.uSh, unit); gl.uniform4f(prog.u.uShM, ox, oy, 1 / size[0], 1 / size[1]);
  }
  /* 区画を 1 枚焼く: 小物の影 → 地面 → 小物 */
  function bakeTile(tx, ty) {
    const gl = R.gl, P = R.P, ox = tx * W.TILE, oy = ty * W.TILE, sz = W.TILE + R.SHM + 32, sox = ox - R.SHM, soy = oy - R.SHM;
    // 1. 小物の影
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.shFbo); gl.viewport(0, 0, R.shTexSize, R.shTexSize);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(P.shd.p); gl.uniform4f(P.shd.u.uView, sox, soy, 2 / sz, 2 / sz); gl.uniform1f(P.shd.u.uPx, 1 / R.dens);
    gl.bindVertexArray(R.vaoImp); drawPropsAround(tx, ty);
    gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
    // 2. 地面
    let t = R.tiles.get(tx + ',' + ty);
    if (!t) { const A = R.tex(R.TEX, R.TEX), B = R.tex(R.TEX, R.TEX); t = { A, B, f: R.fbo([A, B], R.tileDepth) }; R.tiles.set(tx + ',' + ty, t); }
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, R.tileDepth); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, R.TEX, R.TEX);
    gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(P.bake.p);
    gl.uniform2f(P.bake.u.uO, ox, oy); gl.uniform1f(P.bake.u.uS, W.TILE); gl.uniform1f(P.bake.u.uTex, R.TEX); gl.uniform2f(P.bake.u.uShore, W.SHORE[0], W.SHORE[1]);
    gl.uniform3fv(P.bake.u.uMoss, R.mossU); gl.uniform1i(P.bake.u.uNMoss, Math.min(24, world.moss.length));
    gl.uniform3fv(P.bake.u.uNest, R.nestU); gl.uniform1i(P.bake.u.uNNest, world.nests.length);
    setShadowUniforms(P.bake, R.shTex, sox, soy, [sz, sz], 0);
    gl.bindVertexArray(R.vaoQuad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // 3. 小物
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true);
    gl.useProgram(P.imp.p);
    gl.uniform4f(P.imp.u.uView, ox, oy, 2 / W.TILE, 2 / W.TILE); gl.uniform1f(P.imp.u.uFlip, 1); gl.uniform1f(P.imp.u.uPx, 1 / R.dens);
    setShadowUniforms(P.imp, R.shTex, sox, soy, [sz, sz], 0);
    gl.bindVertexArray(R.vaoImp); drawPropsAround(tx, ty);
    gl.disable(gl.DEPTH_TEST);
    t.ready = true; t.used = T;
  }
  // 画面の大きさに合わせた作業用の画面
  function ensureTargets(cw, ch) {
    const gl = R.gl, dpr = Math.min(G.dprCap || 2, window.devicePixelRatio || 1);
    R.SS = R.lite ? 1 : (dpr < 1.5 ? 1.5 : 1);
    const sw = Math.round(cw * R.SS), sh = Math.round(ch * R.SS);
    if (R.sw === sw && R.sh === sh) return;
    R.sw = sw; R.sh = sh;
    if (R.sceneTex) { gl.deleteTexture(R.sceneTex); gl.deleteRenderbuffer(R.sceneDepth); gl.deleteFramebuffer(R.sceneFbo); }
    R.sceneTex = R.tex(sw, sh); R.sceneDepth = R.depthRb(sw, sh); R.sceneFbo = R.fbo([R.sceneTex], R.sceneDepth);
    R.dsw = Math.min(2048, Math.round(sw * .6)); R.dsh = Math.min(2048, Math.round(sh * .6));
    if (R.dshTex) { gl.deleteTexture(R.dshTex); gl.deleteFramebuffer(R.dshFbo); }
    R.dshTex = R.tex(R.dsw + 2, R.dsh + 2, gl.NEAREST); R.dshFbo = R.fbo([R.dshTex]);
  }

  /* ---------- 1 フレームを描く ---------- */
  function render() {
    const gl = R.gl, P = R.P, cvs = R.cvs, dpr = Math.min(G.dprCap || 2, window.devicePixelRatio || 1);
    const cw = Math.round(cvs.clientWidth * dpr), ch = Math.round(cvs.clientHeight * dpr);
    if (cvs.width !== cw || cvs.height !== ch) { cvs.width = cw; cvs.height = ch; }
    ensureTargets(cw, ch);
    const zd = zoom * dpr, hw = cw / 2 / zd, hh = ch / 2 / zd, vx = cam.x - hw, vy = cam.y - hh;
    // 動く物を並べる
    const D = R.dyn; D.clear();
    for (const b of S.berries) if (!b.gone) D.push(b.x, b.y, 2.4, .95, 3.4, 3.4, b.a, 55, b.c, 0, b.seed);
    for (const g of S.grazers) W.emitGrazer(D, g);
    for (const b of S.beetles) if (!b.gone) W.emitBeetle(D, b);
    for (const p of S.preds) W.emitTetra(D, p);
    if (S.player && !(S.dead > 0)) W.emitTetra(D, S.player);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.dynBuf);
    if (D.a.byteLength > R.dynCap) { gl.bufferData(gl.ARRAY_BUFFER, D.a.byteLength, gl.DYNAMIC_DRAW); }
    R.dynCap = Math.max(R.dynCap || 0, D.a.byteLength);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, D.a, 0, D.n * 16);
    // 1. 生き物の影の地図(画面より右下へ広く)
    const sox = vx - 40, soy = vy - 40, ssx = hw * 2 + 360, ssy = hh * 2 + 360;
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.dshFbo); gl.viewport(0, 0, R.dsw + 2, R.dsh + 2);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(P.shd.p); gl.uniform4f(P.shd.u.uView, sox, soy, 2 / ssx, 2 / ssy); gl.uniform1f(P.shd.u.uPx, ssx / R.dsw);
    gl.bindVertexArray(R.vaoDyn); gl.bindBuffer(gl.ARRAY_BUFFER, R.dynBuf);
    for (let i = 0; i < 4; i++) gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 64, i * 16);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, D.n);
    gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
    // 2. 区画を焼く(足りない分だけ、1 フレームに 2 枚まで)
    const tx0 = Math.max(0, Math.floor((vx - 64) / W.TILE)), tx1 = Math.min(R.nx - 1, Math.floor((vx + hw * 2 + 64) / W.TILE));
    const ty0 = Math.max(0, Math.floor((vy - 64) / W.TILE)), ty1 = Math.min(R.ny - 1, Math.floor((vy + hh * 2 + 64) / W.TILE));
    let budget = R.first ? 99 : 2;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) { const t = R.tiles.get(tx + ',' + ty); if ((!t || !t.ready) && budget > 0) { bakeTile(tx, ty); budget--; } }
    R.first = false;
    // 古い区画は捨てる
    if (R.tiles.size > 24) { const old = [...R.tiles.entries()].filter(([, t]) => T - t.used > 2).sort((a, b) => a[1].used - b[1].used); for (const [k, t] of old.slice(0, R.tiles.size - 20)) { gl.deleteTexture(t.A); gl.deleteTexture(t.B); gl.deleteFramebuffer(t.f); R.tiles.delete(k); } }
    // 3. 地面と水
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.sceneFbo); gl.viewport(0, 0, R.sw, R.sh);
    gl.clearColor(.2, .18, .15, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(P.tile.p);
    gl.uniform4f(P.tile.u.uView, vx, vy, 1 / hw, 1 / hh); gl.uniform1f(P.tile.u.uTime, T);
    setShadowUniforms(P.tile, R.dshTex, sox, soy, [ssx, ssy], 2);
    gl.uniform1i(P.tile.u.uA, 0); gl.uniform1i(P.tile.u.uB, 1);
    gl.bindVertexArray(R.vaoQuad);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const t = R.tiles.get(tx + ',' + ty); if (!t || !t.ready) continue; t.used = T;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.A); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t.B);
      gl.uniform4f(P.tile.u.uTile, tx * W.TILE, ty * W.TILE, W.TILE, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // 4. 足あと
    if (S.prints.length) {
      const A = R.printArr; let n = 0;
      for (const p of S.prints) { if (p.x < vx - 40 || p.x > vx + hw * 2 + 40 || p.y < vy - 40 || p.y > vy + hh * 2 + 40) continue; A.set([p.x, p.y, p.a, p.s, p.toes, p.wet, p.fade, 0], n * 8); n++; if (n >= 200) break; }
      if (n) {
        gl.bindBuffer(gl.ARRAY_BUFFER, R.printBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, A, 0, n * 8);
        gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.SRC_COLOR);
        gl.useProgram(P.print.p); gl.uniform4f(P.print.u.uView, vx, vy, 1 / hw, 1 / hh);
        gl.bindVertexArray(R.vaoPrint); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        gl.disable(gl.BLEND);
      }
    }
    // 5. 生き物
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true);
    gl.useProgram(P.imp.p);
    gl.uniform4f(P.imp.u.uView, vx, vy, 1 / hw, 1 / hh); gl.uniform1f(P.imp.u.uFlip, -1); gl.uniform1f(P.imp.u.uPx, 1 / (zd * R.SS));
    setShadowUniforms(P.imp, R.dshTex, sox, soy, [ssx, ssy], 2);
    gl.bindVertexArray(R.vaoDyn); gl.bindBuffer(gl.ARRAY_BUFFER, R.dynBuf);
    for (let i = 0; i < 4; i++) gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 64, i * 16);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, D.n);
    gl.disable(gl.DEPTH_TEST);
    // 6. 仕上げ
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch);
    gl.useProgram(P.post.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.sceneTex);
    gl.uniform1i(P.post.u.uS, 0); gl.uniform2f(P.post.u.uR, R.sw, R.sh); gl.uniform1f(P.post.u.uTime, T); gl.uniform1f(P.post.u.uSS, R.SS);
    gl.bindVertexArray(R.vaoQuad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }

  /* ---------- 世界の生き物 ---------- */
  function spawnWorld() {
    const rnd = W.rng(777), home = world.nests[0], gn = world.nests[1];
    S.player = W.mkTetra('amph', home.x + 70, home.y + 10, -.5, 'sprawl');
    S.preds = [W.mkTetra('pred', 2900, 1950, Math.PI, 'balance')];
    S.preds.forEach(p => { p.home = { x: p.x, y: p.y }; p.state = 'roam'; p.wa = p.a; p.rest = 0; p.chaseT = 0; p.cd = 0; });
    S.grazers = [];
    for (let i = 0; i < 4; i++) { const a = i * 1.6; S.grazers.push({ x: gn.x + Math.cos(a) * 130, y: gn.y + Math.sin(a) * 110, a: a + 2, v: 0, sc: .74 + rnd() * .1, t: rnd() * 9, walk: 0, seed: rnd() * 50, wa: a, home: gn }); }
    S.beetles = []; for (let i = 0; i < 12; i++) S.beetles.push(newBeetle(rnd));
    S.berries = [];
    const cols = [[.62, .10, .08], [.75, .30, .06], [.40, .08, .22]];
    world.bushes.forEach((b, i) => { for (let k = 0; k < 6; k++) { const a = k * 1.05 + rnd(), d = 10 + rnd() * 26; S.berries.push({ x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d, a: rnd() * 6, c: cols[i % 3], seed: rnd() * 90, gone: false, t: 0 }); } });
    S.prints = []; S.hp = 6; S.dna = 0; S.inv = 3; S.dead = 0;
    W.followChain(S.player); S.preds.forEach(W.followChain);
  }
  function newBeetle(rnd, avoid) {
    for (let k = 0; k < 60; k++) {
      const x = 200 + rnd() * (W.WW - 400), y = 150 + rnd() * (W.WH - 300);
      if (W.shoreF(x, y) < 80) continue; if (avoid && Math.hypot(x - avoid.x, y - avoid.y) < 600) continue;
      return { x, y, a: rnd() * 6.3, v: 0, sc: .9 + rnd() * .3, t: rnd() * 9, walk: 0, wa: rnd() * 6.3, gone: false };
    }
    return { x: 2000, y: 600, a: 0, v: 0, sc: 1, t: 0, walk: 0, wa: 0, gone: false };
  }

  /* ---------- 進行 ---------- */
  const angd = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
  const SPEED = { sprawl: 135, balance: 178, upright: 108 };
  function onStep(c, L) {
    const f = W.shoreF(L.foot[0], L.foot[1]); if (f < -2) return;
    if (world.moss.some(m => Math.hypot(L.foot[0] - m[0], L.foot[1] - m[1]) < m[2] * .75)) return;
    S.prints.push({ x: L.foot[0], y: L.foot[1], a: c.a + (c.pp.biped > .5 ? 0 : L.side * .25 * (L.fore ? 1 : -1)), s: c.len / 260 * (c.pp.biped > .5 ? 1.05 : .95), toes: c.pp.biped > .5 ? 3 : (L.fore ? 4 : 5), wet: Math.max(0, Math.min(1, 1 - f / 80)), fade: 1, t: T });
    if (S.prints.length > 260) S.prints.shift();
  }
  function update(dt) {
    T += dt;
    const p = S.player, K = G.keys;
    S.inv -= dt;
    // 体の向きと速さ
    if (S.dead > 0) { S.dead -= dt; if (S.dead <= 0) respawn(); }
    else {
      let want = p.a, thr = 0;
      const kx = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0), ky = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0);
      if (kx || ky) { want = Math.atan2(ky, kx); thr = 1; }
      else if (G.ptr.active) {
        const dpr = 1, wx = cam.x + (G.ptr.sx - R.cvs.clientWidth / 2) / zoom * dpr, wy = cam.y + (G.ptr.sy - R.cvs.clientHeight / 2) / zoom * dpr;
        const d = Math.hypot(wx - p.x, wy - p.y); want = Math.atan2(wy - p.y, wx - p.x); thr = Math.max(0, Math.min(1, (d - 12) / 70));
      }
      const depth = W.depthAt(p.x, p.y), water = depth > 3 ? .6 : 1;
      const vmax = SPEED[p.pose] * water, turn = p.pp.biped > .5 ? 4.6 : 3.4, diff = angd(p.a, want);
      if (thr > 0) p.a += Math.max(-turn * dt, Math.min(turn * dt, diff));
      const tv = vmax * thr * (.3 + .7 * Math.max(0, Math.cos(diff)));
      p.v += (tv - p.v) * (1 - Math.exp(-dt * 6));
      p.x = Math.max(60, Math.min(W.WW - 60, p.x + Math.cos(p.a) * p.v * dt)); p.y = Math.max(60, Math.min(W.WH - 60, p.y + Math.sin(p.a) * p.v * dt));
      if (p.kx) { p.x += p.kx * dt; p.y += p.ky * dt; p.kx *= Math.exp(-dt * 5); p.ky *= Math.exp(-dt * 5); }
    }
    tickTetra(p, dt);
    p.hurt = Math.max(0, (p.hurt || 0) - dt * 2);
    // 食べる
    if (!(S.dead > 0) && p.mouth) {
      for (const b of S.berries) if (!b.gone && Math.hypot(b.x - p.mouth.x, b.y - p.mouth.y) < 11) { b.gone = true; b.t = 30; eat(1, 5, b); }
      for (const b of S.beetles) if (!b.gone && Math.hypot(b.x - p.mouth.x, b.y - p.mouth.y) < 22 * b.sc) { b.gone = true; b.t = 7; eat(2, 14, b); }
    }
    for (const b of S.berries) if (b.gone) { b.t -= dt; if (b.t <= 0) b.gone = false; }
    // 甲虫: うろつき、近づかれると逃げる
    for (const b of S.beetles) {
      if (b.gone) { b.t -= dt; if (b.t <= 0) Object.assign(b, newBeetle(Math.random, p)); continue; }
      b.t += dt;
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      let v = 28, want = (b.wa += (Math.random() - .5) * dt * 3);
      if (d < 150 && !(S.dead > 0)) { want = Math.atan2(b.y - p.y, b.x - p.x) + Math.sin(T * 5 + b.sc * 9) * .6; v = 104; }
      if (W.shoreF(b.x, b.y) < 40) want = 0;
      b.a += Math.max(-6 * dt, Math.min(6 * dt, angd(b.a, want)));
      b.v += (v - b.v) * (1 - Math.exp(-dt * 8));
      b.x = Math.max(40, Math.min(W.WW - 40, b.x + Math.cos(b.a) * b.v * dt)); b.y = Math.max(40, Math.min(W.WH - 40, b.y + Math.sin(b.a) * b.v * dt));
      b.walk += b.v * dt / 30;
    }
    // 甲羅のある草食: 巣のまわりで草を食む
    for (const g of S.grazers) {
      g.t += dt; const pr = S.preds.find(q => Math.hypot(q.x - g.x, q.y - g.y) < 320);
      let want = g.wa, v = 0;
      if (pr) { want = Math.atan2(g.y - pr.y, g.x - pr.x); v = 46; g.graze = false; }
      else { if (Math.random() < dt * .25) g.graze = !g.graze; g.wa += (Math.random() - .5) * dt; if (Math.hypot(g.x - g.home.x, g.y - g.home.y) > 240) g.wa = Math.atan2(g.home.y - g.y, g.home.x - g.x); want = g.wa; v = g.graze ? 0 : 16; }
      g.a += Math.max(-1.2 * dt, Math.min(1.2 * dt, angd(g.a, want)));
      g.v += (v - g.v) * (1 - Math.exp(-dt * 3)); g.x += Math.cos(g.a) * g.v * dt; g.y += Math.sin(g.a) * g.v * dt; g.walk += g.v * dt / 30;
    }
    // 大きな肉食: 見つけると追い、時間がたつか巣に逃げこまれるとあきらめる
    for (const q of S.preds) {
      q.cd -= dt; q.rest -= dt;
      const d = Math.hypot(q.x - p.x, q.y - p.y), home = world.nests[0], safe = Math.hypot(p.x - home.x, p.y - home.y) < home.r + 90;
      const can = !(S.dead > 0) && S.inv <= 0 && !safe && q.rest <= 0;
      if (q.state === 'chase') { q.chaseT += dt; if (!can || q.chaseT > 9 || d > 900) { q.state = 'roam'; q.rest = 3; } }
      else if (can && d < 440) { q.state = 'chase'; q.chaseT = 0; if (!S.hints.chase) { S.hints.chase = 1; toast(tt('toast.chase'), tt('cr.chase.d')); } SFX.play('alert'); }
      let want = q.wa, v = 40;
      if (q.state === 'chase') { want = Math.atan2(p.y - q.y, p.x - q.x); v = 150; }
      else { q.wa += (Math.random() - .5) * dt * .8; if (Math.hypot(q.x - q.home.x, q.y - q.home.y) > 520) q.wa = Math.atan2(q.home.y - q.y, q.home.x - q.x); want = q.wa; if (q.rest > 0) v = 20; }
      if (W.shoreF(q.x, q.y) < 30) want = 0;
      q.a += Math.max(-2.4 * dt, Math.min(2.4 * dt, angd(q.a, want)));
      q.v += (v - q.v) * (1 - Math.exp(-dt * 3));
      q.x = Math.max(80, Math.min(W.WW - 80, q.x + Math.cos(q.a) * q.v * dt)); q.y = Math.max(80, Math.min(W.WH - 80, q.y + Math.sin(q.a) * q.v * dt));
      tickTetra(q, dt);
      if (q.state === 'chase' && q.mouth && q.cd <= 0 && can && p.nodes.some((n, i) => i % 2 === 0 && Math.hypot(n.x - q.mouth.x, n.y - q.mouth.y) < 26)) {
        q.cd = 1.6; q.rest = 1.4; q.state = 'roam'; hurt(2, q);
      }
    }
    // 足あとは時間とともに薄れる
    for (const pr of S.prints) pr.fade = Math.max(0, Math.min(1, 1 - (T - pr.t - 40) / 20));
    while (S.prints.length && S.prints[0].fade <= 0) S.prints.shift();
    // カメラ
    const ctr = p.center || p, k = 1 - Math.exp(-dt * 4);
    const zc = Math.max(.45, Math.min(1.4, Math.min(R.cvs.clientWidth, R.cvs.clientHeight) / 700));
    zoom += (zc - zoom) * k;
    const hw = R.cvs.clientWidth / 2 / zoom, hh = R.cvs.clientHeight / 2 / zoom;
    cam.x += (Math.max(hw, Math.min(W.WW - hw, ctr.x + Math.cos(p.a) * 60)) - cam.x) * k;
    cam.y += (Math.max(hh, Math.min(W.WH - hh, ctr.y + Math.sin(p.a) * 60)) - cam.y) * k;
    hud();
  }
  function tickTetra(c, dt) {
    c.t += dt; c.walk += c.v * dt / c.len * 6;
    const tp = W.POSES[c.pose], k = 1 - Math.exp(-dt * 3);
    for (const key in tp) c.pp[key] += (tp[key] - c.pp[key]) * k;
    W.followChain(c); W.updateLegs(c, dt, onStep);
  }
  function eat(hp, dna, at) {
    S.hp = Math.min(6, S.hp + hp); S.dna += dna; SFX.play('eat');
  }
  function hurt(n, from) {
    const p = S.player; if (S.inv > 0 || S.dead > 0) return;
    S.hp -= n; S.inv = 1.2; p.hurt = 1; SFX.play('hurt');
    const a = Math.atan2(p.y - from.y, p.x - from.x); p.kx = Math.cos(a) * 260; p.ky = Math.sin(a) * 260;
    if (S.hp <= 0) { S.dead = 2.2; S.deaths++; SFX.play('die'); toast(tt('toast.eaten'), tt('cr.dead.d')); }
  }
  function respawn() {
    const p = S.player, home = world.nests[0];
    p.x = home.x + 70; p.y = home.y + 10; p.a = -.5; p.v = 0; p.kx = p.ky = 0;
    p.nodes.forEach((n, i) => { n.x = p.x - Math.cos(p.a) * i * 10; n.y = p.y - Math.sin(p.a) * i * 10; });
    p.legs.forEach(L => { L.foot = null; L.stepping = false; });
    S.hp = 6; S.inv = 3; W.followChain(p);
  }

  /* ---------- 表示 ---------- */
  const last = {};
  function hud() {
    const set = (id, v) => { if (last[id] !== v) { last[id] = v; $(id).textContent = v; } };
    set('crdna', String(S.dna));
    const hp = Math.max(0, Math.ceil(S.hp));
    if (last.hp !== hp) { last.hp = hp; $('crhp').innerHTML = Array.from({ length: 6 }, (_, i) => `<i class="${i < hp ? '' : 'off'}"></i>`).join(''); }
    set('crname', tt('cr.lineage', { name: spName(S.from || 'tardi') }));
    set('bPose', tt('cr.pose') + ': ' + poseName(S.player.pose));
  }

  /* ---------- 入口と出口 ---------- */
  function start(from) {
    if (!initGL()) { toast('', tt('cr.nogl')); return false; }
    S.from = from || G.species || 'tardi';
    if (!S.player) spawnWorld(); else respawn();
    cam.x = S.player.x; cam.y = S.player.y; zoom = Math.max(.45, Math.min(1.4, Math.min(innerWidth, innerHeight) / 700));
    G.mode = 'creature'; G.phase = 'creature';
    document.body.classList.add('creature'); document.body.classList.remove('playing');
    show('title', false); show('result', false); show('pause', false); show('editor', false);
    for (const k in last) delete last[k];
    R.first = true; S.dead = 0;
    toast(tt('cr.start'), tt('cr.start.d'));
    return true;
  }
  function exit() { document.body.classList.remove('creature'); G.phase = 'cell'; }
  function cyclePose() { const order = ['sprawl', 'balance', 'upright'], p = S.player; p.pose = order[(order.indexOf(p.pose) + 1) % 3]; hud(); }
  function frame(dt) {
    if (!ok) return;
    if (G.lite) R.lite = true;
    if (G.mode === 'creature') update(dt);
    render();
  }
  return { start, exit, frame, cyclePose, get S() { return S; }, get R() { return R; }, get cam() { return cam; } };
})();
