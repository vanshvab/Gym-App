#!/usr/bin/env node
/* Who owns a file: docs/team/owners.md, the ```owners block (Ivan, 14 Dec: fewer conflicts, rule 1 — two chats never
   edit the same file in the same hour).

     node scripts/owners.js of <file…>            the owning zone of each file
     node scripts/owners.js ship <base> [zone]    what a ticket touches (base..HEAD), by zone; warns about files of
                                                  other zones and shared hot files. Zone: the argument, SHIP_ZONE, or
                                                  `git config overhuman.zone`. Always exits 0: a warning, not a stop.
     node scripts/owners.js report                files with no owner, or two zones fitting equally well

   A pattern is a path with * (no slash) and ** (anything, slashes too). The pattern that fits most specifically wins:
   the one with more literal characters. Two zones fitting equally well is an error (test/owners.test.js). */
'use strict';
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const ROOT=path.resolve(__dirname,'..');
const OWNERS=path.join(ROOT,'docs','team','owners.md');
const SPECIAL=new Set(['any','shared']);

function parse(text){
  const m=text.match(/```owners\n([\s\S]*?)```/);
  if(!m)throw new Error('docs/team/owners.md has no ```owners block');
  const rules=[];
  m[1].split('\n').forEach((l,i)=>{
    l=l.replace(/#.*/,'').trim();if(!l)return;
    const [zone,pat,...rest]=l.split(/\s+/);
    if(!pat||rest.length)throw new Error('owners line '+(i+1)+': want "zone pattern", got "'+l+'"');
    rules.push({zone,pat,re:toRe(pat),weight:pat.replace(/\*/g,'').length});
  });
  return rules;
}
function toRe(pat){
  let s='';
  for(let i=0;i<pat.length;i++){
    const c=pat[i];
    if(c==='*'&&pat[i+1]==='*'){if(pat[i+2]==='/'){s+='(?:.*/)?';i+=2}else{s+='.*';i++}}
    else if(c==='*')s+='[^/]*';
    else s+=c.replace(/[.+?^${}()|[\]\\]/g,'\\$&');
  }
  return new RegExp('^'+s+'$');
}
let RULES=null;
const rules=()=>RULES||(RULES=parse(fs.readFileSync(OWNERS,'utf8')));
/* {zone, pat} of the best fit; {ambiguous:[...]} when two zones fit equally well; null when nothing fits. */
function ownerOf(file,rs){
  rs=rs||rules();
  const fits=rs.filter(r=>r.re.test(file));
  if(!fits.length)return null;
  const top=Math.max(...fits.map(r=>r.weight)), best=fits.filter(r=>r.weight===top);
  const zones=[...new Set(best.map(r=>r.zone))];
  return zones.length===1?{zone:zones[0],pat:best[0].pat}:{ambiguous:best.map(r=>r.zone+' '+r.pat)};
}
function myZone(arg){
  if(arg)return arg;
  if(process.env.SHIP_ZONE)return process.env.SHIP_ZONE;
  try{return execFileSync('git',['config','overhuman.zone'],{cwd:ROOT,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}catch(e){return ''}
}
/* What a ticket touches, by zone, and what to say about it. Returns the lines (also printed by the CLI). */
function shipNotes(files,zone){
  const by={};
  for(const f of files){const o=ownerOf(f);const z=o?(o.zone||'?'):'?';(by[z]=by[z]||[]).push(f)}
  const out=[], own=Object.keys(by).filter(z=>!SPECIAL.has(z));
  out.push('owners: this ticket touches '+Object.keys(by).sort().map(z=>z+' ('+by[z].length+')').join(', '));
  if(by.shared)out.push('NOTE shared hot file(s), one ticket at a time: '+by.shared.join(', '));
  if(zone){
    const other=own.filter(z=>z!==zone);
    for(const z of other)out.push('WARNING files of zone "'+z+'" (not yours, "'+zone+'"): '+by[z].join(', ')+' — agreed with its owner? (docs/team/owners.md)');
  }else if(own.length>1){
    out.push('WARNING several zones in one ticket: '+own.join(', ')+'. Set yours: git config overhuman.zone <zone> (docs/team/owners.md)');
  }
  if(by['?'])out.push('WARNING no owner in docs/team/owners.md: '+by['?'].join(', '));
  return out;
}
function repoFiles(){
  return execFileSync('git',['ls-files','public','worker','scripts'],{cwd:ROOT,encoding:'utf8'}).trim().split('\n').filter(Boolean);
}
function report(files){
  const none=[],amb=[];
  for(const f of files){const o=ownerOf(f);if(!o)none.push(f);else if(o.ambiguous)amb.push(f+': '+o.ambiguous.join(' | '))}
  return{none,amb};
}
module.exports={parse,ownerOf,shipNotes,report,repoFiles,toRe};

if(require.main===module){
  const [cmd,...a]=process.argv.slice(2);
  if(cmd==='of'){for(const f of a){const o=ownerOf(f);console.log(f+'\t'+(o?(o.zone||'AMBIGUOUS '+o.ambiguous.join(' | ')):'NONE'))}}
  else if(cmd==='ship'){
    const files=execFileSync('git',['diff','--name-only',a[0]+'..HEAD'],{cwd:ROOT,encoding:'utf8'}).trim().split('\n').filter(Boolean);
    if(files.length)shipNotes(files,myZone(a[1])).forEach(l=>console.log(l));
  }else if(cmd==='report'){
    const r=report(repoFiles());
    r.none.forEach(f=>console.log('NONE '+f));r.amb.forEach(f=>console.log('AMBIGUOUS '+f));
    console.log(r.none.length+' without an owner, '+r.amb.length+' ambiguous');process.exit(r.none.length||r.amb.length?1:0);
  }else{console.error('usage: owners.js of <file…> | ship <base> [zone] | report');process.exit(2)}
}
