'use strict';
/* ---------- クリーチャーステージ: GPU で描く部分 ----------
   上から見下ろす写真のような絵を、毎フレーム動かしながら描く。
   - 地面(砂・苔・水の底)と、動かない小物(草・小石・小枝・落ち葉)は、512 単位の区画ごとに一度だけ描いてテクスチャにしておく
   - 毎フレーム描くのは、水のゆらぎと光の網目、生き物の影、生き物、足あと、レンズの仕上げだけ
   - 体はすべて「上下につぶせる楕円体」の集まりで、1 個ずつ四角形に描いて画素ごとに高さと向きを計算する(球の代役)
   - 影は、太陽の向きに沿って物を地面へ投影したときの「その点の真上を光がさえぎる最も高い所」を記録した地図から求める */
const CRGL = (() => {
  const COMMON = `
precision highp float; precision highp int;
const vec3 SUN = normalize(vec3(-.52, -.62, .58));
const vec2 SH = vec2(.52 / .58, .62 / .58);
const vec3 SUNC = vec3(1., .93, .80) * 1.3;
const vec3 SKYC = vec3(.58, .63, .70) * .5;
float h21(vec2 p) { uvec2 q = uvec2(ivec2(floor(p)) + 1048576); uint h = (q.x * 1597334677u) ^ (q.y * 3812015801u); h ^= h >> 15; h *= 0x2c1b3c6du; h ^= h >> 12; return float(h) / 4294967295.; }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p, int o) { float s = 0., a = .5, t = 0.; for (int i = 0; i < 6; i++) { if (i >= o) break; s += vn(p) * a; t += a; p = p * 2.03 + vec2(17.1, 9.3); a *= .5; } return s / t; }
vec2 wor(vec2 p) { vec2 i = floor(p), f = fract(p); float f1 = 8., f2 = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); vec2 o = vec2(h21(i + g), h21(i + g + 31.)); float d = length(g + o - f); if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; }
  return vec2(f1, f2); }
float lum(vec3 c) { return dot(c, vec3(.3, .55, .15)); }
// 水ぎわからの距離(正が陸)。JS の CRW.shoreF と同じ式
float shoreF(vec2 p) { return (fbm(p / 1300., 3) - .43) * 1700. + (fbm(p / 180., 3) - .5) * 70.; }
const vec3 WK = vec3(.060, .034, .040);        // 水が光を吸う強さ(赤から先に消える)
const vec3 WCOL = vec3(.070, .125, .110);      // 深い所で散った光の色
// 風で立つ波: 向きと長さの違う 4 つの波を重ね、突風のむらで強弱をつける。xy = 水面の傾き, z = むら
vec3 waveG(vec2 p, float t) {
  float gust = .35 + 1.15 * fbm(p / 170. + t * vec2(.030, .018), 2);
  vec2 q = p + (vec2(fbm(p / 64., 2), fbm(p / 64. + 7.7, 2)) - .5) * 22.;
  vec2 g = vec2(0.), d; float k;
  d = vec2(.85, .53); k = 6.2832 / 38.; g += d * .055 * cos(dot(d, q) * k - t * k * 38.);
  d = vec2(.57, .82); k = 6.2832 / 24.; g += d * .050 * cos(dot(d, q) * k - t * k * 30. + 1.7);
  d = vec2(.98, .20); k = 6.2832 / 15.; g += d * .042 * cos(dot(d, q) * k - t * k * 24. + 4.1);
  d = vec2(.30, .95); k = 6.2832 / 9.;  g += d * .032 * cos(dot(d, q) * k - t * k * 19. + 2.3);
  return vec3(g * gust, gust);
}
// 細かいさざ波(きらめき用)
vec2 fineG(vec2 p, float t, float gust) {
  vec2 q = p / 2.7 + t * vec2(1.6, -1.1); float e = .35;
  float s0 = vn(q), sx = vn(q + vec2(e, 0)), sy = vn(q + vec2(0, e));
  return vec2(sx - s0, sy - s0) / (e * 2.7) * .9 * gust;
}
// 底に映る光の網目: ゆがめた 2 枚の網(ボロノイの境目)を別々に流して重ねる。浅いほど細く明るく、深いほどぼやけて弱い
float causAt(vec2 p, float t, float d) {
  vec2 q = p / 14. + (vec2(vn(p / 38. + t * .06), vn(p / 38. + 5.1 - t * .05)) - .5) * 1.7;
  vec2 w1 = wor(q + t * vec2(.20, .12)), w2 = wor(q * 1.33 + 9.2 - t * vec2(.15, .19));
  float k = mix(90., 14., clamp(d / 22., 0., 1.));
  float e1 = w1.y - w1.x, e2 = w2.y - w2.x;
  float c = exp(-e1 * e1 * k) * .85 + exp(-e2 * e2 * k) * .6;
  return c * smoothstep(0., .45, d) * exp(-d * .035);
}
// 水面: 空(雲)の映りこみと、太陽のきらめき
vec3 waterTop(vec3 below, vec2 p, vec2 g, float t, float sh) {
  vec3 n = normalize(vec3(-g, 1.));
  float refl = clamp(.045 + 1.9 * (1. - n.z), 0., .3);
  vec3 R = reflect(vec3(0., 0., -1.), n);
  float cl = fbm(p / 620. + R.xy * 3. + t * vec2(.006, .003), 3);
  vec3 sky = mix(vec3(.48, .60, .80), vec3(1.15, 1.13, 1.08), smoothstep(.42, .74, cl)) * 1.1;
  vec3 c = mix(below, sky, refl);
  float sp = max(dot(n, normalize(SUN + vec3(0., 0., 2.2))), 0.);
  return c + SUNC * (pow(sp, 900.) * 12. + pow(sp, 70.) * .03) * sh;
}
`;
  // 影の地図: 地面の点 g の真上(太陽へ向かう線上)をさえぎる最も高い所を読む。h より高ければ影
  const SHADOW_FN = `
uniform sampler2D uSh; uniform vec4 uShM;   // xy: 地図の左下の世界座標, zw: 1/大きさ
// 高さは -64〜400 を 0〜1 に詰めて記録してある(水の底より下の物も影を落とせるように)。0 は「何もない」
float shH(vec2 g) { vec2 uv = (g - uShM.xy) * uShM.zw; if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return -1e3; float v = texture(uSh, uv).r; return v < .002 ? -1e3 : v * 464. - 64.; }
float occ(float c, float h) { return c > -60. ? step(h + 3.5, c) : 0.; }   // 何もない所は影にしない
float shadowAt(vec2 p, float h) {
  vec2 g = p + h * SH; float c = shH(g); float pen = clamp((c - h) * .025, 1.2, 9.);
  float s = occ(c, h) + occ(shH(g + vec2(pen, 0)), h) + occ(shH(g - vec2(pen, 0)), h) + occ(shH(g + vec2(0, pen)), h) + occ(shH(g - vec2(0, pen)), h);
  return 1. - s / 5.;
}`;
  const QUAD_VS = `#version 300 es
in vec2 aC; out vec2 vUV; void main() { vUV = aC * .5 + .5; gl_Position = vec4(aC, 0, 1); }`;

  /* --- 区画を描く: 地面 --- */
  const BAKE_FS = `#version 300 es
${COMMON}
${SHADOW_FN}
uniform vec2 uO; uniform float uS, uTex;
uniform vec3 uMoss[24]; uniform int uNMoss; uniform vec3 uNest[4]; uniform int uNNest;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main() {
  vec2 p = uO + gl_FragCoord.xy / uTex * uS;
  float f = shoreF(p);
  float big = fbm(p / 220., 4);
  float Z = (f > 0. ? f * .05 : f * .085) + (big - .5) * 10.;
  float depth = f < 0. ? max(-Z, .06) : 0.;     // 水ぎわは f = 0 ちょうど(JS の depthAt と同じ)
  // 砂の波紋(陸は風で、水の底は岸に平行に寄せる波で)と、細かい粒
  float ptch = smoothstep(.42, .62, fbm(p / 150., 3));
  float warp = (fbm(p / 50., 3) - .5) * 16.;
  vec2 rd = vec2(.82, .57) / 7.5 * 6.2832;
  if (f < 0.) { vec2 gr = vec2(shoreF(p + vec2(6, 0)) - shoreF(p - vec2(6, 0)), shoreF(p + vec2(0, 6)) - shoreF(p - vec2(0, 6))); rd = normalize(gr + 1e-4) / 9. * 6.2832; }
  float ph = dot(p, rd) + warp;
  float rA = f > 0. ? .32 * smoothstep(40., 160., f) * ptch : .6 * smoothstep(-6., -60., f) * smoothstep(-420., -200., f);
  vec2 dZ = rd * (cos(ph) + .7 * cos(2. * ph)) * rA;
  float e = .6;
  float g0 = vn(p * 1.6), gx = vn((p + vec2(e, 0)) * 1.6), gy = vn((p + vec2(0, e)) * 1.6);
  dZ += vec2(gx - g0, gy - g0) / e * .55;
  // 苔
  float moss = 0., lump = 0.;
  for (int i = 0; i < 24; i++) { if (i >= uNMoss) break; vec3 c = uMoss[i]; float d = length(p - c.xy); if (d > c.z * 2.) continue;
    float sd = h21(floor(c.xy)) * 40.;   // 形のむらは苔の位置で決める(区画ごとに並び順が違っても、境目で形がずれない)
    float ed = (fbm(p / 46. + sd * 7.3, 3) - .5) * c.z * 1.5 + (fbm(p / 12. + sd * 3.1, 2) - .5) * c.z * .5;
    moss = max(moss, smoothstep(c.z, c.z * .55, d + ed)); }
  if (moss > .02) { float brk = fbm(p / 7., 2); moss = clamp((moss - .5) * 2.4 + (brk - .5) * 1.6 + .5, 0., 1.); lump = fbm(p / 16., 3); }
  vec3 alb;
  float gloss, wet = 0.;
  if (moss > .01) {
    vec2 w0 = wor(p / 2.3), wx = wor((p + vec2(e, 0)) / 2.3), wy = wor((p + vec2(0, e)) / 2.3);
    float b0 = pow(1. - clamp(w0.x, 0., 1.), 1.5) * 1.8, bx = pow(1. - clamp(wx.x, 0., 1.), 1.5) * 1.8, by = pow(1. - clamp(wy.x, 0., 1.), 1.5) * 1.8;
    dZ = mix(dZ, vec2(bx - b0, by - b0) / e * 1.4 + vec2(fbm((p + vec2(2, 0)) / 16., 3) - lump, fbm((p + vec2(0, 2)) / 16., 3) - lump) * 3., moss);
    float tip = pow(1. - clamp(w0.x, 0., 1.), 2.), v = fbm(p / 20., 2);
    vec3 mc = vec3(.13 + .14 * v + .10 * tip, .20 + .12 * v + .09 * tip, .06 + .04 * v) * (.72 + .5 * lump);
    float dead = smoothstep(.55, .3, fbm(p / 26., 2));
    mc = mix(mc, vec3(.34, .28, .15), dead * .6);
    vec3 sandc = vec3(.86, .75, .58);
    alb = mix(sandc, mc, moss); gloss = .22 * moss;
  }
  // 巣の盛り土
  for (int i = 0; i < 4; i++) { if (i >= uNNest) break; vec3 c = uNest[i]; vec2 d = p - c.xy; float r = length(d); if (r > c.z + 50.) continue;
    float k1 = exp(-pow((r - c.z) / 16., 2.)) * 6., k2 = exp(-pow(r / (c.z * .7), 2.)) * 3.;
    dZ += d / max(r, 1.) * (-2. * (r - c.z) / 256. * k1 + 2. * r / pow(c.z * .7, 2.) * k2); }
  if (moss <= .01) {
    float var = fbm(p / 70., 3), org = fbm(p / 160., 3);
    alb = vec3(.86, .75, .58) * (.84 + .3 * var) * (1. - smoothstep(.55, .8, org) * vec3(.22, .24, .28));
    float hs = h21(p * .9 + 7.), hs2 = h21(p * .9 + 91.);
    if (hs < .035) alb = vec3(.30, .27, .24); else if (hs < .06) alb = vec3(.95, .93, .88); else if (hs < .072) alb = vec3(.62, .40, .27); else if (hs2 < .02) alb = vec3(.45, .44, .40);
    float wetw = 70. + (fbm(p / 90., 2) - .5) * 60.;
    wet = clamp(1. - f / wetw, 0., 1.); wet = pow(wet, .7) * step(-2., f);
    gloss = clamp(1. - f / 10., 0., 1.) * step(-2., f);
    // 漂着物の帯
    float band = exp(-pow((f - wetw * .9) / 9., 2.));
    if (h21(p * .7 + 333.) < .09 * band) alb *= .35;
    float wetA = f < 0. ? .62 : min(wet, .7);     // 水の底の砂もぬれて暗い(水ぎわの陸だけが暗くなりすぎないように)
    alb *= 1. - wetA * .5; alb *= 1. + wetA * vec3(-.03, -.01, .02);
    gloss = max(gloss, wet * .35);
    if (f < 0.) {
      alb *= mix(vec3(1.), vec3(.64, .69, .55), smoothstep(1., 24., depth));                   // 深い所には細かい泥
      float alg = smoothstep(.56, .74, fbm(p / 42. + 5.3, 3)) * smoothstep(2., 10., depth);
      alb = mix(alb, vec3(.21, .28, .11) * (.75 + .5 * vn(p / 3.)), alg * .75);                 // 藻の膜
      if (h21(p * .8 + 51.) < .03) alb *= .55;                                                   // 沈んだ細かなごみ
    }
  }
  vec3 n = normalize(vec3(-dZ, 1.));
  float ndl = max(dot(n, SUN), 0.);
  float hb = -depth;                             // 水の底は水面(0)より下
  float sh = shadowAt(p, hb);
  // 近くの小物による暗がり
  float ao = 1.;
  for (int k = 0; k < 6; k++) { float a = float(k) * 1.047; ao -= step(hb + 2., shH(p + vec2(cos(a), sin(a)) * 9.)) * .05; }
  vec3 sky = SKYC * (.55 + .45 * n.z) * ao;
  vec3 sunL = SUNC * ndl * sh;
  vec3 hv = normalize(SUN + vec3(0, 0, 1));
  float spec = pow(max(dot(n, hv), 0.), 10. + gloss * 260.) * (.03 + gloss * .6) * sh;
  vec3 col = alb * (sunL + sky) + spec * SUNC * 1.3;
  float amb = clamp(lum(alb * sky) / max(lum(col), 1e-3), 0., 1.);
  o0 = vec4(col * .5, 1.);
  o1 = vec4(clamp(depth / 40., 0., 1.), gloss, amb, wet);
}`;

  /* --- 楕円体(球の代役)。区画への焼き込み・毎フレームの生き物の両方で使う --- */
  const IMP_VS = `#version 300 es
in vec2 aC; in vec4 a0; in vec4 a1; in vec4 a2; in vec4 a3;
uniform vec4 uView; uniform float uFlip, uPx; uniform int uBake;
out vec2 vD; out vec2 vW; flat out vec4 v0; flat out vec4 v1; flat out vec4 v2; flat out vec4 v3;
void main() {
  float R = max(a1.x, a1.y) * 1.03 + uPx + (uBake == 0 && a0.z < 0. ? min(6., -a0.z * .2) : 0.);   // 水の中の物は、ゆらぐ分だけ広く
  vec2 w = a0.xy + aC * R;
  vD = aC * R; vW = w; v0 = a0; v1 = a1; v2 = a2; v3 = a3;
  gl_Position = vec4((w.x - uView.x) * uView.z - 1., uFlip * ((w.y - uView.y) * uView.w - 1.), 0, 1);
}`;
  const IMP_FS = `#version 300 es
${COMMON}
${SHADOW_FN}
in vec2 vD; in vec2 vW; flat in vec4 v0; flat in vec4 v1; flat in vec4 v2; flat in vec4 v3;
uniform int uBake; uniform float uTime;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main() {
  // 水面より下にある物は、水面の波で屈折して輪郭がゆらぐ(毎フレーム描く生き物だけ)
  if (v1.w > 59.5 && v1.w < 60.5) discard;   // スライムの影だけを落とす形
  vec3 wv = vec3(0.); vec2 vd = vD;
  if (uBake == 0 && v0.z < 2.) { wv = waveG(vW, uTime); vd -= wv.xy * clamp(-v0.z, 0., 30.) * 1.5 * clamp(-v0.z / 3., 0., 1.); }
  float ca = cos(v1.z), sa = sin(v1.z);
  float u = vd.x * ca + vd.y * sa, v = -vd.x * sa + vd.y * ca;
  float rx = v1.x, ry = v1.y, mat = v1.w;
  vec2 e = vec2(u / rx, v / ry); float r2 = dot(e, e);
  float hz = v0.w * min(rx, ry), h; vec3 n;
  if (mat > 52.5 && mat < 53.5) {            // 落ち葉: 先のとがった形、縁が巻き上がる
    float uu = e.x, vv = e.y, hw = pow(max(1. - uu * uu, 0.), .75) * (1. - .22 * uu);
    if (abs(vv) > hw || abs(uu) > 1.) discard;
    float q = abs(vv) / max(hw, .02);
    h = v0.z + 1. + 2.4 * q * q + .8 * (1. - uu * uu);
    vec3 P = vec3(vW, h); n = normalize(cross(dFdx(P), dFdy(P))); if (n.z < 0.) n = -n;
  } else {
    if (r2 > 1.) discard;
    float w = sqrt(1. - r2); h = v0.z + hz * w;
    vec3 nl = normalize(vec3(u / (rx * rx), v / (ry * ry), w / max(hz, .01)));
    n = vec3(nl.x * ca - nl.y * sa, nl.x * sa + nl.y * ca, nl.z);
  }
  vec3 alb = v2.rgb; float gloss = .1, sss = 0., bumpK = 0., wetS = 0., eyeK = 0.;
  vec2 P = vec2(v2.w + u, v + v3.y);         // 体に沿った座標(模様が体に貼りつく)
  float lat = abs(P.y) / max(v3.w, 1.);
  if (mat < 10.5) {                          // 両生類のような皮ふ。模様は細胞ステージの生き物の名残で変わる
    float vv = floor((mat - 10.) * 20. + .5), bandK = 1.; wetS = clamp(((mat - 10.) * 20. - vv) * 4., 0., 1.);   // 端数はぬれ具合
    if (vv < .5) { vec2 w1 = wor(P / 18. + v3.x); alb *= 1. - smoothstep(.42, .30, w1.x) * .55; }                         // クマムシ: まだら
    else if (vv < 1.5) { alb *= 1. - smoothstep(.45, .7, fbm(P / 14. + v3.x, 3)) * .32; bandK = .4; }                    // ワムシ: やわらかなむら
    else if (vv < 2.5) { if (h21(P * .7 + 3.) > .84) alb *= .55; if (h21(P * .7 + 9.) > .9) alb *= 1.25; bandK = .5; }    // ゾウリムシ: 細かい斑点
    else if (vv < 3.5) { alb *= 1. - smoothstep(.5, .85, sin(P.x / 24. + v3.x)) * .5 * (1. - smoothstep(.75, 1., lat)); } // ディディニウム: 横縞
    else if (vv < 4.5) { alb *= 1. - smoothstep(.55, .25, wor(P / 34. + v3.x).x) * .38; bandK = .3; }                    // アメーバ: 大きなにじみ
    else { alb *= .9 + .14 * vn(P / 2.6 + v3.x) + .1 * fbm(P / 26., 2); bandK = 0.; sss = .9; }                       // クマムシの子孫: 細かな粒の、透けるような外皮(うろこはない)
    float band = smoothstep(.5, .66, lat) * smoothstep(.98, .8, lat);
    alb = mix(alb, vec3(.58, .50, .28), band * (1. - v3.z) * bandK);
    if (h21(P * 1.1 + 5.) > .93) alb += .1;
    alb *= 1. + v3.z * .08;
    float mouth = v3.z * smoothstep(.8, .9, lat) * smoothstep(1., .93, lat); alb *= 1. - mouth * .5;
    gloss = .62; sss = max(sss, .5); bumpK = vv > 4.5 ? .3 : 1.;
  } else if (mat < 11.5) {                   // 脚
    wetS = clamp((mat - 11.) * 4., 0., 1.);
    alb *= .9 + .25 * fbm(P / 8., 2);
    if (v3.z >= 3.) alb = mix(alb, vec3(.62, .54, .40), .8);
    gloss = .55; sss = .5; bumpK = .7;
  } else if (mat < 12.5) {                   // 目: 虹彩(または白目)・放射状の筋・ふちの暗い輪・瞳。角膜の照りは、あとで光として足す
    // v3.z = 瞳の形(0 丸、1 前後に長い、2 縦の切れ目、3 まんが風の白目に黒目)、v3.w = 瞳の大きさ
    float pt = v3.z, ps = v3.w > 0. ? v3.w : .38, rad = sqrt(r2);
    vec2 d = e - vec2(pt > 2.5 ? .2 : .1, 0.);                          // 瞳は少し前(進む向き)を見る
    vec2 sc = pt < .5 ? vec2(1.) : pt < 1.5 ? vec2(.72, 1.22) : pt < 2.5 ? vec2(2.8, .78) : vec2(1.);
    float pr = length(d * sc), aa = max(fwidth(pr), .015) * 1.2;
    vec3 iris = v2.rgb;
    if (pt < 2.5) {
      iris *= .72 + .42 * vn(vec2(atan(d.y, d.x) * 5.5, pr * 3.) + v3.x * 7.);
      iris *= mix(1.25, .75, smoothstep(.25, .9, rad));
      iris = mix(iris, iris * .3, smoothstep(.74, .97, rad));
    } else iris *= 1. - .14 * smoothstep(.55, 1., rad);
    alb = mix(iris, vec3(.012), 1. - smoothstep(ps - aa, ps + aa, pr));
    alb *= mix(1., .55, smoothstep(.9, 1., rad));                         // まぶたとの境の影
    gloss = 0.; eyeK = 1.;
  } else if (mat < 13.5) { gloss = .45; sss = .15; }       // とげ・爪
  else if (mat < 14.5) { gloss = .9; sss = .3; }           // 発電器官
  else if (mat < 15.5) { gloss = .75; sss = .2; }          // 毒腺の斑点
  else if (mat < 16.5) { gloss = .4; sss = .7; }           // ひれ・こぶ・唇
  else if (mat < 20.5) {                     // 甲虫
    alb *= 1. - exp(-pow(P.y / .7, 2.)) * .6 * step(v3.z, .5);
    if (h21(P * 2.) > .92) alb *= .8;
    gloss = 1.;
  } else if (mat < 21.5) { gloss = .6; }
  else if (mat < 30.5) {                     // 甲羅: 溝で区切られた甲板
    vec2 w2 = wor(P / 22. + v3.x);
    float groove = 1. - smoothstep(0., .09, w2.y - w2.x);
    float cid = h21(floor(P / 22. + v3.x) + 3.);
    alb *= .88 + .18 * cid + .04 * sin(w2.x * 34.) + .14 * (1. - w2.x);
    alb *= 1. - groove * .55; gloss = .2; sss = .1;
    vec2 wx = wor((P + vec2(.8, 0)) / 22. + v3.x), wy = wor((P + vec2(0, .8)) / 22. + v3.x);
    float g0 = groove, gxx = 1. - smoothstep(0., .09, wx.y - wx.x), gyy = 1. - smoothstep(0., .09, wy.y - wy.x);
    vec2 gr = vec2(gxx - g0, gyy - g0) * 2.;
    n.xy += vec2(gr.x * ca - gr.y * sa, gr.x * sa + gr.y * ca); n = normalize(n);
  } else if (mat < 31.5) {                   // 首や脚の皮ふ
    alb *= .85 + .3 * fbm(P / 6., 2); if (v3.z >= 4.) alb = vec3(.26, .24, .20); gloss = .15; sss = .1; bumpK = .5;
  } else if (mat < 40.5) {                   // 大きな肉食
    alb *= .85 + .3 * fbm(P / 14., 3);
    alb *= 1. - smoothstep(.6, .9, sin(P.x / 21.)) * .35 * (1. - smoothstep(.4, .8, lat));
    if (h21(P * .9) > .95) alb += .06;
    gloss = .35; sss = .1; bumpK = 1.2;
  } else if (mat < 49.5) { alb *= .85 + .3 * fbm(P / 8., 2); gloss = .3; bumpK = .6; }
  else if (mat < 50.5) { alb *= .82 + .36 * vn(vW * 1.4 + v3.x); gloss = v3.z; }          // 小石
  else if (mat < 51.5) { alb *= 1. + .08 * sin(v * 2.2 + v3.x) + (vn(vec2(u * .3, v * 3.) + v3.x) - .5) * .12; gloss = .06; }   // 小枝
  else if (mat < 52.5) { alb *= 1. + .12 * (1. - abs(e.y)); gloss = .18; }                  // 草
  else if (mat < 53.5) {                     // 落ち葉
    float uu = e.x, vv = e.y, hw = pow(max(1. - uu * uu, 0.), .75) * (1. - .22 * uu), q = abs(vv) / max(hw, .02);
    float mid = exp(-pow(vv / .05, 2.)), vein = clamp(cos((abs(vv) * 1.4 - uu) * 9.) - .86, 0., 1.) * 3.;
    float spot = clamp((vn(vd / 5. + v3.x) - .68) * 4., 0., 1.);
    alb *= (1. - mid * .35 - vein * .12 - spot * .35) * (1. - smoothstep(.8, 1., q) * .2); gloss = .1;
  } else if (mat < 54.5) { if (vn(vd * 1.3 + v3.x) > .72) alb *= .55; if (h21(vd * 2. + v3.x) > .85) alb *= .7; gloss = .5; sss = .3; }   // 卵
  else if (mat < 55.5) { if (r2 < .05) alb = vec3(.18, .14, .06); gloss = .9; sss = .4; }  // 木の実
  else if (mat < 56.5) { alb *= 1. + .1 * sin(v * 3. + v3.x); gloss = .05; }               // 巣の枯れ草
  else { float rr = sqrt(r2); alb *= .82 + .3 * (1. - rr) + .12 * vn(vd * 2. + v3.x); gloss = .85; sss = .5; }   // 浮き草
  if (wetS > 0.) { alb *= 1. - .25 * wetS; gloss += .75 * wetS; if (h21(vd * 1.6 + v3.x) > .9) gloss += .9 * wetS; }   // ぬれた皮ふ: 暗く、つやが出て、水滴が光る
  if (bumpK > 0.) {                          // 皮ふのいぼ
    vec2 q0 = P / 2.6;
    float b0 = pow(1. - clamp(wor(q0).x, 0., 1.), 2.), bx = pow(1. - clamp(wor(q0 + vec2(.25, 0)).x, 0., 1.), 2.), by = pow(1. - clamp(wor(q0 + vec2(0, .25)).x, 0., 1.), 2.);
    vec2 gr = vec2(bx - b0, by - b0) * 1.6 * bumpK;
    n.xy -= vec2(gr.x * ca - gr.y * sa, gr.x * sa + gr.y * ca); n = normalize(n);
  }
  float sh = shadowAt(vW, h);
  float ndl = dot(n, SUN);
  float wrap = sss > 0. ? .3 : .05;
  float dif = clamp((ndl + wrap) / (1. + wrap), 0., 1.);
  float ao = mix(.62, 1., smoothstep(0., 20., h));
  vec3 hv = normalize(SUN + vec3(0, 0, 1));
  float spec = pow(max(dot(n, hv), 0.), 10. + gloss * 260.) * (.03 + gloss * .6) * sh;
  vec3 col = alb * (SUNC * dif * sh + SKYC * (.55 + .45 * n.z) * ao) + spec * SUNC * 1.3;
  if (eyeK > 0.) { float ce = max(dot(n, hv), 0.); col += SUNC * (pow(ce, 700.) * 7. + pow(ce, 45.) * .12) * sh + SKYC * .12 * pow(1. - n.z, 2.); }   // ぬれた角膜の、鋭い照りと空の映りこみ
  col += sss * pow(clamp(1. - n.z, 0., 1.), 1.5) * vec3(.30, .14, .07) * .6 * sh;
  if (mat > 13.5 && mat < 14.5) col += vec3(.30, .55, .75) * (.55 + .45 * sin(uTime * 15. + v3.x * 3.)) * .7;
  float amb = clamp(lum(alb * SKYC * (.55 + .45 * n.z) * ao) / max(lum(col), 1e-3), 0., 1.);
  // 水の中か(水面は高さ 0)。陸でも足先は 0 より少し下になるので、場所で確かめる
  float uw = 0.;
  if (h < 1.6) uw = step(shoreF(vW), 0.);
  if (uw > .5 && uBake == 0) {
    if (h < 0.) {                            // 水面より下: 水が色を吸い、底と同じ光の網目が映る
      float d = -h; vec3 Tr = exp(-d * WK * 1.6);
      float cs = causAt(vW, uTime, d);
      col = col * (1. + cs * 1.2 * sh * SUNC) * Tr + WCOL * (1. - Tr) * (.7 + .3 * sh);
      col = waterTop(col, vW, wv.xy + fineG(vW, uTime, wv.z) * .5, uTime, sh);
    }
    col += vec3(.85, .92, 1.) * exp(-h * h / .8) * .2 * (.4 + .6 * sh);   // 水ぎわの明るい線
  }
  gl_FragDepth = 1. - (h + 100.) / 1300.;   // 水の底より下(負の高さ)まで表せるように
  o0 = vec4(col * .5, 1.);
  o1 = vec4(uw > .5 && h < 0. ? clamp(-h / 40., 0., 1.) : 0., gloss, amb, 0.);   // 焼き込み: 水に沈んだ部分は、水の深さとして渡す
}`;

  /* --- 影の地図: 楕円体を太陽の向きに地面へ投影し、その点の真上で光をさえぎる高さを記録する --- */
  const SHD_VS = `#version 300 es
in vec2 aC; in vec4 a0; in vec4 a1;
uniform vec4 uView; uniform float uPx;
out vec2 vG; flat out vec4 v0; flat out vec4 v1;
const vec2 SH = vec2(.52 / .58, .62 / .58);
void main() {
  float hz = a0.w * min(a1.x, a1.y);
  vec2 c = a0.xy + a0.z * SH;
  float R = max(a1.x, a1.y) + hz * length(SH) + uPx;
  vec2 w = c + aC * R; vG = w; v0 = a0; v1 = a1;
  gl_Position = vec4((w.x - uView.x) * uView.z - 1., (w.y - uView.y) * uView.w - 1., 0, 1);
}`;
  const SHD_FS = `#version 300 es
precision highp float;
in vec2 vG; flat in vec4 v0; flat in vec4 v1; out vec4 o;
const vec2 SH = vec2(.52 / .58, .62 / .58);
void main() {
  float ca = cos(v1.z), sa = sin(v1.z), rx = v1.x, ry = v1.y, hz = max(v0.w * min(rx, ry), .01);
  if (v1.w > 52.5 && v1.w < 53.5) { ry *= .9; hz = 3.; }
  vec2 d = vG - v0.xy;
  float u0 = d.x * ca + d.y * sa, w0 = -d.x * sa + d.y * ca;
  float du = -(SH.x * ca + SH.y * sa), dw = -(-SH.x * sa + SH.y * ca);
  float a = du * du / (rx * rx) + dw * dw / (ry * ry) + 1. / (hz * hz);
  float b = 2. * (u0 * du / (rx * rx) + w0 * dw / (ry * ry) - v0.z / (hz * hz));
  float c = u0 * u0 / (rx * rx) + w0 * w0 / (ry * ry) + v0.z * v0.z / (hz * hz) - 1.;
  float D = b * b - 4. * a * c; if (D < 0.) discard;
  float t = (-b + sqrt(D)) / (2. * a); if (t <= -62.) discard;
  o = vec4(min(t + 64., 463.) / 464., 0, 0, 1);
}`;

  /* --- 毎フレーム: 区画を貼り、水を動かし、生き物の影を落とす --- */
  const TILE_VS = `#version 300 es
in vec2 aC; uniform vec4 uView; uniform vec4 uTile; out vec2 vP;
void main() { vec2 w = uTile.xy + uTile.w + (aC * .5 + .5) * (uTile.z - 2. * uTile.w); vP = w;   // 縁(w)を除いた中だけを描き、縁は水のゆがみの読み取りに使う
  gl_Position = vec4((w.x - uView.x) * uView.z - 1., -((w.y - uView.y) * uView.w - 1.), 0, 1); }`;
  const TILE_FS = `#version 300 es
${COMMON}
${SHADOW_FN}
in vec2 vP; uniform sampler2D uA; uniform sampler2D uB; uniform vec4 uTile; uniform float uTime;
out vec4 o;
void main() {
  vec2 uv = (vP - uTile.xy) / uTile.z, p = vP;
  vec4 A = texture(uA, uv), B = texture(uB, uv);
  vec3 col = A.rgb * 2.;
  float depth = B.r * 40., amb = B.b;
  if (depth > .05) {
    // --- 水 ---
    vec3 wv = waveG(p, uTime);
    vec2 g = wv.xy * (.3 + .7 * smoothstep(.05, 3.5, depth));       // 浅い所ほど波は小さい
    // 岸へ寄せる小さな波: 深さの等高線に沿った筋が、浅い方へ進む
    float near = smoothstep(7., .4, depth), crest = 0.;
    vec2 dn = vec2(0.);
    if (near > 0.) {
      float px = 3. / uTile.z;
      dn = vec2(texture(uB, uv + vec2(px, 0)).r - texture(uB, uv - vec2(px, 0)).r, texture(uB, uv + vec2(0, px)).r - texture(uB, uv - vec2(0, px)).r);
      dn /= max(length(dn), 1e-5);                                   // 沖の向き
      float ph = depth * 4.2 + uTime * 2.4 + (fbm(p / 46., 2) - .5) * 6.;
      crest = cos(ph);
      g += dn * .16 * sin(ph) * near * (.4 + .6 * vn(p / 30. - uTime * .2));
    }
    vec2 gf = fineG(p, uTime, wv.z);
    // 底: 波で屈折してゆがんだ位置を読む
    vec2 off = -(g + gf * .15) * depth * 1.5;
    vec2 ruv = clamp(uv + off / uTile.z, .001, .999);
    vec4 Ar = texture(uA, ruv), Br = texture(uB, ruv);
    float dr = max(Br.r * 40., .05);
    vec2 pb = p + off;
    float shb = shadowAt(pb, -dr);                                   // 生き物や浮き草の影は、深さの分だけずれて底に落ちる
    vec3 bot = Ar.rgb * 2. * (Br.b + (1. - Br.b) * shb);
    float c1 = causAt(pb, uTime, dr);
    bot *= 1. + c1 * vec3(1.05, 1., .9) * shb * 1.25 * SUNC;          // 光の網目
    vec3 Tr = exp(-dr * WK * 1.6);
    vec3 wc = bot * Tr + WCOL * (1. - Tr) * (.7 + .3 * shb);
    wc = waterTop(wc, p, g + gf * .5, uTime, shadowAt(p, 0.));
    // 水ぎわ: 寄せる波の頭が白く砕け、細かな泡がたまる
    float edge = smoothstep(1.4, .06, depth);
    if (edge > .01) {                                                // (泡の計算は水ぎわだけ)
      vec2 fw = wor((p + uTime * vec2(2.2, .8)) / 1.9);
      float bub = step(fw.x, .22 + .12 * edge) * step(.5, vn(p / 14. + uTime * .15));
      float brk = smoothstep(.45, .8, vn(p / 26. + uTime * .1));    // 波の頭は所々でだけ砕ける
      float foam = edge * (smoothstep(.8, 1., crest) * brk * (.5 + .5 * vn(p / 3. + uTime)) + bub * .6);
      wc = mix(wc, vec3(.86, .87, .84), clamp(foam, 0., 1.) * .7);
    }
    col = wc;
  } else {
    // --- 陸 ---
    float s = shadowAt(p, 0.);
    col = col * (amb + (1. - amb) * s) * mix(vec3(.9, .97, 1.15), vec3(1.), s);
    // 生き物の足もとの暗がり
    float occ = 0.;
    for (int k = 0; k < 6; k++) { float a = float(k) * 1.047 + .4; occ += step(3., shH(p + vec2(cos(a), sin(a)) * 13.)); }
    col *= 1. - occ / 6. * .3;
    if (B.a > .3) {
      float f = shoreF(p);
      if (f < 30.) {
        // 打ち寄せては引く薄い水の膜。引いたあとの砂は、しばらく空を映して光る
        float vary = .7 + .5 * vn(p / 34.);
        float ph = uTime * .85 + fbm(p / 90., 2) * 8.;
        float lvl = (3. + 12. * (.5 + .5 * sin(ph))) * vary;
        float film = smoothstep(lvl + .9, lvl - .9, f);
        float shine = smoothstep(17. * vary + 4., 17. * vary - 6., f) * (1. - film);
        vec3 wv = waveG(p, uTime);
        vec2 g = wv.xy * .2 + fineG(p, uTime, wv.z) * .3;
        vec3 under = col * (1. - .07 * film);                        // ごく薄い膜なので、色はほとんど吸わない
        col = mix(col, waterTop(under, p, g * film + vec2(.02), uTime, s) + SKYC * .3, film * .9);   // 膜は空を映して少し明るい
        col += SKYC * .5 * shine * (.5 + .5 * vn(p / 9. + uTime * .2)) + SUNC * pow(max(dot(normalize(vec3(-g, 1.)), normalize(SUN + vec3(0, 0, 2.2))), 0.), 400.) * 3. * shine * s;
        float front = exp(-pow((f - lvl) / 1.2, 2.)) * step(.38, vn(p / 2.3 + vec2(uTime * .4, 0.)));
        vec2 fw = wor(p / 1.7 + 9.);
        front = max(front, exp(-pow((f - lvl) / 3., 2.)) * step(fw.x, .18) * .8);
        col = mix(col, vec3(.88, .88, .85), front * .7);
      }
      col *= 1. + (vn(p / 9. + uTime * .3) - .5) * .04 * B.a;        // ぬれた砂のつやが光とともにわずかに揺れる
    }
  }
  o = vec4(col * .5, 1.);
}`;

  /* --- 足あと: くぼみの陰影を、下の色に掛け合わせる(0.5 で変化なし) --- */
  const PRINT_VS = `#version 300 es
in vec2 aC; in vec4 p0; in vec4 p1; uniform vec4 uView; out vec2 vL; flat out vec4 v0; flat out vec4 v1;
void main() { float R = 30. * p0.w; vec2 w = p0.xy + aC * R; vL = aC * R; v0 = p0; v1 = p1;
  gl_Position = vec4((w.x - uView.x) * uView.z - 1., -((w.y - uView.y) * uView.w - 1.), 0, 1); }`;
  const PRINT_FS = `#version 300 es
precision highp float;
in vec2 vL; flat in vec4 v0; flat in vec4 v1; out vec4 o;
const vec3 SUN = normalize(vec3(-.52, -.62, .58));
float dent(vec2 q, float s, float toes) {
  float d = 0.;
  vec2 pq = q / vec2(9., 7.) / s; d -= 2.3 * s * max(0., 1. - dot(pq, pq));
  vec2 rq = q / vec2(13., 11.) / s; d += .35 * s * max(0., 1. - dot(rq, rq)) * step(1., dot(pq, pq));
  for (int k = 0; k < 5; k++) { if (float(k) >= toes) break; float a = (float(k) - (toes - 1.) * .5) * .42; vec2 c = vec2(cos(a), sin(a)) * 13. * s;
    vec2 tq = q - c; float ca = cos(a), sa = sin(a); vec2 t2 = vec2(tq.x * ca + tq.y * sa, -tq.x * sa + tq.y * ca) / vec2(5., 2.4) / s;
    d -= 1.6 * s * max(0., 1. - dot(t2, t2)); }
  return d;
}
void main() {
  float ca = cos(v0.z), sa = sin(v0.z);
  vec2 q = vec2(vL.x * ca + vL.y * sa, -vL.x * sa + vL.y * ca);
  float s = v0.w, toes = v1.x, e = .7;
  float d0 = dent(q, s, toes), dx = dent(q + vec2(e, 0), s, toes), dy = dent(q + vec2(0, e), s, toes);
  vec2 g = vec2(dx - d0, dy - d0) / e;
  vec2 gw = vec2(g.x * ca - g.y * sa, g.x * sa + g.y * ca);
  vec3 n = normalize(vec3(-gw, 1.));
  float r = (max(dot(n, SUN), 0.) + .35) / (SUN.z + .35);
  float wet = v1.y, fade = v1.z;
  float k = mix(1., r * (1. - min(-d0, 2.) * .06 * (1. + wet)), fade);
  if (abs(d0) < .02) discard;
  o = vec4(vec3(.5 * k), 1.);
}`;

  /* --- 水面の波紋: 足や体が水を押した所から広がる輪。下の色に掛け合わせる(0.5 で変化なし)。
     深さは水面(高さ 0)に置くので、水から出ている体の部分には隠れ、沈んだ部分の上には重なる --- */
  const RIP_VS = `#version 300 es
in vec2 aC; in vec4 p0; in vec4 p1; uniform vec4 uView; out vec2 vL; flat out vec4 v0; flat out vec4 v1;
void main() { float age = p1.w; float R = (4. + age * 26.) * p0.w + 16. * p0.w + 6.; vec2 w = p0.xy + aC * R; vL = aC * R; v0 = p0; v1 = p1;
  gl_Position = vec4((w.x - uView.x) * uView.z - 1., -((w.y - uView.y) * uView.w - 1.), .846, 1); }`;
  const RIP_FS = `#version 300 es
precision highp float;
in vec2 vL; flat in vec4 v0; flat in vec4 v1; out vec4 o;
const vec3 SUN = normalize(vec3(-.52, -.62, .58));
void main() {
  float age = v1.w, life = v1.x, s = v0.w;
  if (age < 0. || age > life) discard;
  float R = (4. + age * 26.) * s, d = length(vL), x = d - R, sig = (2.4 + age * 5.) * s;
  float env = exp(-x * x / (2. * sig * sig)) * smoothstep(v1.z, v1.z * .6, R);   // 岸に近い輪は、岸に届く前に消す
  if (env < .015) discard;
  float k = 6.2832 / ((6.5 + age * 4.) * s);
  float amp = v1.y * pow(1. - age / life, 1.5) / (1. + R * .025);
  vec2 g = vL / max(d, 1e-3) * cos(x * k) * env * amp * 2.3;
  float lit = dot(normalize(vec3(-g, 1.)), SUN) - SUN.z;
  float m = 1. + lit * 2.4 + max(lit, 0.) * 4.;
  o = vec4(vec3(.5 * clamp(m, .5, 1.9)), 1.);
}`;

  /* --- スライムのゼリー: 丸いぼかしを足し合わせた「場」を、画面の半分の細かさで描く。仕上げで、場がしきい値を超えた所をゼリーにする --- */
  const SLF_VS = `#version 300 es
in vec2 aC; in vec4 p0; uniform vec4 uView; out vec2 vL; flat out float vW;
void main() { vec2 w = p0.xy + aC * p0.z * 1.8; vL = aC * 1.8; vW = p0.w;
  gl_Position = vec4((w.x - uView.x) * uView.z - 1., -((w.y - uView.y) * uView.w - 1.), 0, 1); }`;
  const SLF_FS = `#version 300 es
precision highp float;
in vec2 vL; flat in float vW; out vec4 o;
void main() { float d2 = dot(vL, vL);
  if (vW < 0.) { o = vec4(0., 1. - smoothstep(.86, 1., sqrt(d2)), 0., 1.); return; }   // 重みが負: ゼリーをかぶせない所(表面の目)
  o = vec4(vW * exp(-d2 * 2.), 0., 0., 1.); }`;

  /* --- 仕上げ: 明部を丸め、にじみ、周辺の色ずれと減光、粒状感 --- */
  const POST_FS = `#version 300 es
precision highp float;
in vec2 vUV; uniform sampler2D uS; uniform vec2 uR; uniform float uTime, uSS; out vec4 o;
uniform sampler2D uSl; uniform float uSlOn; uniform vec3 uSlCol; uniform vec2 uSlPx, uSlSh;
const vec3 SUN = normalize(vec3(-.52, -.62, .58));
float hh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 tone(vec3 c) { c = 1. - exp(-c * 1.25); c = pow(c, vec3(.92)); c = clamp((c - .5) * 1.07 + .5, 0., 1.); return c; }
vec3 smp(vec2 uv) {
  vec2 px = 1. / uR;
  if (uSS > 1.01) return (texture(uS, uv + px * vec2(-.25, -.25)).rgb + texture(uS, uv + px * vec2(.25, -.25)).rgb + texture(uS, uv + px * vec2(-.25, .25)).rgb + texture(uS, uv + px * vec2(.25, .25)).rgb) * .5;
  return texture(uS, uv).rgb * 2.;
}
// スライム: 場の傾きから面の向きを出し、下の景色をレンズのようにゆがめて透かし、厚いほど色を吸わせ、つやと縁の光を足す
vec3 smpS(vec2 uv) {
  vec3 c = smp(uv);
  if (uSlOn < .5) return c;
  // ゼリーの影: 光をよく通すので、薄く、やわらかく、ほんのり色がつく(場を、日の向きにずらして読む)
  vec3 shk = 1. - smoothstep(.12, .55, texture(uSl, uv + uSlSh).r) * .3 * (1. - uSlCol * .55);
  c *= shk;
  vec2 FM = texture(uSl, uv).rg; float F = FM.x;
  if (F < .12) return c;
  float fx = texture(uSl, uv + vec2(uSlPx.x, 0.)).r - texture(uSl, uv - vec2(uSlPx.x, 0.)).r;
  float fy = texture(uSl, uv + vec2(0., uSlPx.y)).r - texture(uSl, uv - vec2(0., uSlPx.y)).r;
  const float TH = .3;
  float m = smoothstep(TH - .015, TH + .02, F), th = clamp((F - TH) * 1.5, 0., 1.);
  float gk = 5. * exp(-max(F - TH, 0.) * 2.4);                      // 中ほど平らに、ふちほど急に(盛り上がったゼリーの形)
  vec3 n = normalize(vec3(-fx * gk, fy * gk, 1.));                  // 画面の上は、世界の -y
  vec2 ruv = uv + vec2(fx, fy) * (.04 + .05 * th) * (gk / 5.);
  vec3 bg = smp(ruv) * (1. - smoothstep(.12, .55, texture(uSl, ruv + uSlSh).r) * .3 * (1. - uSlCol * .55));   // ふちほど強く曲がる(中央へ寄せて読むので、拡大して見える)。中ほどはゆがめない
  vec3 thru = bg * mix(vec3(1.), uSlCol * 1.5, .2 + .45 * th) * (1. - .08 * th);
  float dif = max(dot(n, SUN), 0.);
  vec3 Rv = reflect(vec3(0., 0., -1.), n); float rs = max(dot(Rv, SUN), 0.);
  float spec = pow(rs, 8.) * .12 + pow(rs, 40.) * .5 + pow(rs, 380.) * 3.5;   // 大きくやわらかな照りと、小さく鋭い照り
  float fres = pow(1. - n.z, 1.4);
  vec3 jel = thru + uSlCol * (.10 + .22 * dif) * (.6 + .4 * th) + uSlCol * .12 * th + vec3(1., .98, .95) * spec + uSlCol * fres * .55 + vec3(.9, .95, 1.) * fres * .2;   // 中で散った光で、ほんのり明るい
  jel *= 1. - .22 * smoothstep(.05, .5, 1. - n.z) * (1. - th);    // ふちの、厚みが急に変わる所は少し暗い
  return mix(c, jel, m * (1. - clamp(FM.y, 0., 1.)));   // 表面の目には、ゼリーをかぶせない
}
void main() {
  vec2 c = vUV - .5;
  vec3 col;
  col.r = tone(smpS(.5 + c * (1. - .0012))).r;
  col.gb = tone(smpS(vUV)).gb;
  col.b = tone(smpS(.5 + c * (1. + .0012))).b;
  vec3 glow = vec3(0.);
  for (int k = 0; k < 8; k++) { float a = float(k) * .785 + .3; vec2 d = vec2(cos(a), sin(a)) / uR;
    glow += max(tone(texture(uS, vUV + d * 7. * uSS).rgb * 2.) - .78, 0.); }
  col += glow / 8. * .5;
  float r2 = dot(c * 2., c * 2.);
  col *= 1. - .16 * r2;
  float l = dot(col, vec3(.3, .55, .15));
  col += vec3(.006, 0., -.004) * l - vec3(.004, 0., -.006) * (1. - l);
  col += (hh(vUV * uR + fract(uTime) * 91.) - .5) * .035;
  o = vec4(col, 1.);
}`;

  let gl = null;
  function compile(vs, fs, attrs) {
    const mk = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n').slice(0, 6000)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    (attrs || []).forEach((a, i) => gl.bindAttribLocation(p, i, a));
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); const name = info.name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, info.name); }
    return { p, u };
  }
  function tex(w, h, filter) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter || gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter || gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function fbo(colors, depthRb) {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    colors.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    if (depthRb) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRb);
    gl.drawBuffers(colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    return f;
  }
  function depthRb(w, h) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); return r; }
  return {
    init(canvas) {
      gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
      if (!gl) return null;
      const P = {
        bake: compile(QUAD_VS, BAKE_FS, ['aC']),
        imp: compile(IMP_VS, IMP_FS, ['aC', 'a0', 'a1', 'a2', 'a3']),
        shd: compile(SHD_VS, SHD_FS, ['aC', 'a0', 'a1']),
        tile: compile(TILE_VS, TILE_FS, ['aC']),
        print: compile(PRINT_VS, PRINT_FS, ['aC', 'p0', 'p1']),
        rip: compile(RIP_VS, RIP_FS, ['aC', 'p0', 'p1']),
        slf: compile(SLF_VS, SLF_FS, ['aC', 'p0']),
        post: compile(QUAD_VS, POST_FS, ['aC']),
      };
      return { gl, P, tex, fbo, depthRb };
    },
  };
})();
