/* OVERHUMAN — import: reading files and merging sources
   Everything here is calculation on plain values: a table of text goes in, a
   parcel of records or a plan of what would be written comes out. Nothing is
   written to the store and nothing is drawn — data/import.js does the first,
   ui/screen-import.js the second. A native client ports this file as it is.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   1. The table
   ============================================================ */
/* The separator is whichever of , ; and tab the first line holds most of,
   outside quotes. Exports written with a decimal comma use the semicolon. */
function csvDelimiter(text){
  const n={',':0,';':0,'\t':0}; let q=false;
  for(let i=0;i<text.length&&i<20000;i++){
    const ch=text[i];
    if(ch==='"')q=!q;
    else if(!q&&ch==='\n'){ if(n[',']+n[';']+n['\t'])break }
    else if(!q&&n[ch]!==undefined)n[ch]++;
  }
  return n[';']>n[',']&&n[';']>=n['\t']?';':(n['\t']>n[',']?'\t':',');
}
function parseCSV(text,delim){
  delim=delim||',';
  const rows=[]; let row=[], cell='', q=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(q){
      if(ch==='"'){ if(text[i+1]==='"'){cell+='"';i++} else q=false }
      else cell+=ch;
    } else if(ch==='"'&&!cell.trim()) q=true;   // a quote opens a cell only at its start: 12" is an inch mark
    else if(ch===delim){ row.push(cell); cell='' }
    else if(ch==='\n'){ row.push(cell); rows.push(row); row=[]; cell='' }
    else if(ch!=='\r') cell+=ch;
  }
  if(cell.length||row.length){ row.push(cell); rows.push(row) }
  return rows.filter(r=>r.length>1);
}
/* A header is compared lower-cased and trimmed; `raw` keeps it as written,
   for showing. A line that is not a row of the table — a title above the
   header, as some exports have — has one cell and is dropped by parseCSV. */
const normHead=h=>String(h==null?'':h).replace(/^\uFEFF/,'').trim().toLowerCase();
/* A file of this app's own (domain/export-tables.js) is known by its overhuman_* columns. */
const EXT_MARK=/^overhuman_/;
const extUntext=v=>/^'[=+\-@\t\r]/.test(v)?v.slice(1):v;
function extVarRead(s){
  const o={}; String(s||'').split('+').forEach(p=>{const m=/^([a-z]\w{0,19})=([\w-]{1,30})$/i.exec(p);if(m)o[m[1]]=m[2]});
  return Object.keys(o).length?o:null;
}
function parseTable(text){
  text=String(text==null?'':text).replace(/^\uFEFF/,'');
  const delim=csvDelimiter(text), all=parseCSV(text,delim);
  if(all.length<2)return{head:[],raw:[],rows:[],delim:delim};
  const head=all[0].map(normHead), rows=all.slice(1);
  /* A file of ours: the apostrophe put before a text that looked like a formula comes off. */
  return{head:head,raw:all[0].map(h=>String(h).trim()),rows:head.some(h=>EXT_MARK.test(h))?rows.map(r=>r.map(extUntext)):rows,delim:delim};
}
/* ---------- a workbook (.xlsx, .xls, .ods) ----------
   The vendored reader (data/import.js xlsxSheets) hands the sheets over as
   [{name, rows}], every cell as text and a date cell as YYYY-MM-DD. Here they
   become tables the adapters read exactly as they read a CSV file, so a
   workbook goes through the one pipeline (rule E).

   MacroFactor's export (Ivan's real one, 21 Dec) has a sheet per kind. Two
   tables come out of it under MacroFactor's own column names:
     food — Calories & Macros, with Fiber and Alcohol joined from
            Micronutrients by date (fibre and alcohol are what an entry keeps
            beside the macros, as from MacroFactor's per-food file);
     body — Scale Weight joined with Body Metrics by date. Body fat is the
            scale's Fat Percent; where the scale has none, MacroFactor's Visual
            Body Fat Assessment, which is a percentage too.
   What is not taken is said, sheet by sheet, in `left`: never dropped quietly.
   Any other workbook: every sheet with a header and a row is a table of its
   own, recognised or asked about like a picked file. */
const MF_BOOK={food:'Calories & Macros',micro:'Micronutrients',scale:'Scale Weight',body:'Body Metrics'};
const MF_BOOK_DERIVED=[['Weight Trend','trend'],['Expenditure','tdee'],['Steps','steps']];
const MF_MICRO_KEEP=['fiber (g)','alcohol (g)'];
const MF_TAPE_HEAD=['Chest (cm)','Hips (cm)','Neck (cm)','Shoulders (cm)','Waist (cm)','Left Bicep (cm)','Right Bicep (cm)',
  'Left Forearm (cm)','Right Forearm (cm)','Left Thigh (cm)','Right Thigh (cm)','Left Calf (cm)','Right Calf (cm)'];
