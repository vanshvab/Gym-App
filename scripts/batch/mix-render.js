#!/usr/bin/env node
/* Language mix on the rendered app — at $0, no model (Ivan, 15 Dec: «також
   перевірка чи немає міксу»). Boots through test/probe.js (the language, the
   screen and the seeded lifter are verified before anything is read) and
   walks every screen and sheet the layout lint walks (test/layout-lint.test.js
   SCREENS + SHEETS), in Ukrainian and in English, in the classic and the new
   design. On each it reads the visible text nodes, aria-labels, placeholders
   and titles, and flags text in the wrong script for the language:
     en render  any Cyrillic;
     uk render  a Latin word outside scripts/batch/mix-allowlist.json.
   The lifter's own data (names they typed, foods, plans in the fixture) is
   set aside: every string in the seeded state is skipped where a text node
   equals or contains it. Each case: screen, selector, kind, text, and where
   it is traced to — a DICT phrase (data/i18n.js), a strings key, or
   file:line of a literal in public/js.
   With --abbr it also lists every drawn abbreviation the app explains (MEV,
   MAV, MRV, RIR, RPE, 1RM / 1ПМ, e1RM) with no (i) in its element, parent or
   grandparent — the rendered half of the "texts" job.
     node scripts/batch/mix-render.js [--out file.md] [--json file.json]
   Needs Playwright (require('playwright')); without it, it says so and writes
   a report saying the scan did not run.                                    */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','..');
const ALLOW=JSON.parse(fs.readFileSync(path.join(__dirname,'mix-allowlist.json'),'utf8'));
const S=require('./jobs/strings.js');

/* Runs in the page: visible text of a layer, with a selector for each. */
function COLLECT(o){
  try{document.getAnimations().forEach(function(a){try{a.finish()}catch(e){}})}catch(e){}
  const out=[], root=document.querySelector(o.root)||document.getElementById('view');
  if(!root)return out;
  const vis=function(e){const r=e.getBoundingClientRect();if(r.width<1||r.height<1)return false;
    for(let p=e;p&&p!==document;p=p.parentElement){const c=getComputedStyle(p);if(c.display==='none'||c.visibility==='hidden')return false}return true};
  const sel=function(e){const parts=[];for(let p=e,i=0;p&&p!==document.body&&i<4;p=p.parentElement,i++){
    let s=p.tagName.toLowerCase();if(p.id){parts.unshift(s+'#'+p.id);break}
    const c=(p.getAttribute('class')||'').trim().split(/\s+/).filter(Boolean)[0];if(c)s+='.'+c;parts.unshift(s)}return parts.join('>')};
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
  while((n=w.nextNode())){const t=n.nodeValue.replace(/\s+/g,' ').trim();if(!t)continue;const e=n.parentElement;
    if(!e||/^(SCRIPT|STYLE)$/.test(e.tagName)||!vis(e))continue;
    /* an (i) beside it: the kit's info glyph or an abbr button in the element, its parent or grandparent */
    const box=e.parentElement&&e.parentElement.parentElement||e.parentElement||e;
    out.push({kind:'text',sel:sel(e),text:t,info:!!(e.closest('.abbr,.k-info')||box.querySelector('.k-ig,.k-info,.abbr'))})}
  root.querySelectorAll('[aria-label],[placeholder],[title]').forEach(function(e){if(!vis(e))return;
    ['aria-label','placeholder','title'].forEach(function(a){const v=e.getAttribute(a);if(v&&v.trim())out.push({kind:a,sel:sel(e),text:v.trim()})})});
  return out;
}
/* Runs in the page: every string in the seeded state, the lifter's data. */
function DATA(){const out=new Set();const walk=function(v,d){if(d>8||v==null)return;
  if(typeof v==='string'){if(v.length>=3&&v.length<300)out.add(v.trim())}
  else if(Array.isArray(v))v.forEach(function(x){walk(x,d+1)});else if(typeof v==='object')Object.keys(v).forEach(function(k){walk(v[k],d+1)})};
  walk(ST,0);return [...out]}

