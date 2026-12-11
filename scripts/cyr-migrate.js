#!/usr/bin/env node
/* Moves a file's Ukrainian string literals onto keys, English first (CLAUDE.md, rule 0).

     node scripts/cyr-migrate.js --file=ui/screen-water.js --area=water            dry run: what would move, what is left for hands
     node scripts/cyr-migrate.js --file=ui/screen-water.js --area=water --apply    rewrite the file, write data/strings/<area>.js
     … --apply --prune                                                             also drop DICT lines nothing else in the repo reads

   What it moves: a quoted string whose Cyrillic text runs (the text between tags, or the whole
   string) are each a key of DICT. The pair comes from DICT (Ukrainian → English), so the
   output is the same on screen as before: tr() used to do this swap on the drawn page.
   The run becomes t('area.key'); markup around it stays. The key is the first words of the
   English, camelCased, made unique within the area.
   What it leaves, and prints: a run DICT does not know, a run with {braces} or a backslash,
   and template literals. Those are written by hand — one sentence, one key, {placeholders},
   plural forms — and the sentences glued from pieces are merged then.
   Afterwards: node scripts/cyr-scan.js --shrink, the file's tests, a screenshot in both languages. */
const fs=require('fs'),path=require('path');
const S=require('./cyr-scan.js');
const arg=n=>{const a=process.argv.find(x=>x.startsWith('--'+n+'='));return a?a.slice(n.length+3):null};
const flag=n=>process.argv.includes('--'+n);
const CYR=/[Ѐ-ӿ]/;
const ROOT=path.join(__dirname,'..');

/* A key from the English: first four words, camelCase, letters and digits. */
function slug(en,taken){
  const w=en.replace(/\{[^}]*\}/g,' ').toLowerCase().match(/[a-z0-9]+/g)||['text'];
  let k=w.slice(0,4).map((x,i)=>i?x[0].toUpperCase()+x.slice(1):x).join('');
  if(/^[0-9]/.test(k))k='n'+k;
  let u=k,n=2; while(taken.has(u))u=k+n++;
  taken.add(u); return u;
}
const q1=s=>"'"+s.replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"'";

/* One literal → { out: new source text, moved: [[uk,en]] } or null when nothing in it can move. */
function plan(raw,q,dict,reg,area,taken){
  const parts=raw.split(/(<[^>]*>)/);
  const moved=[],left=[]; let any=false;
  const pieces=parts.map(tok=>{
    if(!CYR.test(tok)||/^</.test(tok))return {lit:tok};
    if(/[\\{}]/.test(tok)){left.push(tok);return {lit:tok}}
    const m=tok.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const core=m[2];
    let key=null,en=null;
    if(dict[tok]!=null){key=tok;en=dict[tok];return mk('',tok,'')}
    if(dict[core]!=null)return mk(m[1],core,m[3]);
    left.push(tok);return {lit:tok};
    function mk(a,c,b){ en=dict[c]; if(typeof en!=='string'||CYR.test(en)){left.push(tok);return {lit:tok}}
      let k=reg.get(c); if(!k){k=slug(en,taken);reg.set(c,k);moved.push([k,c,en])}
      any=true; return {pre:a,key:area+'.'+k,post:b}; }
  });
  if(!any)return {left,moved:[],out:null};
  const bits=[];
  let buf='';
  const flush=()=>{ if(buf)bits.push(q1x(buf)); buf='' };
  const q1x=s=>q+s+q;
  pieces.forEach(p=>{
    if(p.lit!=null)buf+=p.lit;
    else{ buf+=p.pre; flush(); bits.push("t('"+p.key+"')"); buf+=p.post }
  });
  flush();
  return {left,moved,out:bits.join('+')};
}

