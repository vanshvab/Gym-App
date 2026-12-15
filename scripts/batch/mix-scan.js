#!/usr/bin/env node
/* Language mix in the strings files — by script, exact, at $0 (Ivan, 15 Dec:
   «також перевірка чи немає міксу»). Flags, each case on its own line:
     cyr-in-en    Cyrillic inside an English string;
     latin-in-uk  a Latin word inside a Ukrainian string that is not in
                  scripts/batch/mix-allowlist.json (names and the abbreviations
                  the app keeps in both languages);
     one-lang     a key with only one language;
     empty-side   a key with an empty side (a plural form included);
     same-as-en   a Ukrainian side identical to the English, unless it is made
                  only of allowlisted words, numbers and signs.
   {placeholders}, HTML tags, entities and URLs are set aside first.
     node scripts/batch/mix-scan.js [--out file.md] [--json file.json]       */
'use strict';
const fs=require('fs'),path=require('path');
const S=require('./jobs/strings.js');
const ROOT=path.join(__dirname,'..','..');
const ALLOW=JSON.parse(fs.readFileSync(path.join(__dirname,'mix-allowlist.json'),'utf8'));
const allow=new Set(ALLOW.words.map(w=>w.toLowerCase()));
const CYR=/[Ѐ-ӿ]/;

const clean=s=>String(s).replace(/\{[^}]*\}/g,' ').replace(/<[^>]*>/g,' ').replace(/&[a-z#0-9]+;/gi,' ').replace(/https?:\/\/\S+/g,' ');
const forms=v=>v==null?[]:typeof v==='string'?[['',v]]:Object.keys(v).map(k=>['.'+k,v[k]]);
const latinWords=s=>(clean(s).match(/[A-Za-z][A-Za-z0-9+'’-]*/g)||[]).filter(w=>!allow.has(w.toLowerCase())&&!allow.has(w.replace(/s$/,'').toLowerCase()));
const onlyAllowed=s=>{const t=clean(s).replace(/[^\p{L}0-9]+/gu,' ').trim();return !t||t.split(/\s+/).every(w=>/^[0-9]+$/.test(w)||allow.has(w.toLowerCase()))};

function scan(keys){
  const out=[];
  for(const k of keys){
    const hasEn=k.en!=null&&k.en!=='', hasUk=k.uk!=null&&k.uk!=='';
    if(!hasEn||!hasUk){out.push({kind:'one-lang',key:k.key,file:k.file,text:hasEn?'en only':'uk only'});continue}
    for(const [f,v] of forms(k.en)){
      if(v==null||String(v).trim()==='')out.push({kind:'empty-side',key:k.key+f,file:k.file,lang:'en',text:''});
      else if(CYR.test(clean(v)))out.push({kind:'cyr-in-en',key:k.key+f,file:k.file,lang:'en',text:String(v)});
    }
    for(const [f,v] of forms(k.uk)){
      if(v==null||String(v).trim()===''){out.push({kind:'empty-side',key:k.key+f,file:k.file,lang:'uk',text:''});continue}
      const w=latinWords(v); if(w.length)out.push({kind:'latin-in-uk',key:k.key+f,file:k.file,lang:'uk',text:String(v),words:[...new Set(w)]});
    }
    if(JSON.stringify(k.en)===JSON.stringify(k.uk)&&!forms(k.en).every(([,v])=>onlyAllowed(v)))out.push({kind:'same-as-en',key:k.key,file:k.file,text:typeof k.en==='string'?k.en:JSON.stringify(k.en)});
  }
  return out;
}
function markdown(cases){
  const cell=s=>String(s==null?'':s).replace(/\|/g,'\\|').replace(/\r?\n/g,' ');
  const kinds=['cyr-in-en','latin-in-uk','one-lang','empty-side','same-as-en'];
  const md=['### Language mix in the strings files (by script, $0)','',cases.length+' cases. Each case is listed on its own line; nothing is changed.','',
    'Allowlist (scripts/batch/mix-allowlist.json): '+ALLOW.words.join(', '),''];
  for(const kd of kinds){const c=cases.filter(x=>x.kind===kd);
    md.push('#### '+kd+' ('+c.length+')','');
    if(!c.length){md.push('none','');continue}
    md.push('| Key | File | Text | Words |','|---|---|---|---|',...c.map(x=>'| `'+x.key+'` | '+x.file+' | '+cell(x.text)+' | '+cell((x.words||[]).join(', '))+' |'),'');
  }
  return md.join('\n');
}
if(require.main===module){
  const a=process.argv, val=f=>{const i=a.indexOf(f);return i>0?a[i+1]:null};
  const keys=S.loadStrings(ROOT).concat(S.loadTips(ROOT)), cases=scan(keys), md=markdown(cases);
  if(val('--out'))fs.writeFileSync(val('--out'),md+'\n'); else process.stdout.write(md+'\n');
  if(val('--json'))fs.writeFileSync(val('--json'),JSON.stringify(cases,null,1)+'\n');
  const n={};cases.forEach(c=>n[c.kind]=(n[c.kind]||0)+1);
  console.error('mix-scan: '+keys.length+' keys, '+cases.length+' cases '+JSON.stringify(n));
}
module.exports={scan,markdown,latinWords,onlyAllowed,clean};