const csvCell=v=>{v=String(v==null?'':v);return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
const sheetText=rows=>rows.map(r=>r.map(csvCell).join(',')).join('\n');
const cellSet=v=>String(v==null?'':v).trim()!=='';
/* The rows of a sheet keyed by its first column (the date), and the column
   index of each header, lower-cased as parseTable lower-cases it. */
function sheetByDate(rows){
  const head=(rows[0]||[]).map(normHead), by={};
  rows.slice(1).forEach(r=>{const d=String(r[0]==null?'':r[0]).trim();if(d)by[d]=r});
  return{head:head,by:by,col:h=>head.indexOf(normHead(h))};
}
function isMacroFactorBook(book){
  const f=book[MF_BOOK.food], w=book[MF_BOOK.scale];
  return !!(f&&w&&normHead((f[0]||[])[0])==='date'&&normHead((w[0]||[])[0])==='date'&&
    (f[0]||[]).map(normHead).indexOf('calories (kcal)')>=0&&(w[0]||[]).map(normHead).indexOf('weight (kg)')>=0);
}
function workbookTables(name,sheets){
  const book={}, list=(sheets||[]).filter(s=>s&&s.name&&Array.isArray(s.rows));
  list.forEach(s=>{book[s.name]=s.rows});
  if(!isMacroFactorBook(book))
    return{app:null,left:[],tables:list.filter(s=>s.rows.length>1).map(s=>({name:name+' › '+s.name,text:sheetText(s.rows)}))};
  const left=[];
  /* food: the day's totals, fibre and alcohol beside them */
  const F=sheetByDate(book[MF_BOOK.food]), M=sheetByDate(book[MF_BOOK.micro]||[]);
  const fHead=book[MF_BOOK.food][0].slice(), mCols=MF_MICRO_KEEP.map(h=>M.col(h)).filter(i=>i>=0);
  mCols.forEach(i=>fHead.push(book[MF_BOOK.micro][0][i]));
  const fRows=Object.keys(F.by).map(d=>F.by[d].slice(0,F.head.length).concat(mCols.map(i=>{const r=M.by[d];return r?r[i]:''})));
  const tables=[{name:name+' › '+MF_BOOK.food,text:sheetText([fHead].concat(fRows))}];
  if(book[MF_BOOK.micro]){
    const other=M.head.filter((h,i)=>i>0&&MF_MICRO_KEEP.indexOf(h)<0&&Object.keys(M.by).some(d=>cellSet(M.by[d][i])));
    if(other.length)left.push({sheet:MF_BOOK.micro,why:'micro',n:other.length});
  }
  /* body: weigh-ins with the tape of the same day */
  const W=sheetByDate(book[MF_BOOK.scale]), B=sheetByDate(book[MF_BOOK.body]||[]);
  const iKg=W.col('Weight (kg)'), iFat=W.col('Fat Percent'), iVis=B.col('Visual Body Fat Assessment');
  const tape=MF_TAPE_HEAD.map(h=>[h,B.col(h)]).filter(x=>x[1]>=0);
  const days=Object.keys(Object.assign({},W.by,B.by)).sort();
  const bRows=days.map(d=>{
    const w=W.by[d]||[], b=B.by[d]||[];
    const fat=iFat>=0&&cellSet(w[iFat])?w[iFat]:(iVis>=0&&cellSet(b[iVis])?b[iVis]:'');
    return[d,iKg>=0?(w[iKg]==null?'':w[iKg]):'',fat].concat(tape.map(x=>b[x[1]]==null?'':b[x[1]]));
  });
  if(bRows.length)tables.push({name:name+' › '+MF_BOOK.scale+(book[MF_BOOK.body]?' + '+MF_BOOK.body:''),
    text:sheetText([['Date','Weight (kg)','Fat Percent'].concat(tape.map(x=>x[0]))].concat(bRows))});
  if(book[MF_BOOK.body]){
    const used=['date','visual body fat assessment'].concat(MF_TAPE_HEAD.map(normHead));
    const rest=(book[MF_BOOK.body][0]||[]).filter((h,i)=>used.indexOf(normHead(h))<0&&Object.keys(B.by).some(d=>cellSet(B.by[d][i])));
    if(rest.length)left.push({sheet:MF_BOOK.body,why:'tape',cols:rest.map(String)});
  }
  /* MacroFactor's own estimates, and what the app does not keep */
  MF_BOOK_DERIVED.forEach(([nm,why])=>{
    const rows=book[nm]; if(!rows)return;
    const n=rows.slice(1).filter(r=>cellSet(r[0])&&r.slice(1).some(cellSet)).length;
    if(n)left.push({sheet:nm,why:why,n:n});
  });
  return{app:'MacroFactor',left:left,tables:tables};
}
/* ---------- any other file: what is in it, by its content ----------
   Import files takes whatever the person picks (Ivan, 21 Dec: «Excel та всі
   інші типи документів повинні приймати, з TXT, там, я не знаю, EPUB, що
   завгодно»). The kind is read from the first bytes, never the name: a phone
   may hand over a file with no extension, or with the wrong one. */
function fileMagic(b){
  b=b||[];
  if(b[0]===0x50&&b[1]===0x4b&&(b[2]===3||b[2]===5)&&(b[3]===4||b[3]===6))return'zip';
  if(b[0]===0xd0&&b[1]===0xcf&&b[2]===0x11&&b[3]===0xe0)return'ole';          // a legacy .xls (or .doc)
  if(b[0]===0x25&&b[1]===0x50&&b[2]===0x44&&b[3]===0x46)return'pdf';          // %PDF
  /* a picture, a sound, a film: nothing a table import can take */
  if((b[0]===0xff&&b[1]===0xd8)||(b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47)||
     (b[4]===0x66&&b[5]===0x74&&b[6]===0x79&&b[7]===0x70)||(b[0]===0x47&&b[1]===0x49&&b[2]===0x46))return'media';
  if(b[0]===0x1f&&b[1]===0x8b)return'gzip';
  return'text';
}
const XML_ENT={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
const xmlDecode=s=>String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(m,e)=>{
  if(e[0]==='#'){const n=e[1]==='x'||e[1]==='X'?parseInt(e.slice(2),16):parseInt(e.slice(1),10);return isFinite(n)&&n>0&&n<0x110000?String.fromCodePoint(n):m}
  const k=XML_ENT[e.toLowerCase()];return k==null?m:k});
/* Lines of text; a table row is its cells joined by tabs, so the tables of a
   document read like a TSV file. An empty cell stays a cell: a row keeps its
   width, even when its last cells are empty. */
const tidyLines=t=>t.split('\n').map(l=>l.replace(/[ \u00a0]+/g,' ').replace(/ *\t */g,'\t').replace(/^ +| +$/g,'')).filter(l=>/[^\t ]/.test(l)).join('\n');
/* A table's cells, whatever is inside them: a paragraph break in a cell is a
   space, a cell ends with a tab and a row with a line, with no tab after its
   last cell. `cell` and `row` are the format's own closing tags. */
function cellsFlat(xml,cell,row){
  return String(xml).replace(new RegExp('<('+cell[0]+')\\b[^>]*>([\\s\\S]*?)</'+cell[0]+'>','gi'),(m,tag,inner)=>
    '\u0001'+inner.replace(/<\/(w:p|text:p|text:h|p|div|li)>|<br\s*\/?>|<w:br\/>|<text:line-break\/>/gi,' ').replace(/<[^>]+>/g,'')+'\u0002')
    .replace(new RegExp('\u0002\\s*(</'+row+'>)','gi'),'$1').replace(/\u0002/g,'\t').replace(/\u0001/g,'');
}
/* Word (.docx, its main part) and OpenDocument text (content.xml). */
function docxText(xml){
  let s=String(xml||'').replace(/<w:tab\/>|<text:tab\/>/g,' ');
  s=cellsFlat(cellsFlat(s,['w:tc'],'w:tr'),['table:table-cell'],'table:table-row');
  return tidyLines(xmlDecode(s
    .replace(/<\/w:tr>|<\/table:table-row>|<\/w:p>|<\/text:p>|<\/text:h>|<w:br\/>|<w:cr\/>|<text:line-break\/>/g,'\n')
    .replace(/<[^>]+>/g,'')));
}
/* HTML and XHTML (an EPUB chapter, a saved page), and any other XML: a
   closing tag that ends a block ends a line. */
function htmlText(html){
  let s=String(html||'').replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi,'');
  s=cellsFlat(cellsFlat(s,['td'],'tr'),['th'],'tr');
  return tidyLines(xmlDecode(s
    .replace(/<br\s*\/?>/gi,'\n')
    .replace(/<\/(?!(?:span|a|b|i|em|strong|sup|sub|small|u|code|font)>)[A-Za-z][^>]*>/gi,'\n')
    .replace(/<[^>]+>/g,'')));
}
/* The order an EPUB is read in: the rootfile META-INF/container.xml names,
   its spine of itemrefs, each pointing at a manifest item's href (relative to
   the rootfile's folder). */
