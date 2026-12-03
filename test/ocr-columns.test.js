/* Reading order of a picture that has columns.

   The case that sent this file into being: Hevy's "save as image" of a
   mesocycle lays six days out in three columns, and Tesseract sweeps each
   band left to right, so the first line of all three days arrives as one
   line. Every assertion here is about getting the words back into the order
   a person reads them in. */
const A=require('../public/js/domain/ocr-columns.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', want '+y)}

/* A page of words laid out on a grid: columns at the given x origins, one
   line every 30 units. Boxes are what Tesseract hands back. */
function page(cols,opt){
  opt=opt||{};
  const colW=opt.colW||300, gap=opt.gap||90, y0=opt.y0||0, lh=opt.lh||30;
  const out=[];
  cols.forEach(function(lines,ci){
    const x=ci*(colW+gap);
    lines.forEach(function(line,li){
      let cx=x;
      String(line).split(' ').forEach(function(w){
        const wd=w.length*9;
        out.push({text:w,x0:cx,x1:cx+wd,y0:y0+li*lh,y1:y0+li*lh+18});
        cx+=wd+7;
      });
    });
  });
  return out;
}

const D1=['D1 CUT MESO1 W1 Upper Heavy','Warm Up','1 set','Incline Bench Press Barbell','5 sets 8-15 reps','Bench Press Dumbbell','3 sets 10-12 reps','Bent Over Row Barbell','4 sets 8-15 reps'];
const D2=['D2 CUT MESO1 W1 Lower Heavy','Warm Up','1 set','Seated Leg Curl Machine','3 sets 10-12 reps','Squat Smith Machine','4 sets 8-12 reps','Standing Calf Raise Smith','4 sets 12-15 reps'];
const D6=['D6 CUT MESO1 W1 Weak Points','Warm Up','1 set','Seated Shoulder Press Machine','4 sets 8-15 reps','Shrug Smith Machine','4 sets 15-25 reps','Overhead Triceps Extension','2 sets 10-15 reps'];

t('three columns are read one after another, not swept across',()=>{
  const txt=A.ocrReadingOrder(page([D1,D2,D6]));
  const lines=txt.split('\n');
  is(A.ocrColumnCount(page([D1,D2,D6])),3,'columns found');
  /* The defect, stated as the test: no line may hold two days, and no line
     may hold the word twice over from two columns. */
  lines.forEach(l=>{
    ok(!/D\d.*D\d/.test(l),'two day titles on one line: '+l);
    ok(!/Warm Up.*Warm Up/.test(l),'two columns of Warm Up on one line: '+l);
  });
  is(lines[0],'D1 CUT MESO1 W1 Upper Heavy');
  /* Each day arrives whole, and in its own order. */
  const i1=lines.indexOf('D1 CUT MESO1 W1 Upper Heavy');
  const i2=lines.indexOf('D2 CUT MESO1 W1 Lower Heavy');
  const i6=lines.indexOf('D6 CUT MESO1 W1 Weak Points');
  ok(i1>=0&&i2>i1&&i6>i2,'days in column order: '+[i1,i2,i6]);
  ok(lines.slice(i1,i2).join('|').indexOf('Incline Bench Press Barbell')>=0,'day 1 keeps its own movements');
  ok(lines.slice(i2,i6).join('|').indexOf('Squat Smith Machine')>=0,'day 2 keeps its own movements');
});

t('the sweep really was broken, so the fix is not fixing nothing',()=>{
  /* Tesseract's own order, reproduced: every word of a y-band, left to
     right. If this did not glue the columns together there would be nothing
     to repair. */
  const ws=page([D1,D2,D6]);
  const bands={};
  ws.forEach(w=>{(bands[w.y0]=bands[w.y0]||[]).push(w)});
  const swept=Object.keys(bands).sort((a,b)=>a-b).map(k=>
    bands[k].sort((a,b)=>a.x0-b.x0).map(w=>w.text).join(' '));
  ok(/D1.*D2.*D6/.test(swept[0]),'the raw sweep glues three day titles into one line');
  ok(/Warm Up Warm Up Warm Up/.test(swept[1]),'and three Warm Ups into one');
});

t('one column is left exactly as it reads',()=>{
  const one=['CUT MESO1 W1 Upper Heavy','Warm Up','1 set','Incline Bench Press Barbell','5 sets 8-15 reps','Bench Press Dumbbell','3 sets 10-12 reps','Bent Over Row Barbell','4 sets 8-15 reps','Iso-Lateral Row Machine','5 sets 8-12 reps','Triceps Pushdown','3 sets 12-15 reps'];
  const ws=page([one]);
  is(A.ocrColumnCount(ws),1,'no column found in a single column');
  is(A.ocrReadingOrder(ws).split('\n'),one);
});

t('a right-hand number column is not mistaken for a second page column',()=>{
  /* The list view: a name on the left and "3 × 8–12" hard right on the same
     line. The white between them runs the whole height, but the right side
     is far too thin to be a column of the page, and splitting there would
     tear every set count off its exercise. */
  const ws=[];
  ['Warm Up','Incline Bench Press','Bench Press Dumbbell','Bent Over Row','Iso-Lateral Row','Triceps Pushdown','Cable Fly Crossovers','Lying Neck Curls','Lateral Raise Dumbbell'].forEach((n,i)=>{
    let cx=0;
    n.split(' ').forEach(w=>{ws.push({text:w,x0:cx,x1:cx+w.length*9,y0:i*30,y1:i*30+18});cx+=w.length*9+7});
    ws.push({text:'3',x0:620,x1:632,y0:i*30,y1:i*30+18});
    ws.push({text:'×',x0:638,x1:650,y0:i*30,y1:i*30+18});
    ws.push({text:'8-12',x0:656,x1:700,y0:i*30,y1:i*30+18});
  });
  is(A.ocrColumnCount(ws),1,'the number gutter is not a column');
  ok(A.ocrReadingOrder(ws).split('\n')[1].indexOf('3 × 8-12')>0,'the count stays on its exercise');
});

t('a full-width title does not bridge the lanes and hide the columns',()=>{
  /* "5 Week Mesocycle" runs across the top of the Hevy page. A word that
     wide covers every lane at once; it must not be allowed to vote. */
  const ws=page([D1,D2,D6],{y0:60});
  let cx=0;
  '5 Week Mesocycle Created by vanshvab across the whole page width here'.split(' ').forEach(w=>{
    ws.push({text:w,x0:cx,x1:cx+w.length*16,y0:0,y1:24});cx+=w.length*16+8;
  });
  is(A.ocrColumnCount(ws),3,'columns still found under a full-width banner');
});

t('too few words: left alone rather than cut on a guess',()=>{
  const ws=page([['Bench Press','3 sets'],['Squat','4 sets']]);
  is(A.ocrColumnCount(ws),1,'a handful of words is not a layout');
});

t('every word survives the re-ordering',()=>{
  const ws=page([D1,D2,D6]);
  const before=ws.map(w=>w.text).sort().join(' ');
  const after=A.ocrReadingOrder(ws).split(/\s+/).filter(Boolean).sort().join(' ');
  is(after,before,'no word dropped or invented');
});

t('a row of thumbnails to the left of the text is not read as characters',()=>{
  /* Hevy puts a picture of the movement before every row, and OCR reads
     those pictures as stray letters and digits. A digit in front of
     "5 sets - 8-15 reps" stops that line being seen as a count, and the
     exercise above it then looks like a day heading — which is exactly how
     a six-day program came back with two days. */
  const body=['CUT MESO1 W1 Upper Heavy','Warm Up','1 set','Incline Bench Press Barbell','5 sets 8-15 reps','Bench Press Dumbbell','3 sets 10-12 reps','Bent Over Row Barbell','4 sets 8-15 reps','Iso-Lateral Row Machine','5 sets 8-12 reps','Triceps Pushdown','3 sets 12-15 reps'];
  const ws=[]; const M=70;                       // text margin
  body.forEach((line,i)=>{
    let cx=M;
    line.split(' ').forEach(w=>{ws.push({text:w,x0:cx,x1:cx+w.length*9,y0:i*30,y1:i*30+18});cx+=w.length*9+7});
  });
  /* the junk, sitting in the gutter at x 10..40 */
  ['PY','I','c','5','8'].forEach((j,i)=>ws.push({text:j,x0:10,x1:34,y0:(i*2+1)*30,y1:(i*2+1)*30+18}));
  const lines=A.ocrReadingOrder(ws).split('\n');
  ok(lines.indexOf('5 sets 8-15 reps')>=0,'the count line is clean: '+JSON.stringify(lines.slice(0,6)));
  lines.forEach(l=>ok(!/^(PY|I|c)\b/.test(l),'gutter junk left in: '+l));
  ok(lines.indexOf('Incline Bench Press Barbell')>=0,'the name line is untouched');
});

t('a left-hand column of real content is not thrown away as a gutter',()=>{
  /* The guard: if what sits left of the margin is a large share of the
     column, it is content and this read is wrong. */
  const ws=[];
  for(let i=0;i<14;i++){
    'Bench Press Dumbbell here'.split(' ').reduce((cx,w)=>{
      ws.push({text:w,x0:cx,x1:cx+w.length*9,y0:i*30,y1:i*30+18});return cx+w.length*9+7},70);
    ws.push({text:'Mon',x0:10,x1:46,y0:i*30,y1:i*30+18});
  }
  const txt=A.ocrReadingOrder(ws);
  ok(txt.indexOf('Mon')>=0,'a populated left-hand strip is kept');
});

t('a day heading set further left than its rows keeps its first words',()=>{
  /* Hevy sets "D1 / CUT MESO1 W1 / Upper Heavy / RIR 3" flush with the
     pictures, left of the text margin. Cutting on position alone took
     "D1 / CUT" off every title and the six-day program came back as two. */
  const M=70, ws=[];
  let y=0;
  const put=(line,x)=>{let cx=x;line.split(' ').forEach(w=>{
    ws.push({text:w,x0:cx,x1:cx+w.length*9,y0:y,y1:y+18});cx+=w.length*9+7});y+=30};
  put('D1 / CUT MESO1 W1 / Upper Heavy / RIR 3',10);     // heading, in the gutter
  put('Incline Bench Press Barbell',M);
  put('5 sets 8-15 reps',M);
  put('Bench Press Dumbbell',M);
  put('3 sets 10-12 reps',M);
  put('Bent Over Row Barbell',M);
  put('4 sets 8-15 reps',M);
  put('D3 / CUT MESO1 W1 / Upper Light / RIR 3',10);     // and the next one
  put('Pull Up Weighted',M);
  put('2 sets 8-12 reps',M);
  /* junk from the thumbnails: alone, with a wide hole before the text */
  [1,3,5].forEach(i=>ws.push({text:'I',x0:10,x1:26,y0:i*30,y1:i*30+18}));
  const lines=A.ocrReadingOrder(ws).split('\n');
  ok(lines.indexOf('D1 / CUT MESO1 W1 / Upper Heavy / RIR 3')>=0,'first heading whole: '+JSON.stringify(lines));
  ok(lines.indexOf('D3 / CUT MESO1 W1 / Upper Light / RIR 3')>=0,'second heading whole');
  ok(lines.indexOf('5 sets 8-15 reps')>=0,'and the junk is still gone');
  lines.forEach(l=>ok(!/^I /.test(l),'junk left in: '+l));
});

console.log('');
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
