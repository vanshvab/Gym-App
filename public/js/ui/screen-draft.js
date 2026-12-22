/* OVERHUMAN — screen: a block drafted for the lifter
   A screen of its own, reached from "Що тренуємо?" and left with Back. The
   questions are choices, never typing: goal, days, minutes, level, up to two
   muscles to bring up. The gym is the one in the profile.

   "Скласти чернетку" draws the rules' draft at once (domain/draft.js). When
   signed in the AI is asked too; its week replaces the rules' one only after
   the same rules have judged it, and the list of what they fixed is one tap
   away. Nothing is started here: "Відкрити в редакторі" hands the draft to
   the plan builder, where every day, movement and set can still change, and
   the block is started from there. The answers and the last draft are kept
   in the state (ST.draftIn, through save()). */
const DRAFT_UI={busy:false};
/* A reading does not write: the answers are the stored ones, or the
   defaults until the first answer is given (draftEdit attaches them). */
function draftState(){
  return ST.draftIn&&typeof ST.draftIn==='object'?ST.draftIn:Object.assign(draftInputs(),{res:null,at:0});
}
function draftEdit(){
  if(!ST.draftIn||typeof ST.draftIn!=='object')ST.draftIn=draftState();
  return ST.draftIn;
}
function draftSet(k,v){
  const s=draftEdit();
  if(k==='prio'){const i=s.prio.indexOf(v);if(i>=0)s.prio.splice(i,1);else{if(s.prio.length>=2)s.prio.shift();s.prio.push(v)}}
  else s[k]=v;
  s.res=null; s.at=stampAt();                // a changed answer makes the old draft stale
  save();
  const y=window.scrollY; render(); window.scrollTo(0,y);
}
/* One handler a question: the kit's chips pass the value as text. */
function draftGoal(v){draftSet('goal',v)}
function draftDays(v){draftSet('days',+v)}
function draftMin(v){draftSet('min',+v)}
function draftLevel(v){draftSet('level',v)}
function draftPrio(v){draftSet('prio',v)}
/* The questions are chips, as every "days a week" in the app is (audit D2). */
function viewDraft(){
  const s=draftState();
  const body=
    '<p class="k-sub wk-src">'+esc(t('draft.intro'))+'</p>'+
    '<div class="k-sec">'+esc(t('draft.goal'))+'</div>'+uiChips(['bulk','cut','maintain'].map(k=>[k,DIET_KIND_N[k]]),s.goal,'draftGoal')+
    '<div class="k-sec">'+esc(t('draft.days'))+'</div>'+uiChips(DRAFT_DAYS.map(n=>[String(n),fmtNum(n)]),String(s.days),'draftDays')+
    '<div class="k-sec">'+esc(t('draft.min'))+'</div>'+uiChips(DRAFT_MIN.map(n=>[String(n),fmtNum(n)]),String(s.min),'draftMin')+
    '<div class="k-sec">'+esc(t('draft.level'))+'</div>'+uiChips([['new',t('draft.lvNew')],['mid',t('draft.lvMid')],['adv',t('draft.lvAdv')]],s.level,'draftLevel')+
    '<div class="k-sec">'+esc(t('draft.prio'))+'</div>'+uiChips(Object.keys(MUS).filter(k=>!MUS[k].opt&&draftFocus(k)).map(k=>[k,tr(mn(k))]),s.prio,'draftPrio')+
    uiList([uiRow({pic:uiInfoGlyph(),label:esc(t('draft.gym')),raw:true,chev:true,onclick:'gymSheet()'})])+
    uiBtn(t(s.res?'draft.again':'draft.make'),'draftMake()','primary',DRAFT_UI.busy?' disabled aria-busy="true"':'')+
    '<div id="dres" class="wk-flat">'+draftResultHTML()+'</div>';
  return uiScreen({title:t('draft.title'),body:body});
}
function draftResultHTML(){
  const s=draftState(), r=s.res;
  if(!r)return'';
  const pr=draftPlan(r,s);
  let h=r.days.map((d,i)=>uiList(d.slots.map(sl=>uiRow({label:esc(exTitle(sl.exId)),raw:true,
    end:'<span class="wk-num">'+esc(t('draft.setsReps',{s:sl.sets,lo:sl.repLow,hi:sl.repHigh}))+'</span>'})),
    (i===0?t('draft.week1')+' · ':'')+d.name)).join('');
  h+='<p class="k-sub wk-src">'+esc(t('draft.next',{n:pr.weeks,rir:pr.endRIR,d:pr.weeks+1}))+'</p>';
  /* RIR is explained by a row of its own: an (i) inside a line is a 17 px tap. */
  h+=uiList([uiRow({label:esc(t('draft.whatRir')),raw:true,chev:true,onclick:'abbrSheet(ABBR_KEY.RIR)'})].concat(
    r.flags&&r.flags.length?[uiRow({pic:uiInfoGlyph(),label:esc(t('draft.flags')),raw:true,chev:true,cls:'wk-wrap',
      end:'<span class="wk-num">'+fmtNum(r.flags.length)+'</span>',onclick:'draftFlags()'})]:[]));
  h+=uiBtn(t('draft.open'),'draftOpen()','primary')+
    '<p class="k-sub wk-src" id="dsrc">'+(DRAFT_UI.busy?uiWaitIn(t('draft.srcBusy')):esc(draftSrcText(r)))+'</p>'+(r.src==='ai'?'':proMark('draft'));
  return h;
}
/* A limit is kept with the moment it was hit, so "try again at 14:30" stays
   true when the screen is opened again later. */
