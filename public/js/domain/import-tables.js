/* OVERHUMAN — a program's tables read by rule, cell by cell, with no model (T52).

   A training program in a PDF is a run of tables, one per week and day, each
   under a header row that names its columns ("Exercise", "Warm-up Sets",
   "Reps", "Early Set RPE" …). This is the prototype's reader
   (design/redesign/prototype/program-format/read-pdf.py) on what pdf.js
   gives: words with their place on the page instead of drawn cells. The
   header is found by the word "Exercise"; each column is the header text over
   it; a word belongs to the column it overlaps most. A record is a line with
   something in a number column (sets or reps); the wrapped lines of its name
   and notes join the record nearest to them. A day label printed sideways
   beside the table names the records along it.

   Out comes the prototype's raw shape, which PROGF.normalize reads:
     {pages, rows:[{block, week, day, weekNote, cells:{exercise, technique,
      warm, sets, reps, effort, effort_early, effort_last, rest, alt1, alt2,
      note}, page}], rests, choices, other, repaired, read:[page], loose:[page]}
   Nothing is interpreted: "~8-9", "10-12", "~2-3 min" stay as written. A cell
   under a header this does not know keeps the header's own text as its name.
   `read` are the pages a table was read on; `loose` the pages that look like a
   program but where no table was found — the only pages a model is asked to
   read. Excel and CSV rows take the same path (ptabFromRows).

   Pure: no DOM, no state. */

/* header text (lower-cased, spaces collapsed) → field; first match wins, most specific first. Patterns are
   written as strings: they name columns, not quantities (test/science-sources.test.js reads digits in a
   regex literal as a number the logic decides with). */
const PTAB_COLS=[
  ['last-?\\s*set intensity|^technique|intensity technique','technique'],
  ['warm-?\\s*up','warm'],
  ['working sets|^sets$','sets'],
  ['^reps','reps'],
  ['early','effort_early'],
  ['last set rpe|last-set rpe','effort_last'],
  ['^rpe|rpe$|rir','effort'],
  ['^rest','rest'],
  ['option 1','alt1'],
  ['option 2','alt2'],
  ['^notes?$','note'],
  ['^exercise','exercise'],
  ['^load$|tracking|^set \\d|^lsrpe|^week \\d',null]          // the athlete's own log columns: empty on paper
].map(c=>[new RegExp(c[0]),c[1]]);
const PTAB_BLOCK=/^\s*(block|phase)\s*\d/i, PTAB_REST=/rest day/i, PTAB_HEAD=/^exercise/i;
const PTAB_NUM=['sets','reps'];
function ptabClean(c){return String(c==null?'':c).replace(/\s+/g,' ').trim()}
function ptabField(h){
  h=ptabClean(h).toLowerCase();
  for(const [re,f] of PTAB_COLS)if(re.test(h))return f;
  return h?'?'+h:null;
}
/* Day labels printed sideways can come out reversed ("1# reppU"): a label
   reads right when it holds a known word; otherwise it is turned round. */
function ptabUpright(s){
  s=ptabClean(s); if(!s)return s;
  const r=s.split('').reverse().join('');
  const known=/\b(upper|lower|push|pull|legs?|full|body|arms?|day|rest|torso|chest|back|shoulders?|weak)\b/i;
  return known.test(r)&&!known.test(s)?r:s;
}
const ptabTitle=s=>ptabClean(s).split(' ').map(w=>w.startsWith('#')?w:w.slice(0,1).toUpperCase()+w.slice(1).toLowerCase()).join(' ');

/* pdf.js joins runs that stand close on one line: "WEEK 10" printed just left
   of "Exercise" arrives as one run "WEEK 10 Exercise", and the header is lost.
   Such a run is cut before the word, its place shared out by letters. */
function ptabSplitHead(it){
  const m=!it.v&&String(it.s).match(/^(.*\S)\s+(exercise\b.*)$/i);
  if(!m)return[it];
  const k=(it.w||0)/String(it.s).length, at=it.s.length-m[2].length;
  return[Object.assign({},it,{s:m[1],w:m[1].length*k}),Object.assign({},it,{s:m[2],x:it.x+at*k,w:m[2].length*k})];
}
/* ---------- one page of words → lines and sideways labels ----------
   items: [{s, x, y, w, h, v}] — pdf.js text runs: x, y the baseline start in
   page points (y grows upwards), w the run's length, h its font size, v 0 for
   upright text, 1 for text turned to read upwards, -1 downwards. */