function epubRoot(container){const m=/full-path="([^"]+)"/.exec(String(container||''));return m?m[1]:''}
function epubSpine(opf,root){
  const dir=String(root||'').replace(/[^/]*$/,''), items={}, out=[];
  String(opf||'').replace(/<item\b[^>]*>/g,tag=>{
    const id=/\bid="([^"]+)"/.exec(tag), href=/\bhref="([^"]+)"/.exec(tag);
    if(id&&href)items[id[1]]=dir+decodeURIComponent(href[1]);return tag});
  String(opf||'').replace(/<itemref\b[^>]*\bidref="([^"]+)"[^>]*>/g,(t,id)=>{if(items[id])out.push(items[id]);return t});
  return out;
}
/* The tables inside a document's text: runs of two lines or more with the
   same number of tab-separated cells, two or more. Each comes out as TSV. */
function docTables(text){
  const out=[]; let run=[], w=0;
  const end=()=>{if(run.length>=2)out.push(run.join('\n'));run=[];w=0};
  String(text||'').split('\n').forEach(l=>{
    const n=l.split('\t').length;
    if(n>=2&&(!run.length||n===w)){run.push(l);w=n}
    else{end();if(n>=2){run.push(l);w=n}}
  });
  end();
  return out;
}
/* A JSON file as a table, when it holds one: an array of flat records, at the
   top or as the first such array one level down. null otherwise. */
function jsonTable(text){
  let v; try{v=JSON.parse(String(text||'').replace(/^\uFEFF/,''))}catch(e){return null}
  const flat=a=>Array.isArray(a)&&a.length>0&&a.every(x=>x&&typeof x==='object'&&!Array.isArray(x));
  let list=flat(v)?v:null;
  if(!list&&v&&typeof v==='object'&&!Array.isArray(v))for(const k of Object.keys(v))if(flat(v[k])){list=v[k];break}
  if(!list)return null;
  const head=[]; list.forEach(x=>Object.keys(x).forEach(k=>{if(head.indexOf(k)<0&&(x[k]==null||typeof x[k]!=='object'))head.push(k)}));
  if(!head.length)return null;
  return sheetText([head].concat(list.map(x=>head.map(k=>x[k]==null||typeof x[k]==='object'?'':x[k]))));
}
/* Is this text a table at all: a header of two cells or more, and rows that
   mostly split into as many. Prose cut at its commas is not. */
function looksTabular(text){
  const t=parseTable(text);
  if(t.head.length<2||!t.rows.length)return false;
  const rows=t.rows.slice(0,30).filter(r=>r.some(v=>String(v||'').trim()!==''));
  return rows.length>0&&rows.filter(r=>r.length===t.head.length).length>=Math.ceil(rows.length*0.8);
}
/* Bytes that are not text: a NUL, or more than one character in fifty that
   the decoder could not read (U+FFFD), in the first 4 000. Text in any
   language passes; an unknown binary file does not. */
function looksBinary(text){
  const s=String(text||'').slice(0,4000);
  if(s.indexOf('\u0000')>=0)return true;
  let bad=0;for(let i=0;i<s.length;i++)if(s.charCodeAt(i)===0xfffd)bad++;
  return bad*50>s.length;
}
/* What identifies a shape of file: its column names, whatever their order. */
const tableSig=head=>head.filter(h=>h!=='').slice().sort().join('|');
function colSamples(tbl,name,n){
  const i=tbl.head.indexOf(name), out=[];
  if(i<0)return out;
  for(let r=0;r<tbl.rows.length&&out.length<(n||3);r++){
    const v=String(tbl.rows[r][i]==null?'':tbl.rows[r][i]).trim();
    if(v!=='')out.push(v);
  }
  return out;
}

/* ============================================================
   2. Values
   ============================================================ */
function mkDay(y,m,d){
  if(!(y>=1990&&y<=2100&&m>=1&&m<=12&&d>=1&&d<=new Date(y,m,0).getDate()))return null;
  return y+'-'+pad2(m)+'-'+pad2(d);
}
/* A day out of whatever the file wrote. The string is taken as the wall
   clock of the person who logged it — parts are read, nothing goes through
   UTC (core/dates.js says why). `order` settles 03/04/2026. */
function parseDay(s,order){
  s=String(s==null?'':s).trim(); if(!s)return null;
  let m=/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?!\d)/.exec(s);
  if(m)return mkDay(+m[1],+m[2],+m[3]);
  m=/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4}|\d{2})(?!\d)/.exec(s);
  if(m){
    const y=m[3].length===2?2000+(+m[3]):+m[3];
    return order==='mdy'?mkDay(y,+m[1],+m[2]):mkDay(y,+m[2],+m[1]);
  }
  /* "1 Dec 2026, 18:30". Only a string with a year and a month in letters is
     handed to the engine's own parser: it is lenient enough to make a date
     out of "Bench Press 5". */
  if(!/\d{4}/.test(s)||!/[a-zа-яіїєґ]{3}/i.test(s))return null;
  let d=new Date(s);
  if(isNaN(d))d=new Date(s.replace(',',''));
  return isNaN(d)?null:mkDay(d.getFullYear(),d.getMonth()+1,d.getDate());
}
/* How a column writes its dates: 'ymd' | 'dmy' | 'mdy' | 'text', or null when
   every value reads both ways (01/02/2026 and nothing past the 12th). */
