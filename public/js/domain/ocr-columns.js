/* OVERHUMAN — reading a picture that has columns

   Tesseract hands back one string, and it builds that string by sweeping
   each band of the page from left to right. On a one-column screenshot that
   is the reading order. On Hevy's "save as image", which lays six days out
   in three columns, it is not: the first line of day one, the first line of
   day two and the first line of day three arrive glued together, so the
   reader saw a day called "Upper Heavy / RIR 3 D2 / CUT MESO1W1 / Lower
   Heavy" and an exercise called "Warm Up of Warm Up of Warm Up".

   So the words are re-ordered here before anything tries to parse them: find
   the lanes of white that run down the whole page, cut along them, and read
   each column to its end before starting the next.

   Layer rule: files under domain/ and core/ never touch the DOM. Input is
   plain boxes, so this is testable without a browser or a picture.          */

/* A lane must be this wide to count as a column break, as a share of the
   page: narrower than this is the space between two words. */
const OC_GAP = 0.035;
/* And a column this wide to count as a column: anything thinner is a margin
   ornament — a row of exercise thumbnails, a scrollbar, a page number. */
const OC_COL = 0.14;
/* A column holding almost nothing is not a column either. */
const OC_SHARE = 0.06;
/* Below this there is not enough on the page to tell a layout from an
   accident, and a wrong cut costs more than a missed one. */
const OC_MIN_WORDS = 24;

/* Where the text actually sits, so the lanes are measured against the body
   of the page rather than against the paper. */
function ocrBounds(ws){
  let x0=Infinity,x1=-Infinity;
  ws.forEach(function(w){ if(w.x0<x0)x0=w.x0; if(w.x1>x1)x1=w.x1 });
  return {x0:x0,x1:x1,w:Math.max(1,x1-x0)};
}

/* The x ranges of the columns, left to right. One range means one column,
   which is the answer for most pictures and the answer when in doubt. */
function ocrCuts(words){
  const ws=(words||[]).filter(function(w){return w&&w.x1>w.x0});
  if(ws.length<OC_MIN_WORDS)return null;
  const b=ocrBounds(ws), N=400, cell=b.w/N;
  /* Occupancy is counted in lines crossed, not in words. A banner across the
     top — "5 Week Mesocycle", a footer, a row of app-store badges — covers
     every lane at once, and on a yes/no occupancy map that one line hides
     the whole layout. A lane is therefore a run of buckets that almost no
     line crosses, rather than one that nothing crosses at all. */
  const rows=ocrRows(ws);
  const cross=new Array(N).fill(0);
  rows.forEach(function(row){
    const seen=new Array(N).fill(false);
    row.forEach(function(w){
      const a=Math.max(0,Math.floor((w.x0-b.x0)/cell)), z=Math.min(N-1,Math.ceil((w.x1-b.x0)/cell));
      for(let i=a;i<=z;i++)seen[i]=true;
    });
    for(let i=0;i<N;i++)if(seen[i])cross[i]++;
  });
  const allow=Math.max(1,Math.floor(rows.length*0.12));
  /* Lanes: runs of near-empty buckets wide enough to be a break, and not the
     margins at either end. */
  const need=Math.max(2,Math.round(OC_GAP*N)), lanes=[];
  let run=0;
  for(let i=0;i<N;i++){
    if(cross[i]<=allow){run++;continue}
    if(run>=need&&i-run>0)lanes.push([i-run,i]);
    run=0;
  }
  if(!lanes.length)return null;
  /* Cut along the middle of each lane. */
  const edges=[0].concat(lanes.map(function(l){return Math.round((l[0]+l[1])/2)}),[N]);
  const cols=[];
  for(let i=0;i<edges.length-1;i++)cols.push([b.x0+edges[i]*cell,b.x0+edges[i+1]*cell]);
  /* A column too thin, or holding almost nothing, is folded back into its
     neighbour: the test is whether the page is really in columns, not
     whether some white happens to line up. */
  /* A column is measured by its ink, not by where the cuts fell: the cut
     sits in the middle of a lane, so a thin gutter of right-aligned numbers
     would otherwise look half a page wide and be taken for a column. Split
     there and every set count is torn off its exercise. */
  const keep=cols.filter(function(c){
    const own=ws.filter(function(w){const m=(w.x0+w.x1)/2;return m>=c[0]&&m<c[1]});
    if(own.length<OC_SHARE*ws.length)return false;
    const ink=ocrBounds(own);
    return ink.w>=OC_COL*b.w;
  });
  if(keep.length<2)return null;
  /* Every word must land somewhere: the kept columns are stretched to meet. */
  keep[0][0]=-Infinity; keep[keep.length-1][1]=Infinity;
  for(let i=0;i<keep.length-1;i++){
    const mid=(keep[i][1]+keep[i+1][0])/2;
    keep[i][1]=mid; keep[i+1][0]=mid;
  }
  return keep;
}