function ptabLayout(items){
  const flat=[], side=[];
  (items||[]).forEach(it=>{if(it&&ptabClean(it.s))(it.v?side:flat).push(...ptabSplitHead(it))});
  const hs=flat.map(i=>i.h||10).sort((a,b)=>a-b), lh=hs.length?hs[hs.length>>1]:10;
  const lines=[];
  flat.slice().sort((a,b)=>b.y-a.y||a.x-b.x).forEach(it=>{
    const L=lines[lines.length-1];
    if(L&&Math.abs(L.y-it.y)<=Math.max(2,lh*0.3))L.items.push(it);
    else lines.push({y:it.y,items:[it]});
  });
  lines.forEach(L=>{L.items.sort((a,b)=>a.x-b.x);L.x0=L.items[0].x;L.x1=Math.max(...L.items.map(i=>i.x+(i.w||0)))});
  /* sideways runs of one label: the same column of the page, one after another */
  const spans=side.map(it=>{const w=it.w||0;return{s:it.s,x:it.x,v:it.v,y0:it.v>0?it.y:it.y-w,y1:it.v>0?it.y+w:it.y}})
    .sort((a,b)=>a.x-b.x||a.y0-b.y0), labels=[];
  spans.forEach(sp=>{
    const L=labels.find(l=>Math.abs(l.x-sp.x)<=3&&sp.y0<=l.y1+lh&&sp.y1>=l.y0-lh);
    if(L){L.parts.push(sp);L.y0=Math.min(L.y0,sp.y0);L.y1=Math.max(L.y1,sp.y1)}
    else labels.push({x:sp.x,v:sp.v,y0:sp.y0,y1:sp.y1,parts:[sp]});
  });
  labels.forEach(l=>{l.parts.sort((a,b)=>l.v>0?a.y0-b.y0:b.y0-a.y0);l.text=ptabClean(l.parts.map(p=>p.s).join(' '))});
  return{lines,labels,lh};
}
const ptabOver=(a0,a1,b0,b1)=>Math.min(a1,b1)-Math.max(a0,b0);
/* the column a run of text stands in: the one it overlaps most, else the nearest */
function ptabColOf(cols,x0,x1){
  let best=-1,score=-Infinity;
  cols.forEach((c,i)=>{const o=ptabOver(x0,x1,c.x0,c.x1);const s=o>0?o:-(x1<c.x0?c.x0-x1:x0-c.x1)-1e6;if(s>score){score=s;best=i}});
  return best;
}
function ptabCells(cols,items){
  const out=cols.map(()=>[]);
  items.forEach(it=>{const i=ptabColOf(cols,it.x,it.x+(it.w||0));if(i>=0)out[i].push(it.s)});
  return out.map(a=>ptabClean(a.join(' ')));
}
/* A header: the line with "Exercise", plus the lines just over and under it
   that hold only header words — a header cell printed on two lines. */
function ptabHeader(lines,hi,lh){
  const H=lines[hi], near=[];
  const exI=H.items.findIndex(i=>PTAB_HEAD.test(ptabClean(i.s)));
  const ex=H.items[exI], exX0=ex.x, exX1=ex.x+(ex.w||0);
  [hi-1,hi+1].forEach(j=>{
    const L=lines[j]; if(!L||Math.abs(L.y-H.y)>lh*1.3)return;
    if(L.items.some(i=>PTAB_HEAD.test(ptabClean(i.s))))return;
    if(L.items.some(i=>ptabOver(i.x,i.x+(i.w||0),exX0,exX1)>0))return;    // a record has a name in that column
    if(L.items.some(i=>/^[~≈]?\d+([.,]\d+)?(\s*[-–]\s*\d+)?$/.test(ptabClean(i.s))))return;   // numbers are a record, not a header
    near.push(j);
  });
  const cols=H.items.map(i=>({x0:i.x,x1:i.x+(i.w||0),parts:[{y:H.y,s:i.s}]}));
  near.forEach(j=>lines[j].items.forEach(i=>{
    const k=cols.findIndex(c=>ptabOver(i.x,i.x+(i.w||0),c.x0,c.x1)>0);
    if(k>=0){const c=cols[k];c.parts.push({y:lines[j].y,s:i.s});c.x0=Math.min(c.x0,i.x);c.x1=Math.max(c.x1,i.x+(i.w||0))}
    else cols.push({x0:i.x,x1:i.x+(i.w||0),parts:[{y:lines[j].y,s:i.s}]});
  }));
  cols.sort((a,b)=>a.x0-b.x0);
  cols.forEach(c=>{c.text=ptabClean(c.parts.sort((a,b)=>b.y-a.y).map(p=>p.s).join(' '));c.field=ptabField(c.text)});
  return{cols,used:[hi].concat(near)};
}
/* One page → events in reading order: a header ('head', cells), a line
   across the table ('across', text), a record ('row', cells, day), or for a
   page with no table its first lines ('top', lines). `cols` is the table
   carried over from the page before: a table may run onto the next page
   without printing its header again. */