function guessDateOrder(values){
  let dmy=false,mdy=false,num=false;
  for(const v of values){
    const s=String(v||'').trim(); if(!s)continue;
    if(/^\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}/.test(s))return'ymd';
    const m=/^(\d{1,2})([-\/.])(\d{1,2})[-\/.](\d{4}|\d{2})(?!\d)/.exec(s);
    /* written with dots a date is day first: 04.03.2026 is the fourth of
       March wherever dots are used at all. Slashes and dashes go both ways. */
    if(m){num=true;if(+m[1]>12||m[2]==='.')dmy=true;if(+m[3]>12)mdy=true}
    else return'text';
  }
  if(!num)return null;
  if(dmy&&!mdy)return'dmy';
  if(mdy&&!dmy)return'mdy';
  return null;
}
/* A number however it was written: 85,4 · 85.4 · 1 234,5 · 2,534 · "85.4 kg". */
function parseNum(v){
  let s=String(v==null?'':v).replace(/[\s\u00A0]/g,''); if(!s)return null;
  const m=/-?\d[\d.,]*/.exec(s); if(!m)return null;
  let t=m[0].replace(/[.,]+$/,'');
  const c=t.lastIndexOf(','), d=t.lastIndexOf('.');
  if(c>=0&&d>=0)t=c>d?t.replace(/\./g,'').replace(',','.'):t.replace(/,/g,'');
  else if(c>=0)t=(t.indexOf(',')!==c||/^-?[1-9]\d{0,2},\d{3}$/.test(t))?t.replace(/,/g,''):t.replace(',','.');
  else if(d>=0&&t.indexOf('.')!==d)t=t.replace(/\./g,'');
  const n=parseFloat(t);
  return isFinite(n)?n:null;
}
/* "08:24 PM" · "20:24" · "8:24:10" -> 'HH:MM', or null. */
function parseClock(s){
  const m=/(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?/i.exec(String(s==null?'':s));
  if(!m)return null;
  let h=+m[1]; const ap=(m[3]||'').toLowerCase();
  if(ap==='p'&&h<12)h+=12; if(ap==='a'&&h===12)h=0;
  return h>23||+m[2]>59?null:pad2(h)+':'+m[2];
}

/* ============================================================
   3. Recognising a file
   ============================================================ */
/* A header reduced to the word it is: unit and punctuation set aside. */
const UNIT_WORDS=/\b(kgs?|lbs?|g|grams?|kcal|kj|cm|percent|pct|кг|г|ккал|см)\b/g;
function headKey(h){
  return String(h||'').toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g,' ').replace(/[_\-\/.:%,]+/g,' ')
    .replace(UNIT_WORDS,' ').replace(/\s+/g,' ').trim();
}
/* What a header says about the unit of its column, if anything. */
function unitHint(h){
  h=String(h||'').toLowerCase();
  return{w:/\blbs?\b|pound|фунт/.test(h)?'lb':(/\bkgs?\b|kilogram|\bкг\b|кілограм/.test(h)?'kg':null),
         e:/\bkj\b|kilojoule|кдж/.test(h)?'kj':(/kcal|calori|ккал|калорі|kalori/.test(h)?'kcal':null),
         pct:/%|percent|pct|відсот|prosent/.test(h),
         g:/\(g\)|_g\b|\bgrams?\b|\(г\)/.test(h)};
}
/* How sure a row of IMPORT_FORMATS is that the table is its own: null when a
   required column is missing, otherwise 0.6 and up with the share of the
   columns it maps that are really there. Halved when the first rows do not
   read as dates the way the format says they should — same names, other app. */
function formatConfidence(fmt,head,rows){
  const has=c=>head.indexOf(c)>=0;
  if(!(fmt.need||[]).every(has))return null;
  if(fmt.any&&!fmt.any.some(has))return null;
  if(fmt.none&&fmt.none.some(has))return null;
  const cols=Object.keys(fmt.cols).map(k=>fmt.cols[k]);
  let c=0.6+0.4*(cols.filter(has).length/(cols.length||1));
  const iD=head.indexOf(fmt.cols.date);
  if(iD>=0&&rows&&rows.length){
    const first=rows.slice(0,20).map(r=>r[iD]).filter(v=>String(v||'').trim()!=='');
    if(first.length&&!first.some(v=>parseDay(v,fmt.order)))c*=0.5;
  }
  return Math.round(c*100)/100;
}
/* A mapping proposed from the column names alone, for a file no format row
   claims. Attributes nothing to any app; the person confirms every field. */
function guessMapping(head){
  const keys=head.map(headKey), hint=head.map(unitHint), cols={}, used={};
  const find=(field,words,ok)=>{
    for(const w of (words||IMPORT_WORDS[field]||[]))
      for(let i=0;i<keys.length;i++)
        if(!used[i]&&keys[i]===w&&!IMPORT_NOT.test(head[i])&&(!ok||ok(i))){cols[field]=head[i];used[i]=1;return true}
    return false;
  };
  find('date'); find('time');
  if(find('ex')){
    /* a workout file: "weight" is what was on the bar */
    find('reps'); find('w'); find('title'); find('rpe'); find('note');
    return cols;
  }
  find('kcal'); find('p'); find('c');
  find('fat');                                    // "body fat" and the like: no doubt
  if(cols.kcal){
    /* the amount eaten: "grams", "amount", or a "weight" whose unit is grams */
    find('g')||find('g',['weight'],i=>hint[i].g);
  }
  find('kg',null,i=>!hint[i].g);
  /* A bare "fat" is grams eaten beside calories and a share of the body
     beside a body weight; a percent sign settles it either way. */
  const bare=keys.findIndex((k,i)=>k==='fat'&&!used[i]);
  if(bare>=0){
    const body=!cols.fat&&(hint[bare].pct||(!cols.kcal&&cols.kg));
    cols[body?'fat':'f']=head[bare]; used[bare]=1;
  }
  if(!cols.f)find('f',IMPORT_WORDS.f.filter(w=>w!=='fat'));
  if(cols.kcal){find('name');find('meal')}
  return cols;
}
/* Units and date order a mapping can settle from the file itself. What is
   still open afterwards is a question for the person; `open` lists them. */
function settleMapping(map,tbl){
  const m=Object.assign({},map,{cols:Object.assign({},map.cols)}), open=[];
  const hintOf=k=>m.cols[k]?unitHint(m.cols[k]):{};
  if(m.cols.date&&!m.order){
    const g=guessDateOrder(colSamples(tbl,m.cols.date,60));
    if(g)m.order=g; else if(colSamples(tbl,m.cols.date,1).length)open.push('order');
  }
  if((m.cols.kg||m.cols.w)&&!m.wUnit){
    const u=hintOf('kg').w||hintOf('w').w;
    if(u)m.wUnit=u; else open.push('wUnit');
  }
  if(m.cols.kcal&&!m.eUnit){
    const u=hintOf('kcal').e;
    if(u)m.eUnit=u; else open.push('eUnit');
  }
  if(m.cols.kcal&&m.cols.g&&!m.basis)open.push('basis');
  return{map:m,open:open};
}
const TAPE_FIELDS=()=>MEASURE_KEYS;
function mapKind(map){
  const c=map.cols||{};
  if(c.ex)return'workouts';
  const body=!!(c.kg||c.fat||TAPE_FIELDS().some(k=>c[k]));
  return c.kcal?(body?'mixed':'food'):'body';
}
/* What stops a mapping from being used, as codes the screen puts into words. */
function checkMapping(map,tbl){
  const c=map.cols||{}, out=[];
  if(!c.date)out.push('date');
  if(c.ex?!c.reps:(!c.kg&&!c.fat&&!c.kcal&&!TAPE_FIELDS().some(k=>c[k])))out.push(c.ex?'reps':'nothing');
  const seen={};
  Object.keys(c).forEach(k=>{if(c[k]){if(seen[c[k]])out.push('twice');seen[c[k]]=1}});
  settleMapping(map,tbl).open.forEach(o=>out.push(o));
  return out;
}

