/* Accessibility lint — the automatic half of the design audit of 2026-12-06,
   so the findings it fixed do not come back. Every screen and sheet of the
   running app (test/probe.js), on the iPhone 13, in dark AND light (colour is
   what changes between them), in Ukrainian and English:

     contrast     text below WCAG AA against what is really behind it: 4.5:1,
                  or 3:1 for large text (24 px, or 18.7 px bold). Colour, the
                  element's and its ancestors' opacity and every translucent
                  background up to the first opaque one are composed, the way
                  the screen shows them. Disabled controls are exempt (WCAG).
     placeholder  a field's placeholder below 4.5:1 against the field
     small        text under 11 px
     name         a button, link, field or switch VoiceOver cannot name: no
                  text, aria-label, aria-labelledby, <label> or title — an icon
                  button is read as just "button". A field whose only label is
                  its placeholder counts: the placeholder is gone once typing
                  starts (audit D15)
     click-div    something tapped (onclick) that is not a button or link and
                  has no role: VoiceOver does not offer it at all (audit D14)

   Tap targets (44 px) are layout-lint's, and Cyrillic in English / English in
   Ukrainian are ui-en / ui-uk's, over the same screens — not repeated here.

   Known violations are listed in a11y-lint.baseline.json: a NEW one fails the
   test and blocks the push; a fixed one must come off the list (`--prune`).
   The list may only get shorter. `--report` prints them by screen,
   `--rebaseline` rewrites the list (only when Ivan agrees).

   @serial: eight minutes of measuring every text of every screen four times over. Beside three other browsers on
   a CI machine it did not end inside its limit: it was killed after 14 minutes and run again alone, on every run
   that held it, and twice on 28 Dec the shard met the 25-minute limit of the job (PRs 692, 696). */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const {SCREENS:SWEEP_SCREENS,SHEETS:SWEEP_SHEETS,SFC_END}=require('./sweep.js');
const DFILL=require('./day-fill-seed.js');
const {AN_LINT}=require('./food-an-seed.js');
const BASE=path.join(__dirname,'a11y-lint.baseline.json');
const {RC_UNDO,CK_UNDO,WA_UNDO,CREW_SCREENS,CREW_SHEETS,CREW_OFF}=require('./layout-lint.test.js');
const REPORT=process.argv.includes('--report'),REBASE=process.argv.includes('--rebaseline'),PRUNE=process.argv.includes('--prune');
/* A fixed afternoon, as in layout-lint: what shows depends on the clock. */
const CLOCK='2026-12-05T14:00:00+01:00';

/* The sweeps' screens and sheets, plus the screens the audit found problems
   on that the sweeps do not open. */