/* Bands of words that sit on the same y across the whole page, used to ask
   how many lines a lane cuts through. Not reading order — just rows. */
function ocrRows(ws){
  const hs=ws.map(function(w){return Math.max(1,w.y1-w.y0)}).sort(function(a,b){return a-b});
  const h=hs[Math.floor(hs.length/2)], tol=h*0.6;
  const by=ws.slice().sort(function(a,b){return(a.y0+a.y1)/2-(b.y0+b.y1)/2});
  const rows=[]; let cur=[], mid=null;
  by.forEach(function(w){
    const m=(w.y0+w.y1)/2;
    if(mid===null||Math.abs(m-mid)<=tol){cur.push(w);mid=mid===null?m:(mid*(cur.length-1)+m)/cur.length}
    else{rows.push(cur);cur=[w];mid=m}
  });
  if(cur.length)rows.push(cur);
  return rows;
}

/* Words of one column, in reading order, as lines. A line is a band of words
   whose middles sit within half a line-height of each other — not an exact
   y, because OCR puts a comma and a capital letter on slightly different
   rows. */
function ocrLines(ws){
  if(!ws.length)return [];
  const hs=ws.map(function(w){return Math.max(1,w.y1-w.y0)}).sort(function(a,b){return a-b});
  const h=hs[Math.floor(hs.length/2)], tol=h*0.6;
  const sorted=ws.slice().sort(function(a,b){
    const am=(a.y0+a.y1)/2, bm=(b.y0+b.y1)/2;
    return Math.abs(am-bm)<=tol?a.x0-b.x0:am-bm;
  });
  const lines=[]; let cur=[], mid=null;
  sorted.forEach(function(w){
    const m=(w.y0+w.y1)/2;
    if(mid===null||Math.abs(m-mid)<=tol){cur.push(w);mid=mid===null?m:(mid*(cur.length-1)+m)/cur.length}
    else{lines.push(cur);cur=[w];mid=m}
  });
  if(cur.length)lines.push(cur);
  return lines.map(function(l){
    return l.slice().sort(function(a,b){return a.x0-b.x0})
      .map(function(w){return w.text}).join(' ').replace(/\s+/g,' ').trim();
  }).filter(function(s){return s});
}

/* Thumbnails. Hevy draws a little picture of the movement to the left of
   every row, and OCR reads those pictures as characters: a stray "I", "c",
   "PY", or a digit that lands in front of "5 sets - 8-15 reps" and stops
   that line from being recognised as a count, which in turn makes the
   exercise above it look like a heading. Nothing legitimate sits to the
   left of a column's text margin, so whatever does is decoration.

   The margin is the left edge most lines share. Dropping is refused when it
   would take a large share of the column, because then the thing on the
   left is content and this read is wrong. */