/* ============================================================
   4. Reading a table into a parcel
   A parcel is what one file holds, in this app's own shapes and nothing else:
     bw       [{date,kg}]
     ms       [{date,k,v}]            k is a MEASURE key or 'fat'
     food     [{date,t,name,g,per,meal}]   per is PER 100 g
     sessions [{key,date}]            workouts only: what is in the file
   plus the counts the confirmation needs. Reading refuses — throws — rather
   than return a parcel it does not believe in.
   ============================================================ */
const LB=0.45359237, KJ=4.184;
const refuse=m=>{throw new Error(m)};
const round3=n=>Math.round(n*1000)/1000;
function parcelSpan(p,dates){
  const ds=dates.filter(Boolean).sort();
  p.from=ds[0]||null; p.to=ds[ds.length-1]||null;
  const u={}; ds.forEach(d=>u[d]=1); p.days=Object.keys(u).length;
  return p;
}
function readDays(tbl,map,app){
  const c=map.cols||{}, ix=k=>c[k]?tbl.head.indexOf(c[k]):-1;
  const iD=ix('date'); if(iD<0)refuse('у файлі немає стовпця з датою');
  const iT=ix('time'), iKg=ix('kg'), iK=ix('kcal'), iN=ix('name'), iM=ix('meal'), iG=ix('g'), iQ=ix('qty');
  const iP=ix('p'), iC=ix('c'), iF=ix('f');
  /* fibre and alcohol, kept beside the macros as an entry's `nut` (audit N2) */
  const iNut=[['fiber',ix('fib')],['alcohol',ix('alc')]].filter(x=>x[1]>=0);
  const tape=TAPE_FIELDS().concat(['fat']).map(k=>[ix(k),k]).filter(x=>x[0]>=0);
  const lb=map.wUnit==='lb', kj=map.eUnit==='kj';
  const p={bw:[],ms:[],food:[],rows:0,bad:0,oddKg:0,multiKg:0};
  const seenKg={}, dates=[];
  tbl.rows.forEach(r=>{
    if(!r.some(v=>String(v||'').trim()!==''))return;
    p.rows++;
    const date=parseDay(r[iD],map.order);
    if(!date){p.bad++;return}
    /* no column for the time: a date written with one ("2026-03-15 08:24") has it */
    const t=parseClock(iT>=0?r[iT]:r[iD]);
    let got=false;
    if(iKg>=0){
      let kg=parseNum(r[iKg]);
      if(kg!=null){
        if(lb)kg*=LB;
        kg=Math.round(kg*100)/100;
        /* not a body weight, whatever the column is called */
        if(!(kg>=20&&kg<=400))p.oddKg++;
        else if(seenKg[date]!==undefined){
          /* several weigh-ins in a day: the earliest is the morning one */
          p.multiKg++;
          const cur=p.bw[seenKg[date]];
          if(t&&cur.t&&t<cur.t){cur.kg=kg;cur.t=t}
        }else{seenKg[date]=p.bw.length;p.bw.push({date:date,kg:kg,t:t});got=true}
      }
    }
    tape.forEach(x=>{const v=parseNum(r[x[0]]);if(v!=null&&v>0){p.ms.push({date:date,k:x[1],v:v});got=true}});
    if(iK>=0){
      let kcal=parseNum(r[iK]);
      const mac=[iP,iC,iF].map(i=>i>=0?parseNum(r[i]):null);
      if(kcal!=null&&kcal>=0&&(kcal>0||mac.some(v=>v>0))){
        if(kj)kcal/=KJ;
        const each=iG>=0?parseNum(r[iG]):null, qty=iQ>=0?parseNum(r[iQ]):null;
        const grams=each>0?each*(qty>0?qty:1):null;
        const val={kcal:kcal,p:mac[0]||0,c:mac[1]||0,f:mac[2]||0};
        let g=100, per=val;
        if(grams>0){
          g=Math.round(grams*10)/10;
          if(map.basis!=='100g')per={kcal:kcal/grams*100,p:val.p/grams*100,c:val.c/grams*100,f:val.f/grams*100};
        }
        const nut={};
        iNut.forEach(([k,i])=>{const v=parseNum(r[i]);if(v!=null&&v>=0)nut[k]=round3(grams>0&&map.basis!=='100g'?v/grams*100:v)});
        const x={date:date,t:t,
          name:String((iN>=0?r[iN]:'')||'').trim().slice(0,120)||foodNoName(app),
          g:g,per:{kcal:round3(per.kcal),p:round3(per.p),c:round3(per.c),f:round3(per.f)},
          meal:iM>=0?String(r[iM]||'').trim().slice(0,40):''};
        if(Object.keys(nut).length)x.nut=nut;
        p.food.push(x);
        got=true;
      }
    }
    if(got)dates.push(date);
  });
  if(!p.rows)refuse('у файлі немає рядків');
  if(p.bad===p.rows)refuse('жодної дати не вдалося прочитати — стовпець «'+c.date+'» не схожий на дату');
  if(p.bad>p.rows*0.2)refuse('дата не читається у '+p.bad+' рядках із '+p.rows);
  if(p.oddKg&&p.oddKg>=p.bw.length)refuse('стовпець «'+c.kg+'» не схожий на вагу тіла: '+p.oddKg+' значень поза межами 20–400 кг');
  if(!p.bw.length&&!p.ms.length&&!p.food.length)refuse('у файлі немає даних, які можна записати');
  /* meals: the file's own, else the sitting the time puts an entry in, else
     the day as one block under the name of the app */
  p.food.sort((a,b)=>a.date<b.date?-1:(a.date>b.date?1:((a.t||'')<(b.t||'')?-1:((a.t||'')>(b.t||'')?1:0))));
  let i=0;
  while(i<p.food.length){
    let j=i; while(j<p.food.length&&p.food[j].date===p.food[i].date)j++;
    const day=p.food.slice(i,j), anchors=sittings(day.map(x=>clockMin(x.t)));
    day.forEach((x,k)=>{
      if(x.meal)return;
      x.meal=anchors[k]==null?app:'Прийом '+pad2(Math.floor(anchors[k]/60))+':'+pad2(anchors[k]%60);
    });
    i=j;
  }
  p.bw.forEach(b=>{delete b.t});
  const fd={}; p.food.forEach(x=>fd[x.date]=1);
  const md={}; p.ms.forEach(x=>md[x.date]=1);
  p.n={bw:p.bw.length,ms:Object.keys(md).length,food:Object.keys(fd).length,items:p.food.length};
  return parcelSpan(p,dates);
}
/* What a workout file holds, without touching the catalogue or the store:
   the sessions by their start, the sets, the movements. The writing — and the
   matching of movement names — is the adapter's run(). */
