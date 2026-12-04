/* OVERHUMAN — reading a program out of plain text
   What a person pastes is rarely a program: it is a page they copied, a
   message a coach sent, or whatever the Share button put on the clipboard.
   The reader has to find the exercises in that and ignore the rest, and the
   failure that matters is not missing an exercise — it is INVENTING one,
   because an invented exercise lands in the plan and the engine then counts
   sets against a muscle for a movement nobody did.

   WHAT THIS CHECKS
     - Hevy's own share text, which is a sentence and a link, produces no
       program at all rather than an exercise called "check out my routine
       folder on Hevy. https://hevy.com/folder/1878922";
     - a web address anywhere in a line never survives into an exercise name;
     - prose is not an exercise, and a real exercise with a real address
       after it still is;
     - an ordinary program still reads the same.
*/
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','public','js');
const src=fs.readFileSync(path.join(ROOT,'domain','set-spec.js'),'utf8')+'\n;\n'+fs.readFileSync(path.join(ROOT,'domain','program-text.js'),'utf8');
const P=new Function('fold','return (function(){'+src+';return{parseProgramText,ptNoUrl}})()')
  (s=>String(s).toLowerCase());

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}
  catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'expected true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
const names=p=>p.days.map(d=>d.items.map(i=>i.name));

t("Hevy's share text is not a program",function(){
  const p=P.parseProgramText('check out my routine folder on Hevy. https://hevy.com/folder/1878922');
  eq(p.days.length,0,'a sentence and a link became a program');
});
t('a link on its own line is not an exercise',function(){
  const p=P.parseProgramText('Day 1\nhttps://hevy.com/routine/abc123\nBench Press 3 x 8-12');
  eq(names(p),[['Bench Press']]);
});
t('an address after a real exercise leaves the name alone',function(){
  const p=P.parseProgramText('Day 1\nBench Press 3 x 8-12 https://hevy.com/e/1\n');
  eq(names(p),[['Bench Press']],'the address stuck to the name');
});
t('prose with an address disappears, a short name with one does not',function(){
  eq(P.ptNoUrl('check out my routine folder on Hevy. https://hevy.com/folder/1'),'',
     'a sentence with a link survived');
  eq(P.ptNoUrl('Bench Press https://x.com/1'),'Bench Press','a name with a link was thrown away');
  eq(P.ptNoUrl('Bench Press'),'Bench Press','a line with no link was touched at all');
});
t('an ordinary program still reads the same',function(){
  const p=P.parseProgramText(
    'Upper A\nIncline Dumbbell Press 3 x 8-12\nLat Pulldown 4 x 10-15\n\nLower A\nSquat 4 x 5-8\nLeg Curl 3 x 10-15');
  eq(p.days.length,2);
  eq(names(p),[['Incline Dumbbell Press','Lat Pulldown'],['Squat','Leg Curl']]);
  eq(p.days[0].items[0].sets,3); eq(p.days[0].items[0].repLow,8); eq(p.days[0].items[0].repHigh,12);
});
t('a note under an exercise is still a note, not an exercise',function(){
  const p=P.parseProgramText('Day 1\nBench Press 3 x 8-12\nStop two reps shy, control the eccentric.\nRow 3 x 10');
  eq(names(p),[['Bench Press','Row']]);
  ok(/two reps shy/.test(p.days[0].items[0].note||''),'the sentence did not become the note');
});

/* ---------- several files, several days ---------- */
/* A program on a phone is usually one screenshot per day: Hevy shows one
   routine per screen, so six days are six pictures. Reading one at a time
   and dropping it on day 1 left five days to type in by hand. The day then
   takes its name from the file, which is where the person already wrote it
   — but only when the file name says something. */
const UI=fs.readFileSync(path.join(ROOT,'ui','screen-progimport.js'),'utf8');
const DN=new Function('return '+UI.slice(UI.indexOf('function piDayName(')).match(/^function piDayName\([\s\S]*?\n\}/)[0])();

