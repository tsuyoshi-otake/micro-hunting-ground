#!/usr/bin/env node
'use strict';
/* 翻訳辞書の検査。node tools/check-i18n.js で実行し、問題があれば終了コード 1 を返す。
   1. どのキーも全言語ぶんの訳があり、空でない
   2. 差し込み({name} など)の組が全言語で同じ
   3. 日本語以外の訳に、かなが混じっていない。中国語に韓国語の文字、韓国語に漢字が混じっていない
   4. コードと HTML が参照するキーが辞書にある(パーツ名・生物名など組み立てて使うキーも含む)
   5. どこからも参照されないキーを知らせる(警告のみ) */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const { STR, LANGS } = vm.runInNewContext(read('js/i18n.js') + '\n;({ STR, LANGS })', {});
const errors = [], warnings = [];
const holes = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');

const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u, HANGUL = /\p{Script=Hangul}/u, HAN = /\p{Script=Han}/u;
for (const [key, row] of Object.entries(STR)) {
  if (!Array.isArray(row) || row.length !== LANGS.length) { errors.push(`${key}: 訳の数が ${LANGS.length} ではない`); continue; }
  row.forEach((s, i) => {
    const code = LANGS[i].code;
    if (typeof s !== 'string' || !s.trim()) errors.push(`${key} [${code}]: 訳が空`);
    else {
      if (holes(s) !== holes(row[0])) errors.push(`${key} [${code}]: 差し込みが日本語と違う (${holes(s) || 'なし'} / ${holes(row[0]) || 'なし'})`);
      if (code !== 'ja' && KANA.test(s)) errors.push(`${key} [${code}]: かなが混じっている`);
      if (code.startsWith('zh') && HANGUL.test(s)) errors.push(`${key} [${code}]: ハングルが混じっている`);
      if ((code === 'ko' || code === 'en' || code === 'es' || code === 'pt-BR') && HAN.test(s)) errors.push(`${key} [${code}]: 漢字が混じっている`);
    }
  });
}

// コードが参照するキーを集める
const src = ['index.html', ...fs.readdirSync(path.join(root, 'js')).filter(f => f.endsWith('.js') && f !== 'i18n.js').map(f => 'js/' + f)].map(read).join('\n');
const used = new Set();
for (const m of src.matchAll(/\btt\('([\w.]+)'/g)) used.add(m[1]);
for (const m of src.matchAll(/data-i18n(?:-aria|-title)?="([\w.]+)"/g)) used.add(m[1]);
for (const m of src.matchAll(/'((?:tip|toast|res|b|ed|hud|btn|grp|part|sp|cls|diet)\.[\w.]+)'/g)) used.add(m[1]);
// 組み立てて使うキー
const core = read('js/core.js'), world = read('js/world.js');
const parts = [...core.slice(core.indexOf('const PARTS'), core.indexOf('const GROUPS')).matchAll(/^\s+(\w+):\s*\{ g:/gm)].map(m => m[1]);
const species = [...world.slice(world.indexOf('const SP'), world.indexOf('for (const id in SP)')).matchAll(/^\s+(\w+):\s*\{ R:/gm)].map(m => m[1]);
if (parts.length < 10) errors.push(`パーツの一覧を読み取れない (${parts.length} 件)`);
if (species.length < 12) errors.push(`生物の一覧を読み取れない (${species.length} 件)`);
for (const id of parts) { used.add('part.' + id); used.add('part.' + id + '.d'); }
for (const id of species) used.add('sp.' + id);
for (const g of ['mouth', 'weapon', 'move', 'eye']) used.add('grp.' + g);
for (let i = 0; i < 4; i++) used.add('cls.' + i);
for (const d of ['herb', 'carn', 'omni']) { used.add('diet.' + d); used.add('res.h.' + d); }
for (const d of ['herb', 'carn']) { used.add('toast.start.' + d); used.add('toast.start.' + d + '.d'); }
for (const b of ['pacifist', 'speed', 'complete', 'flawless']) { used.add('b.' + b); used.add('b.' + b + '.d'); }
for (const k of ['title', 'btn.sound.on', 'btn.sound.off', 'res.h']) used.add(k);

for (const k of used) if (!(k in STR)) errors.push(`${k}: コードが参照しているのに辞書にない`);
for (const k of Object.keys(STR)) if (!used.has(k)) warnings.push(`${k}: どこからも参照されていない`);

console.log(`言語 ${LANGS.length} / キー ${Object.keys(STR).length} / 参照 ${used.size} / パーツ ${parts.length} / 生物 ${species.length}`);
warnings.forEach(w => console.log('警告: ' + w));
errors.forEach(e => console.log('誤り: ' + e));
console.log(errors.length ? `誤り ${errors.length} 件` : '誤りなし');
process.exit(errors.length ? 1 : 0);
