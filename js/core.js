'use strict';
/* ---------- 基本ユーティリティ ---------- */
const TAU = Math.PI * 2;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const hyp = Math.hypot;
function seeded(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash2 = (x, y, k) => ((x * 73856093) ^ (y * 19349663) ^ (k * 83492791)) >>> 0;

/* ---------- ステージ(成長段階) ----------
   R = プレイヤーの体の半径(ワールド単位, 1単位 = 2µm)。need = 次の成長に必要な食事ポイント */
const STAGES = [
  { R: 14, need: 16, lens: '×100' },
  { R: 21, need: 24, lens: '×60' },
  { R: 33, need: 30, lens: '×40' },
  { R: 52, need: 36, lens: '×20' },
  { R: 82, need: 44, lens: '×10' },
];
const UM_PER_UNIT = 2;
const START_DNA = 40, MAX_HP = 6, SPEED_CAP = 5;

/* ---------- パーツ ---------- */
const PARTS = {
  stylet:   { g: 'mouth',  name: '吻針',           cost: 15, desc: '肉食。生きた獲物に突き刺して中身を吸う。漂う内容物は食べられない。' },
  filter:   { g: 'mouth',  name: 'ろ過口',         cost: 15, desc: '草食。前方の緑藻を吸い寄せて食べる。攻撃力はない。' },
  pump:     { g: 'mouth',  name: '咽頭ポンプ',     cost: 25, desc: '雑食。獲物も緑藻も、漂う内容物も吸える。' },
  spike:    { g: 'weapon', name: 'スパイク',       cost: 10, max: 3, desc: '触れた相手を傷つける。1本目は尻、2本目からは左右。' },
  poison:   { g: 'weapon', name: 'ポイズン',       cost: 15, max: 2, desc: '敵が近づくと毒の霧を吐く。大型は怯むだけ。2つで霧が広がり威力も上がる。' },
  electric: { g: 'weapon', name: 'エレクトリック', cost: 25, max: 3, desc: '近くの相手を傷つけて痺れさせる。再充填は1個で長く、2個で短く、3個でほぼゼロ。' },
  flagella: { g: 'move',   name: 'フラジェラ',     cost: 15, max: 3, desc: 'スピード+1。' },
  cilia:    { g: 'move',   name: 'シリア',         cost: 15, max: 1, desc: 'スピード+1、すばやく旋回できる。1つで十分。' },
  jet:      { g: 'move',   name: 'ジェット',       cost: 25, max: 1, desc: 'スピード+2。クリックで噴射して一気に進む。' },
  eye:      { g: 'eye',    name: '眼点',           cost: 5,  max: 2, desc: '視力。外すと視野が狭くなる。' },
};
const GROUPS = [['mouth', '口(必須)'], ['weapon', '武器'], ['move', '移動(スピード合計の上限は5)'], ['eye', '目']];
const MOUTHS = ['stylet', 'filter', 'pump'];
const partCost = b => PARTS[b.mouth].cost + ['spike', 'poison', 'electric', 'flagella', 'cilia', 'jet', 'eye'].reduce((s, k) => s + (b[k] || 0) * PARTS[k].cost, 0);
const speedPts = b => Math.min(SPEED_CAP, (b.flagella || 0) + (b.cilia || 0) + (b.jet || 0) * 2);

/* ---------- 全体状態 ---------- */
const G = {
  mode: 'title',            // title | play | editor | pause | result
  t: 0, playT: 0,
  cam: { x: 0, y: 0, zoom: 2, shake: 0 },
  W: 0, H: 0, dpr: 1,
  stage: 0, pts: 0, total: 0, plantPts: 0, meatPts: 0, kills: 0, gen: 1, deaths: 0,
  build: null, unlocked: null,
  grow: null,               // 成長中アニメ {t, fromR, toR}
  creatures: [], plants: [], chunks: [], orbs: [], fx: [], clouds: [],
  player: null, mate: null, callCd: 0, stageEats: 0,
  ptr: { x: 0, y: 0, sx: 0, sy: 0, active: false, down: false },
  keys: {},
  hover: null,
};
const $ = id => document.getElementById(id);
const cv = $('view'), scene = document.createElement('canvas'), ctx = scene.getContext('2d');

function resize() {
  const r = $('wrap').getBoundingClientRect();
  G.dpr = Math.min(window.devicePixelRatio || 1, G.dprCap || 2);
  G.W = Math.max(320, r.width); G.H = Math.max(320, r.height);
  cv.width = scene.width = Math.round(G.W * G.dpr); cv.height = scene.height = Math.round(G.H * G.dpr);
}
addEventListener('resize', resize);

/* プレイヤーが画面上で一定の大きさに見えるズーム値 */
const zoomFor = R => clamp(Math.min(G.W, G.H) * 0.068, 28, 58) / R;
const viewRadius = () => hyp(G.W, G.H) / 2 / G.cam.zoom;
const toWorld = (sx, sy) => ({ x: G.cam.x + (sx - G.W / 2) / G.cam.zoom, y: G.cam.y + (sy - G.H / 2) / G.cam.zoom });

/* ---------- 入力 ---------- */
function ptrMove(e) {
  const r = cv.getBoundingClientRect();
  G.ptr.sx = e.clientX - r.left; G.ptr.sy = e.clientY - r.top; G.ptr.active = true;
}
cv.addEventListener('pointermove', ptrMove);
cv.addEventListener('pointerdown', e => { ptrMove(e); G.ptr.down = true; G.ptr.touch = e.pointerType === 'touch'; if (!G.ptr.touch && G.mode === 'play') tryDash(); });
addEventListener('pointerup', () => { G.ptr.down = false; if (G.ptr.touch) G.ptr.active = false; });
cv.addEventListener('pointerleave', () => { if (!G.ptr.touch) G.ptr.active = false; });
addEventListener('keydown', e => {
  if (e.repeat) return;
  G.keys[e.code] = true;
  if (G.mode === 'play') {
    if (e.code === 'Space') { e.preventDefault(); callMate(); }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') tryDash();
  }
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'KeyM') toggleMute();
});
addEventListener('keyup', e => { G.keys[e.code] = false; });
addEventListener('blur', () => { G.keys = {}; });