const OC_GUTTER_MAX=0.25;
/* A fragment this short is not a word. */
const OC_JUNK_CHARS=2;
function ocrAlnum(t){
  return String(t||'').replace(/[^0-9a-zA-Zа-яА-ЯіїєґІЇЄҐ]/g,'').length;
}
function ocrDropGutter(ws){
  if(ws.length<OC_MIN_WORDS)return ws;
  const rows=ocrRows(ws);
  const hs=ws.map(function(w){return Math.max(1,w.y1-w.y0)}).sort(function(a,b){return a-b});
  const h=hs[Math.floor(hs.length/2)], gap=h*1.1;
  /* The test is local, and deliberately not "left of the text margin": a day
     heading is set further left than the rows under it — "D1 / CUT MESO1 W1
     / Upper Heavy" starts where the pictures do — so position alone takes
     "D1 / CUT" off every title, and a six-day program comes back as two.
     What marks a picture misread as a letter is that it stands alone: one or
     two characters, then a hole wider than a line is tall before the text.
     A real first word is as close to the second as any other. */
  /* The text margin is the x most words start at — not the median line
     start, because when most rows open with a misread picture that median
     sits inside the picture strip. Binned to a third of a line height. */
  const bin=Math.max(2,h/3), cnt={};
  ws.forEach(function(w){if(ocrAlnum(w.text)>=2){const k=Math.round(w.x0/bin);cnt[k]=(cnt[k]||0)+1}});
  let best=null;Object.keys(cnt).forEach(function(k){if(best===null||cnt[k]>cnt[best])best=k});
  const margin0=best===null?-Infinity:best*bin;
  const out=[];
  rows.forEach(function(r){
    const line=r.slice().sort(function(a,b){return a.x0-b.x0});
    let i=0;
    while(i+1<line.length&&ocrAlnum(line[i].text)<=OC_JUNK_CHARS&&line[i+1].x0-line[i].x1>=gap)i++;
    /* Several fragments in front — "E45", "“2 es", "Pel]" — that all end
       before the margin, carry a few characters at most, and are cut off from
       the text by a hole: the picture again, read as more than one letter. */
    for(let j=Math.max(1,i+1);j<line.length;j++){
      if(line[j-1].x1>=margin0-h*0.3)break;
      if(line[j].x0-line[j-1].x1>=gap){
        let n=0;for(let k=i;k<j;k++)n+=ocrAlnum(line[k].text);
        if(n<=5)i=j;
        break;
      }
    }
    out.push.apply(out,line.slice(i));
  });
  /* A picture can also be read as a line of its own — "E45", "hia", "2 2s"
     between two rows, standing in the strip where the pictures are and
     reaching nowhere near the text. Such a line ends before the margin most
     rows start at; a heading starts in that strip too, but runs on far past
     it. Without this the exercise above the fragment is taken for a heading
     and the day is cut in two. */
  const margin=margin0;
  const keep=ocrRows(out).filter(function(r){
    const end=Math.max.apply(null,r.map(function(w){return w.x1}));
    return end>=margin-h*0.5;
  });
  const out2=[].concat.apply([],keep);
  /* Taking a quarter of a column means the thing on the left is content and
     this read is wrong, so nothing is taken at all. */
  if(out2.length===ws.length||ws.length-out2.length>OC_GUTTER_MAX*ws.length)return ws;
  return out2;
}

/* The page as text, each column read to its end before the next one starts.
   With one column this is the same order Tesseract already gave. */
function ocrReadingOrder(words){
  const ws=(words||[]).filter(function(w){return w&&w.text&&String(w.text).trim()});
  if(!ws.length)return '';
  const cols=ocrCuts(ws);
  if(!cols)return ocrLines(ocrDropGutter(ws)).join('\n');
  /* Per column: each one has its own margin, and its own row of pictures. */
  return cols.map(function(c){
    return ocrLines(ocrDropGutter(ws.filter(function(w){
      const m=(w.x0+w.x1)/2;return m>=c[0]&&m<c[1];
    }))).join('\n');
  }).filter(function(t){return t.trim()}).join('\n');
}

/* How many columns were found, for the sheet to say so plainly. */
function ocrColumnCount(words){
  const c=ocrCuts((words||[]).filter(function(w){return w&&w.text&&String(w.text).trim()}));
  return c?c.length:1;
}

if(typeof module!=='undefined'&&module.exports)
  module.exports={ocrReadingOrder,ocrColumnCount,ocrCuts,ocrLines,ocrRows,ocrDropGutter};