function ptabPageEvents(items,carry){
  const {lines,labels,lh}=ptabLayout(items);
  const ev=[]; let cols=carry||null;
  const heads=[]; lines.forEach((L,i)=>{if(L.items.some(it=>PTAB_HEAD.test(ptabClean(it.s))))heads.push(i)});
  if(!heads.length&&!carry){ev.push({t:'top',lines:lines.slice(0,6).map(L=>ptabClean(L.items.map(i=>i.s).join(' ')))});return{ev,cols:null}}
  const hdr=new Map(); heads.forEach(i=>{const h=ptabHeader(lines,i,lh);h.used.forEach(j=>hdr.set(j,j===i?h:'part'))});
  /* the stretch of lines each table owns: from its header to the next */
  let segs=[], cur={cols,lines:[]};
  lines.forEach((L,i)=>{
    const h=hdr.get(i);
    if(h==='part')return;
    if(h){segs.push(cur);cur={cols:h.cols,head:h,lines:[]};return}
    cur.lines.push(L);
  });
  segs.push(cur);
  segs.forEach(sg=>{
    if(sg.head)ev.push({t:'head',cells:sg.head.cols.map(c=>c.text),cols:sg.head.cols});
    if(!sg.cols){if(sg.lines.length)ev.push({t:'top',lines:sg.lines.slice(0,6).map(L=>ptabClean(L.items.map(i=>i.s).join(' ')))});return}
    cols=sg.cols;
    const C=sg.cols, W=C[C.length-1].x1-C[0].x0, ex=C.findIndex(c=>c.field==='exercise');
    const num=C.map((c,i)=>PTAB_NUM.indexOf(c.field)>=0?i:-1).filter(i=>i>=0);
    const marks=sg.lines.map(L=>{
      const cells=ptabCells(C,L.items), filled=cells.filter(Boolean), text=ptabClean(L.items.map(i=>i.s).join(' '));
      if(filled.length<=1&&(PTAB_REST.test(text)||PTAB_BLOCK.test(text)||/deload|^week\s*\d/i.test(text)||(L.x1-L.x0)>W*0.45))
        return{y:L.y,across:text};
      if(cells.every(c=>!c||/^set \d/i.test(c)))return{y:L.y,skip:true};
      return{y:L.y,cells,anchor:num.length?num.some(i=>cells[i]):true};
    });
    /* a record per line with a number; the other lines join the nearest one */
    const recs=marks.filter(m=>m.anchor).map(m=>({y:m.y,lines:[m]}));
    marks.forEach(m=>{
      if(m.anchor||m.across||m.skip)return;
      let best=null,d=Infinity; recs.forEach(r=>{const k=Math.abs(r.y-m.y);if(k<d||(k===d&&r.y>m.y)){d=k;best=r}});
      if(best&&d<=lh*2.2)best.lines.push(m); else m.loose=true;
    });
    const out=[];
    marks.forEach(m=>{if(m.across)out.push({y:m.y,e:{t:'across',text:m.across}})});
    recs.forEach(r=>{
      r.lines.sort((a,b)=>b.y-a.y);
      const cells=C.map((_,i)=>ptabClean(r.lines.map(l=>l.cells[i]).filter(Boolean).join(' ')));
      /* a sideways label is centred on its day's rows and may be shorter than them: the nearest one names the row */
      let lab=null,ld=Infinity;
      labels.forEach(l=>{if(l.x>=(ex>=0?C[ex].x0:C[0].x0))return;const d=r.y<l.y0?l.y0-r.y:r.y>l.y1?r.y-l.y1:0;if(d<ld){ld=d;lab=l}});
      out.push({y:r.y,e:{t:'row',cells,day:lab?lab.text:null}});
    });
    /* a line that is nobody's record and no title: it was on the page and is counted */
    marks.forEach(m=>{if(m.loose&&m.cells&&m.cells.some(Boolean))out.push({y:m.y,e:{t:'stray',cells:m.cells}})});
    out.sort((a,b)=>b.y-a.y).forEach(o=>ev.push(o.e));
  });
  /* only a program table runs on to the next page: its rows there still have numbers to anchor them */
  return{ev,cols:cols&&cols.some(c=>PTAB_NUM.indexOf(c.field)>=0)?cols:null};
}