function peekWorkouts(tbl,map,app){
  const c=map.cols||{}, ix=k=>c[k]?tbl.head.indexOf(c[k]):-1;
  const iD=ix('date'), iE=ix('ex'), iW=ix('w'), iR=ix('reps'), iS=ix('sid');
  if(iD<0||iE<0)refuse('у файлі немає стовпця з початком тренування або з назвою вправи');
  const p={bw:[],ms:[],food:[],sessions:[],rows:0,bad:0,sets:0}, by={}, ex={}, dates=[];
  tbl.rows.forEach(r=>{
    if(!r[iD]||!r[iE])return;
    p.rows++;
    const start=String(r[iD]), date=parseDay(start,map.order);
    if(!date){p.bad++;return}
    /* a file of ours names the workout itself */
    const key=(iS>=0&&r[iS])||workoutKey(app,start);
    if(!by[key]){by[key]=1;p.sessions.push({key:key,date:date});dates.push(date)}
    ex[String(r[iE]).trim()]=1;
    if((iR>=0&&parseNum(r[iR])>0)||(iW>=0&&parseNum(r[iW])>0))p.sets++;
  });
  if(!p.rows)refuse('у файлі немає рядків із тренуваннями');
  if(p.bad===p.rows)refuse('жодного початку тренування не вдалося прочитати — стовпець «'+c.date+'» не схожий на дату');
  if(p.bad>p.rows*0.2)refuse('дата не читається у '+p.bad+' рядках із '+p.rows);
  p.n={sessions:p.sessions.length,sets:p.sets,ex:Object.keys(ex).length};
  return parcelSpan(p,dates);
}
/* What makes a session the same session on a second import. Hevy's is its
   start time as written — the key the first importer used, kept so history
   brought in before this file existed is still recognised. */
const workoutKey=(app,start)=>app==='Hevy'?start:app+':'+start;

/* ============================================================
   5. Merging sources

   Somebody who has trained for years has those years in pieces: a few months
   in one app, a year in another, the scale in a third, and the pieces
   overlap. Each kind of data has its own answer to "two sources, one day",
   and none of the answers is applied without being shown.

   WEIGHT — one number a day; the trend and the expenditure stand on it.
     Same day, same number (within SAME_KG): the same weigh-in, copied from
     one app to the other. Nothing to decide.
     Same day, different numbers: one of them is right and the file cannot
     say which. The source that was in daily use over that stretch — more
     weigh-ins between the first and the last day they disagree — is taken
     (DENSER times more is "more"). Level: no basis, what is already there
     stays, and the screen says it does not know.

   TAPE — field by field. A waist from one source and a neck from another are
     both kept; that is not a conflict. The same field, different numbers:
     tapes are not comparable enough to rank, so what is there stays and the
     person is told.

   FOOD — a day belongs to ONE source. Two logs of the same day are two
     accounts of the same meals; added together they are a day nobody ate.
     So an incoming day never joins a day that has food from elsewhere: one
     of the two is kept whole. Which: the fuller, judged over the whole
     overlap and not day by day — mean calories of the days both have,
     FULLER times more is "fuller" — because forgetting only ever removes
     food, so the larger account is the nearer to what was eaten. That fails
     where one app counted something twice; it is shown, and can be flipped.

   WORKOUTS — never merged and never dropped. The same session from the same
     app is recognised by its start and skipped. Two apps with a session on
     one day may be one workout logged twice or two workouts; sets cannot be
     matched across apps without guessing, so both stay and the day is named.

   THE SAME APP TWICE (an export from June, another from December): where
     they differ the one being imported now wins — the difference is an edit
     made in that app after the first export.

   Every choice is made once per pair of sources and kind of data, over the
   whole overlap, and the person can turn each one over before anything is
   written. The losing side is counted and named, never dropped in silence.
   ============================================================ */
const SRC_HERE='OVERHUMAN';       // a record typed into this app carries no source
const SAME_KG=0.15, SAME_CM=0.3, DENSER=1.2, FULLER=1.03;
const sessionSrc=s=>s.src||(s.hevy?'Hevy':SRC_HERE);

/* ---------- one imported workout, one record ----------
   An import gives each workout a fresh id, and two copies of the state merge
   by joining their lists on id. So the same Hevy workout imported on two
   devices — or once by an older version (which wrote only `hevy`, no `src`)
   and again later — came out as two records, and every count stood on both:
   a history of workouts was twice as long (11 Dec). Here, where the state arrives (boot
   and after a sync), copies of one imported workout become one:

     the same workout = the same import key (Hevy's start as written, spaces
     tidied; another app's `ext`), or — when an older copy wrote the key
     another way — the same app and the same minute it started, with the same
     working sets. Two real workouts never start in the same minute; two on
     one day with one title and one set count stay two.

   Which copy stays is decided by the records alone, so every device picks the
   same one: more sets kept, then the one that names its source, then the
   smaller id. It takes from the other whatever it lacks, the import that
   brought the other now points at it, and the other gets its tombstone so no
   device joins it back. Returns how many copies went. */
const sessImported=x=>!!(x&&(x.hevy||x.ext));
const sessImpKey=x=>x.hevy?'Hevy|'+String(x.hevy).trim().replace(/\s+/g,' '):x.ext?'X|'+String(x.ext).trim():'';
const sessWork=x=>(x.entries||[]).reduce((a,e)=>a+(e.sets||[]).filter(st=>!st.warm).length,0);
const sessLook=x=>x.started?sessionSrc(x)+'|'+Math.floor(+x.started/60000)+'|'+sessWork(x):'';
function sessKeep(a,b){
  const sa=(a.entries||[]).reduce((n,e)=>n+(e.sets||[]).length,0), sb=(b.entries||[]).reduce((n,e)=>n+(e.sets||[]).length,0);
  if(sa!==sb)return sa>sb?a:b;
  if(!!a.src!==!!b.src)return a.src?a:b;
  return String(a.id)<=String(b.id)?a:b;
}
/* Reading a program's picture or text with AI is the person's choice
   (ui/screen-progimport.js piConsent), changeable in Settings → Private. It is
   a decision two devices can answer differently, so it is kept as {v, at} and
   synced as one (SYNC_DECISIONS settings.aiImport). The first version kept a
   bare `true`; it is read as that answer here, where state arrives — dated
   when this field was last changed if the device knows it, else as old as
   possible (1), so any real answer from another device is later than it. */
