/* Дві прочитані версії однієї картинки, зведені в одну.

   Що тут справді перевіряється — не «чи стало більше вправ», а чи може
   модель принести назву, якої на картинці немає. Вигадана вправа потрапляє
   в план і живе там тижнями; пропущену видно одразу. */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','public','js');
const src=fs.readFileSync(path.join(ROOT,'domain','read-merge.js'),'utf8');
const fold=s=>String(s||'').toLowerCase();
const A=new Function('fold','return (function(){'+src+
  ';return{mergeReads,rmSeen,rmWords,rmCount,rmSure}})()')(fold);

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);
  if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const ex=(name,sets)=>({name:name,sets:sets===undefined?3:sets,repLow:8,repHigh:12});
const prog=(...days)=>({name:'',days:days.map((items,i)=>({name:'D'+(i+1),items:items}))});

const OCR_TEXT=[
 'D1 CUT MESO1 W1 Upper Heavy',
 'Incline Bench Press Barbell 5 sets 8-15 reps',
 'Bench Press Dumbbell 3 sets 10-12 reps',
 'Bent Over Row Barbell 4 sets 8-15 reps',
 'Triceps Pushdown 3 sets 12-15 reps'].join('\n');

t('назву, якої розпізнавач не бачив, модель принести не може',()=>{
  const ai=prog([ex('Incline Bench Press Barbell'),ex('Bench Press Dumbbell'),
                 ex('Romanian Deadlift'),          // цього на картинці немає
                 ex('Bent Over Row Barbell')]);
  const r=A.mergeReads(OCR_TEXT,prog([ex('Incline Bench Press Barbell')]),ai);
  const names=r.prog.days[0].items.map(i=>i.name);
  ok(names.indexOf('Romanian Deadlift')<0,'вигадане відкинуто: '+JSON.stringify(names));
  is(r.dropped,1,'і порахувано, щоб сказати людині');
  is(names.length,3);
});

t('структуру бере модель, бо саме її розпізнавач і не бачить',()=>{
  /* OCR змів три колонки в один день; модель розклала правильно */
  const ocr=prog([ex('Incline Bench Press Barbell'),ex('Bench Press Dumbbell'),
                  ex('Bent Over Row Barbell'),ex('Triceps Pushdown')]);
  const ai=prog([ex('Incline Bench Press Barbell'),ex('Bench Press Dumbbell')],
                [ex('Bent Over Row Barbell'),ex('Triceps Pushdown')]);
  const r=A.mergeReads(OCR_TEXT,ocr,ai);
  is(r.prog.days.length,2,'два дні, а не один');
  is(r.from,'merged');
});

t('сто назв без жодного числа програмою не є',()=>{
  const ocr=prog([ex('Incline Bench Press Barbell',5),ex('Bench Press Dumbbell',3)]);
  const ai=prog([ex('Incline Bench Press Barbell',null),ex('Bench Press Dumbbell',null),
                 ex('Bent Over Row Barbell',null),ex('Triceps Pushdown',null)]);
  const r=A.mergeReads(OCR_TEXT,ocr,ai);
  is(r.from,'ocr','більше рядків, але жодного прочитаного сету — беремо повніше читання');
  is(r.prog.days[0].items.length,2);
});

t('коли моделі немає, лишається те, що є',()=>{
  const ocr=prog([ex('Bench Press Dumbbell')]);
  is(A.mergeReads(OCR_TEXT,ocr,null).from,'ocr');
  is(A.mergeReads(OCR_TEXT,ocr,{days:[]}).from,'ocr');
  is(A.mergeReads(OCR_TEXT,ocr,null).prog,ocr,'і це саме той обʼєкт, не копія навмання');
});

t('порівняння стійке до того, як саме OCR спотворив символи',()=>{
  /* більшості слів досить: OCR плутає літери, але не всі одразу */
  const words=new Set(A.rmWords(OCR_TEXT));
  ok(A.rmSeen('Incline Bench Press (Barbell)',words),'дужки й регістр не заважають');
  ok(A.rmSeen('Bench Press Dumbbell 3x10',words),'числа в назві не заважають');
  ok(!A.rmSeen('Leg Press Machine',words),'а чужа назва не проходить');
  ok(!A.rmSeen('',words),'порожнє — не назва');
});

t('день, у якому після звірки не лишилось нічого, зникає',()=>{
  const ai=prog([ex('Incline Bench Press Barbell')],
                [ex('Leg Press Machine'),ex('Hip Thrust')]);  // цілий вигаданий день
  const r=A.mergeReads(OCR_TEXT,prog([]),ai);
  is(r.prog.days.length,1,'порожній день не лишається в програмі');
  is(r.dropped,2);
});

t('нічого не бачив жоден — нічого й не вигадуємо',()=>{
  const r=A.mergeReads('',prog([]),prog([ex('Bench Press')]));
  is(A.rmCount(r.prog),0,'без тексту розпізнавача приймати нічого');
  is(r.dropped,1);
});

console.log('');
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
