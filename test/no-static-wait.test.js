/* No still "…" for a wait (Ivan, 6 Dec: "Searching…" sat as plain text for a
   minute). Every text that says the app is busy — "Шукаю…", "Читаю файл…",
   "Завантажую…", "Searching…" — is drawn by the kit's state primitives
   (ui/kit.js: uiWait, uiWaitIn, uiProgress, uiBusy), which add the spinner or
   the bar, announce it as a status and respect reduce-motion.

   How it is checked, from the source: every string that reads like a wait
   (a first-person verb in -ю, or an English -ing word, ending in "…") must sit
   in a statement that hands it to a kit state function, or to one of the few
   local wrappers listed below — and each wrapper must itself call the kit.
   Keyed strings (data/strings/*.js) that read like a wait are held to the same
   rule wherever their key is used. Comments are not code and are skipped. */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','public','js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}

const KIT=/\b(uiWait|uiWaitIn|uiProgress|uiBusy)\s*\(/;
/* Local helpers that draw a wait through the kit. Each is checked below. */
const WRAPPERS={
  'ui/screen-progimport.js':['piBusy'],   // a program being read: uiProgress in a sheet
  'ui/screen-import.js':['say'],          // the import's running status line
  'ui/screen-food.js':['step'],           // the label being read: uiProgress in a sheet
};
/* \b in a JS regex knows only Latin letters, so the Cyrillic verb ends with a
   look-ahead for "no letter follows" instead. */
const WAIT=/(?:(?:[А-ЯЇІЄҐа-яїієґʼ']+ю|Пишу|пишу)(?![А-ЯЇІЄҐа-яїієґʼ'])|\b(?:Loading|Searching|Saving|Sending|Checking|Reading|Thinking|Importing|Opening|Looking|Picking|Uploading|Preparing|Writing|Making|Building|Fetching|Calculating|Generating|Analysing|Analyzing|Recognising|Recognizing)\b)[^'"`<>\n]{0,60}(?:…|\.\.\.)/;

function files(dir){
  return fs.readdirSync(dir,{withFileTypes:true}).flatMap(d=>{
    const p=path.join(dir,d.name);
    if(d.isDirectory())return d.name==='vendor'||d.name==='strings'?[]:files(p);
    return /\.js$/.test(d.name)&&d.name!=='i18n.js'?[p]:[];
  });
}
/* Block comments and whole-line // comments become blanks of the same length,
   so positions still match the file. */
function code(src){
  return src.replace(/\/\*[\s\S]*?\*\//g,m=>m.replace(/[^\n]/g,' ')).replace(/^\s*\/\/.*$/gm,m=>' '.repeat(m.length));
}
/* The statement a position sits in: back to the last ; { } and on to the next ;. */
function statement(src,i){
  let a=i;while(a>0&&!/[;{}]/.test(src[a-1]))a--;
  let b=i;while(b<src.length&&src[b]!==';')b++;
  return src.slice(a,b);
}
function strings(src){
  const out=[], re=/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g; let m;
  while((m=re.exec(src)))out.push({s:m[0],i:m.index});
  return out;
}

const found=[];
for(const f of files(ROOT)){
  const rel=path.relative(ROOT,f).split(path.sep).join('/');
  const src=code(fs.readFileSync(f,'utf8'));
  const wrap=WRAPPERS[rel]||[];
  const ok=st=>KIT.test(st)||wrap.some(w=>new RegExp('\\b'+w+'\\s*\\(').test(st));
  for(const x of strings(src))if(WAIT.test(x.s)&&!ok(statement(src,x.i)))
    found.push(rel+':'+(src.slice(0,x.i).split('\n').length)+'  '+x.s.slice(0,70));
}
/* Keyed waits: their keys must be used inside a kit call too. */
const SDIR=path.join(ROOT,'data','strings'), keyed=[];
for(const f of fs.readdirSync(SDIR)){
  /* A file can hold several areas: strings('swap',{…}); strings('draft',{…}). */
  const src=fs.readFileSync(path.join(SDIR,f),'utf8'), parts=src.split(/strings\(\s*'/).slice(1);
  for(const part of parts){
    const area=part.match(/^([A-Za-z0-9_]+)'/)[1];
    const re=/^\s*([A-Za-z0-9_]+)\s*:\s*\[([^\]]*)\]/gm; let m;
    while((m=re.exec(part)))if(WAIT.test(m[2]))keyed.push(area+'.'+m[1]);
  }
}
const allSrc=files(ROOT).map(f=>({rel:path.relative(ROOT,f).split(path.sep).join('/'),src:code(fs.readFileSync(f,'utf8'))}));
for(const k of keyed)for(const {rel,src} of allSrc){
  const re=new RegExp("t\\(\\s*'"+k.replace('.','\\.')+"'",'g'); let m;
  while((m=re.exec(src))){const st=statement(src,m.index);if(!KIT.test(st))found.push(rel+'  t(\''+k+'\') outside a kit state');}
  /* A function that returns the key ("return'swap.srcAsking'") hands it on to
     whoever draws it: then that key must also be drawn by the kit somewhere. */
  const ret=new RegExp("return\\s*'"+k.replace('.','\\.')+"'");
  if(ret.test(src)&&!new RegExp("t\\(\\s*'"+k.replace('.','\\.')+"'").test(src))found.push(rel+'  \''+k+'\' is returned but never drawn with the kit');
}

t('every wait text is drawn by the kit (spinner, bar or busy button), never as still text',()=>{
  if(found.length)throw new Error(found.length+' still:\n    '+found.join('\n    '));
});
t('every local wait wrapper calls the kit',()=>{
  const bad=[];
  for(const [rel,names] of Object.entries(WRAPPERS)){
    const src=code(fs.readFileSync(path.join(ROOT,rel),'utf8'));
    for(const n of names){
      const m=new RegExp('(?:function\\s+'+n+'\\s*\\(|\\b'+n+'\\s*=\\s*(?:function\\s*\\(|\\([^)]*\\)\\s*=>|[A-Za-z_$][\\w$]*\\s*=>))').exec(src);
      if(!m){bad.push(rel+': '+n+' is not defined');continue}
      if(!KIT.test(src.slice(m.index,m.index+400)))bad.push(rel+': '+n+' does not call the kit');
    }
  }
  if(bad.length)throw new Error(bad.join('; '));
});
t('the check sees waits at all (it found keyed ones to hold to the rule)',()=>{
  if(!keyed.length)throw new Error('no keyed wait strings found — the pattern no longer matches anything');
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