function aiImportOk(){const v=ST.settings&&ST.settings.aiImport;return v===true||!!(v&&typeof v==='object'&&v.v===true)}
function normalizeAiImport(){
  const s=ST.settings; if(!s||typeof s.aiImport!=='boolean')return 0;
  s.aiImport={v:s.aiImport,at:+((ST.stamps||{})['settings.aiImport'])||1};
  return 1;
}
function normalizeSessions(){
  const list=ST.sessions||[]; if(list.length<2)return 0;
  const byKey={}, byLook={}, gone=new Map();
  /* A copy read from a file of ours, and then the original arrives with the sync: the original stays. */
  const ids={}; list.forEach(x=>{if(x)ids[x.id]=1});
  list.forEach(x=>{if(x&&x.oid&&x.oid!==x.id&&ids[x.oid])gone.set(x.id,x.oid)});
  for(const x of list){
    if(!sessImported(x)||gone.has(x.id))continue;
    const k=sessImpKey(x), l=sessLook(x);
    const twin=(k&&byKey[k])||(l&&byLook[l]);
    if(twin&&twin!==x&&!gone.has(twin.id)){
      const keep=sessKeep(twin,x), drop=keep===twin?x:twin;
      for(const f of Object.keys(drop))if(keep[f]===undefined||keep[f]===null||keep[f]==='')keep[f]=drop[f];
      gone.set(drop.id,keep.id);
      byKey[sessImpKey(keep)]=keep; if(sessLook(keep))byLook[sessLook(keep)]=keep;
      continue;
    }
    if(k)byKey[k]=x; if(l)byLook[l]=x;
  }
  if(!gone.size)return 0;
  ST.sessions=list.filter(x=>!gone.has(x.id));
  gone.forEach((keepId,dropId)=>dropRec('sess',dropId));
  (ST.imports||[]).forEach(b=>{
    if(!Array.isArray(b.sessions))return;
    b.sessions=Array.from(new Set(b.sessions.map(id=>gone.has(id)?gone.get(id):id)));
  });
  return gone.size;
}

/* view   what the store holds now: {bw, ms, food, sessions}
   files  [{name, app, kind, parcel}] in the order they are to be applied
   choices {overlapKey: 'new'|'old'} — the person's, where he made one
   Returns {files:[{…, acts, n, partial}], overlaps:[…]}. Writes nothing. */
function planImport(view,files,choices){
  choices=choices||{};
  const MS=MEASURE_KEYS.concat(['fat']);
  const bw=new Map(), ms=new Map(), food=new Map(), sessKey={}, sessDay={};
  (view.bw||[]).forEach(b=>{if(b&&b.date)bw.set(b.date,{kg:+b.kg,src:b.src||SRC_HERE})});
  (view.ms||[]).forEach(r=>{
    const o={}; MS.forEach(k=>{if(r[k]!=null&&r[k]!=='')o[k]={v:+r[k],src:(r.src&&r.src[k])||SRC_HERE}});
    ms.set(r.date,o);
  });
  (view.food||[]).forEach(x=>{
    if(!x||!x.per)return;
    let d=food.get(x.date); if(!d){d={kcal:0,n:0,srcs:{},mins:[]};food.set(x.date,d)}
    d.kcal+=(+x.per.kcal||0)*(+x.g||0)/100; d.n++; d.srcs[x.src||SRC_HERE]=1; d.mins.push(clockMin(x.t));
  });
  food.forEach(d=>{d.src=Object.keys(d.srcs).sort().join(' + ')});
  (view.sessions||[]).forEach(s=>{
    const k=s.hevy||s.ext; if(k)sessKey[k]=1; if(s.id)sessKey[s.id]=1; if(s.oid)sessKey[s.oid]=1;
    (sessDay[s.date]=sessDay[s.date]||{})[sessionSrc(s)]=1;
  });

  const overlaps=[], out=[], wrote={};
  files.forEach((f,fi)=>{
    const p=f.parcel, app=f.app;
    const r={i:fi,name:f.name,app:app,kind:f.kind,acts:{bw:[],ms:[],food:[],foodDrop:[]},sameDay:[],partial:[],
      n:{bw:0,bwSame:0,bwRep:0,bwLost:0,ms:0,msSame:0,msRep:0,msLost:0,
         food:0,items:0,foodSame:0,foodRep:0,foodLost:0,sess:0,sessSame:0,sessSameDay:0}};
    const settle=(kind,old,days,b)=>{
      const key=kind+'|'+old+'|'+app+'|'+fi;
      const ch=choices[key]==='new'||choices[key]==='old'?choices[key]:b.winner;
      overlaps.push({key:key,kind:kind,old:old,neu:app,file:f.name,n:days.length,from:days[0],to:days[days.length-1],
        def:b.winner,choice:ch,why:b.why,unsure:!!b.unsure,a:b.a||{},b:b.b||{},diff:b.diff});
      return ch==='new';
    };
    /* The same app twice: its newer file is the later word. A file of ours is only a
       copy of what was here once, so what is here stays unless the person says so. */
    const sameApp=()=>app===SRC_HERE?{winner:'old',why:'tie',unsure:true}:{winner:'new',why:'sameapp'};
    const groupBy=(list,fn)=>{const g={};list.forEach(x=>{const k=fn(x);(g[k]=g[k]||[]).push(x)});return g};

    /* ---- weight ---- */
    const wc=[];
    (p.bw||[]).forEach(x=>{
      const e=bw.get(x.date);
      if(!e){r.acts.bw.push({date:x.date,kg:x.kg,rep:false});r.n.bw++}
      else if(Math.abs(e.kg-x.kg)<SAME_KG)r.n.bwSame++;
      else wc.push({x:x,e:e});
    });
    const wg=groupBy(wc,c=>c.e.src);
    Object.keys(wg).forEach(old=>{
      const list=wg[old].sort((a,b)=>a.x.date<b.x.date?-1:1), days=list.map(c=>c.x.date), a=days[0], z=days[days.length-1];
      let nOld=0; bw.forEach((e,d)=>{if(e.src===old&&d>=a&&d<=z)nOld++});
      const nNew=p.bw.filter(x=>x.date>=a&&x.date<=z).length;
      let b;
      if(old===app)b=sameApp();
      else if(nNew>nOld*DENSER)b={winner:'new',why:'denser'};
      else if(nOld>nNew*DENSER)b={winner:'old',why:'denser'};
      else b={winner:'old',why:'tie',unsure:true};
      b.a={n:nOld}; b.b={n:nNew}; b.diff=Math.round(avg(list.map(c=>Math.abs(c.x.kg-c.e.kg)))*10)/10;
      if(settle('bw',old,days,b))list.forEach(c=>{r.acts.bw.push({date:c.x.date,kg:c.x.kg,rep:true});r.n.bwRep++});
      else r.n.bwLost+=list.length;
    });
    r.acts.bw.forEach(x=>bw.set(x.date,{kg:x.kg,src:app}));

    /* ---- tape ---- */
    const mc=[], md={};
    (p.ms||[]).forEach(x=>{
      const row=ms.get(x.date), e=row&&row[x.k];
      if(!e){r.acts.ms.push({date:x.date,k:x.k,v:x.v,rep:false});md[x.date]=1}
      else if(Math.abs(e.v-x.v)<SAME_CM)r.n.msSame++;
      else mc.push({x:x,e:e});
    });
    const mg=groupBy(mc,c=>c.e.src);
    Object.keys(mg).forEach(old=>{
      const list=mg[old], du={}; list.forEach(c=>du[c.x.date]=1);
      const days=Object.keys(du).sort();
      const b=old===app?sameApp():{winner:'old',why:'tie',unsure:true};
      b.a={n:list.length}; b.b={n:list.length};
      if(settle('ms',old,days,b))list.forEach(c=>{r.acts.ms.push({date:c.x.date,k:c.x.k,v:c.x.v,rep:true});r.n.msRep++;md[c.x.date]=1});
      else r.n.msLost+=list.length;
    });
    r.n.ms=Object.keys(md).length;
    r.acts.ms.forEach(x=>{let row=ms.get(x.date);if(!row){row={};ms.set(x.date,row)}row[x.k]={v:x.v,src:app}});

    /* ---- food ---- */
    const byDay=groupBy(p.food||[],x=>x.date), fc=[];
    const take=(d,items,kcal)=>{
      items.forEach(x=>r.acts.food.push(x)); r.n.food++; r.n.items+=items.length;
      const srcs={}; srcs[app]=1;
      food.set(d,{kcal:kcal,n:items.length,src:app,srcs:srcs,mins:items.map(x=>clockMin(x.t))}); wrote[d]=fi;
    };
    Object.keys(byDay).sort().forEach(d=>{
      const items=byDay[d], kcal=sum(items.map(x=>x.per.kcal*x.g/100)), e=food.get(d);
      if(!e)take(d,items,kcal);
      else if(e.src===app&&e.n===items.length&&Math.abs(e.kcal-kcal)<1)r.n.foodSame++;
      else fc.push({d:d,items:items,kcal:kcal,e:e});
    });
    const fg=groupBy(fc,c=>c.e.src);
    Object.keys(fg).forEach(old=>{
      const list=fg[old], days=list.map(c=>c.d);
      const mOld=avg(list.map(c=>c.e.kcal)), mNew=avg(list.map(c=>c.kcal));
      let b;
      if(old===app)b=sameApp();
      else if(mNew>mOld*FULLER)b={winner:'new',why:'fuller'};
      else if(mOld>mNew*FULLER)b={winner:'old',why:'fuller'};
      else b={winner:'old',why:'tie',unsure:true};
      b.a={kcal:Math.round(mOld)}; b.b={kcal:Math.round(mNew)};
      if(settle('food',old,days,b))list.forEach(c=>{r.acts.foodDrop.push(c.d);r.n.foodRep++;r.n.food--;take(c.d,c.items,c.kcal)});
      else r.n.foodLost+=list.length;
    });

    /* ---- workouts ---- */
    (p.sessions||[]).forEach(s=>{
      if(sessKey[s.key]){r.n.sessSame++;return}
      sessKey[s.key]=1; r.n.sess++;
      const there=sessDay[s.date]||(sessDay[s.date]={});
      if(Object.keys(there).some(a=>a!==app)){r.n.sessSameDay++;r.sameDay.push(s.date)}
      there[app]=1;
    });
    out.push(r);
  });

  /* which of the days about to be written look incomplete — the same rule
     the store will be judged by afterwards (domain/food.js) */
  const t=today(), pool={}, days={};
  food.forEach((e,d)=>{if(d<t)pool[d]=e.kcal});
  Object.keys(wrote).forEach(d=>{if(d<t){const e=food.get(d);days[d]={kcal:e.kcal,sits:sittingCount(e.mins)}}});
  const jd=judgeDays(days,pool);
  Object.keys(jd).sort().forEach(d=>{if(!jd[d].ok)out[wrote[d]].partial.push(Object.assign({date:d},jd[d]))});
  return{files:out,overlaps:overlaps};
}