/* ---------- events → the raw shape (the prototype's loop, line for line) ---------- */
function ptabConsume(pagesEv){
  const rows=[],rests=[],choices=[],other=[],read=[];
  let block=null,week=null,day=null,cols=null,kind=null,pending=null;
  const notes={}, key=(b,w)=>JSON.stringify([b,w]);
  pagesEv.forEach(({n,ev})=>{
    let got=0;
    ev.forEach(e=>{
      if(e.t==='top'){e.lines.forEach(l=>{if(PTAB_BLOCK.test(l)&&l.length<60){block=ptabClean(l);week=null}});return}
      if(e.t==='across'){
        const t=e.text;
        if(PTAB_REST.test(t))rests.push({block,week,after:day,text:t,page:n});
        else if(PTAB_BLOCK.test(t))block=t;
        else pending=t;
        return;
      }
      if(e.t==='head'){
        let nw=e.cells.map(ptabField);
        if(cols&&cols.length===nw.length)   // a header the PDF printed broken: keep what was known
          nw=nw.map((f,i)=>f&&String(f).startsWith('?')&&cols[i]&&!String(cols[i]).startsWith('?')?cols[i]:f);
        cols=nw;
        kind=cols.some(f=>String(f).startsWith('?weak'))?'choice':(cols.indexOf('reps')>=0||cols.indexOf('sets')>=0?'program':'other');
        const m=String(e.cells[0]||'').match(/week\s*(\d+)/i); if(m)week=+m[1];
        if(pending){notes[key(block,week)]=pending;pending=null}
        return;
      }
      if(e.t==='stray'){other.push({cells:e.cells.filter(Boolean),page:n,stray:true});return}
      if(!cols)return;
      const cells=e.cells;
      if(cells.every(c=>!c||/^set \d/i.test(c)))return;     // the "SET 1 SET 2" sub-header
      const rec={};
      cells.forEach((c,i)=>{const f=i<cols.length?cols[i]:null;if(f&&c)rec[f]=rec[f]?rec[f]+' '+c:c});
      if(kind==='choice'){choices.push({cells:cells.filter(Boolean),page:n});return}
      if(kind!=='program'){other.push({cells:cells.filter(Boolean),page:n});return}
      if(e.day)day=ptabTitle(ptabUpright(e.day));
      else if(cells[0]&&cols[0]!=='exercise')day=ptabTitle(ptabUpright(cells[0]));
      if(!rec.exercise)return;
      rows.push({block,week,day,weekNote:null,cells:rec,page:n}); got++;
    });
    if(got)read.push(n);
  });
  rows.forEach(r=>{r.weekNote=notes[key(r.block,r.week)]||null});     // the note may stand over a later day of the week
  return{rows,rests,choices,other,read};
}

/* A page that reads like a program — lines with sets × reps, ranges, "reps"
   — but where no table was found: the model reads it. Prose (a foreword, a
   chapter on sleep) is not sent. */
function ptabLooksProgram(text){
  const ls=String(text||'').split('\n').filter(l=>/\b\d+\s*(x|×)\s*\d+|\b\d+\s*[-–]\s*\d+\s*(reps?)?\b|\breps?\b|\bsets?\b|\brpe\b|\brir\b/i.test(l));
  return ls.length>=3;
}
/* pages: [{items, text}] in page order → the raw shape. */
function ptabReadPages(pages){
  const evs=[]; let carry=null;
  (pages||[]).forEach((pg,i)=>{const r=ptabPageEvents(pg.items,carry);carry=r.cols;evs.push({n:i+1,ev:r.ev})});
  const raw=ptabConsume(evs);
  const read=new Set(raw.read);
  raw.loose=(pages||[]).map((pg,i)=>i+1).filter(n=>!read.has(n)&&ptabLooksProgram(pages[n-1].text));
  raw.pages=(pages||[]).length; raw.repaired=[];
  return raw;
}
/* Rows of a sheet or a CSV (arrays of cells) → the same raw shape, when they
   hold a program table under an "Exercise" header; null otherwise. */
function ptabFromRows(rows){
  const ev=[];
  (rows||[]).forEach(r=>{
    const cells=(r||[]).map(ptabClean), filled=cells.filter(Boolean);
    if(!filled.length)return;
    if(cells.some(c=>PTAB_HEAD.test(c)))ev.push({t:'head',cells});
    else if(filled.length===1&&cells.length>4)ev.push({t:'across',text:filled[0]});
    else ev.push({t:'row',cells,day:null});
  });
  const raw=ptabConsume([{n:1,ev}]);
  if(!raw.rows.length)return null;
  raw.pages=1; raw.loose=[]; raw.repaired=[];
  return raw;
}