function draftSrcText(r){
  const k=draftSrcKey(r);
  if(k!=='draft.srcLimit')return t(k);
  const L=r.limit&&typeof r.limit==='object'?r.limit:{};
  return t(k,{why:aiLimitText({limit:L.limit,retry:(+L.retry||0)-(Date.now()-(+L.at||Date.now()))})});
}
function draftSrcKey(r){
  if(DRAFT_UI.busy)return'draft.srcBusy';
  if(r.src==='ai')return'draft.srcAi';
  if(r.limit)return'draft.srcLimit';
  return'draft.srcRule';
}
/* A sheet of what the rules did: information only, one tap away. */
function draftFlags(){
  const r=draftState().res; if(!r)return;
  sheet('<h3>'+esc(t('draft.flags'))+'</h3><div class="dflist">'+r.flags.map(f=>{
    const lbl=esc(f.key?t(f.key):tr(f.t)), mark=abbrHas(lbl)?abbrMark(lbl):lbl;
    return'<div class="dflag"><b>'+mark+(f.v?': <span class="num">'+esc(f.v)+'</span>':'')+'</b>'+
      (f.mus?'<small>'+esc(f.mus.map(k=>tr(mn(k))).join(', '))+'</small>':'')+'</div>';
  }).join('')+'</div>');
}
async function draftMake(){
  const s=draftEdit();
  const inp={goal:s.goal,days:s.days,min:s.min,level:s.level,prio:s.prio.slice()};
  s.res=draftRule(inp); s.at=stampAt(); save();
  if(!signedIn()){render();return}
  DRAFT_UI.busy=true; render();
  const a=await aiDraft(inp);
  DRAFT_UI.busy=false;
  if(a&&a.days){const r=draftCheck(a.days,inp,{src:'ai'});if(r.days.length){s.res=r;save()}}
  else if(a&&a.off&&a.reason==='limit'){s.res.limit={limit:a.limit||null,retry:+a.retry||0,at:stampAt()};save()}
  const y=window.scrollY; render(); window.scrollTo(0,y);
}
function draftOpen(){
  const s=draftState(), r=s.res; if(!r||proDoor())return;   // the draft itself stays where it is
  const p=draftPlan(r,s);
  openBuilder({name:t('draft.name')+(s.prio.length?' · '+tr(mn(s.prio[0])):'')+' · '+s.days+'×',days:p.days,kind:'custom',src:tr(p.src)});
  MB.weeks=p.weeks;MB.startRIR=p.startRIR;MB.endRIR=p.endRIR;mbKeep();
}
