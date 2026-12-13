/* OVERHUMAN — domain/import-tables.js (T52): a program's tables read by rule.

   The pages here are laid out the way the two checked programs print theirs
   (docs/redesign/program-import.md §2; the prototype reader read-pdf.py says
   what it meets): a header row named by "Exercise" with two-line header cells
   ("Warm-up / Sets", "Early Set / RPE"), the week in the header's first cell,
   a day label printed sideways down the left of its rows, a name that wraps
   onto two lines around its numbers, a "rest day" line across the table, a
   block title page, a table running on to the next page with no header, a
   "pick one" table. Words are placed as pdf.js gives them (x, y of the
   baseline in points, the run's width, the font size). Every expected value
   is read off the layout below by hand, not off the code. Ivan's PDFs are not
   in the repository; their numbers (320/320, 425/425) are checked on his
   machine, not here.

     node test/import-tables.test.js                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ctx={console};vm.createContext(ctx);
['domain/program-format.js','domain/import-tables.js'].forEach(f=>
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','public','js',f),'utf8')+'\n;this.PROGF=typeof PROGF!=="undefined"?PROGF:this.PROGF;',ctx,{filename:f}));
const T=ctx;
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

/* a run of text: font 9 pt, width 5 pt a letter unless given */
const w=(s,x,y,wd)=>({s,x,y,w:wd!=null?wd:s.length*5,h:9,v:0});
const side=(s,x,y,v)=>({s,x,y,w:s.length*5,h:9,v:v||1});
/* the header of a week's table, on two lines (y and y-10) */
function head(y,week){return[w(week,40,y),w('Exercise',80,y,40),w('Warm-up',220,y,35),w('Working',270,y,35),w('Reps',320,y,20),
  w('Early Set',360,y,40),w('Last Set',410,y,40),w('Rest',460,y,20),w('Notes',500,y,25),
  w('Sets',222,y-10,20),w('Sets',272,y-10,20),w('RPE',362,y-10,18),w('RPE',412,y-10,18)]}
function row(y,name,c){return[w(name,80,y),w(c[0],225,y,12),w(c[1],278,y,6),w(c[2],322,y,15),w(c[3],362,y,10),w(c[4],415,y,6),w(c[5],460,y,35)]
  .concat(c[6]?[w(c[6],500,y)]:[])}

/* page 1: a block's title page — no table */
const P1=[w('BLOCK 1: FOUNDATION',80,700),w('Read this before you start.',80,680)];
/* page 2: week 1, Upper #1 (sideways, upwards), a wrapped name, a rest day across */
const P2=[].concat(head(700,'WEEK 1'),
  row(670,'Barbell Bench Press',['2-3','3','6-8','~8','9','~3-4 min','Pause on chest']),
  row(650,'Lat Pulldown',['1-2','3','10-12','~8-9','9','~2-3 min']),
  [w('Single- Arm Cable',80,632)], row(620,'',['1','2','12-15','~9','10','~1-2 min']).slice(1), [w('Lateral Raise',80,608)],
  [side('Upper #1',30,600)],
  [w('Suggested rest day (optional)',80,585,300)],
  row(560,'Hack Squat',['2-3','3','8-10','~8','9','~3-4 min']),
  row(540,'Seated Leg Curl',['1','3','10-12','~8-9','10','~1-2 min']),
  [side('1# rewoL',30,530)]);
/* page 3: the same table goes on with no header (Lower #1 still), then a page number */
const P3=[].concat(row(700,'Leg Press Calf Raise',['1','4','10-12','~8','10','~1-2 min']),[side('1# rewoL',30,690)],[w('12',300,40,10)]);
/* page 4: a "pick one" table */
const P4=[w('Exercise',80,700,40),w('Weak Point',220,700,50),w('Option 1',320,700,40),w('Option 2',420,700,40),
  w('Chest',80,680,25),w('Cable Fly',320,680),w('Pec Deck',420,680)];
/* page 5: prose; page 6: a program written as lines, no table (the model reads it) */
const P5=[w('Sleep is when you grow. Aim for seven to nine hours.',80,700)];
const P6=[w('Day 5 Arms',80,700),w('Cable Curl 3 x 12',80,680),w('Pushdown 3 x 10-12 reps',80,668),w('Hammer Curl 2 x 15, RPE 9',80,656)];
const text=items=>items.filter(i=>!i.v).map(i=>i.s).join('\n');
const PAGES=[P1,P2,P3,P4,P5,P6].map(items=>({items,text:text(items)}));
const raw=T.ptabReadPages(PAGES);