t('a day is named after its file, unless the file name says nothing',()=>{
  eq(DN('D3 Upper Light.png'),'D3 Upper Light');
  eq(DN('upper_heavy-A.jpg'),'upper heavy A');
  eq(DN('Lower B.HEIC'),'Lower B');
  /* what a camera and a screenshot are actually called */
  eq(DN('IMG_0042.png'),'','a camera filename is not a day name');
  eq(DN('IMG-20261203.jpg'),'');
  eq(DN('Screenshot 2026-12-03.png'),'');
  eq(DN('photo 4.jpeg'),'');
  eq(DN('3.png'),'');
  eq(DN(''),'');
  ok(DN('A very long day name that someone really did type out in full here and kept going').length<=60,'kept to a sane length');
});

t('the model is a second try, and only when the first came back thin',()=>{
  /* Asking a vision model costs the account's allowance; the reader on the
     phone costs nothing and is usually right. The rule has to be that a
     picture which gave one exercise was not read, rather than a program that
     holds one exercise. */
  const IMP=fs.readFileSync(path.join(ROOT,'data','program-import.js'),'utf8');
  const thin=new Function('return '+IMP.slice(IMP.indexOf('function piThin(')).match(/^function piThin\([\s\S]*?\n\}/)[0])();
  const day=items=>({days:[{name:'',items:items}]});
  const ex=(n,sets)=>({name:n,sets:sets});
  ok(thin(null),'nothing read');
  ok(thin(day([])),'no exercises');
  ok(thin(day([ex('Bench',3)])),'one exercise is a failed read, not a program');
  ok(thin(day([ex('A',null),ex('B',null),ex('C',null)])),'names with no sets anywhere');
  ok(!thin(day([ex('A',3),ex('B',4),ex('C',3)])),'a real read is not sent away again');
  ok(!thin({days:[{items:[ex('A',3)]},{items:[ex('B',4)]},{items:[ex('C',3)]}]}),'counted across days');
});

/* The real thing: Ivan's Hevy "save as image", six days in three columns,
   read by Tesseract on the phone. The word boxes are the reader's own output
   for that picture; the columns, the picture junk and the parser all run on
   them as they would on the phone. */
t('a six-day Hevy picture in three columns comes back whole and in order',()=>{
  const W=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures-hevy6-words.json'),'utf8')).map(a=>({text:a[0],x0:a[1],y0:a[2],x1:a[3],y1:a[4]}));
  const OC=require(path.join(__dirname,'..','public','js','domain','ocr-columns.js'));
  const prog=P.parseProgramText(OC.ocrReadingOrder(W));
  is(prog.days.map(d=>d.name),['Upper Heavy','Lower Heavy','Upper Light','Lower Light','Arms & Core','Weak Points'],'six days, named, D1 to D6');
  is(prog.days.map(d=>d.items.length),[10,7,9,7,8,7],'every exercise on the picture, nothing from the thumbnails');
  ok(prog.days.every(d=>d.items.every(i=>i.sets>0&&i.repLow>0)),'every one with its sets and reps');
  const d1=prog.days[0].items;
  is([d1[1].name,d1[1].sets,d1[1].repLow,d1[1].repHigh],['Bench Press (Dumbbell)',3,10,12],'a row whose count line began with a misread picture keeps its count');
});

t('picture junk the phone reader leaves: lone letters and fragments before a count',()=>{
  const p=P.parseProgramText('D1 / CUT MESO1 W1 / Upper Heavy / RIR 3\nTriceps Pushdown\n3 sets 12-15 reps\nCable Fly Crossovers\nP\n2 sets - 12-15 reps\nLying Neck Curls (Weighted)\nE45 2 sets - 15-20 reps');
  is(p.days.length,1,'one day, the exercise is not taken for a heading');
  is(p.days[0].items.map(i=>[i.name,i.sets]),[['Triceps Pushdown',3],['Cable Fly Crossovers',2],['Lying Neck Curls (Weighted)',2]]);
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
