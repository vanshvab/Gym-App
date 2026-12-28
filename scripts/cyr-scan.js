#!/usr/bin/env node
/* Cyrillic string literals in the app's code, and the legacy dictionary's keys.

   English is the source language (CLAUDE.md, rule 0): a text a person reads is a
   key, t('area.key'), English first and Ukrainian beside it (data/strings/).
   Code that writes Ukrainian in a string literal, and phrases added to DICT,
   are the old way. This file finds them; test/cyrillic-literals.test.js holds
   the count down against a baseline that can only get shorter.

     node scripts/cyr-scan.js --report          per file: literals, and how many DICT already translates
     node scripts/cyr-scan.js --report --top=N  the N biggest files (default: all)
     node scripts/cyr-scan.js --show=ui/shell.js  every literal of one file
     node scripts/cyr-scan.js --shrink          rewrite the baselines to what is there now, ONLY if nothing grew
     node scripts/cyr-scan.js --init            first baseline (refuses when one exists)

   Scanned: public/js/**, except data/ (keys, catalogues and the dictionary
   itself are data), vendor/ and the scan worker. A literal is one string, one
   template-literal text segment or one regex-free quoted piece that holds a
   Cyrillic letter. Comments are not code. A line that carries the marker
   `cyr-ok` (a short reason after it) is skipped: for Ukrainian that has to be
   there — a letter range, a language detector, a name of a Ukrainian-only
   source — and nothing else.
*/
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const ROOT=path.join(__dirname,'..');
const JS=path.join(ROOT,'public','js');
const LIT_BASE=path.join(ROOT,'test','cyrillic-literals.baseline.json');
const DICT_BASE=path.join(ROOT,'test','dict-keys.baseline.json');
const CYR=/[Ѐ-ӿ]/;

function walk(dir,out){
  fs.readdirSync(dir,{withFileTypes:true}).forEach(e=>{
    const p=path.join(dir,e.name);
    if(e.isDirectory()){ if(e.name!=='vendor'&&!(dir===JS&&e.name==='data'))walk(p,out) }
    else if(/\.(js|mjs)$/.test(e.name)&&!/scan-worker\.js$/.test(e.name))out.push(p);
  });
  return out;
}
function files(){ return walk(JS,[]).sort() }
const rel=p=>path.relative(JS,p).split(path.sep).join('/');
const hash=s=>crypto.createHash('sha1').update(s).digest('hex').slice(0,10);
const norm=s=>s.replace(/\s+/g,' ').trim();

/* A small JS lexer: enough to tell code from comments, strings, templates and
   regex literals. It does not need to understand the language, only to never
   mistake a quote in a comment or a regex for the start of a string. `want` picks
   the literals: Cyrillic ones by default, another pattern for another lint. */
