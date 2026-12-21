/* OVERHUMAN — the files of every kind Import files is handed, built here from real data.
     const {build}=require('./test/fixtures/any-file/make.js'); build(dir) → {name: path}
     node test/fixtures/any-file/make.js <dir>          writes them to <dir>
   Ivan, 21 Dec: «Excel та всі інші типи документів повинні приймати, з TXT, там, я не
   знаю, EPUB, що завгодно». Nothing here stands in for an export nobody has seen: every
   table is the first workout of the de-identified real Hevy export
   (test/fixtures/real/hevy-ivan-anon.csv), and every piece of prose is the real program
   test/import-fixtures.js reads (PROGRAM), put into each container the way the format's
   own specification lays it out:
     .docx  ECMA-376 (word/document.xml, w:tbl / w:tr / w:tc / w:p)
     .odt   OpenDocument 1.2 (mimetype first and stored, content.xml, table:table-row)
     .epub  EPUB 3 (mimetype, META-INF/container.xml → OPF → spine → XHTML)
     .pdf   PDF 1.4, one page per day, Helvetica, text drawn line by line
     .xls / .ods  written by the app's own vendored SheetJS
     .numbers     a zip holding Index/Document.iwa, which is how Numbers saves (its
                  content is Apple's private format: the app says so instead of reading it)
   The two files that are not documents are named for what they test: unknown.bin (bytes
   that are not text) and clip.mp4 (the ISO-BMFF 'ftyp' header of a video). */
const fs=require('fs'),path=require('path'),zlib=require('zlib'),vm=require('vm');
const ROOT=path.join(__dirname,'..','..','..');
const {parseCSV}=(()=>{const c={};vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(ROOT,'public/js/domain/imports.js'),'utf8').split('/* ---------- a workbook')[0]+';this.parseCSV=parseCSV',c);return c})();
const {PROGRAM}=require('../../import-fixtures.js');

/* the first workout of the real export: its header and its sets */
const CSV=fs.readFileSync(path.join(ROOT,'test/fixtures/real/hevy-ivan-anon.csv'),'utf8');
const ALL=parseCSV(CSV,',');
const HEAD=ALL[0], FIRST=ALL.slice(1).filter(r=>r[0]===ALL[1][0]&&r[1]===ALL[1][1]);
const TABLE=[HEAD].concat(FIRST);
/* the program as a person would write it: a day's name, then a line per exercise */
const DAYS=PROGRAM.days.map(d=>[d.name].concat(d.items.map(x=>x.raw)));
const LINES=[].concat.apply([],DAYS);

const x=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

function crc32(b){let c,crc=0xffffffff;for(let i=0;i<b.length;i++){c=(crc^b[i])&0xff;for(let k=0;k<8;k++)c=c&1?(c>>>1)^0xedb88320:c>>>1;crc=(crc>>>8)^c}return(crc^0xffffffff)>>>0}
/* a zip (APPNOTE 6.3): local headers, the data, the central directory. `store` keeps an
   entry uncompressed, which OpenDocument and EPUB require of `mimetype`. */
function zip(files){
  const parts=[],cd=[];let off=0;
  files.forEach(f=>{
    const name=Buffer.from(f.name), data=Buffer.isBuffer(f.data)?f.data:Buffer.from(f.data);
    const store=!!f.store, body=store?data:zlib.deflateRawSync(data), crc=crc32(data);
    const lh=Buffer.alloc(30); lh.writeUInt32LE(0x04034b50,0); lh.writeUInt16LE(20,4); lh.writeUInt16LE(store?0:8,8);
    lh.writeUInt32LE(crc,14); lh.writeUInt32LE(body.length,18); lh.writeUInt32LE(data.length,22); lh.writeUInt16LE(name.length,26);
    parts.push(lh,name,body);
    const ch=Buffer.alloc(46); ch.writeUInt32LE(0x02014b50,0); ch.writeUInt16LE(20,4); ch.writeUInt16LE(20,6); ch.writeUInt16LE(store?0:8,10);
    ch.writeUInt32LE(crc,16); ch.writeUInt32LE(body.length,20); ch.writeUInt32LE(data.length,24); ch.writeUInt16LE(name.length,28);
    ch.writeUInt32LE(off,42);
    cd.push(ch,name);
    off+=30+name.length+body.length;
  });
  const cdb=Buffer.concat(cd), end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50,0); end.writeUInt16LE(files.length,8); end.writeUInt16LE(files.length,10);
  end.writeUInt32LE(cdb.length,12); end.writeUInt32LE(off,16);
  return Buffer.concat(parts.concat([cdb,end]));
}