const file=arg('file'),area=arg('area');
if(!file||!area){console.error('usage: --file=<path under public/js> --area=<strings area> [--apply] [--prune]');process.exit(2)}
const abs=path.join(S.JS,file),src=fs.readFileSync(abs,'utf8');
const dict=S.dictMap();
const strPath=path.join(S.JS,'data','strings',area+'.js');
const taken=new Set(); const reg=new Map();
if(fs.existsSync(strPath)){
  const t0=fs.readFileSync(strPath,'utf8');
  (t0.match(/^\s{2}([A-Za-z0-9_]+)\s*:/gm)||[]).forEach(l=>taken.add(l.replace(/[\s:]/g,'')));
}
const pos=[]; S.scan(src,pos);
let out='',last=0; const allMoved=[],allLeft=[];
pos.filter(p=>p.q==="'"||p.q==='"').forEach(p=>{
  const r=plan(p.raw,p.q,dict,reg,area,taken);
  r.left.forEach(l=>allLeft.push(l.trim()));
  if(!r.out)return;
  r.moved.forEach(m=>allMoved.push(m));
  out+=src.slice(last,p.at-1)+r.out; last=p.end+1;
});
pos.filter(p=>p.q==='`').forEach(p=>allLeft.push(p.raw.trim()));
out+=src.slice(last);
const glued=allMoved.filter(m=>/^\s|\s$/.test(m[1])||/^\s|\s$/.test(m[2])||/[,:—-]$/.test(m[1].trim()));
console.log(file+': '+allMoved.length+' new keys, '+(pos.length-allLeft.length)+' of '+pos.length+' literals touched, '+allLeft.length+' left for hands');
glued.forEach(m=>console.log('  GLUED (a sentence cut by concatenation, merge by hand into one key with placeholders): '+m[0]+' = '+m[2].slice(0,60)));
allLeft.slice(0,200).forEach(l=>console.log('  left: '+l.slice(0,110)));
if(!flag('apply'))process.exit(0);

/* the strings file */
const entry=m=>"  "+m[0]+": ["+q1(m[2])+", "+q1(m[1])+"]";
if(allMoved.length){
  if(fs.existsSync(strPath)){
    let t0=fs.readFileSync(strPath,'utf8');
    const i=t0.lastIndexOf('\n});'); if(i<0)throw new Error(strPath+': no closing });');
    const body=t0.slice(0,i).replace(/\s*$/,'');
    t0=body+(/,$|\{$/.test(body)?'':',')+'\n'+allMoved.map(entry).join(',\n')+t0.slice(i);
    fs.writeFileSync(strPath,t0);
  }else{
    fs.writeFileSync(strPath,"/* OVERHUMAN — strings: "+area+" ("+file+").\n   English first, Ukrainian beside it (core/lang.js). */\nstrings('"+area+"',{\n"+allMoved.map(entry).join(',\n')+"\n});\n");
    const ip=path.join(ROOT,'public','index.html'); let h=fs.readFileSync(ip,'utf8');
    const lines=h.split('\n'); const tag='<script src="js/data/strings/'+area+'.js"></script>';
    let at=-1; lines.forEach((l,i)=>{const m=l.match(/js\/data\/strings\/([\w-]+)\.js/); if(m){ if(m[1]<area)at=i }});
    if(at<0)throw new Error('no strings script lines in index.html');
    lines.splice(at+1,0,tag); fs.writeFileSync(ip,lines.join('\n'));
  }
  fs.writeFileSync(abs,out.replace(/\btr\((t\('[\w.]+'\))\)/g,'$1'));
}
console.log('applied');
if(flag('prune')){
  const uks=allMoved.map(m=>m[1]);
  const all=[]; (function w(d){fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{const p=path.join(d,e.name);if(e.isDirectory()){if(e.name!=='node_modules'&&e.name!=='vendor')w(p)}else if(/\.(js|html|json)$/.test(e.name)&&!/i18n\.js$/.test(p)&&!/data.strings/.test(p))all.push(p)})})(path.join(ROOT,'public'));
  ['worker'].forEach(d=>{ if(fs.existsSync(path.join(ROOT,d)))(function w(x){fs.readdirSync(x,{withFileTypes:true}).forEach(e=>{const p=path.join(x,e.name);if(e.isDirectory())w(p);else if(/\.js$/.test(e.name))all.push(p)})})(path.join(ROOT,d)) });
  const text=all.map(p=>fs.readFileSync(p,'utf8')).join('\n');
  const ip=path.join(S.JS,'data','i18n.js'); let d=fs.readFileSync(ip,'utf8'),n=0;
  uks.forEach(uk=>{
    if(text.includes(uk))return;                                  // still read somewhere else
    const ln=d.split('\n'); const idx=ln.findIndex(l=>l.startsWith('  '+JSON.stringify(uk)+':'));
    if(idx>=0){ln.splice(idx,1);d=ln.join('\n');n++}
  });
  fs.writeFileSync(ip,d); console.log('pruned '+n+' of '+uks.length+' DICT lines');
}