/* ---------- 効果音(合成) ---------- */
const SFX = {
  ac: null, on: true,
  init() { if (this.ac) return; try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.on = false; } },
  tone(f0, f1, dur, type = 'sine', vol = .12, delay = 0) {
    if (!this.on || !this.ac) return;
    try {
      const a = this.ac, t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .02);
    } catch (e) { /* 音が出せなくても遊べる */ }
  },
  play(k) {
    switch (k) {
      case 'pierce': this.tone(1500, 500, .07, 'triangle', .1); break;
      case 'suck': this.tone(rnd(140, 220), rnd(260, 420), .09, 'sine', .07); break;
      case 'eat': this.tone(520, 880, .08, 'sine', .08); break;
      case 'bite': this.tone(170, 55, .2, 'sawtooth', .14); break;
      case 'hurt': this.tone(260, 70, .32, 'square', .1); break;
      case 'alert': this.tone(900, 700, .06, 'square', .05); this.tone(900, 700, .06, 'square', .05, .1); break;
      case 'part': this.tone(660, 660, .1, 'triangle', .1); this.tone(990, 990, .18, 'triangle', .1, .1); break;
      case 'grow': this.tone(180, 720, .9, 'sine', .12); this.tone(270, 1080, .9, 'sine', .07, .08); break;
      case 'call': this.tone(700, 1100, .14, 'sine', .09); this.tone(900, 1400, .16, 'sine', .09, .18); break;
      case 'shock': this.tone(2400, 300, .16, 'sawtooth', .07); break;
      case 'poison': this.tone(240, 120, .4, 'triangle', .07); break;
      case 'dash': this.tone(300, 90, .22, 'triangle', .09); break;
      case 'die': this.tone(300, 40, .8, 'sawtooth', .12); break;
    }
  },
};
function toggleMute() { SFX.on = !SFX.on; $('bMute').textContent = SFX.on ? '音 ON' : '音 OFF'; }
