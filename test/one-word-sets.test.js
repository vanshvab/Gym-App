/* OVERHUMAN — one word for a set in the whole app (Ivan, 24 Dec: «на екранах поруч стоять слова сети й підходи.
   Обери одне слово для всієї апки»). The word is «сет»: it is the head of the set table and nine texts of ten said
   it already. «Підхід» stays where it means something else (an approach to training, a short burst in the microwave),
   in what the app READS (set-spec.js, program-text.js, voice-words.js — a person may say «додай підхід»; a person's own plan may say «3 підходи по 10»), and nowhere
   that it is shown.

     node test/one-word-sets.test.js                                                        */
const fs=require('fs'),path=require('path');
const JS=path.join(__dirname,'..','public','js');
let pass=0,fail=0;
const ok=(n,c,m)=>{if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+': '+m)}};
const files=[];(function walk(d){fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{const p=path.join(d,e.name);
  if(e.isDirectory())walk(p);else if(/\.js$/.test(e.name))files.push(p)})})(JS);
const READS=/domain\/(set-spec|program-text)\.js$|data\/voice-words\.js$/;   // voice-words: what a person may SAY to log a set by voice
const OTHER=/Змінити підхід|змінити підхід|короткими підходами в мікрохвильовці/;
const RE=/(^|[^А-Яа-яіїєґІЇЄҐ'’ʼ])[Пп]ід(хід|ход(и|у|і|ів|ом|ами|ах|ам|ові))(?![А-Яа-яіїєґІЇЄҐ])/;
const strip=s=>s.replace(/\/\*[\s\S]*?\*\//g,m=>m.replace(/[^\n]/g,' ')).replace(/(^|[^:'"])\/\/.*$/gm,'$1');
const bad=[];
files.filter(f=>!READS.test(f)).forEach(f=>strip(fs.readFileSync(f,'utf8')).split('\n').forEach((l,i)=>{
  const x=l.replace(OTHER,'');if(RE.test(x))bad.push(path.relative(JS,f)+':'+(i+1)+' '+x.match(RE)[0].trim())}));
ok('the scan reads the strings',files.length>200,files.length+' files');
ok('a set is «сет» everywhere it is shown',!bad.length,bad.length+' place(s): '+bad.slice(0,12).join('; '));
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
