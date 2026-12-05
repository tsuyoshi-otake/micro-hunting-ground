'use strict';
/* ---------- クリーチャーステージ(試作): 進行と描画 ---------- */
const CR = (() => {
  const W = CRW, TILE = W.TILE, M = W.MARGIN;
  let R = null, ok = null, cam = { x: 0, y: 0 }, zoom = 1, T = 0;
  const S = { player: null, preds: [], beetles: [], herds: new Map(), berries: new Map(), kin: [], prints: [], ripples: [], carcasses: [], scavCd: 0, hp: 6, dna: 0, inv: 0, dead: 0, deaths: 0, hints: {}, abCd: 0, hideT: 0, dashT: 0, dashCd: 0, popT: 0 };
  const poseName = (p, c) => p === 'sprawl' ? (c && c.kind === 'bear' ? tt('cr.pose.eight') : tt('cr.pose.sprawl')) : p === 'balance' ? (c && c.kind === 'bear' ? tt('cr.pose.front') : tt('cr.pose.balance')) : tt('cr.pose.upright');
  const emitterOf = c => c.kind === 'slime' ? W.emitSlime : W.emitTetra;
  const abName = d => d === 'carn' ? tt('cr.ab.roar') : d === 'herb' ? tt('cr.ab.hide') : tt('cr.ab.call');
  const abDesc = d => d === 'carn' ? tt('cr.ab.roar.d') : d === 'herb' ? tt('cr.ab.hide.d') : tt('cr.ab.call.d');
  const startDesc = d => d === 'carn' ? tt('cr.start.carn') : d === 'herb' ? tt('cr.start.herb') : tt('cr.start.omni');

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
    R.dyn = new W.Inst(24000); R.dynBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R.dynBuf); gl.bufferData(gl.ARRAY_BUFFER, R.dyn.a.byteLength, gl.DYNAMIC_DRAW); R.dynCap = R.dyn.a.byteLength;
    R.printBuf = gl.createBuffer(); R.printArr = new Float32Array(200 * 8);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.printBuf); gl.bufferData(gl.ARRAY_BUFFER, R.printArr.byteLength, gl.DYNAMIC_DRAW);
    R.vaoImp = mkImpVAO(R.dynBuf); R.vaoDyn = mkImpVAO(R.dynBuf);
    R.vaoPrint = gl.createVertexArray(); gl.bindVertexArray(R.vaoPrint);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.printBuf);
    for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
    R.ripBuf = gl.createBuffer(); R.ripArr = new Float32Array(160 * 8);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.ripBuf); gl.bufferData(gl.ARRAY_BUFFER, R.ripArr.byteLength, gl.DYNAMIC_DRAW);
    R.vaoRip = gl.createVertexArray(); gl.bindVertexArray(R.vaoRip);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.ripBuf);
    for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
    R.slBuf = gl.createBuffer(); R.slArr = new Float32Array(160 * 4);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.slBuf); gl.bufferData(gl.ARRAY_BUFFER, R.slArr.byteLength, gl.DYNAMIC_DRAW);
    R.vaoSl = gl.createVertexArray(); gl.bindVertexArray(R.vaoSl);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.slBuf); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(1, 1);
    R.hf = !!gl.getExtension('EXT_color_buffer_float');   // あれば、スライムの場を半精度の小数で持つ(なめらかな丸みになる)
    R.vaoQuad = gl.createVertexArray(); gl.bindVertexArray(R.vaoQuad);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    // 区画: 1 単位あたりの画素数は画面の細かさに合わせる。区画の外へ少し(M)はみ出して焼いておき、水のゆがみが境目で切れないようにする
    R.dens = Math.min(matchMedia('(pointer:coarse)').matches ? 1.2 : 1.5, Math.max(1, (window.devicePixelRatio || 1) * 1.1));
    R.TEX = Math.round((TILE + 2 * M) * R.dens);
    R.tileDepth = R.depthRb(R.TEX, R.TEX);
    R.SHM = 96;
    R.shSize = TILE + 2 * M + R.SHM + 32; R.shTexSize = Math.round(R.shSize * R.dens);
    R.shTex = R.tex(R.shTexSize, R.shTexSize, gl.NEAREST); R.shFbo = R.fbo([R.shTex]);
    R.tiles = new Map(); R.gen = new Map();
    R.mossU = new Float32Array(24 * 3); R.nestU = new Float32Array(4 * 3);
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
  /* 区画の小物を作る(一度作れば同じものを使う)。実のなる株と巣は、ここで世界に登録する */
  function gen(tx, ty) {
    const k = tx + ',' + ty; let g = R.gen.get(k);
    if (!g) {
      g = W.genTile(tx, ty); R.gen.set(k, g);
      for (const b of g.bushes) if (!S.berries.has(b.id)) {
        const cols = [[.62, .10, .08], [.75, .30, .06], [.40, .08, .22]], rnd = W.rng(tx * 7919 + ty * 104729), list = [];
        for (let j = 0; j < 6; j++) { const a = j * 1.05 + rnd(), d = 10 + rnd() * 26; list.push({ x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d, a: rnd() * 6, c: cols[b.k], seed: rnd() * 90, gone: false, t: 0 }); }
        S.berries.set(b.id, list);
      }
    }
    g.used = T; return g;
  }
  function genBuf(g) {
    const gl = R.gl;
    if (!g.buf) { g.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, g.buf); gl.bufferData(gl.ARRAY_BUFFER, g.I.a.subarray(0, g.I.n * 16), gl.STATIC_DRAW); }
    return g.buf;
  }
  function drawPropsAround(tx, ty) {
    const gl = R.gl;
    for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) {
      const g = gen(x, y); if (!g.I.n) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, genBuf(g));
      for (let i = 0; i < 4; i++) gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 64, i * 16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.I.n);
    }
  }
  function setShadowUniforms(prog, tex, ox, oy, size, unit) {
    const gl = R.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(prog.u.uSh, unit); gl.uniform4f(prog.u.uShM, ox, oy, 1 / size[0], 1 / size[1]);
  }
  /* 水の深さ: 8 単位ごとの格子に覚えておき、間は直線で補う(体の球 1 個ずつに使うので速さが大事) */
  const DC = new Map(), DCS = 8;
  function dcell(ix, iy) { const k = ix * 1048576 + iy; let v = DC.get(k); if (v === undefined) { if (DC.size > 250000) DC.clear(); v = W.depthAt(ix * DCS, iy * DCS); DC.set(k, v); } return v; }
  function depthBil(x, y) {
    const fx = x / DCS, fy = y / DCS, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy;
    const a = dcell(ix, iy), b = dcell(ix + 1, iy), c = dcell(ix, iy + 1), d = dcell(ix + 1, iy + 1);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  }
  // 生き物は水の底を歩く: 体の球をその場所の深さだけ下げる。深すぎる所では cap で止めて、浮いて泳ぐ
  function sinkRange(n0, n1, cap) {
    const a = R.dyn.a;
    for (let i = n0; i < n1; i++) { const o = i * 16, d = depthBil(a[o], a[o + 1]); if (d > 0) a[o + 2] -= Math.min(d, cap); }
  }
  const nearWater = (c, r) => W.shoreF(c.x, c.y) < r;
  const capOf = c => c.kind === 'slime' ? 1.5 : c.len * .08;   // 体の背が少し出るくらいまで沈む(スライムは水に浮く)
  /* 区画を 1 枚焼く: 小物の影 → 地面 → 小物 */
  function bakeTile(tx, ty) {
    const gl = R.gl, P = R.P, ox = tx * TILE - M, oy = ty * TILE - M, sz = R.shSize, sox = ox - R.SHM, soy = oy - R.SHM;
    // 近くの苔と巣
    const moss = [], nests = [];
    for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) { const g = gen(x, y); moss.push(...g.moss); nests.push(...g.nests); }
    R.mossU.fill(0); moss.slice(0, 24).forEach((m, i) => R.mossU.set(m, i * 3));
    R.nestU.fill(0); nests.slice(0, 4).forEach((n, i) => R.nestU.set([n.x, n.y, n.r], i * 3));
    gl.bindVertexArray(R.vaoImp);
    // 1. 小物の影
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.shFbo); gl.viewport(0, 0, R.shTexSize, R.shTexSize);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(P.shd.p); gl.uniform4f(P.shd.u.uView, sox, soy, 2 / sz, 2 / sz); gl.uniform1f(P.shd.u.uPx, 1 / R.dens);
    drawPropsAround(tx, ty);
    gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
    // 2. 地面
    let t = R.tiles.get(tx + ',' + ty);
    if (!t) { const A = R.tex(R.TEX, R.TEX), B = R.tex(R.TEX, R.TEX); t = { A, B, f: R.fbo([A, B], R.tileDepth) }; R.tiles.set(tx + ',' + ty, t); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, R.TEX, R.TEX);
    gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(P.bake.p);
    gl.uniform2f(P.bake.u.uO, ox, oy); gl.uniform1f(P.bake.u.uS, TILE + 2 * M); gl.uniform1f(P.bake.u.uTex, R.TEX);
    gl.uniform3fv(P.bake.u.uMoss, R.mossU); gl.uniform1i(P.bake.u.uNMoss, Math.min(24, moss.length));
    gl.uniform3fv(P.bake.u.uNest, R.nestU); gl.uniform1i(P.bake.u.uNNest, Math.min(4, nests.length));
    setShadowUniforms(P.bake, R.shTex, sox, soy, [sz, sz], 0);
    gl.bindVertexArray(R.vaoQuad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // 3. 小物
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true);
    gl.useProgram(P.imp.p);
    gl.uniform4f(P.imp.u.uView, ox, oy, 2 / (TILE + 2 * M), 2 / (TILE + 2 * M)); gl.uniform1f(P.imp.u.uFlip, 1); gl.uniform1f(P.imp.u.uPx, 1 / R.dens);
    gl.uniform1f(P.imp.u.uTime, 0); gl.uniform1i(P.imp.u.uBake, 1);
    setShadowUniforms(P.imp, R.shTex, sox, soy, [sz, sz], 0);
    gl.bindVertexArray(R.vaoImp); drawPropsAround(tx, ty);
    gl.disable(gl.DEPTH_TEST);
    t.ready = true; t.used = R.fn || 0;
  }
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
    if (R.slTex) { gl.deleteTexture(R.slTex); gl.deleteFramebuffer(R.slFbo); }
    R.slw = Math.max(1, Math.round(sw / 2)); R.slh = Math.max(1, Math.round(sh / 2));
    R.slTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R.slTex);
    if (R.hf) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, R.slw, R.slh, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, R.slw, R.slh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    R.slFbo = R.fbo([R.slTex]);
    if (R.hf && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { R.hf = false; R.sw = 0; }
  }

  /* ---------- 1 フレームを描く ---------- */
  function render() {
    R.fn = (R.fn || 0) + 1;
    const gl = R.gl, P = R.P, cvs = R.cvs, dpr = Math.min(G.dprCap || 2, window.devicePixelRatio || 1);
    const cw = Math.round(cvs.clientWidth * dpr), ch = Math.round(cvs.clientHeight * dpr);
    if (cvs.width !== cw || cvs.height !== ch) { cvs.width = cw; cvs.height = ch; }
    ensureTargets(cw, ch);
    const zd = zoom * dpr, hw = cw / 2 / zd, hh = ch / 2 / zd, vx = cam.x - hw, vy = cam.y - hh;
    const near = (o, m) => o.x > vx - m && o.x < vx + hw * 2 + m && o.y > vy - m && o.y < vy + hh * 2 + m;
    // 動く物を並べる
    const D = R.dyn; D.clear();
    for (const list of S.berries.values()) for (const b of list) if (!b.gone && near(b, 60)) D.push(b.x, b.y, 2.4, .95, 3.4, 3.4, b.a, 55, b.c, 0, b.seed);
    for (const h of S.herds.values()) for (const g of h) if (near(g, 300)) W.emitGrazer(D, g);
    for (const c of S.carcasses) if (near(c, 300)) W.emitGrazer(D, c);
    const emit = (c, fn, cap) => { const n0 = D.n; fn(D, c); if (nearWater(c, (c.len || 60) + 60)) sinkRange(n0, D.n, cap); };
    for (const b of S.beetles) if (!b.gone && near(b, 300)) emit(b, W.emitBeetle, 3 * b.sc);
    for (const p of S.preds) if (near(p, 700)) emit(p, W.emitTetra, capOf(p));
    for (const k of S.kin) emit(k, emitterOf(k), capOf(k));
    if (S.player && !(S.dead > 0)) emit(S.player, emitterOf(S.player), capOf(S.player));
    // 水面に浮かぶ落ち葉と浮き草: ゆっくり流れ、少し回る
    for (let ty = Math.floor((vy - 60) / TILE); ty <= Math.floor((vy + hh * 2 + 60) / TILE); ty++) for (let tx = Math.floor((vx - 60) / TILE); tx <= Math.floor((vx + hw * 2 + 60) / TILE); tx++) {
      const g = R.gen.get(tx + ',' + ty); if (!g || !g.floats) continue;
      for (const fl of g.floats) {
        const x = fl.x + Math.sin(T * .05 + fl.s) * 14 + Math.sin(T * .13 + fl.s * 1.7) * 3 + Math.sin(T * .4 + fl.j) * .5, y = fl.y + Math.cos(T * .04 + fl.s * 1.3) * 11 + Math.cos(T * .35 + fl.j) * .5;
        if (x < vx - 40 || x > vx + hw * 2 + 40 || y < vy - 40 || y > vy + hh * 2 + 40) continue;
        const a = fl.a + Math.sin(T * .08 + fl.s) * .5;
        if (fl.k === 0) D.push(x, y, -.6, 1, fl.L / 2, fl.L * .22, a, 53, fl.c, 0, fl.s);
        else D.push(x, y, -.35, .32, fl.L, fl.L * .88, a, 57, fl.c, 0, fl.s + fl.j);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, R.dynBuf);
    if (D.a.byteLength > R.dynCap) { gl.bufferData(gl.ARRAY_BUFFER, D.a.byteLength, gl.DYNAMIC_DRAW); R.dynCap = D.a.byteLength; }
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
    // 2. 区画を焼く(足りない分だけ、1 フレームに 2 枚まで。最初の画面は全部)
    const tx0 = Math.floor((vx - 64) / TILE), tx1 = Math.floor((vx + hw * 2 + 64) / TILE);
    const ty0 = Math.floor((vy - 64) / TILE), ty1 = Math.floor((vy + hh * 2 + 64) / TILE);
    let budget = R.first ? 99 : 2;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) { const t = R.tiles.get(tx + ',' + ty); if ((!t || !t.ready) && budget > 0) { bakeTile(tx, ty); budget--; } }
    R.first = false;
    // 遠い区画は捨てる(画面に入っている枚数より少し多くだけ残す)。小物の元データは、プレイヤーのまわり 9×9 区画だけ残す
    const keep = (tx1 - tx0 + 1) * (ty1 - ty0 + 1) + 8;
    if (R.tiles.size > keep + 4) { const old = [...R.tiles.entries()].filter(([, t]) => t.used < R.fn).sort((a, b) => a[1].used - b[1].used); for (const [k, t] of old.slice(0, R.tiles.size - keep)) { gl.deleteTexture(t.A); gl.deleteTexture(t.B); gl.deleteFramebuffer(t.f); R.tiles.delete(k); } }
    if (R.gen.size > 110) {
      const ptx = Math.floor(cam.x / TILE), pty = Math.floor(cam.y / TILE);
      for (const [k, g] of R.gen) if (Math.max(Math.abs(g.tx - ptx), Math.abs(g.ty - pty)) > 4) { if (g.buf) gl.deleteBuffer(g.buf); R.gen.delete(k); }
      // 実の状態は、食べられて再生中のものだけ覚えておけば十分
      if (S.berries.size > 240) for (const [id, list] of S.berries) if (!R.gen.has(id) && !list.some(b => b.gone)) S.berries.delete(id);
    }
    // 3. 地面と水
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.sceneFbo); gl.viewport(0, 0, R.sw, R.sh);
    gl.clearColor(.2, .18, .15, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(P.tile.p);
    gl.uniform4f(P.tile.u.uView, vx, vy, 1 / hw, 1 / hh); gl.uniform1f(P.tile.u.uTime, T);
    setShadowUniforms(P.tile, R.dshTex, sox, soy, [ssx, ssy], 2);
    gl.uniform1i(P.tile.u.uA, 0); gl.uniform1i(P.tile.u.uB, 1);
    gl.bindVertexArray(R.vaoQuad);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const t = R.tiles.get(tx + ',' + ty); if (!t || !t.ready) continue; t.used = R.fn;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.A); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t.B);
      gl.uniform4f(P.tile.u.uTile, tx * TILE - M, ty * TILE - M, TILE + 2 * M, M);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // 4. 足あと
    if (S.prints.length) {
      const A = R.printArr; let n = 0;
      for (const p of S.prints) { if (!near(p, 40)) continue; A.set([p.x, p.y, p.a, p.s, p.toes, p.wet, p.fade, 0], n * 8); n++; if (n >= 200) break; }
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
    gl.uniform4f(P.imp.u.uView, vx, vy, 1 / hw, 1 / hh); gl.uniform1f(P.imp.u.uFlip, -1); gl.uniform1f(P.imp.u.uPx, 1 / (zd * R.SS)); gl.uniform1f(P.imp.u.uTime, T); gl.uniform1i(P.imp.u.uBake, 0);
    setShadowUniforms(P.imp, R.dshTex, sox, soy, [ssx, ssy], 2);
    gl.bindVertexArray(R.vaoDyn); gl.bindBuffer(gl.ARRAY_BUFFER, R.dynBuf);
    for (let i = 0; i < 4; i++) gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 64, i * 16);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, D.n);
    // 6. 水面の波紋(水から出た体の部分には隠れる)
    if (S.ripples.length) {
      const A = R.ripArr; let n = 0;
      for (const r of S.ripples) { const age = T - r.t; if (age > r.life || !near(r, 120)) continue; A.set([r.x, r.y, r.t, r.s, r.life, r.amp, r.rmax, age], n * 8); n++; if (n >= 160) break; }
      if (n) {
        gl.bindBuffer(gl.ARRAY_BUFFER, R.ripBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, A, 0, n * 8);
        gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.SRC_COLOR);
        gl.useProgram(P.rip.p); gl.uniform4f(P.rip.u.uView, vx, vy, 1 / hw, 1 / hh);
        gl.bindVertexArray(R.vaoRip); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        gl.disable(gl.BLEND); gl.depthMask(true);
      }
    }
    gl.disable(gl.DEPTH_TEST);
    // 7. スライムのゼリー(場)
    let nSl = 0;
    for (const c of [S.player, ...S.kin]) if (c && c.kind === 'slime' && c.field && !(c === S.player && S.dead > 0)) for (const f of c.field) { if (nSl >= 160) break; R.slArr.set(f, nSl * 4); nSl++; }
    if (nSl) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.slFbo); gl.viewport(0, 0, R.slw, R.slh);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindBuffer(gl.ARRAY_BUFFER, R.slBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, R.slArr, 0, nSl * 4);
      gl.useProgram(P.slf.p); gl.uniform4f(P.slf.u.uView, vx, vy, 1 / hw, 1 / hh);
      gl.bindVertexArray(R.vaoSl); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nSl);
      gl.disable(gl.BLEND);
    }
    // 8. 仕上げ
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch);
    gl.useProgram(P.post.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.sceneTex);
    gl.uniform1i(P.post.u.uS, 0);
    gl.uniform1f(P.post.u.uSlOn, nSl ? 1 : 0);
    if (nSl) {
      const p = S.player, base = [.58, .46, .78], hideK = Math.min(1, p.hide || 0), sand = [.66, .58, .44];
      const sc = base.map((v, i) => v + (sand[i] - v) * hideK * .8); sc[0] += (p.hurt || 0) * .3;
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.slTex); gl.uniform1i(P.post.u.uSl, 1);
      gl.uniform3fv(P.post.u.uSlCol, sc); gl.uniform2f(P.post.u.uSlPx, 1 / R.slw, 1 / R.slh);
      // ゼリーの影は、ゼリーの場を日と反対へずらしたもの(高さ 12 くらいの丸い山として)
      gl.uniform2f(P.post.u.uSlSh, -12 * .52 / .58 / (2 * hw), 12 * .62 / .58 / (2 * hh));
      gl.activeTexture(gl.TEXTURE0);
    } gl.uniform2f(P.post.u.uR, R.sw, R.sh); gl.uniform1f(P.post.u.uTime, T); gl.uniform1f(P.post.u.uSS, R.SS);
    gl.bindVertexArray(R.vaoQuad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }

  /* ---------- 生き物を、プレイヤーのまわりに出したり消したりする ---------- */
  const landAt = (x, y, fmin) => W.shoreF(x, y) > fmin;
  function spotAround(p, r0, r1, fmin, tries = 30) {
    for (let k = 0; k < tries; k++) { const a = Math.random() * Math.PI * 2, d = r0 + Math.random() * (r1 - r0), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (landAt(x, y, fmin)) return { x, y }; }
    return null;
  }
  function newBeetle(at) { return { x: at.x, y: at.y, a: Math.random() * 6.3, v: 0, sc: .9 + Math.random() * .3, t: Math.random() * 9, walk: 0, wa: Math.random() * 6.3, gone: false, freeze: 0 }; }
  function newPred(at) { const q = W.mkTetra('pred', at.x, at.y, Math.random() * 6.3, 'balance'); q.home = { x: at.x, y: at.y }; q.state = 'roam'; q.wa = q.a; q.rest = 0; q.chaseT = 0; q.cd = 0; q.stun = 0; q.sick = 0; q.flee = 0; W.followChain(q); return q; }
  function populate() {
    const p = S.player, pc = p.center || p;
    // 近くの区画を作っておく(実のなる株や巣を知るため)
    const ptx = Math.floor(pc.x / TILE), pty = Math.floor(pc.y / TILE);
    for (let y = pty - 3; y <= pty + 3; y++) for (let x = ptx - 3; x <= ptx + 3; x++) gen(x, y);
    // 甲虫
    S.beetles = S.beetles.filter(b => Math.hypot(b.x - pc.x, b.y - pc.y) < 1900 || b.gone);
    let nb = S.beetles.filter(b => Math.hypot(b.x - pc.x, b.y - pc.y) < 1300).length;
    while (nb < 12) { const at = spotAround(pc, 650, 1300, 80); if (!at) break; S.beetles.push(newBeetle(at)); nb++; }
    // 大きな肉食: 巣から遠いところに、まわりに 2 頭まで
    S.preds = S.preds.filter(q => q.state === 'chase' || Math.hypot(q.x - pc.x, q.y - pc.y) < 2900);
    const np = S.preds.filter(q => Math.hypot(q.x - pc.x, q.y - pc.y) < 2200).length;
    if (np < 2) { const at = spotAround(pc, 1300, 2000, 140); if (at && Math.hypot(at.x - W.HOME.x, at.y - W.HOME.y) > 900) S.preds.push(newPred(at)); }
    // 甲羅のある草食の群れ: 近くの巣ごとに
    for (const g of R.gen.values()) for (const n of g.nests) if (!n.home) {
      const d = Math.hypot(n.x - pc.x, n.y - pc.y);
      if (d < 2000 && !S.herds.has(n.id)) { const herd = []; for (let i = 0; i < 4; i++) { const a = i * 1.6 + Math.random(); herd.push({ x: n.x + Math.cos(a) * 130, y: n.y + Math.sin(a) * 110, a: a + 2, v: 0, sc: .74 + Math.random() * .1, t: Math.random() * 9, walk: 0, seed: Math.random() * 50, wa: a, home: n }); } S.herds.set(n.id, herd); }
      else if (d > 2800 && S.herds.has(n.id)) { for (const g of S.herds.get(n.id)) g.removed = true; S.herds.delete(n.id); }
      else if (S.herds.has(n.id)) {   // 減った群れは、しばらくすると巣で子が生まれて戻る
        const h = S.herds.get(n.id);
        if (h.length < 4 && h.regen && T > h.regen) { const a = Math.random() * 6.3; h.push({ x: n.x + Math.cos(a) * 40, y: n.y + Math.sin(a) * 40, a, v: 0, sc: .5 + Math.random() * .08, t: 0, walk: 0, seed: Math.random() * 50, wa: a, home: n }); h.regen = h.length < 4 ? T + 45 : 0; }
      }
    }
  }

  /* ---------- 進行 ---------- */
  const uphill = (x, y) => Math.atan2(W.shoreF(x, y + 10) - W.shoreF(x, y - 10), W.shoreF(x + 10, y) - W.shoreF(x - 10, y));
  // 水ぎわでの向き: 行きたい向きが水に入るなら、岸に沿う 2 つの向きのうち近い方へ変え、水に近いほど陸側へ寄せる
  function shoreSteer(x, y, want, f) {
    const up = uphill(x, y), t1 = up + Math.PI / 2, t2 = up - Math.PI / 2;
    const tan = Math.cos(angd(t1, want)) >= Math.cos(angd(t2, want)) ? t1 : t2;
    return tan + angd(tan, up) * Math.max(.15, Math.min(1, (45 - f) / 40));
  }
  const angd = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
  const SPEED = { sprawl: 135, balance: 178, upright: 108 };
  function ripple(x, y, s, amp, life) {
    const f = W.shoreF(x, y); if (f >= 0) return;
    S.ripples.push({ x, y, t: T, s, amp, life, rmax: Math.max(8, -f * .75) });
    if (S.ripples.length > 150) S.ripples.shift();
  }
  function onStep(c, L) {
    const f = W.shoreF(L.foot[0], L.foot[1]);
    if (f < 0) { ripple(L.foot[0], L.foot[1], c.len / 250, 1, 1.6); return; }   // 水の中の一歩は、足あとの代わりに波紋
    const g = R.gen.get(Math.floor(L.foot[0] / TILE) + ',' + Math.floor(L.foot[1] / TILE));
    if (g && g.moss.some(m => Math.hypot(L.foot[0] - m[0], L.foot[1] - m[1]) < m[2] * .75)) return;
    S.prints.push({ x: L.foot[0], y: L.foot[1], a: c.a + (c.pp.biped > .5 ? 0 : L.side * .25 * (L.fore ? 1 : -1)), s: c.len / 260 * (c.pp.biped > .5 ? 1.05 : .95), toes: c.pp.biped > .5 ? 3 : (L.fore ? 4 : 5), wet: Math.max(0, Math.min(1, Math.max(1 - f / 80, (c.wet || 0) * .9))), fade: 1, t: T });
    if (S.prints.length > 260) S.prints.shift();
  }
  const onScreen = o => Math.abs(o.x - cam.x) * zoom < R.cvs.clientWidth / 2 + 80 && Math.abs(o.y - cam.y) * zoom < R.cvs.clientHeight / 2 + 80;
  function startEat(q, c, t, full) { q.state = 'eat'; q.eatC = c; q.eatT = t; q.fullK = full; q.tgt = null; }
  function killGrazer(q, g) {
    g.dead = true;
    for (const h of S.herds.values()) { const i = h.indexOf(g); if (i >= 0) { h.splice(i, 1); h.regen = T + 45; } }
    const c = { kind: 'grazer', x: g.x, y: g.y, a: g.a, sc: g.sc, seed: g.seed, t: g.t, walk: 0, v: 0, dead: true, tuck: 1, meat: 10, age: 0 };
    S.carcasses.push(c); startEat(q, c, 10, 45);
    if (onScreen(g) && !S.hints.kill) { S.hints.kill = 1; toast('', tt('cr.fx.kill')); }
  }
  function update(dt) {
    T += dt;
    const p = S.player, K = G.keys, tr = S.tr;
    S.inv -= dt; S.abCd -= dt; S.dashCd -= dt; S.dashT -= dt; S.hideT -= dt;
    p.hide = Math.max(0, Math.min(1, (p.hide || 0) + (S.hideT > 0 ? dt * 2 : -dt * 2)));
    S.popT -= dt; if (S.popT <= 0) { S.popT = .5; populate(); }
    // 体の向きと速さ
    if (S.dead > 0) { S.dead -= dt; if (S.dead <= 0) respawn(); }
    else {
      let want = p.a, thr = 0;
      const kx = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0), ky = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0);
      if (kx || ky) { want = Math.atan2(ky, kx); thr = 1; }
      else if (G.ptr.active) {
        const wx = cam.x + (G.ptr.sx - R.cvs.clientWidth / 2) / zoom, wy = cam.y + (G.ptr.sy - R.cvs.clientHeight / 2) / zoom;
        const d = Math.hypot(wx - p.x, wy - p.y); want = Math.atan2(wy - p.y, wx - p.x); thr = Math.max(0, Math.min(1, (d - 12) / 70));
      }
      const depth = W.depthAt(p.x, p.y), water = depth > 3 ? Math.min(1.05, .6 + .15 * (tr.flag || 0)) : 1;
      let vmax = (p.kind === 'slime' ? 118 : SPEED[p.pose]) * water * S.speedK;
      if (S.dashT > 0) { vmax *= 2.3; thr = 1; }
      const turn = (p.pp.biped > .5 ? 4.6 : 3.4) * (tr.cilia ? 1.35 : 1), diff = angd(p.a, want);
      if (thr > 0) p.a += Math.max(-turn * dt, Math.min(turn * dt, diff));
      const tv = vmax * thr * (.3 + .7 * Math.max(0, Math.cos(diff)));
      p.v += (tv - p.v) * (1 - Math.exp(-dt * 6));
      p.x += Math.cos(p.a) * p.v * dt; p.y += Math.sin(p.a) * p.v * dt;
      if (p.kx) { p.x += p.kx * dt; p.y += p.ky * dt; p.kx *= Math.exp(-dt * 5); p.ky *= Math.exp(-dt * 5); }
    }
    tickTetra(p, dt);
    p.hurt = Math.max(0, (p.hurt || 0) - dt * 2);
    // 食べる(食性で食べられる物が決まる)
    const diet = tr.diet;
    if (!(S.dead > 0) && p.mouth) {
      if (diet !== 'carn') for (const list of S.berries.values()) for (const b of list) if (!b.gone && Math.abs(b.x - p.mouth.x) < 22 && Math.hypot(b.x - p.mouth.x, b.y - p.mouth.y) < (p.kind === 'slime' ? 20 : 11)) { b.gone = true; b.t = 30; eat(1, 5); }
      if (diet !== 'herb') for (const b of S.beetles) if (!b.gone && Math.hypot(b.x - p.mouth.x, b.y - p.mouth.y) < 22 * b.sc + (p.kind === 'slime' ? 10 : 0)) { b.gone = true; b.t = 7; eat(2, 14); }
    }
    for (const list of S.berries.values()) for (const b of list) if (b.gone) { b.t -= dt; if (b.t <= 0) b.gone = false; }
    // 甲虫: うろつき、近づかれると逃げる
    for (const b of S.beetles) {
      if (b.gone) { b.t -= dt; if (b.t <= 0) { const at = spotAround(p, 700, 1200, 80); if (at) Object.assign(b, newBeetle(at)); else b.t = 1; } continue; }
      b.t += dt; b.freeze -= dt;
      if (b.freeze > 0) { b.v = 0; continue; }
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      let v = 28, want = (b.wa += (Math.random() - .5) * dt * 3);
      const hunter = S.preds.find(q => q.tgt === b && Math.hypot(q.x - b.x, q.y - b.y) < 220);
      const flee = (d < 150 && !(S.dead > 0)) || !!hunter;
      if (flee) { const fx = hunter || p; want = Math.atan2(b.y - fx.y, b.x - fx.x) + Math.sin(T * 5 + b.sc * 9) * .6; v = 104; b.food = null; }
      else {
        // 食べ物探し: 食べ残しの肉か、地面の実へ向かい、着いたら少しのあいだ食べる
        b.think = (b.think || 0) - dt; b.munch = (b.munch || 0) - dt;
        if (b.think <= 0) {
          b.think = .5 + Math.random() * .4; b.food = null;
          let bd = 1e9;
          for (const c of S.carcasses) { const dd = Math.hypot(c.x - b.x, c.y - b.y); if (c.meat > 0 && dd < 340 && dd < bd) { bd = dd; b.food = c; } }
          if (!b.food) for (const list of S.berries.values()) for (const be of list) { if (be.gone) continue; const dd = Math.abs(be.x - b.x) + Math.abs(be.y - b.y); if (dd < 220 && dd < bd) { bd = dd; b.food = be; } }
        }
        const fo = b.food;
        if (fo && (fo.gone || (fo.meat != null && fo.meat <= 0))) b.food = null;
        else if (fo) {
          const dd = Math.hypot(fo.x - b.x, fo.y - b.y), reach = fo.meat != null ? 34 * fo.sc + 8 : 12;
          if (dd > reach) { want = Math.atan2(fo.y - b.y, fo.x - b.x); v = 44; }
          else { v = 0; want = Math.atan2(fo.y - b.y, fo.x - b.x);
            if (fo.meat != null) fo.meat -= dt * .15;
            else if (b.munch <= 0) { fo.gone = true; fo.t = 30; b.munch = 1.4; b.food = null; } }
        }
        if (b.munch > 0) v = 0;
      }
      // 水には入らない。逃げるときは岸に沿って走り、うろつくときは向きそのものを陸へ変える(水ぎわで行ったり来たりしない)
      const fb = W.shoreF(b.x, b.y);
      if (fb < 70) {
        const ah = W.shoreF(b.x + Math.cos(want) * 30, b.y + Math.sin(want) * 30);
        if (fb < 0) { want = uphill(b.x, b.y); v = Math.max(v, 60); }
        else if (ah < 40 || fb < 40) { want = flee ? shoreSteer(b.x, b.y, want, fb) : uphill(b.x, b.y) + (Math.random() - .5) * .9; if (!flee) b.wa = want; }
      }
      b.a += Math.max(-6 * dt, Math.min(6 * dt, angd(b.a, want)));
      b.v += (v - b.v) * (1 - Math.exp(-dt * 8));
      b.x += Math.cos(b.a) * b.v * dt; b.y += Math.sin(b.a) * b.v * dt; b.walk += b.v * dt / 30;
    }
    // 甲羅のある草食: 巣のまわりで草を食む。肉食が来ると逃げ、噛まれると甲羅に首と脚を引っこめて耐える
    for (const herd of S.herds.values()) for (const g of herd) {
      g.t += dt; g.tuckT = (g.tuckT || 0) - dt;
      const pr = S.preds.find(q => Math.hypot(q.x - g.x, q.y - g.y) < 320 && q.state !== 'eat' && !(q.full > 0));
      let want = g.wa, v = 0;
      if (g.tuckT > 0) v = 0;
      else if (pr) { want = Math.atan2(g.y - pr.y, g.x - pr.x); v = 46; g.graze = false; }
      else { if (Math.random() < dt * .25) g.graze = !g.graze; g.wa += (Math.random() - .5) * dt; if (Math.hypot(g.x - g.home.x, g.y - g.home.y) > 240) g.wa = Math.atan2(g.home.y - g.y, g.home.x - g.x); want = g.wa; v = g.graze ? 0 : 16; }
      g.tuck = Math.max(0, Math.min(1, (g.tuck || 0) + (g.tuckT > 0 ? dt * 5 : -dt * .8)));
      g.a += Math.max(-1.2 * dt, Math.min(1.2 * dt, angd(g.a, want)));
      g.v += (v - g.v) * (1 - Math.exp(-dt * 3)); g.x += Math.cos(g.a) * g.v * dt; g.y += Math.sin(g.a) * g.v * dt; g.walk += g.v * dt / 30;
    }
    // 仲間(雑食の特技): 少しのあいだ後ろについてくる。近くに甲虫がいれば捕まえて食べる
    for (const k of S.kin) {
      k.life -= dt;
      let tx = p.x - Math.cos(p.a + k.off) * 140, ty = p.y - Math.sin(p.a + k.off) * 140, sp = 150;
      const bug = S.beetles.find(b => !b.gone && Math.hypot(b.x - k.x, b.y - k.y) < 170);
      if (bug) { tx = bug.x; ty = bug.y; sp = 175; if (k.mouth && Math.hypot(bug.x - k.mouth.x, bug.y - k.mouth.y) < 18 * bug.sc + 6) { bug.gone = true; bug.t = 8; if (onScreen(k)) SFX.play('eat'); } }
      const d = Math.hypot(tx - k.x, ty - k.y), want = Math.atan2(ty - k.y, tx - k.x);
      k.a += Math.max(-4 * dt, Math.min(4 * dt, angd(k.a, want)));
      k.v += ((d > (bug ? 4 : 30) ? sp : 0) - k.v) * (1 - Math.exp(-dt * 4)); k.x += Math.cos(k.a) * k.v * dt; k.y += Math.sin(k.a) * k.v * dt; tickTetra(k, dt);
    }
    S.kin = S.kin.filter(k => k.life > 0);
    // 大きな肉食: 一番ねらいやすい獲物(自分・仲間・甲羅のある草食・甲虫)を見つけて追う。しとめたら食べ、
    // 食べ終えるとしばらく満腹で何も襲わない。時間がたつか、巣や水に逃げこまれるとあきらめる。毒をもらうとしばらく近寄らない
    const safe = Math.hypot(p.x - W.HOME.x, p.y - W.HOME.y) < 62 + 90;
    const preyOk = (o, k) => W.shoreF(o.x, o.y) >= 10 && (k === 'player' ? !(S.dead > 0) && S.inv <= 0 && !safe : k === 'kin' ? o.life > 0 : k === 'grazer' ? !o.dead && !o.removed : !o.gone);
    for (const q of S.preds) {
      q.cd -= dt; q.rest -= dt; q.stun -= dt; q.sick -= dt; q.flee -= dt; q.full = (q.full || 0) - dt;
      const dq = o => Math.hypot(o.x - q.x, o.y - q.y);
      const able = q.rest <= 0 && q.sick <= 0 && q.stun <= 0 && q.full <= 0;
      if (q.state === 'chase') {
        q.chaseT += dt; const t = q.tgt, d = t ? dq(t) : 1e9;
        if (!able || !t || !preyOk(t, q.tk) || q.chaseT > (q.tk === 'grazer' ? 18 : 10) || d > 900 || (q.tk === 'player' && S.hideT > 0 && d > 160)) { q.state = 'roam'; q.rest = 3; q.tgt = null; }
      } else if (q.state !== 'eat' && able) {
        // 距離に重みをかけて、一番ねらいやすい相手を選ぶ(甲虫は小さいので後回し)
        let best = null, bs = 1e9;
        const look = (o, k, w, r) => { if (!preyOk(o, k)) return; const d = dq(o); if (d < r && d * w < bs) { bs = d * w; best = [o, k]; } };
        look(p, 'player', 1, S.hideT > 0 ? 110 : 440);
        for (const k of S.kin) look(k, 'kin', .9, 440);
        for (const h of S.herds.values()) for (const g of h) look(g, 'grazer', .8, 480);
        for (const b of S.beetles) look(b, 'beetle', 1.7, 260);
        if (best) {
          q.state = 'chase'; q.chaseT = 0; q.tgt = best[0]; q.tk = best[1];
          if (q.tk === 'player') { if (!S.hints.chase) { S.hints.chase = 1; toast(tt('toast.chase'), tt('cr.chase.d')); } SFX.play('alert'); }
        }
      }
      let want = q.wa, v = 40;
      if (q.stun > 0) v = 0;
      else if (q.flee > 0 || (q.sick > 0 && Math.hypot(q.x - p.x, q.y - p.y) < 480)) { want = Math.atan2(q.y - p.y, q.x - p.x); v = q.flee > 0 ? 120 : 70; }
      else if (q.state === 'eat') {
        // 獲物にかぶりついて、首を左右に振りながら食べる
        const c = q.eatC; q.eatT -= dt;
        if (c) { c.meat -= dt * .8; want = Math.atan2(c.y - q.y, c.x - q.x) + Math.sin(T * 3.2) * .35; v = q.mouth && Math.hypot(c.x - q.mouth.x, c.y - q.mouth.y) > 34 ? 30 : 0; }
        else v = 0;
        if (q.eatT <= 0 || (c && c.meat <= 0)) { q.state = 'roam'; q.full = q.fullK || 40; q.rest = 2; q.eatC = null; }
        // 食事中でも、すぐそばまで来た相手には噛みつく
        if (q.cd <= 0 && q.mouth && preyOk(p, 'player') && Math.hypot(p.x - q.mouth.x, p.y - q.mouth.y) < 70) { q.cd = 1.6; predBite(q); }
      }
      else if (q.state === 'chase' && q.tgt) {
        want = Math.atan2(q.tgt.y - q.y, q.tgt.x - q.x); v = q.tk === 'beetle' ? 120 : 150;
        if (q.tk === 'grazer' && q.mouth) { const md = Math.hypot(q.tgt.x - q.mouth.x, q.tgt.y - q.mouth.y); if (md < 110) v = Math.max(26, Math.min(150, (md - 26) * 2.4 + (q.tgt.v || 0))); }   // 甲羅の獲物には、近づいたら速さを落として噛みつく
      }
      else { q.wa += (Math.random() - .5) * dt * .8; if (Math.hypot(q.x - q.home.x, q.y - q.home.y) > 520) q.wa = Math.atan2(q.home.y - q.y, q.home.x - q.x); want = q.wa; if (q.rest > 0 || q.sick > 0 || q.full > 0) v = 20; }
      { const ax = q.x + Math.cos(want) * 120, ay = q.y + Math.sin(want) * 120, fq = W.shoreF(q.x, q.y);   // 大きな肉食は水に入らない
        if (W.shoreF(ax, ay) < 30 || fq < 40) { want = q.flee > 0 || q.sick > 0 ? shoreSteer(q.x, q.y, want, fq) : uphill(q.x, q.y) + (Math.random() - .5) * .6; if (q.state !== 'chase') q.wa = want; } }
      q.a += Math.max(-2.4 * dt, Math.min(2.4 * dt, angd(q.a, want)));
      q.v += (v - q.v) * (1 - Math.exp(-dt * 3));
      q.x += Math.cos(q.a) * q.v * dt; q.y += Math.sin(q.a) * q.v * dt;
      if (q.kx) { q.x += q.kx * dt; q.y += q.ky * dt; q.kx *= Math.exp(-dt * 4); q.ky *= Math.exp(-dt * 4); }
      tickTetra(q, dt);
      // 噛みつき
      const t = q.tgt;
      if (q.state === 'chase' && q.mouth && q.cd <= 0 && t) {
        const md = Math.hypot(t.x - q.mouth.x, t.y - q.mouth.y);
        if (q.tk === 'kin' && md < 40) { t.life = 0; q.cd = 1.6; startEat(q, null, 3, 12); if (onScreen(q)) SFX.play('bite'); }
        else if (q.tk === 'beetle' && md < 22 * t.sc + 6) { t.gone = true; t.t = 8; q.cd = 1.2; startEat(q, null, 2, 10); if (onScreen(q)) SFX.play('bite'); }
        else if (q.tk === 'grazer' && md < 60 * t.sc + 10) {
          // 甲羅に阻まれることもある。3 回通ると倒れる
          q.cd = 1.25; t.tuckT = 3.5; t.tuck = Math.max(t.tuck || 0, .5);
          const ka = Math.atan2(t.y - q.y, t.x - q.x); t.x += Math.cos(ka) * 6; t.y += Math.sin(ka) * 6;
          if (Math.random() < .55) { t.hp = (t.hp == null ? 3 : t.hp) - 1; if (onScreen(t)) SFX.play('bite'); }
          if (t.hp <= 0) killGrazer(q, t);
        }
        else if (q.tk === 'player' && p.nodes.some((n, i) => i % 2 === 0 && Math.hypot(n.x - q.mouth.x, n.y - q.mouth.y) < 26)) { q.cd = 1.6; q.state = 'roam'; q.tgt = null; predBite(q); }
      }
    }
    // 食べ残し: 肉食・甲虫・自分(肉食か雑食なら)が食べて減り、なくなると甲羅だけが残って、やがて消える
    for (const c of S.carcasses) { c.age += dt; if (c.meat <= 0) c.bones = (c.bones || 0) + dt; }
    S.carcasses = S.carcasses.filter(c => (c.bones || 0) < 45 && Math.hypot(c.x - p.x, c.y - p.y) < 2600);
    S.scavCd -= dt;
    if (diet !== 'herb' && p.mouth && S.scavCd <= 0 && !(S.dead > 0)) for (const c of S.carcasses) {
      if (c.meat > 0 && Math.hypot(c.x - p.mouth.x, c.y - p.mouth.y) < 46 * c.sc + 10) { c.meat -= 1; S.scavCd = .6; eat(1, 6); if (!S.hints.scav) { S.hints.scav = 1; toast('', tt('cr.fx.scavenge')); } break; }
    }
    while (S.ripples.length && T - S.ripples[0].t > S.ripples[0].life) S.ripples.shift();
    // 足あとは時間とともに薄れる
    for (const pr of S.prints) pr.fade = Math.max(0, Math.min(1, 1 - (T - pr.t - 40) / 20));
    while (S.prints.length && S.prints[0].fade <= 0) S.prints.shift();
    // カメラ(目が多いほど広く見える)
    const ctr = p.center || p, k = 1 - Math.exp(-dt * 4);
    const zc = Math.max(.45, Math.min(1.4, Math.min(R.cvs.clientWidth, R.cvs.clientHeight) / 700)) * (1 + .06 * (2 - (tr.eye || 0)));
    zoom += (zc - zoom) * k;
    cam.x += (ctr.x + Math.cos(p.a) * 60 - cam.x) * k;
    cam.y += (ctr.y + Math.sin(p.a) * 60 - cam.y) * k;
    hud();
  }
  function tickTetra(c, dt) {
    // 水: 深さで泳ぎに切り替わり、体はぬれ、動くと波紋と引き波が立つ
    const cn = c.nodes[4], dC = depthBil(cn.x, cn.y), cap = capOf(c);
    c.swim = (c.swim || 0) + ((dC > cap * .8 ? Math.min(1, (dC - cap * .8) / (cap * .5)) : 0) - (c.swim || 0)) * Math.min(1, dt * 2);
    c.wet = dC > 1.5 ? 1 : Math.max(0, (c.wet || 0) - dt / 10);
    if (dC > .8) {
      c.wakeT = (c.wakeT || 0) - dt;
      if (c.wakeT <= 0) {
        const mv = Math.abs(c.v) > 15, h = c.nodes[0], k = c.nodes[1 + (Math.random() * Math.min(10, c.nodes.length - 2) | 0)];
        if (mv) { ripple(h.x + Math.cos(c.a) * 6, h.y + Math.sin(c.a) * 6, c.len / 220, .9, 1.7); ripple(k.x, k.y, c.len / 330, .6, 1.4); c.wakeT = .11; }
        else { ripple(k.x, k.y, c.len / 400, .45, 1.8); c.wakeT = .9 + Math.random(); }
      }
    }
    c.t += dt; c.walk += c.v * dt / c.len * 6;
    if (c.kind === 'slime') { W.tickSlime(c, dt); return; }
    const tp = (c.S.poses || W.POSES)[c.pose], k = 1 - Math.exp(-dt * 3);
    for (const key in tp) c.pp[key] += (tp[key] - c.pp[key]) * k;
    W.followChain(c); W.updateLegs(c, dt, onStep);
  }
  function eat(hp, dna) { S.hp = Math.min(6, S.hp + hp); S.dna += dna; SFX.play('eat'); }
  // 肉食に噛まれたとき、受け継いだ形質が守る。初めて効いた形質は、まとめて一度だけ知らせる
  function predBite(q) {
    const tr = S.tr, p = S.player; if (S.inv > 0 || S.dead > 0) return;
    let dmg = 2; const msg = [];
    const away = Math.atan2(q.y - p.y, q.x - p.x);
    q.rest = 1.4;
    if (tr.spike) { dmg -= tr.spike >= 2 ? 1 : 0; q.rest = 1.4 + tr.spike * 1.2; q.kx = Math.cos(away) * 220; q.ky = Math.sin(away) * 220; if (!S.hints.spike) { S.hints.spike = 1; msg.push(tt('cr.fx.spike')); } }
    if (tr.poison) { q.sick = 14 * tr.poison; SFX.play('poison'); if (!S.hints.poison) { S.hints.poison = 1; msg.push(tt('cr.fx.poison')); } }
    if (tr.electric) { q.stun = .8 + .6 * tr.electric; dmg -= tr.electric >= 2 ? 1 : 0; SFX.play('shock'); ring(q.mouth.x, q.mouth.y, 90, 'rgba(150,225,255,.95)'); if (!S.hints.electric) { S.hints.electric = 1; msg.push(tt('cr.fx.electric')); } }
    hurt(Math.max(1, dmg), q);
    if (msg.length && !(S.dead > 0)) toast('', msg.join(' / '));
  }
  function hurt(n, from) {
    const p = S.player; if (S.inv > 0 || S.dead > 0) return;
    S.hp -= n; S.inv = 1.2; p.hurt = 1; SFX.play('hurt');
    const a = Math.atan2(p.y - from.y, p.x - from.x); p.kx = Math.cos(a) * 260; p.ky = Math.sin(a) * 260;
    if (S.hp <= 0) { S.dead = 2.2; S.deaths++; SFX.play('die'); toast(tt('toast.eaten'), tt('cr.dead.d')); }
  }
  function placePlayer(x, y, a) {
    const p = S.player;
    p.x = x; p.y = y; p.a = a; p.v = 0; p.kx = p.ky = 0;
    if (p.kind !== 'slime') {
      const gap = p.len / (p.nodes.length - 1);
      p.nodes.forEach((n, i) => { n.x = x - Math.cos(a) * i * gap; n.y = y - Math.sin(a) * i * gap; });
      p.legs.forEach(L => { L.foot = null; L.stepping = false; });
    }
    if (p.kind === 'slime') W.resetSlime(p); else W.followChain(p);
  }
  function respawn() {
    placePlayer(W.HOME.x + 70, W.HOME.y + 10, -.5);
    S.hp = 6; S.inv = 3;
    cam.x = S.player.x; cam.y = S.player.y;
  }

  /* ---------- 特技と跳躍 ---------- */
  function ring(x, y, r, col) {
    const d = document.createElement('div'), sx = (x - cam.x) * zoom + R.cvs.clientWidth / 2, sy = (y - cam.y) * zoom + R.cvs.clientHeight / 2, size = r * 2 * zoom;
    d.className = 'crring'; d.style.cssText = `left:${sx}px;top:${sy}px;width:${size}px;height:${size}px;border-color:${col}`;
    $('crfx').appendChild(d); setTimeout(() => d.remove(), 900);
  }
  function ability() {
    if (G.mode !== 'creature' || S.abCd > 0 || S.dead > 0) return;
    const p = S.player, c = p.center || p, d = S.tr.diet;
    if (d === 'carn') {
      for (const q of S.preds) if (Math.hypot(q.x - p.x, q.y - p.y) < 560) { q.state = 'roam'; q.rest = 4; q.flee = 1.3; }
      for (const b of S.beetles) if (!b.gone && Math.hypot(b.x - p.x, b.y - p.y) < 340) b.freeze = 1.8;
      SFX.play('bite'); SFX.play('alert'); ring(c.x, c.y, 560, 'rgba(236,238,234,.9)'); ring(c.x, c.y, 340, 'rgba(236,238,234,.6)'); S.abCd = 12;
    } else if (d === 'herb') {
      S.hideT = 7; SFX.play('call'); ring(c.x, c.y, 200, 'rgba(210,190,150,.9)'); S.abCd = 14;
    } else {
      for (const off of [.5, -.5]) { const k = W.mkCreature(S.tr, p.x - Math.cos(p.a + off) * 220, p.y - Math.sin(p.a + off) * 220, p.a, 'sprawl', .62); k.off = off; k.life = 10; if (k.kind !== 'slime') W.followChain(k); S.kin.push(k); }
      SFX.play('call'); ring(c.x, c.y, 260, 'rgba(236,238,234,.9)'); S.abCd = 16;
    }
    if (!S.hints.ab) { S.hints.ab = 1; toast(abName(d), abDesc(d)); }
  }
  function dash() {
    if (G.mode !== 'creature' || !S.tr.jet || S.dashCd > 0 || S.dead > 0) return;
    S.dashT = .45; S.dashCd = 2.2; SFX.play('dash');
  }

  /* ---------- 表示 ---------- */
  const last = {};
  function traitList(tr) {
    const L = [];
    if (tr.mouth === 'stylet') L.push(tt('cr.t.fangs')); else if (tr.mouth === 'filter') L.push(tt('cr.t.bristles')); else if (tr.mouth === 'pump') L.push(tt('cr.t.sucker'));
    if (tr.spike) L.push(tt('cr.t.spines')); if (tr.poison) L.push(tt('cr.t.poison')); if (tr.electric) L.push(tt('cr.t.electric'));
    if (tr.flag) L.push(tt('cr.t.fin')); if (tr.cilia) L.push(tt('cr.t.agile')); if (tr.jet) L.push(tt('cr.t.jump')); if ((tr.eye || 0) >= 3) L.push(tt('cr.t.eyes'));
    return L;
  }
  function hud() {
    const set = (id, v) => { if (last[id] !== v) { last[id] = v; $(id).textContent = v; } };
    set('crdna', String(S.dna));
    const hp = Math.max(0, Math.ceil(S.hp));
    if (last.hp !== hp) { last.hp = hp; $('crhp').innerHTML = Array.from({ length: 6 }, (_, i) => `<i class="${i < hp ? '' : 'off'}"></i>`).join(''); }
    set('crname', tt('cr.lineage', { name: spName(S.tr.species) }));
    set('crcap', tt('cr.proto') + ' · ' + dietName(S.tr.diet));
    const tl = traitList(S.tr);
    set('crtraits', tl.length ? tt('cr.traits', { list: tl.join(tt('tip.sep')) }) : tt('cr.traits.none'));
    set('bPose', tt('cr.pose') + ': ' + poseName(S.player.pose, S.player));
    const sl = S.player.kind === 'slime'; if (last.sl !== sl) { last.sl = sl; $('bPose').hidden = sl; }   // スライムに脚はないので、姿の切りかえはない
    set('bAbT', tt('cr.ab', { name: abName(S.tr.diet) }) + (S.abCd > 0 ? ' ' + Math.ceil(S.abCd) : ''));
    const dis = S.abCd > 0; if (last.abDis !== dis) { last.abDis = dis; $('bAb').disabled = dis; }
    const jet = !!S.tr.jet; if (last.jet !== jet) { last.jet = jet; $('bJump').hidden = !jet; }
  }

  /* ---------- 入口と出口 ---------- */
  /* info: { species, diet, build } 細胞ステージの終わりの状態(タイトルから入ったときは選んだ生き物の最初の状態) */
  function start(info) {
    if (!initGL()) { toast('', tt('cr.nogl')); return false; }
    const b = info.build || {};
    const tr = S.tr = { species: info.species || 'tardi', diet: info.diet || 'omni', mouth: b.mouth, spike: b.spike || 0, poison: b.poison || 0, electric: b.electric || 0, flag: b.flagella || 0, cilia: b.cilia || (PLAYABLE[info.species] && PLAYABLE[info.species].turn ? 1 : 0), jet: b.jet || 0, eye: b.eye || 0 };
    S.speedK = 1 + .07 * (Math.max(1, speedPts(b, tr.species)) - 1);
    S.player = W.mkCreature(tr, W.HOME.x + 70, W.HOME.y + 10, -.5, S.player && S.player.kind !== 'slime' ? S.player.pose : 'sprawl');
    if (S.player.kind !== 'slime') W.followChain(S.player);
    S.kin = []; S.prints = []; S.ripples = []; S.carcasses = []; S.hp = 6; S.dna = 0; S.inv = 3; S.dead = 0; S.abCd = 0; S.hideT = 0; S.dashT = 0; S.hints = {};
    S.preds = []; S.beetles = []; S.herds.clear(); S.popT = 0;
    cam.x = S.player.x; cam.y = S.player.y; zoom = Math.max(.45, Math.min(1.4, Math.min(innerWidth, innerHeight) / 700));
    G.mode = 'creature'; G.phase = 'creature'; G.ptr.active = false; G.keys = {};
    document.body.classList.add('creature'); document.body.classList.remove('playing');
    show('title', false); show('result', false); show('pause', false); show('editor', false);
    for (const k in last) delete last[k];
    R.first = true;
    toast(tt('cr.start'), startDesc(tr.diet) + ' ' + (S.player.kind === 'slime' ? tt('cr.start.slime') : tt('cr.start.pose')));
    return true;
  }
  function exit() { document.body.classList.remove('creature'); G.phase = 'cell'; }
  function cyclePose() { const order = ['sprawl', 'balance', 'upright'], p = S.player; if (p.kind === 'slime') return; p.pose = order[(order.indexOf(p.pose) + 1) % 3]; hud(); }
  function frame(dt) {
    if (!ok) return;
    if (G.lite) R.lite = true;
    if (G.mode === 'creature') update(dt);
    render();
  }
  return { start, exit, frame, cyclePose, ability, dash, placePlayer, get S() { return S; }, get R() { return R; }, get cam() { return cam; } };
})();