const SCREENS=SWEEP_SCREENS.map(([name,go])=>({id:name,go}))
  .concat([
    {id:'logger',   go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))"},
    {id:'strategy', go:"NAV=[{screen:'strategy'}]"},
    {id:'phase',    go:"NAV=[];phaseSheet()"},
    {id:'phase-look',go:"NAV=[];phaseSheet();phaseKind(PH.was==='bulk'?'maintain':'bulk')"},
    {id:'weekly',   go:"NAV=[{screen:'weekly'}]"},
    {id:'advice',    go:"NAV=[{screen:'advice'}]"},
    {id:'adviceArea',go:"NAV=[{screen:'adviceArea',params:{id:'muscle'}}]"},
    {id:'learn',    go:"NAV=[{screen:'learn'}]"},
    ...require('./recap-seed.js').SCREENS,
    ...require('./year-plan-seed.js').SCREENS,
    ...require('./periods-seed.js').SCREENS,
    ...require('./vol-seed.js').SCREENS.filter(x=>!/first|cols/.test(x.id)),
    ...require('./start-plan-seed.js').SCREENS,
    ...require('./race-fuel-seed.js').SCREENS,
    ...require('./stage-seed.js').SCREENS,
    ...require('./weather-seed.js').SCREENS,
    {id:'history',  go:"NAV=[{screen:'history'}]"},
    {id:'day',      go:"NAV=[{screen:'day'}]"},
    {id:'plan',     go:"NAV=[{screen:'mesoEdit',params:{id:ST.mesos.find(m=>m.active).id}}]"},
    {id:'planEdit', go:"NAV=[{screen:'plans'},{screen:'planView',params:{id:ST.mesos[0].id}},{screen:'planEdit',params:{id:ST.mesos[0].id}}]"},
    {id:'planView', go:"NAV=[{screen:'plans'},{screen:'planView',params:{id:ST.mesos[0].id}}]"},
    {id:'sheet:joints',sheet:true,go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);m.weeks=Math.max(m.weeks,mesoWeek(m)+1);beginDay(m,0,mesoWeek(m));ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});const k=feedbackMuscles(draftDone());ST.draft.fb={};ST.draft.fb[k[0]]={pump:0,sore:1,src:'logger',load:1};NAV=[{screen:'finish',params:{}}];render();ST.draft.jp={};ST.draft.jp[ST.draft.entries[0].exId]=2;ST.draft.jpj={};ST.draft.jpj[ST.draft.entries[0].exId]='elbow';jpSheet(false)"},
    {id:'sheet:next week',sheet:true,go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);m.weeks=Math.max(m.weeks,mesoWeek(m)+1);beginDay(m,0,mesoWeek(m));ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});const k=feedbackMuscles(draftDone());ST.draft.fb={};ST.draft.fb[k[0]]={pump:0,sore:1,src:'logger',load:1};NAV=[];render();FBRES={mesoId:m.id,routine:false,rows:feedbackMuscles(draftDone()).map(function(x,i){return{k:x,sore:i?null:1,pump:i?null:0,load:i?2:1,perf:1,d:i?0:1,why:i?'heavy':'add'}}),offers:[{exId:ST.draft.entries[0].exId,lvl:1,n:2,to:swapCandidates(ST.draft.entries[0].exId,{max:1})[0].id,why:swapCandidates(ST.draft.entries[0].exId,{max:1})[0].why,pick:null,was:null,inj:null}]};fbkResSheet()"},
    /* Fill the rest of the day (ui/day-fill.js): the card, its wheel and Finish the pack, the diary in for one drawing */
    {id:'food-fill',       root:'#dfcard', go:DFILL.dfillOnce()},
    {id:'food-fill-wheel', root:'#dfcard', go:DFILL.dfillOnce("dfillWheel(dfillPlan(today()).rows[0].k)")},
    {id:'food-fill-pack',  root:'#dfcard', go:DFILL.dfillOnce('',DFILL.DFILL_PACK)},
  ]).concat(AN_LINT).concat(require('./sweep.js').FR_SCREENS.map(([id,go])=>({id,go})))   // the first run
  .concat(require('./sweep.js').ND_SCREENS.map(([id,go,root])=>({id,go,root})));   // the new design (beta)
const SHEETS=SWEEP_SHEETS.map(([name,fn,args])=>({id:'sheet:'+name,sheet:true,go:"NAV=[];TAB='train';render();try{"+fn+"("+(args||'')+")}catch(e){}"}))
  .concat([{id:'sheet:fill row',sheet:true,go:DFILL.dfillOnce("dfillRowSheet(dfillPlan(today()).rows[0].k)")+";render()"},
    {id:'sheet:fill info',sheet:true,go:DFILL.dfillOnce("dfillInfo()")+";render()"}]);