/* ---------- Word (.docx) ---------- */
const W_NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const wP=t=>'<w:p><w:r><w:t xml:space="preserve">'+x(t)+'</w:t></w:r></w:p>';
const wTbl=rows=>'<w:tbl>'+rows.map(r=>'<w:tr>'+r.map(c=>'<w:tc>'+wP(c)+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>';
function docxXml(o){return'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document '+W_NS+'><w:body>'+
  (o.lines||[]).map(wP).join('')+(o.table?wTbl(o.table):'')+'</w:body></w:document>'}
function docx(o){
  return zip([
    {name:'[Content_Types].xml',data:'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'},
    {name:'_rels/.rels',data:'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'},
    {name:'word/document.xml',data:docxXml(o)}]);
}

/* ---------- OpenDocument text (.odt) ---------- */
function odtXml(o){
  return'<?xml version="1.0" encoding="UTF-8"?><office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" '+
    'xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" office:version="1.2">'+
    '<office:body><office:text>'+(o.lines||[]).map(t=>'<text:p>'+x(t)+'</text:p>').join('')+
    (o.table?'<table:table table:name="Log">'+o.table.map(r=>'<table:table-row>'+r.map(c=>'<table:table-cell office:value-type="string"><text:p>'+x(c)+'</text:p></table:table-cell>').join('')+'</table:table-row>').join('')+'</table:table>':'')+
    '</office:text></office:body></office:document-content>';
}
function odt(o){
  return zip([
    {name:'mimetype',data:'application/vnd.oasis.opendocument.text',store:true},
    {name:'META-INF/manifest.xml',data:'<?xml version="1.0" encoding="UTF-8"?><manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">'+
      '<manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>'},
    {name:'content.xml',data:odtXml(o)}]);
}

/* ---------- EPUB 3: a chapter per day, read in the spine's order (not the manifest's) ---------- */
const EPUB_ROOT='OEBPS/content.opf';
function epubOpf(n){
  const ids=DAYS.map((d,i)=>'day'+(i+1));
  return'<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">'+
    '<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">overhuman-test-program</dc:identifier><dc:title>Program</dc:title><dc:language>en</dc:language></metadata>'+
    /* the manifest lists the chapters backwards: only the spine says the order */
    '<manifest>'+ids.slice().reverse().map(id=>'<item id="'+id+'" href="text/'+id+'.xhtml" media-type="application/xhtml+xml"/>').join('')+'</manifest>'+
    '<spine>'+ids.map(id=>'<itemref idref="'+id+'"/>').join('')+'</spine></package>';
}
const xhtml=lines=>'<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>'+x(lines[0])+'</title><style>p{margin:0}</style></head>'+
  '<body><h2>'+x(lines[0])+'</h2>'+lines.slice(1).map(l=>'<p>'+x(l)+'</p>').join('')+'</body></html>';
function epub(){
  return zip([
    {name:'mimetype',data:'application/epub+zip',store:true},
    {name:'META-INF/container.xml',data:'<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">'+
      '<rootfiles><rootfile full-path="'+EPUB_ROOT+'" media-type="application/oebps-package+xml"/></rootfiles></container>'},
    {name:EPUB_ROOT,data:epubOpf()}].concat(DAYS.map((d,i)=>({name:'OEBPS/text/day'+(i+1)+'.xhtml',data:xhtml(d)}))));
}

/* ---------- PDF 1.4: a page per day ---------- */
function pdf(){
  const esc=s=>String(s).replace(/[\\()]/g,'\\$&');
  const objs=[], pageIds=[];
  objs[1]='<< /Type /Catalog /Pages 2 0 R >>';
  objs[3]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  DAYS.forEach((d,i)=>{
    const pid=4+i*2, cid=5+i*2; pageIds.push(pid);
    const s='BT /F1 12 Tf 14 TL 56 780 Td '+d.map(l=>'('+esc(l)+') Tj T*').join(' ')+' ET';
    objs[pid]='<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents '+cid+' 0 R >>';
    objs[cid]='<< /Length '+Buffer.byteLength(s,'latin1')+' >>\nstream\n'+s+'\nendstream';
  });
  objs[2]='<< /Type /Pages /Kids ['+pageIds.map(p=>p+' 0 R').join(' ')+'] /Count '+pageIds.length+' >>';
  let out='%PDF-1.4\n'; const off=[];
  for(let i=1;i<objs.length;i++){off[i]=Buffer.byteLength(out,'latin1');out+=i+' 0 obj\n'+objs[i]+'\nendobj\n'}
  const xref=Buffer.byteLength(out,'latin1');
  out+='xref\n0 '+objs.length+'\n0000000000 65535 f \n'+off.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+
    'trailer\n<< /Size '+objs.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
  return Buffer.from(out,'latin1');
}

/* ---------- workbooks, by the vendored SheetJS ---------- */
function book(type){
  const c={};vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(ROOT,'public/js/vendor/xlsx-0.18.5.min.js'),'utf8'),c);
  const X=c.XLSX, wb=X.utils.book_new();
  X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(TABLE),'workouts');
  return Buffer.from(X.write(wb,{type:'buffer',bookType:type}));
}

