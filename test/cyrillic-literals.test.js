/* OVERHUMAN — English is the source language: no new Ukrainian in code, no new DICT keys
   Ivan, 11 Dec, P0: "ENGLISH IS THE MAIN LANGUAGE". The English interface was a
   ~3700-phrase dictionary run over the Ukrainian page on every render
   (data/i18n.js, 446 KB): English second-class, and slow. New and changed text is
   a key, t('area.key'), English first and Ukrainian beside it (data/strings/).

   This test holds the old way down. Against a baseline written when the rule was
   made (scripts/cyr-scan.js --init) it fails when
     - a file under public/js (not data/, vendor/) has a Cyrillic string literal
       that is not in the baseline: a new line of Ukrainian in code, or an old one
       reworded;
     - the dictionary has a key that is not in the baseline: a phrase added to DICT.
   The baseline only ever gets shorter: migrate a screen, then
   `node scripts/cyr-scan.js --shrink` (it refuses if anything grew).
   Ukrainian that has to stay in code — a letter range, a language detector — takes
   a `cyr-ok <why>` marker on its line and is not counted.

     node test/cyrillic-literals.test.js
*/
const S=require('../scripts/cyr-scan.js');
let pass=0,fail=0;
function test(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+':\n  '+e.message);fail++}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m?m+': ':'')+'got '+x+' want '+y)}

/* The scanner first: a lint that finds nothing passes forever. Expected lists are
   written by hand from the snippets. */
test('scanner: finds Ukrainian in quotes, in a template text and in a template expression',()=>{
  eq(S.scan('const a="Привіт"; const b=\'ok\'; const c=`Текст ${x} ще ${y+"так"}`;'),['Привіт','Текст','ще','так']);
});
test('scanner: a comment, a regex literal and a Latin string are not Ukrainian in code',()=>{
  eq(S.scan('// коментар\n/* Блок */ const re=/[а-я]+\'/; const q="x"; const d=a/2/b;'),[]);
});
test('scanner: a quote inside a comment or a regex does not swallow the next line',()=>{
  eq(S.scan('// don\'t\nconst z=/\'/g; const t="Так";'),['Так']);
});
test('scanner: a line marked cyr-ok is not counted, the next one is',()=>{
  eq(S.scan('const r=/x/; const a="Ук"; // cyr-ok letter test\nconst b="Нове";'),['Нове']);
});
test('scanner: whitespace inside a literal is one space',()=>eq(S.scan('const a="Раз   два";'),['Раз два']));
test('newLiterals: a changed literal and a second copy of a counted one are both new',()=>{
  const h=S.hash('Старе');
  const base={files:{'ui/x.js':{[h]:1}}};
  eq(S.newLiterals({'ui/x.js':{list:['Старе']}},base),[]);
  eq(S.newLiterals({'ui/x.js':{list:['Старе','Старе']}},base).length,1);
  eq(S.newLiterals({'ui/x.js':{list:['Старіше']}},base).length,1);
  eq(S.newLiterals({'ui/new.js':{list:['Нове']}},base).length,1);
});

const litBase=S.readJson(S.LIT_BASE), dictBase=S.readJson(S.DICT_BASE);
test('the baselines exist (node scripts/cyr-scan.js --init)',()=>{ if(!litBase||!dictBase)throw new Error('missing test/cyrillic-literals.baseline.json or test/dict-keys.baseline.json') });

test('no new Ukrainian string literal in public/js — write the text as a key, English first (data/strings/)',()=>{
  const bad=S.newLiterals(S.literals(),litBase);
  if(bad.length)throw new Error(bad.length+' new Cyrillic literal(s). Put the text in data/strings/<area>.js as t(\'area.key\') with the English first and the Ukrainian beside it, and use t() here. If the Ukrainian must stay (a letter range, a detector) add a "cyr-ok <why>" comment on its line.\n  '+bad.slice(0,15).join('\n  '));
});
test('no new key in the legacy dictionary (data/i18n.js DICT) — a phrase is a key now',()=>{
  const bad=S.newDictKeys(S.dictKeys(),dictBase);
  if(bad.length)throw new Error(bad.length+' new DICT key(s): '+bad.slice(0,8).map(k=>JSON.stringify(k.slice(0,60))).join(', ')+'\n  Do not add phrases to DICT; add a key to data/strings/ instead.');
});
test('the dictionary baseline is a list of key hashes',()=>{
  /* A baseline longer than the code is fine (shrink it); this only checks it is a list of hashes. */
  if(!Array.isArray(dictBase.keys)||dictBase.keys.some(h=>!/^[0-9a-f]{10}$/.test(h)))throw new Error('dict-keys.baseline.json is not a list of 10-hex hashes');
});

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