/* Runs inside the page. Returns [{c, s, d}]. */
function A11Y(o){
  const out=[],root=(o.root&&document.querySelector(o.root))||document.getElementById('view');
  /* the screen's Back stands beside the page (#pinhost, ui/kit.js) and is that screen's */
  const all=q=>[...root.querySelectorAll(q),...(root.id==='view'?document.querySelectorAll('#pinhost '+q.split(',').join(',#pinhost ')):[])];
  const cs=(e,p)=>getComputedStyle(e,p||null);
  const vis=e=>{const r=e.getBoundingClientRect();if(r.width<1||r.height<1)return false;
    for(let p=e;p&&p!==document;p=p.parentElement){const c=cs(p);if(c.display==='none'||c.visibility==='hidden'||+c.opacity<0.02)return false}return true};
  const sel=e=>{const a=[];for(let p=e,i=0;p&&p!==root&&i<3;p=p.parentElement,i++){
    let t=p.tagName.toLowerCase();if(p.id)t+='#'+p.id.replace(/\d+/g,'N');   /* one line for "every set", not one per set */else{const k=[...p.classList].filter(c=>!/^(on|open|acc|done|kb|active|sel)$/.test(c)).slice(0,2);if(k.length)t+='.'+k.join('.')}a.unshift(t)}return a.join('>')};
  const skip=e=>e.closest('[data-lint-skip],[aria-hidden="true"]');

  /* colour arithmetic */
  const parse=s=>{const m=String(s).match(/rgba?\(([^)]+)\)/);if(!m)return null;const v=m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return{r:v[0],g:v[1],b:v[2],a:v.length>3?v[3]:1}};
  const over=(top,bot)=>{const a=top.a+bot.a*(1-top.a);if(!a)return{r:0,g:0,b:0,a:0};
    return{r:(top.r*top.a+bot.r*bot.a*(1-top.a))/a,g:(top.g*top.a+bot.g*bot.a*(1-top.a))/a,b:(top.b*top.a+bot.b*bot.a*(1-top.a))/a,a}};
  const lum=c=>{const f=x=>{x/=255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4)};return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b)};
  const ratio=(a,b)=>{const L1=lum(a),L2=lum(b);return(Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05)};
  /* What is behind an element: its own and its ancestors' backgrounds,
     composed down to the page. null when an image or gradient is in the way
     (a photo, a chart fill): that is not judged. */
  function behind(e){
    const layers=[];
    for(let p=e;p;p=p.parentElement){const c=cs(p);
      if(c.backgroundImage&&c.backgroundImage!=='none')return null;
      const bg=parse(c.backgroundColor);if(bg&&bg.a>0){layers.push(bg);if(bg.a>=1)break}}
    let base=parse(cs(document.body).backgroundColor);if(!base||base.a<1)base=parse(cs(document.documentElement).backgroundColor)||{r:0,g:0,b:0,a:1};
    if(base.a<1)base={r:base.r,g:base.g,b:base.b,a:1};
    return layers.reverse().reduce((acc,l)=>over(l,acc),base);
  }
  const opac=e=>{let o=1;for(let p=e;p&&p!==document;p=p.parentElement)o*=+cs(p).opacity;return o};

  /* text: every element that holds its own visible text */
  const seen=new Set();
  const tw=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  for(let n=tw.nextNode();n;n=tw.nextNode()){
    if(!n.nodeValue.trim())continue;
    const e=n.parentElement;if(!e||seen.has(e)||skip(e)||!vis(e))continue;seen.add(e);
    if(e.closest('svg'))continue;                       // chart labels drawn in SVG: judged as text below only if HTML
    const c=cs(e), px=parseFloat(c.fontSize);
    if(px<11)out.push({c:'small',s:sel(e),d:px+'px'});
    const dis=e.closest('button:disabled,[aria-disabled="true"],input:disabled,.disabled');
    const fg=parse(c.color), bg=behind(e);
    if(dis||!fg||!bg)continue;
    const shown=over({r:fg.r,g:fg.g,b:fg.b,a:fg.a*opac(e)},bg), r=ratio(shown,bg);
    const large=px>=24||(px>=18.66&&+c.fontWeight>=700);
    if(r<(large?3:4.5)-0.005)out.push({c:'contrast',s:sel(e),d:r.toFixed(2)+' '+c.color+' on rgb('+[bg.r,bg.g,bg.b].map(Math.round)+')'});
  }
  /* fields: placeholder contrast and a name that is not the placeholder */
  const name=e=>{
    const al=(e.getAttribute('aria-label')||'').trim();if(al)return al;
    const lb=e.getAttribute('aria-labelledby');if(lb){const t=lb.split(/\s+/).map(i=>{const x=document.getElementById(i);return x?x.textContent.trim():''}).join(' ').trim();if(t)return t}
    if(e.id){const l=document.querySelector('label[for="'+CSS.escape(e.id)+'"]');if(l&&l.textContent.trim())return l.textContent.trim()}
    const wrap=e.closest('label');if(wrap&&wrap.textContent.trim())return wrap.textContent.trim();
    if(!/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)){
      const t=(e.innerText||e.textContent||'').trim();if(t)return t;
      const img=e.querySelector('img[alt]');if(img&&img.alt.trim())return img.alt.trim();
      const st=e.querySelector('svg title');if(st&&st.textContent.trim())return st.textContent.trim();
    }
    return(e.getAttribute('title')||'').trim();
  };
  root.querySelectorAll('input:not([type=hidden]),textarea,select').forEach(e=>{
    if(skip(e)||!vis(e))return;
    if(!name(e))out.push({c:'name',s:sel(e),d:e.placeholder?'only a placeholder: '+e.placeholder.slice(0,30):'no label'});
    if(e.placeholder&&!e.disabled){const pc=parse(cs(e,'::placeholder').color), bg=behind(e);
      if(pc&&bg){const r=ratio(over(pc,bg),bg);if(r<4.5-0.005)out.push({c:'placeholder',s:sel(e),d:r.toFixed(2)})}}
  });
  all('button,a[href],[role=button],[role=switch],[role=tab],[role=checkbox],[role=link]').forEach(e=>{
    if(skip(e)||!vis(e))return;
    if(!name(e))out.push({c:'name',s:sel(e),d:'read as just "'+(e.getAttribute('role')||e.tagName.toLowerCase())+'"'});
  });
  all('[onclick]').forEach(e=>{
    if(skip(e)||!vis(e)||/^(BUTTON|A|INPUT|SELECT|TEXTAREA|LABEL|SUMMARY)$/.test(e.tagName)||e.getAttribute('role'))return;
    out.push({c:'click-div',s:sel(e),d:'tapped, but not a button to VoiceOver'});
  });
  return out;
}