/* The files, by name. `want` is what Import files must make of each: the app it is read
   as, a document offered to the AI read (doc: its kind), or a refusal that says why. */
const FILES={
  'workouts.docx':{data:()=>docx({lines:['Training log'],table:TABLE}),want:{app:'Hevy'}},
  'workouts.odt': {data:()=>odt({lines:['Training log'],table:TABLE}),want:{app:'Hevy'}},
  'workouts.json':{data:()=>JSON.stringify(FIRST.map(r=>{const o={};HEAD.forEach((h,i)=>o[h]=r[i]);return o}),null,1),want:{app:'Hevy'}},
  'workouts.html':{data:()=>'<!doctype html><html><head><title>Log</title></head><body><table>'+
    TABLE.map(r=>'<tr>'+r.map(c=>'<td>'+x(c)+'</td>').join('')+'</tr>').join('')+'</table></body></html>',want:{app:'Hevy'}},
  'workouts.xls': {data:()=>book('biff8'),want:{app:'Hevy'}},
  'workouts.ods': {data:()=>book('ods'),want:{app:'Hevy'}},
  /* no extension at all: what a phone may hand over */
  'workouts':     {data:()=>docx({lines:['Training log'],table:TABLE}),want:{app:'Hevy'}},
  'program.docx': {data:()=>docx({lines:LINES}),want:{doc:'docx'}},
  'program.odt':  {data:()=>odt({lines:LINES}),want:{doc:'odt'}},
  'program.epub': {data:()=>epub(),want:{doc:'epub'}},
  'program.pdf':  {data:()=>pdf(),want:{doc:'pdf',pages:DAYS.length}},
  'program.txt':  {data:()=>LINES.join('\n')+'\n',want:{doc:'text'}},
  'program.xml':  {data:()=>'<?xml version="1.0"?><program>'+DAYS.map(d=>'<day name="'+x(d[0])+'">'+d.slice(1).map(l=>'<item>'+x(l)+'</item>').join('')+'</day>').join('')+'</program>',want:{doc:'xml'}},
  'notes.json':   {data:()=>JSON.stringify({program:PROGRAM.name,days:DAYS.length}),want:{doc:'json'}},
  'photo.jpg':    {data:()=>fs.readFileSync(path.join(ROOT,'test/fixtures/scan-page.jpg')),want:{doc:'image'}},
  'table.numbers':{data:()=>zip([{name:'Index/Document.iwa',data:Buffer.from([0,1,2,3])},{name:'Metadata/Properties.plist',data:'<plist/>'}]),want:{err:'imp.numbersBad'}},
  'unknown.bin':  {data:()=>Buffer.from(Array.from({length:600},(v,i)=>(i*37+11)&0xff)),want:{err:'imp.binaryNo'}},
  'clip.mp4':     {data:()=>Buffer.concat([Buffer.from([0,0,0,0x18]),Buffer.from('ftypisom'),Buffer.alloc(40)]),want:{err:'imp.mediaNo'}},
  'empty.txt':    {data:()=>'',want:{err:'imp.empty'}},
};
function build(dir){
  fs.mkdirSync(dir,{recursive:true});
  const out={};
  Object.keys(FILES).forEach(n=>{const p=path.join(dir,n);fs.writeFileSync(p,FILES[n].data());out[n]=p});
  return out;
}
module.exports={build,FILES,TABLE,HEAD,FIRST,DAYS,LINES,docxXml,odtXml,epubOpf,EPUB_ROOT,xhtml,zip};
if(require.main===module){const d=process.argv[2];if(!d){console.log('usage: make.js <dir>');process.exit(1)}console.log(Object.keys(build(d)).join('\n'))}