function scan(src,pos,want){
  const out=[]; let i=0; const n=src.length;
  const stack=[];                      // template-literal nesting: brace depth to return at
  let depth=0, prev='';                // prev: last significant char, to tell / division from / regex
  const lineOf=k=>{let c=1;for(let j=0;j<k&&j<n;j++)if(src.charCodeAt(j)===10)c++;return c};
  const lineStart=k=>src.lastIndexOf('\n',k-1)+1;
  const lineEnd=k=>{const e=src.indexOf('\n',k);return e<0?n:e};
  const ok=k=>/cyr-ok/.test(src.slice(lineStart(k),lineEnd(k)));
  const push=(text,at,q)=>{ if(want?want.test(text):CYR.test(text)&&!ok(at)){ out.push(norm(text)); if(pos)pos.push({raw:text,at,end:at+text.length,q:q||'`'}) } };
  function template(){                  // i is just after the opening backtick or a closing ${…}
    let buf='',start=i;
    while(i<n){
      const c=src[i];
      if(c==='\\'){buf+=src.slice(i,i+2);i+=2;continue}
      if(c==='`'){push(buf,start);i++;return 'end'}
      if(c==='$'&&src[i+1]==='{'){push(buf,start);i+=2;stack.push(depth);depth=0;return 'expr'}
      buf+=c;i++;
    }
    return 'end';
  }
  while(i<n){
    const c=src[i], d=src[i+1];
    if(c==='/'&&d==='/'){ while(i<n&&src[i]!=='\n')i++; continue }
    if(c==='/'&&d==='*'){ const e=src.indexOf('*/',i+2); i=e<0?n:e+2; continue }
    if(c==='"'||c==="'"){
      const q=c,start=i+1; i++; let buf='';
      while(i<n&&src[i]!==q&&src[i]!=='\n'){ if(src[i]==='\\'){buf+=src.slice(i,i+2);i+=2}else{buf+=src[i];i++} }
      push(buf,start,q); i++; prev='"'; continue;
    }
    if(c==='`'){ i++; if(template()==='expr'){prev='{'} else prev='"'; continue }
    if(c==='/'){
      const regexOk=prev===''||/[(,=:\[!&|?{};+\-*%<>~^]/.test(prev)||prev==='r';
      if(regexOk){                       // a regex literal: skip it, classes included
        i++; let cls=false;
        while(i<n&&src[i]!=='\n'){
          if(src[i]==='\\'){i+=2;continue}
          if(src[i]==='[')cls=true; else if(src[i]===']')cls=false;
          else if(src[i]==='/'&&!cls){i++;break}
          i++;
        }
        while(i<n&&/[a-z]/i.test(src[i]))i++;
        prev=')'; continue;
      }
    }
    if(c==='{'){depth++}
    if(c==='}'){
      if(depth===0&&stack.length){ depth=stack.pop(); i++; if(template()==='expr')prev='{'; else prev='"'; continue }
      depth--;
    }
    if(!/\s/.test(c)){
      if(/[A-Za-z0-9_$]/.test(c)){ let j=i; while(j<n&&/[A-Za-z0-9_$]/.test(src[j]))j++; const w=src.slice(i,j); prev=(w==='return'||w==='typeof'||w==='in'||w==='of'||w==='case'||w==='delete'||w==='void')?'r':'a'; i=j; continue }
      prev=c;
    }
    i++;
  }
  return out;
}

/* { 'ui/shell.js': { <hash>: count, … }, … } for every file with a literal. */
function literals(){
  const res={};
  files().forEach(f=>{
    const list=scan(fs.readFileSync(f,'utf8')); if(!list.length)return;
    const m={}; list.forEach(s=>{const h=hash(s);m[h]=(m[h]||0)+1}); res[rel(f)]={m,list};
  });
  return res;
}
/* The keys of the legacy dictionary, evaluated from the source up to the point
   where it starts needing the rest of the app (the entries after it are built
   from other data and add nothing by hand). */
function dictMap(){
  const src=fs.readFileSync(path.join(JS,'data','i18n.js'),'utf8');
  const cut=src.indexOf('/* Tape measurements');
  if(cut<0)throw new Error('data/i18n.js no longer has the "Tape measurements" marker; update scripts/cyr-scan.js');
  const ctx={console,Object,Array,String,Number,Math,JSON,RegExp,Date,Intl};
  vm.createContext(ctx);
  try{ vm.runInContext(src.slice(0,cut),ctx) }catch(e){ /* the tail after DICT is not needed */ }
  return vm.runInContext('DICT',ctx);
}
function dictKeys(){ return Object.keys(dictMap()) }
const readJson=p=>fs.existsSync(p)?JSON.parse(fs.readFileSync(p,'utf8')):null;

/* What is in the code now that the baseline does not allow. */
function newLiterals(cur,base){
  const bad=[];
  Object.keys(cur).forEach(f=>{
    const allowed=(base&&base.files&&base.files[f])||{}; const seen={};
    cur[f].list.forEach(s=>{
      const h=hash(s); seen[h]=(seen[h]||0)+1;
      if(seen[h]>(allowed[h]||0))bad.push(f+': '+s.slice(0,110));
    });
  });
  return bad;
}
function newDictKeys(keys,base){
  const ok=new Set(base?base.keys:[]); return keys.filter(k=>!ok.has(hash(k)));
}
function baselines(){
  const cur=literals();
  const files={}; Object.keys(cur).sort().forEach(f=>{files[f]=cur[f].m});
  return {lit:{about:'Cyrillic string literals in public/js (not data/, vendor/): per file, hash of the text -> how many. May only get shorter: node scripts/cyr-scan.js --shrink',files},
          dict:{about:'Hashes of the DICT keys that exist. No new key may be added (rule 0). May only get shorter: node scripts/cyr-scan.js --shrink',keys:dictKeys().map(hash).sort()},cur};
}

module.exports={scan,literals,dictKeys,dictMap,newLiterals,newDictKeys,hash,files,rel,LIT_BASE,DICT_BASE,readJson,JS};

if(require.main===module){
  const a=process.argv.slice(2), has=f=>a.some(x=>x===f||x.startsWith(f+'='));
  const val=f=>{const x=a.find(y=>y.startsWith(f+'='));return x?x.slice(f.length+1):null};
  if(has('--show')){
    const f=val('--show'), cur=literals(), e=cur[f];
    if(!e){console.log('no Cyrillic literals in '+f);process.exit(0)}
    e.list.forEach(s=>console.log(s)); process.exit(0);
  }
  if(has('--report')){
    const cur=literals(), keys=new Set(dictKeys()), rows=[];
    Object.keys(cur).forEach(f=>{
      const l=cur[f].list, inDict=l.filter(s=>keys.has(s)).length;
      rows.push({f,n:l.length,uniq:Object.keys(cur[f].m).length,inDict});
    });
    rows.sort((x,y)=>y.n-x.n);
    const top=+val('--top')||rows.length;
    console.log('literals  unique  in-DICT  file');
    rows.slice(0,top).forEach(r=>console.log(String(r.n).padStart(8),String(r.uniq).padStart(7),String(r.inDict).padStart(8),' ',r.f));
    const tot=rows.reduce((s,r)=>s+r.n,0);
    console.log('\n'+rows.length+' files, '+tot+' literals, '+keys.size+' DICT keys');
    process.exit(0);
  }
  if(has('--init')||has('--shrink')){
    const b=baselines(), oldL=readJson(LIT_BASE), oldD=readJson(DICT_BASE);
    if(has('--init')&&(oldL||oldD)){console.error('baselines exist; use --shrink');process.exit(1)}
    if(has('--shrink')){
      const grew=newLiterals(b.cur,oldL).concat(newDictKeys(dictKeys(),oldD));
      if(grew.length){console.error('refusing to shrink: something grew\n  '+grew.slice(0,20).join('\n  '));process.exit(1)}
    }
    fs.writeFileSync(LIT_BASE,JSON.stringify(b.lit)+'\n'); fs.writeFileSync(DICT_BASE,JSON.stringify(b.dict)+'\n');
    console.log('baselines written: '+Object.keys(b.lit.files).length+' files, '+b.dict.keys.length+' DICT keys');
    process.exit(0);
  }
  console.error('node scripts/cyr-scan.js --report | --show=<file> | --shrink | --init'); process.exit(2);
}
