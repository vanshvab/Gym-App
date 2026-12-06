#!/usr/bin/env node
/* A git merge driver for the files every session appends to.

     .gitattributes:   public/index.html merge=ohlists  (and sw.js, i18n.js)
     git config:       merge.ohlists.driver "node scripts/merge-lists.js %O %A %B %P"
                       (scripts/ship.sh sets it on every run)

   Two sessions that each add a <script> line, a dictionary entry or bump the
   cache version at the same spot produce a conflict git cannot decide, though
   the answer is obvious: keep both. This runs the ordinary three-way merge
   (git merge-file) and then resolves ONLY conflict hunks in which every line
   on both sides is one of those list lines:

     index.html  <script src="…"></script>          keep both, ours first, no repeats
     i18n.js     "phrase": "translation",           keep both; the same phrase with two
                                                    different translations stays a conflict
     sw.js       const CACHE = 'overhuman-vN';      the larger N (ship.sh moves past it anyway)

   Anything else — a hunk with one ordinary line in it — is left as a conflict
   for a person, exactly as git would have left it. Exit 0 = clean, 1 = left
   conflicts (git then stops the rebase as usual). */
const fs=require('fs'),{spawnSync}=require('child_process');
const [O,A,B,P]=process.argv.slice(2);

const RULES=[
  {file:/(^|\/)index\.html$/, line:/^\s*<script src="[^"]+"><\/script>\s*$/, merge:union},
  {file:/(^|\/)i18n\.js$/,   line:/^\s*"(?:[^"\\]|\\.)*"\s*:\s*"(?:[^"\\]|\\.)*",\s*$/, merge:dict},
  {file:/(^|\/)sw\.js$/,      line:/^const CACHE = 'overhuman-v\d+';\s*$/, merge:maxVersion},
];
const rule=RULES.find(r=>r.file.test(P||''));

const r=spawnSync('git',['merge-file','-p','-L','ours','-L','base','-L','theirs',A,O,B],{encoding:'utf8'});
let out=r.stdout;
if(r.status===0||!rule){fs.writeFileSync(A,out);process.exit(r.status===0?0:1)}

/* Walk the conflict hunks. */
const lines=out.split('\n'), res=[];
let left=0;
for(let i=0;i<lines.length;i++){
  if(!lines[i].startsWith('<<<<<<< ')){res.push(lines[i]);continue}
  const ours=[],theirs=[];let j=i+1;
  for(;j<lines.length&&!lines[j].startsWith('=======');j++)ours.push(lines[j]);
  for(j++;j<lines.length&&!lines[j].startsWith('>>>>>>> ');j++)theirs.push(lines[j]);
  const all=ours.concat(theirs).filter(l=>l.trim()!=='');
  const merged=all.length&&all.every(l=>rule.line.test(l))?rule.merge(ours,theirs):null;
  if(merged)res.push(...merged);
  else{left++;res.push(lines[i],...ours,'=======',...theirs,lines[j])}
  i=j;
}
fs.writeFileSync(A,res.join('\n'));
process.exit(left?1:0);

function union(ours,theirs){
  const seen=new Set(),outL=[];
  ours.concat(theirs).forEach(l=>{const k=l.trim();if(!k)return;if(!seen.has(k)){seen.add(k);outL.push(l)}});
  return outL;
}
function dict(ours,theirs){
  const key=l=>(/^\s*("(?:[^"\\]|\\.)*")/.exec(l)||[])[1];
  const by=new Map();
  for(const l of ours.concat(theirs)){if(!l.trim())continue;const k=key(l);
    if(by.has(k)&&by.get(k).trim()!==l.trim())return null;   // one phrase, two translations: a person decides
    if(!by.has(k))by.set(k,l)}
  return [...by.values()];
}
function maxVersion(ours,theirs){
  const v=l=>+(/v(\d+)/.exec(l)||[0,0])[1];
  const best=ours.concat(theirs).filter(l=>l.trim()).sort((a,b)=>v(b)-v(a))[0];
  return best?[best]:null;
}