/* ============================================================
   6. Coverage — which source covers which stretch, for which kind of data.
   A stretch ends where the source goes silent for longer than COVER_GAP
   days; a gap is a stretch that long with no source at all.
   ============================================================ */
const COVER_GAP={workouts:14,bw:14,ms:120,food:7};
function importCoverage(){
  const by={workouts:{},bw:{},ms:{},food:{}};
  const put=(kind,src,date)=>{if(date)((by[kind][src]=by[kind][src]||{})[date]=1)};
  ST.sessions.forEach(s=>put('workouts',sessionSrc(s),s.date));
  (ST.profile.bw||[]).forEach(b=>put('bw',b.src||SRC_HERE,b.date));
  (ST.profile.ms||[]).forEach(r=>{
    MEASURE_KEYS.concat(['fat']).forEach(k=>{if(r[k]!=null)put('ms',(r.src&&r.src[k])||SRC_HERE,r.date)});
  });
  ST.food.log.forEach(x=>put('food',x.src||SRC_HERE,x.date));
  const out={from:null,to:null,kinds:[]};
  ['workouts','bw','ms','food'].forEach(kind=>{
    const gap=COVER_GAP[kind], all={}, rows=[];
    Object.keys(by[kind]).forEach(src=>{
      const ds=Object.keys(by[kind][src]).sort(), spans=[]; let a=ds[0], prev=ds[0], n=0;
      ds.forEach(d=>{
        all[d]=1;
        if(dayNum(d)-dayNum(prev)>gap){spans.push({from:a,to:prev,n:n});a=d;n=0}
        prev=d;n++;
      });
      spans.push({from:a,to:prev,n:n});
      rows.push({src:src,n:ds.length,from:ds[0],to:ds[ds.length-1],spans:spans});
      if(!out.from||ds[0]<out.from)out.from=ds[0];
      if(!out.to||ds[ds.length-1]>out.to)out.to=ds[ds.length-1];
    });
    rows.sort((x,y)=>x.from<y.from?-1:1);
    const ds=Object.keys(all).sort(), gaps=[];
    for(let i=1;i<ds.length;i++){
      const n=dayNum(ds[i])-dayNum(ds[i-1])-1;
      if(n>=gap)gaps.push({from:addDays(ds[i-1],1),to:addDays(ds[i],-1),days:n});
    }
    gaps.sort((x,y)=>y.days-x.days);
    out.kinds.push({kind:kind,rows:rows,gaps:gaps.slice(0,3),days:ds.length});
  });
  return out;
}