const THEMES=['dark','light'], LANGS=['uk','en'];
/* Everything the lint draws, in its order: the screens, the sheets, then the Feed signed in, Find athletes and the
   one-time visibility sheet (layout-lint's own entries). */
const LIST=SCREENS.concat(SHEETS,CREW_SCREENS,CREW_SHEETS.map(x=>Object.assign({sheet:true},x)));
/* In PARTS runs of about the same length (a file each: this one is part 1), as layout-lint. In one piece it took 8-12
   minutes on GitHub, so its time limit stood past the job's 25 minutes: a hang would have cut the job off with no test
   named (28 Dec, #701, #709). Every entry is in exactly one part (test/a11y-lint-parts.test.js), and each part draws
   its entries in both themes and both languages. */
const PARTS=5;
function partOf(n){const at=i=>Math.round(LIST.length*i/PARTS);return LIST.slice(at(n-1),at(n))}
let pass=0,fail=0;
function t(n,f){return f().then(()=>{console.log('PASS '+n);pass++},e=>{console.log('FAIL '+n+': '+e.message);fail++})}
async function main(part){
  const list=partOf(part), ids=new Set(list.map(x=>x.id));
  /* A line of the list is judged by the part that draws its screen; one whose screen is in no part is part 1's. */
  const mine=k=>{const id=k.split('|')[0];return ids.has(id)||part===1&&!LIST.some(x=>x.id===id)};
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',clock:CLOCK,page:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}})}catch(e){P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page;await pg.addScriptTag({content:'window.__A11Y='+A11Y.toString()});
  /* Colours ease over ~0.2 s when the theme changes; measured mid-way, the
     same text passed on one run and failed on the next. What is judged is the
     settled screen, so nothing moves while it is measured. */
  await pg.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation:none!important}'});
  const found={},shut=[];let drawn=0;
  /* Every pass starts from the state the first one started from, as in layout-lint: a screen is not judged by what
     the others of its part left behind. */
  await pg.evaluate(()=>{window.__ST0=JSON.stringify(ST)});
  for(const theme of THEMES)for(const lang of LANGS){
    await pg.evaluate(function(u){eval(u)},RC_UNDO+CK_UNDO+WA_UNDO+SFC_END);
    await pg.evaluate(()=>{ST=JSON.parse(window.__ST0)});
    for(const S of list){
      try{
        await pg.evaluate(function(a){
          eval(a.off);
          if(typeof closeSearch==='function'&&typeof SEARCH_ID!=='undefined'&&SEARCH_ID)try{closeSearch()}catch(e){}
          if(SHEET)closeSheet();
          ST.settings.lang=a.lang;ST.settings.theme=a.theme;applyTheme();
          window.__bodyn=a.nd?BODYN:null;      // the new design's body maps must not shift the next pass's #bm ids
          ST.settings.newDesign=false;eval(a.go);if(!a.sheet)render();      // every entry starts in the classic design; the new design's own entries turn it on
        },{lang,theme,go:S.go,off:CREW_OFF,sheet:!!S.sheet,nd:S.id.indexOf('nd-')===0});
        if(S.sheet&&!(await pg.$('#scrim .sheet'))){shut.push(S.id+' '+theme+'/'+lang);continue}
        await pg.waitForTimeout(120);
        const root=S.sheet?'#scrim':(await pg.$('.srch'))?'.srch':null;
        const v=await pg.evaluate(function(o){return window.__A11Y(o)},{root});
        drawn++;
        v.forEach(x=>{const k=S.id+'|'+x.c+'|'+x.s;if(!found[k])found[k]=theme+'/'+lang+' '+x.d});
        await pg.evaluate(function(){if(window.__bodyn!=null)BODYN=window.__bodyn});
      }catch(e){const k=S.id+'|broken|'+String(e.message).slice(0,60);if(!found[k])found[k]=theme+'/'+lang}
      if(S.sheet)await pg.evaluate(function(){if(SHEET)closeSheet()});
    }
  }
  const keys=Object.keys(found).sort();
  if(REPORT){let cur='';keys.forEach(k=>{const [s,c,sl]=k.split('|');if(s!==cur){cur=s;console.log('\n## '+s)}console.log('  '+c.padEnd(12)+sl+'   ('+found[k]+')')});
    const by={};keys.forEach(k=>{const c=k.split('|')[1];by[c]=(by[c]||0)+1});console.log('\nby check:',JSON.stringify(by),' total',keys.length,' renders',drawn)}
  const lines=()=>fs.existsSync(BASE)?JSON.parse(fs.readFileSync(BASE,'utf8')):[], others=lines().filter(k=>!mine(k));
  if(REBASE){fs.writeFileSync(BASE,JSON.stringify(others.concat(keys).sort(),null,1)+'\n');console.log('baseline written: '+keys.length)}
  const all=lines(), base=all.filter(mine);
  /* The new design's screens ('nd-…') draw today's blocks: a violation already listed
     for the block under its old screen is the block's own, not new (as in layout-lint). */
  const tailOf=k=>k.slice(k.indexOf('|')).replace(/#bm\d+/g,'#bm');
  const known=new Set(all.map(tailOf))   /* the old screen may be in another part */;
  let fresh=keys.filter(k=>base.indexOf(k)<0&&!(k.indexOf('nd-')===0&&known.has(tailOf(k)))),gone=base.filter(k=>keys.indexOf(k)<0);
  if(PRUNE&&gone.length){fs.writeFileSync(BASE,JSON.stringify(others.concat(base.filter(k=>keys.indexOf(k)>=0)).sort(),null,1)+'\n');console.log('pruned '+gone.length);gone=[]}
  await t('it drew every one of its '+list.length+' screens and sheets (both themes, both languages)',async()=>{/* every entry in every theme and language: a sheet that no longer opens is not measured (all 538 drew on 28 Dec) */
    const want=THEMES.length*LANGS.length*list.length;if(!want||drawn!==want)throw new Error(drawn+' renders of '+want+(shut.length?'; did not open: '+shut.join(', '):''))});
  await t('no screen has an accessibility violation that is not already on the list',async()=>{
    if(fresh.length)throw new Error(fresh.length+' new:\n    '+fresh.map(k=>k+'  ('+found[k]+')').join('\n    '));
  });
  await t('the list holds only violations that still exist (take fixed ones out)',async()=>{
    if(gone.length)throw new Error(gone.length+' fixed but still listed:\n    '+gone.join('\n    '));
  });
  await t('every screen opened without breaking',async()=>{const b=keys.filter(k=>k.split('|')[1]==='broken');if(b.length)throw new Error(b.join('; '))});
  if(P.errors.length){console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '));fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
}
module.exports={A11Y,main,PARTS,partOf,LIST,SCREENS,SHEETS,THEMES,LANGS};
if(require.main===module)main(1);
