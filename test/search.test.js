import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {searchEmoji, emojiCount} from '../src/index.js';
const top = (s, options) => searchEmoji(s, options).map(r=>r.emoji);
test('Unicode inventory and exact glyph normalization', ()=>{
  assert.equal(emojiCount,1644);
  assert.deepEqual(top('❤'), ['❤️']);
  assert.deepEqual(top('👩‍💻'), ['👩‍💻']);
  assert.deepEqual(top('🇯🇵'), []);
});
test('language-specific aliases and annotations', ()=>{
  assert.equal(top('hilarious')[0], '💀');
  assert.equal(top('NO CAP')[0], '🧢');
  assert.equal(top('嘘')[0], '🤥');
  assert.ok(!top('嘘').includes('🧢'));
  assert.match(searchEmoji('no cap',{language:'ja'})[0].difference,/英語/);
  assert.equal(searchEmoji('no cap')[0].matched,'alias');
});
test('typing in kana, romaji, and mixed scripts', ()=>{
  assert.deepEqual(top('キマズ'), top('きまず'));
  assert.deepEqual(top('ＫＩＭＡＺ'), top('kimaz'));
  assert.equal(top('tsund')[0], '😳');
  assert.equal(top('すし sushi')[0], '🍣');
  assert.equal(top('やっと終わった')[0],'🙌');
  assert.equal(top('まだ終わらない')[0],'⏳');
});
test('fuzzy fallback, no result, no duplicates, bounded length', ()=>{
  assert.equal(top('caffee')[0], '☕');
  assert.deepEqual(top('caffee',{fuzzy:false}), []);
  assert.deepEqual(top('zzqqxx'),[]);
  assert.deepEqual(top(' '),[]);
  assert.deepEqual(top('a'.repeat(257)),[]);
  assert.deepEqual(top('c',{limit:0}),[]);
  const result = top('sm',{limit:6});
  assert.equal(result.length,6);
  assert.equal(new Set(result).size,6);
});
test('100-case bilingual smoke set (seeded cases tracked separately)',t=>{
  const gold=JSON.parse(readFileSync(new URL('./gold.json',import.meta.url)));
  assert.equal(gold.ja.length,50);
  assert.equal(gold.en.length,50);
  for(const lang of ['ja','en']){
    const misses=gold[lang].filter(([q,want])=>!top(q,{limit:5}).some(x=>want.includes(x)));
    t.diagnostic(lang+': '+(50-misses.length)+'/50 in top five; misses: '+misses.map(x=>x[0]).join(', '));
    assert.ok(misses.length <= 7, JSON.stringify(misses));
  }
});