t('six rows read: five of week 1 and the one that ran onto the next page',()=>{
  is(raw.rows.map(r=>r.cells.exercise),['Barbell Bench Press','Lat Pulldown','Single- Arm Cable Lateral Raise','Hack Squat','Seated Leg Curl','Leg Press Calf Raise']);
  is(raw.rows.map(r=>r.page),[2,2,2,2,2,3]);
});
t('a header printed on two lines names its columns: warm-up, working sets, early and last RPE',()=>{
  is(raw.rows[0].cells,{exercise:'Barbell Bench Press',warm:'2-3',sets:'3',reps:'6-8',effort_early:'~8',effort_last:'9',rest:'~3-4 min',note:'Pause on chest'});
});
t('a name wrapped round its numbers is one row with all its numbers',()=>{
  is(raw.rows[2].cells,{exercise:'Single- Arm Cable Lateral Raise',warm:'1',sets:'2',reps:'12-15',effort_early:'~9',effort_last:'10',rest:'~1-2 min'});
});
t('block from the title page, week from the header, the day from the sideways label (reversed one turned round)',()=>{
  is(raw.rows.map(r=>[r.block,r.week,r.day]),[
    ['BLOCK 1: FOUNDATION',1,'Upper #1'],['BLOCK 1: FOUNDATION',1,'Upper #1'],['BLOCK 1: FOUNDATION',1,'Upper #1'],
    ['BLOCK 1: FOUNDATION',1,'Lower #1'],['BLOCK 1: FOUNDATION',1,'Lower #1'],['BLOCK 1: FOUNDATION',1,'Lower #1']]);
});
t('the rest day across the table follows Upper #1',()=>{
  is(raw.rests.map(r=>[r.after,r.week,r.text,r.page]),[['Upper #1',1,'Suggested rest day (optional)',2]]);
});
t('the "pick one" table is a choice, not program rows',()=>{
  is(raw.choices.map(c=>c.cells),[['Chest','Cable Fly','Pec Deck']]);
});
t('pages: tables read on 2 and 3; only page 6 (a program as lines) goes to the model, not the prose or the title',()=>{
  is(raw.read,[2,3]); is(raw.loose,[6]); is(raw.pages,6);
});
t('PROGF.normalize reads every cell: 0 unread, one block, one week, two days, the rest day on Upper #1',()=>{
  const p=T.PROGF.normalize(raw);
  is(p.unread,[]); is(p.blocks.length,1); is(p.blocks[0].weeks.length,1);
  is(p.blocks[0].weeks[0].days.map(d=>[d.name,d.rows.length,d.restAfter]),[['Upper #1',3,'optional'],['Lower #1',3,null]]);
  const r=p.blocks[0].weeks[0].days[0].rows[0];
  is([r.sets,r.reps.lo,r.reps.hi,r.effort.early,r.effort.last,r.rest],[3,6,8,[8,8],[9,9],[180,240]]);
});
t('a sheet or CSV with the same header gives the same rows (header on one row, day in the first column)',()=>{
  const r=T.ptabFromRows([
    ['Week 2','Exercise','Warm-up Sets','Working Sets','Reps','Early Set RPE','Last Set RPE','Rest','Notes'],
    ['Push #1','Incline DB Press','2','3','8-10','~8','9','~2-3 min',''],
    ['','Cable Fly','1','3','12-15','~9','10','~1-2 min','Squeeze'],
    ['Rest day','','','','','','','','']]);
  is(r.rows.map(x=>[x.week,x.day,x.cells.exercise,x.cells.sets,x.cells.reps]),[[2,'Push #1','Incline DB Press','3','8-10'],[2,'Push #1','Cable Fly','3','12-15']]);
  is(T.PROGF.normalize(r).unread,[]);
  ok(T.ptabFromRows([['Day','Movement','Sets x Reps'],['1','Squat','3x5']])===null,'a table without an "Exercise" header is left to the old reader');
});
t('pdf.js joins "WEEK 10" and "Exercise" into one run: the header is still found and the week is 10 (seen: weeks stopped at 9)',()=>{
  const items=head(700,'WEEK 10').filter(i=>i.s!=='WEEK 10'&&i.s!=='Exercise').concat([w('WEEK 10 Exercise',40,700,80)],
    row(670,'Hack Squat',['2-3','3','8-10','~8','9','~3-4 min']));
  const r=T.ptabReadPages([{items,text:''}]);
  is(r.rows.map(x=>[x.week,x.cells.exercise,x.cells.reps]),[[10,'Hack Squat','8-10']]);
});
t('a page with no table and no program lines sends nothing to the model',()=>{
  is(T.ptabReadPages([{items:P5,text:text(P5)}]).loose,[]);
});
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