const allow=new Set(ALLOW.words.map(w=>w.toLowerCase()));
const ABBR=/(^|[^A-Za-z0-9\u0400-\u04FF])(MEV|MAV|MRV|RIR|RPE|e1RM|1RM|1ПМ)(?![A-Za-z0-9\u0400-\u04FF])/;
const ABBR_ON=process.argv.includes('--abbr');
const CYR=/[Ѐ-ӿ]/;
function wrong(lang,text){
  if(lang==='en')return CYR.test(text)?(text.match(/[Ѐ-ӿʼ'’-]+/g)||[]):null;
  const w=(text.replace(/https?:\/\/\S+/g,' ').match(/[A-Za-z][A-Za-z0-9+'’-]*/g)||[]).filter(x=>!allow.has(x.toLowerCase())&&!allow.has(x.replace(/s$/,'').toLowerCase()));
  return w.length?w:null;
}

/* Where a text comes from: DICT, a strings key, or a literal in the code. */
function tracer(){
  const ctx={};vm.createContext(ctx);let DICT={};
  try{const src=fs.readFileSync(path.join(ROOT,'public/js/data/i18n.js'),'utf8');const m=src.match(/^const DICT=(\{[\s\S]*?\});\s*$/m);if(m)DICT=vm.runInContext('('+m[1]+')',ctx)}catch(e){}
  const keys=S.loadStrings(ROOT), byText=new Map();
  const put=(t,k)=>{if(typeof t==='string'&&t.length>=2&&!byText.has(t))byText.set(t,k)};
  keys.forEach(k=>{const f=v=>typeof v==='string'?[v]:v?Object.values(v):[];f(k.en).forEach(t=>put(t,k.key+' (en)'));f(k.uk).forEach(t=>put(t,k.key+' (uk)'))});
  const src=[];const walk=d=>{for(const f of fs.readdirSync(d)){const p=path.join(d,f),s=fs.statSync(p);
    if(s.isDirectory()){if(f!=='vendor'&&f!=='strings')walk(p)}else if(f.endsWith('.js')&&f!=='i18n.js')src.push([path.relative(ROOT,p),fs.readFileSync(p,'utf8').split('\n')])}};
  walk(path.join(ROOT,'public/js'));
  return function(text){
    if(Object.prototype.hasOwnProperty.call(DICT,text))return 'DICT "'+text.slice(0,40)+'"';
    const k=byText.get(text); if(k)return 'key '+k;
    const dk=Object.keys(DICT).find(x=>x.length>=6&&text.indexOf(x)>=0); if(dk)return 'DICT "'+dk.slice(0,40)+'" (part)';
    if(text.length<6)return '';           // "W1", "D2": too short to point at one line
    const needle=text.slice(0,24);
    for(const [f,lines] of src){const i=lines.findIndex(l=>l.indexOf(needle)>=0);if(i>=0)return f+':'+(i+1)}
    return '';
  };
}

async function main(){
  const a=process.argv, val=f=>{const i=a.indexOf(f);return i>0?a[i+1]:null};
  const out=val('--out'), js=val('--json');
  let probe,lint;
  try{probe=require(path.join(ROOT,'test/probe.js'));lint=require(path.join(ROOT,'test/layout-lint.test.js'))}catch(e){probe=null}
  const cases=[],broken=[],abbrs=[];
  const say=md=>{if(out)fs.writeFileSync(out,md+'\n');else process.stdout.write(md+'\n')};
  for(const lang of ['uk','en'])for(const design of ['classic','new']){
    const P=probe&&await probe.boot({lang,seed:'lifter',clock:lint.LINT_CLOCK,page:{viewport:{width:390,height:664},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
    if(!P){say('### Language mix on the rendered app\n\nNot run: Playwright is not installed here.');console.error('mix-render: no browser');return}
    const pg=P.page;
    await pg.addScriptTag({content:'window.__MIXC='+COLLECT.toString()+';window.__MIXD='+DATA.toString()});
    await pg.addScriptTag({content:'window.__OFF='+fs.readFileSync(path.join(ROOT,'test/fixtures/real/off-products.json'),'utf8')});
    const data=new Set(await pg.evaluate(()=>window.__MIXD()));
    const isData=t=>data.has(t)||[...data].some(d=>d.length>=4&&t.indexOf(d)>=0);
    for(const S0 of lint.SCREENS.concat(lint.SHEETS)){
      const sheet=S0.id.startsWith('sheet:');
      try{
        await pg.evaluate(function(o){
          if(typeof closeSearch==='function'&&typeof SEARCH_ID!=='undefined'&&SEARCH_ID)try{closeSearch()}catch(e){}
          if(SHEET)closeSheet(); document.documentElement.classList.remove('kb');
          ST.settings.lang=o.lang; ST.settings.newDesign=o.nd; eval(o.go); if(!o.sheet)render();
        },{go:S0.go,sheet,lang,nd:design==='new'});
        if(sheet&&!(await pg.$('#scrim .sheet')))continue;
        await pg.waitForTimeout(sheet?140:260);
        const got=await pg.evaluate(o=>window.__MIXC(o),{root:sheet?'#scrim':(S0.root||'#view')});
        for(const g of got){if(isData(g.text))continue;const w=wrong(lang,g.text);if(w)cases.push({lang,design,screen:S0.id,sel:g.sel,kind:g.kind,text:g.text.slice(0,200),words:[...new Set(w)].slice(0,8)});
          if(ABBR_ON&&g.kind==='text'&&!g.info&&ABBR.test(g.text))abbrs.push({lang,design,screen:S0.id,sel:g.sel,text:g.text.slice(0,160)})}
      }catch(e){broken.push(lang+'/'+design+' '+S0.id+': '+String(e.message).slice(0,80))}
      if(sheet)await pg.evaluate(function(){if(SHEET)closeSheet()});
    }
    await P.close();
  }
  /* one line per distinct (language, design, screen, text) */
  const seen=new Set(), uniq=cases.filter(c=>{const k=[c.lang,c.design,c.screen,c.text].join('|');if(seen.has(k))return false;seen.add(k);return true});
  const trace=tracer(); uniq.forEach(c=>{c.source=trace(c.text)});
  const cell=s=>String(s==null?'':s).replace(/\|/g,'\\|').replace(/\r?\n/g,' ');
  const md=['### Language mix on the rendered app (Playwright, $0)','',
    'Every screen and sheet of the layout lint ('+lint.SCREENS.length+' + '+lint.SHEETS.length+'), uk and en, classic and new design, the seeded lifter; the lifter\'s own data set aside. '+uniq.length+' cases; '+broken.length+' screens could not be opened.','',
    'Allowlist: scripts/batch/mix-allowlist.json.',''];
  for(const lang of ['en','uk']){const c=uniq.filter(x=>x.lang===lang);
    md.push('#### '+(lang==='en'?'Cyrillic on the English app':'Latin words on the Ukrainian app')+' ('+c.length+')','');
    if(!c.length){md.push('none','');continue}
    md.push('| Design | Screen | Selector | Kind | Text | Words | Source |','|---|---|---|---|---|---|---|',
      ...c.map(x=>'| '+x.design+' | '+cell(x.screen)+' | `'+cell(x.sel)+'` | '+x.kind+' | '+cell(x.text)+' | '+cell(x.words.join(', '))+' | '+cell(x.source)+' |'),'');
  }
  if(broken.length)md.push('Could not open: '+broken.map(cell).join('; '),'');
  if(ABBR_ON){const seenA=new Set(),ua=abbrs.filter(c=>{const k=[c.lang,c.screen,c.text].join('|');if(seenA.has(k))return false;seenA.add(k);return true});
    md.push('### Abbreviations drawn without an (i) ('+ua.length+')','','| Lang | Design | Screen | Selector | Text |','|---|---|---|---|---|',
      ...ua.map(x=>'| '+x.lang+' | '+x.design+' | '+cell(x.screen)+' | `'+cell(x.sel)+'` | '+cell(x.text)+' |'),'')}
  say(md.join('\n'));
  if(js)fs.writeFileSync(js,JSON.stringify(uniq,null,1)+'\n');
  console.error('mix-render: '+uniq.length+' cases, '+broken.length+' not opened');
}
if(require.main===module)main().catch(e=>{console.error('mix-render failed: '+e.message);process.exit(1)});
module.exports={wrong,COLLECT};
