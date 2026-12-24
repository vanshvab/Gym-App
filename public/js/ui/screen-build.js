/* OVERHUMAN — building a workout: the graph, its numbers, the steps, a step in a sheet of taps
   Mockup Ivan said yes to on 23 Dec. The rules are domain/workout-build.js; this file draws and asks.
   Reached from the calendar: a new one for a day, the steps of a planned one, one of My workouts.
   Spec: docs/team/specs/bike.md 4 (7), docs/redesign/calendar.md. */

const SB_K={warm:'cal.warm',work:'cal.work',rest:'cal.recov',cool:'cal.cool'}, SB_AIM={power:'build.power',pace:'build.pace',css:'build.pace',hr:'build.hr'};
const SB_ZN=['zones.z1','zones.z2','zones.z3','zones.z4','zones.z5'];
/* What is being built. e — the place in the stack it belongs to: opened anew, it starts anew (or from the draft). */
let SB=null;
const sbNew=sp=>stwIds([stwS('warm',10,STW_METRICS[sp][0],50,60),stwS('work',30,STW_METRICS[sp][0],65,75),stwS('cool',5,STW_METRICS[sp][0],50,55)]);
function sbBase(p){
  const x=p.cal?calGet(p.cal):null, mine=p.id?stwList().find(w=>w.id===p.id):null;
  if(x&&x.src==='stw')return{sport:x.sport,name:sbTyped(x),steps:stwIds(x.steps),keep:false};
  if(mine)return{sport:mine.sport,name:sbTyped(mine),steps:stwIds(mine.steps),keep:true};
  if(p.cal||p.id)return null;
  const sp=STW_METRICS[p.sport]?p.sport:'bike';
  return{sport:sp,name:'',steps:sbNew(sp),keep:true,date:p.date||'',rep:+p.rep||1};
}
const sbDraft=p=>'sb:'+(p.cal?'c:'+p.cal:p.id?'w:'+p.id:'n:'+(p.sport||'bike'));
/* from: what was there when the work began, so a draft is never laid over a plan that has changed since; ids are made
   anew on every opening and say nothing. old: such a draft, kept until it is asked for. */
const sbSig=b=>JSON.stringify([b.steps,b.name],(k,v)=>k==='id'?undefined:v);
const sbPack=()=>JSON.stringify({steps:SB.steps,name:SB.name,keep:SB.keep,later:!!SB.later,date:SB.date,rep:SB.rep,from:SB.from,old:SB.old||null});
const sbDate=()=>{const p=calNav(),x=p.cal?calGet(p.cal):null;return x?x.date:calDay(p.date)&&p.date>=today()?p.date:today()};
const sbOk=l=>!stwCheck({sport:SB.sport,steps:l}).length;
function sbNo(l){let n=0;stwEach(l,1,(s,mult)=>{n+=mult});toast(n>STW_MAX.steps?t('build.badN',{n:STW_MAX.steps}):t('build.bad'),{kind:'warn'})}
/* A workout with no name is called by its main part: the first repeat, or the longest step. */
function sbAuto(sport,steps){
  const rep=steps.find(x=>x.k==='rep'), l=stwFlat(rep?rep.steps:steps), sec=x=>stwSec(x,sport,today())||0, s=l.find(x=>rep&&x.k==='work')||l.slice().sort((a,b)=>sec(b)-sec(a))[0], z=s?sbZone(s):0;
  return s?t(z?SB_ZN[z-1]:SB_K[s.k])+' '+(rep?t('build.times',{n:rep.n})+' ':'')+sbLen(s):t('build.auto');
}
/* The name a person gave; one the app made up follows the steps, so it is not a name to keep. */
const sbTyped=x=>x.name&&x.name!==sbAuto(x.sport,x.steps)?x.name:'';
function sbName(el){SB.name=el.value;const h=$('#sb_w');if(h)h.value=sbPack();uiDirty(el)}
/* One place every change goes through: drawn, and kept in the draft at once, since no field is typed into. */
function sbSet(steps,keep){
  if(steps&&!sbOk(steps)){sbNo(steps);return false}
  if(steps&&steps!==SB.steps){SB.steps=steps;sbToastOff()} if(keep!=null)SB.keep=keep;
  const h=$('#sb_w'); if(h){h.value=sbPack();uiFormKeep()}
  render(); return true;
}
/* Another day for a new one: a change like the rest, kept in the draft. */
function sbDayTo(d){SB.date=d;sbSet()}
/* The draft is read once, when the screen is opened; after that what is on the screen is the truth. */
function sbArrive(p){
  setTimeout(function(){
    const c=NAV[NAV.length-1]; if(!c||c.screen!=='calEdit'||!SB||SB.e!==c||!$('#sb_w'))return;
    const id=sbDraft(p), d=SB.read?null:formDraftOf(id), o=d&&sbRead(d.f.sb_w), was=sbPack();
    SB.read=1;
    if(o&&o.from===SB.from){
      sbTake(o);
      /* opened from Sport no day was asked for, so the one the draft was meant for is still the day */
      if(!p.cal&&!p.id&&!p.date&&o.date>=today())SB.date=calNav().date=o.date;
    }
    else if(o)SB.old=o;
    if(sbPack()!==was){render();return}
    uiFormDraft(id,'.k-screen');
    $('#sb_w').value=was;$('#sb_n').value=SB.name;
  },0);
}
function sbTake(o){['steps','name','keep','later'].forEach(k=>{SB[k]=o[k]});if(o.old)SB.old=o.old}
function sbOld(){const o=SB.old;SB.old=null;sbTake(o);sbSet()}
function sbRead(v){try{const o=JSON.parse(v);return o&&sbOk(o.steps)?{steps:o.steps,name:String(o.name||''),keep:!!o.keep,later:!!o.later,date:calDay(o.date)?o.date:'',rep:+o.rep||1,from:o.from,old:o.old?sbRead(JSON.stringify(Object.assign({},o.old,{old:null}))):null}:null}catch(e){return null}}
const sbLen=s=>s.dur.t==='dist'?(s.dur.v%1000?t('build.m',{v:fmtNum(s.dur.v)}):t('cal.km',{v:fmtNum(s.dur.v/1000)})):s.dur.v<60?t('cal.sec',{n:s.dur.v}):s.dur.v%60?t('build.ms',{m:Math.floor(s.dur.v/60),s:s.dur.v%60}):t('cal.min',{n:s.dur.v/60});
const sbZone=s=>s.tgt?zoneOf(STW_ZKIND[s.tgt.m],stwF(s.tgt))||1:0;
const sbZc=z=>'<i class="cal-zc" style="opacity:'+(z?CAL_ZOP[z-1]:.14)+'"></i>';
function sbList(l,rep,date){
  return'<div class="sb-list'+(rep?' in':'')+'" data-sort="sbMoved" data-sortarg="'+safeId(rep)+'">'+l.map(function(x){
    const id="'"+safeId(x.id)+"'";
    if(x.k==='rep')return'<div class="sb-node" data-sortrow><div class="sb-rep"><button type="button" class="sb-rept" onclick="sbRepSheet('+id+')">'+icon('repeat',16)+'<span>'+esc(t('build.repeat'))+'</span></button><span class="istep" data-nosort><button type="button" aria-label="'+esc(t('build.fewer'))+'"'+(x.n>1?'':' disabled')+' onclick="sbRep('+id+',-1)">'+icon('minus',18)+'</button><b class="num">'+esc(t('build.times',{n:x.n}))+'</b><button type="button" aria-label="'+esc(t('build.more'))+'" onclick="sbRep('+id+',1)">'+icon('plus',18)+'</button></span></div>'+sbList(x.steps,x.id,date)+'</div>';
    return'<div class="sb-node" data-sortrow>'+uiRow({raw:true,cls:'zn-row',pic:sbZc(sbZone(x)),label:esc(t(SB_K[x.k]||SB_K.work)+' · '+sbLen(x)),sub:esc(calAbs(x,SB.sport,date)),end:'<span class="sb-grip" aria-hidden="true">'+icon('drag',18)+'</span>',onclick:'sbStep('+id+')'})+'</div>';
  }).join('')+'</div>';
}
function sbStats(date){
  const w={sport:SB.sport,steps:SB.steps}, T=stwTotals(w,date), n=v=>fmtNum(Math.round(v)), c=(v,k)=>'<div><b>'+esc(v)+'</b><small>'+esc(t(k))+'</small></div>', thr=SB.sport==='bike'?thrAt('power','bike',date):null;
  const pw=stwFlat(SB.steps).filter(s=>s.tgt&&s.tgt.m==='power'&&s.dur.t==='time').map(s=>({f:stwF(s.tgt),sec:s.dur.v}));
  const over=stwFlat(SB.steps).reduce((a,s)=>a+(s.tgt&&stwF(s.tgt)>1?stwSec(s,SB.sport,date)||0:0),0);
  return'<div class="card fm-card">'+calGraph(Object.assign({date:date},w),92)+'<div class="cal-four">'+c(T.unknown?'—':calHM(T.sec/60),'build.time')+c(T.load==null||T.open||T.unknown?'—':n(T.load),'build.load')+(thr&&pw.length?c(n(stwWeighted(pw)*thr),'build.np'):'')+c(calHM(over/60),'build.over')+'</div></div>';
}
function viewCalEdit(p){
  p=p||{}; const e=NAV[NAV.length-1];
  /* Opened, or changed under the hand by another device: what stands in the plan now, with the work so far one tap away. */
  const b=sbBase(p), from=b&&(p.cal||p.id)?sbSig(b):'';
  if(!SB||SB.e!==e||!b||SB.from!==from){
    const mine=SB&&SB.e===e&&b&&sbPack()!==SB.was?sbRead(sbPack()):null, read=SB&&SB.e===e;
    SB=b?Object.assign(b,{e:e,from:from,read:read,old:mine}):null;if(SB)SB.was=sbPack();
  }
  if(!SB)return uiScreen({title:t('build.titleE'),body:'<div class="card"><p class="sm muted">'+esc(t('cal.gone'))+'</p></div>'});
  const x=p.cal?calGet(p.cal):null, later=x?sbLater(x).length:0, mine=sbMineOf(x);
  if(x&&sbOver(x))return uiScreen({title:t('build.titleE'),body:'<div class="card"><p class="sm muted">'+esc(t('build.over2'))+'</p></div>'});
  sbArrive(p);
  const date=sbDate(), ms=STW_METRICS[SB.sport], m=sbAim(), thr=m==='hr'?hrOn(date,SB.sport).thr:thrAt(STW_THR[m][0],STW_THR[m][1],date), out=[];
  if(SB.old)out.push(uiList([uiRow({raw:true,cls:'zn-row',pic:uiPic('undo'),label:esc(t('build.old')),sub:esc(t('build.oldSub')),onclick:'sbOld()'})]));
  out.push(sbStats(date));
  if(!p.cal&&!p.id)out.push(uiList([uiRow({raw:true,pic:uiPic('calendar'),label:esc(t('cal.day')),value:calDate(date,1),chev:true,onclick:'calDays(null)'})]));
  out.push('<div class="k-group">'+sbList(SB.steps,'',date)+'<p class="tiny muted">'+esc(t('build.holdHint'))+'</p><div class="k-chips sb-add">'+[['build.addStep','sbAddStep()'],['build.addRep','sbAddRep()'],['build.addTpl','sbTplSheet()']].map(x=>'<button type="button" class="k-chip" onclick="'+x[1]+'">'+icon('plus',15)+' '+esc(t(x[0]))+'</button>').join('')+'</div></div>');
  out.push('<div class="k-group"><div class="k-sec">'+esc(t('build.aim'))+'</div>'+uiSeg({id:'sbaim',label:t('build.aim'),cur:m,act:'sbAimSet({v})',items:ms.map(k=>[k,t(SB_AIM[k])])})+'</div>');
  if(!(thr>0))out.push(uiList([uiRow({pic:uiPic(m==='hr'?'heart':SCOPE_ICON[SB.sport]),raw:true,cls:'zn-row',label:esc(t('build.noThr')),sub:esc(t(m==='hr'?'build.noThrH':m==='power'?'build.noThrW':'build.noThrP')),chev:true,onclick:"go('thrEdit',{kind:'"+m+"',sc:'"+SB.sport+"'})"})]));
  out.push(uiStack(uiField({id:'sb_n',label:t('build.name'),value:SB.name,place:sbAuto(SB.sport,SB.steps),aria:t('build.name'),oninput:'sbName(this)'})+'<input type="hidden" id="sb_w" value="'+esc(SB.was)+'" data-was="'+esc(SB.was)+'">',
    p.id?uiBtn(t('build.mineDel'),'sbMineDel()','ghost danger'):uiList([later?sbCk(SB.later,'build.later','build.laterSub',{n:later},'SB.later=!SB.later;sbSet()'):'',
      sbCk(SB.keep,mine?'build.keepIn':'build.keep',mine?'build.keepInSub':'build.keepSub',{},'sbSet(null,!SB.keep)')].filter(Boolean))));
  const isNew=!p.cal&&!p.id, rep=+p.rep||1;
  return uiScreen({title:t(isNew?'build.title':'build.titleE'),compact:true,body:sportIn(SB.sport,uiBlocks(out)),bar:isNew?uiBtn(rep>1?t('build.saveN',{n:rep,date:calDate(date,1)}):t('build.saveOn',{date:calDate(date,1)}),'sbSave()','primary grow'):uiBtn(t('build.save'),'sbSave()','primary k-idle grow',' data-save')});
}
const sbCk=(on,l,sub,v,go)=>uiRow({raw:true,cls:'zn-row',label:esc(t(l,v)),sub:esc(t(sub,v)),attr:'role="checkbox" aria-checked="'+!!on+'"',end:'<span class="sb-ck'+(on?' on':'')+'">'+(on?icon('check',16):'')+'</span>',onclick:go});
/* The one of My workouts a planned one came from, if it is still there. */
const sbMineOf=x=>x&&x.stw?stwList().find(w=>w.id===x.stw)||null:null;
/* Done, or its day has passed: the ride is measured against these steps, so they stay. */
const sbOver=x=>{const l=calLink(x.date).by[x.id];return x.date<today()||!!(l&&l.fact)};
const sbLater=x=>x.ser?calList().filter(y=>y.ser===x.ser&&y.date>x.date&&!y.skip&&!sbOver(y)):[];
const sbAim=()=>{const s=stwFlat(SB.steps).find(x=>x.tgt);return s?s.tgt.m:SB.aim||STW_METRICS[SB.sport][0]};
/* A zone as a target. The top one has no upper edge of its own: by heart rate it ends at the person's highest pulse. */
function sbTgt(m,z){
  const g=stwZoneTgt(m,z); if(!g||m!=='hr'||z!==5)return g;
  const h=hrOn(sbDate(),SB.sport), p=h.thr>0&&h.max>h.thr?Math.floor(h.max/h.thr*100):0;
  return Object.assign(g,{hi:Math.max(g.lo+1,p||g.lo+10)});
}
/* Each step remembers the target it had by the other measure: going back brings the exact one, unless it was changed since. */
function sbAimSet(m){
  const from=sbAim(), was=SB.steps, mem=SB.mem||{}, next={}, same=(a,b)=>a.m===b.m&&a.lo===b.lo&&a.hi===b.hi; if(m===from)return;
  if(!stwFlat(was).some(x=>x.tgt)){SB.aim=m;render();return}
  if(sbSet(stwAim(was,m,function(k,z,x){const o=mem[x.id],g=o&&o.from.m===k&&same(o.now,x.tgt)?o.from:sbTgt(k,z);next[x.id]={from:x.tgt,now:g};return g}))){SB.mem=next;sbUndo(was,'build.aimed')}
}
function sbMoved(rep,from,to){const r=rep?sbId(rep):'';sbSet(stwMove(SB.steps,r,from,to))}
/* An id as it stands in the workout, from the safe one in the markup. */
function sbId(sid){let r='';(function walk(l){l.forEach(x=>{if(safeId(x.id)===sid)r=x.id;if(x.k==='rep')walk(x.steps)})})(SB.steps);return r}
function sbRep(sid,by){const id=sbId(sid);sbSet(stwChange(SB.steps,id,x=>[Object.assign({},x,{n:clamp(x.n+by,1,STW_MAX.rounds)})]))}
/* New ones go in before the cool-down, where they are ridden. */
function sbPut(node){const l=SB.steps, at=l.length&&l[l.length-1].k==='cool'?l.length-1:l.length;return sbSet(l.slice(0,at).concat(node,l.slice(at)))}
function sbAddStep(){const s=stwIds([Object.assign(stwS('work',5),{tgt:sbTgt(sbAim(),2)})])[0];if(sbPut(s))sbStep(safeId(s.id))}
function sbAddRep(){const m=sbAim();sbPut(stwIds([stwR(4,[Object.assign(stwS('work',3),{tgt:sbTgt(m,4)}),Object.assign(stwS('rest',2),{tgt:sbTgt(m,1)})])])[0])}

/* ---------- one step: all of it by taps ---------- */
/* How far one tap moves a length: finer where it is short. */
const sbHop=(s,by)=>{const v=s.dur.v+(by<0?-1:0);return s.dur.t==='dist'?(SB.sport==='swim'?(v<400?25:100):v<2000?100:500):v<120?15:v<1800?60:300};
const SB_LIM={time:[10,21600],dist:[25,200000]};
function sbStep(sid){
  const id=sbId(sid), s=stwFind(SB.steps,id); if(!s)return;
  const q="'"+sid+"'", date=sbDate(), w=stwWhere(SB.steps,id), z=sbZone(s), m=sbAim(), step=(k,v,lim,f)=>'<div class="cal-durr"><span>'+esc(k)+'</span><b class="num">'+esc(v)+'</b><span class="istep"><button type="button" aria-label="'+esc(lim[0])+'" onclick="'+f+'-1)">'+icon('minus',18)+'</button><i></i><button type="button" aria-label="'+esc(lim[1])+'" onclick="'+f+'1)">'+icon('plus',18)+'</button></span></div>';
  const zr=k=>{const g=k?sbTgt(m,k):null;return uiRow({raw:true,cls:'zn-row',pic:sbZc(k),label:k?k+' · '+esc(t(SB_ZN[k-1])):esc(t('build.free')),sub:k?esc(calAbs({tgt:g},SB.sport,date)):'',attr:'role="radio" aria-checked="'+(z===k)+'"',end:z===k?icon('check',18):'',onclick:'sbHard('+q+','+k+')'})};
  const bound=(k,l)=>step(t(l),t('build.pct',{v:s.tgt[k]}),[t('build.lower',{what:t(l)}),t('build.higher',{what:t(l)})],"sbEdge("+q+",'"+k+"',");
  sheet('<h3>'+esc(t(SB_K[s.k])+' · '+sbLen(s))+'</h3>'+sportIn(SB.sport,uiStack(
    '<div class="k-group"><div class="k-sec">'+esc(t('build.kind'))+'</div>'+uiSeg({id:'sbkind',label:t('build.kind'),cur:s.k,act:'sbKind('+q+',{v})',items:STW_KINDS.map(k=>[k,t(SB_K[k])])})+'</div>',
    '<div class="k-group"><div class="k-sec">'+esc(t('build.length'))+'</div>'+(SB.sport==='bike'?'':uiSeg({id:'sbby',label:t('build.length'),cur:s.dur.t,act:'sbBy('+q+',{v})',items:['time','dist'].map(k=>[k,t(k==='time'?'build.byTime':'build.byDist')])}))+
      '<div class="card">'+step(t(s.dur.t==='time'?'build.byTime':'build.byDist'),sbLen(s),[t('build.shorter'),t('build.longer')],'sbLong('+q+',')+'</div></div>',
    '<div class="k-group"><div class="k-sec">'+esc(t('build.hard'))+'</div><div role="radiogroup" aria-label="'+esc(t('build.hard'))+'">'+uiList([1,2,3,4,5,0].map(zr))+'</div></div>',
    s.tgt?'<div class="k-group"><div class="k-sec">'+esc(t('build.exact')+' · '+calAbs(s,SB.sport,date))+'</div><div class="card sb-edge">'+bound('lo','build.from')+bound('hi','build.to')+'</div></div>':'',
    uiList([w.at>0?uiRow({raw:true,pic:uiPic('up'),label:esc(t('build.up')),onclick:'sbHopTo('+q+',-1)'}):'',w.at<w.list.length-1?uiRow({raw:true,pic:uiPic('down'),label:esc(t('build.down')),onclick:'sbHopTo('+q+',1)'}):'',
      uiRow({raw:true,pic:uiPic('plus'),label:esc(t('build.after')),onclick:'sbAfter('+q+')'}),stwFlat(SB.steps).length>1&&SB.steps.length+w.list.length>2?uiRow({raw:true,pic:uiPic('trash'),label:esc(t('build.del')),onclick:'sbDel('+q+')'}):''].filter(Boolean)),
    uiBtn(t('build.ready'),'closeSheet()','primary'))));
}
/* The sheet is drawn anew after every tap: the finger, or VoiceOver, stays on the control it was on. */
function sbPatch(sid,f){
  const id=sbId(sid), a=document.activeElement, on=a&&a.closest('.sheet')?(a.getAttribute('aria-label')||a.textContent):'';
  if(!sbSet(stwChange(SB.steps,id,x=>[f(Object.assign({},x))])))return;
  sbStep(sid);
  const b=on&&[].find.call(document.querySelectorAll('.sheet button'),e=>(e.getAttribute('aria-label')||e.textContent)===on);if(b)b.focus({preventScroll:true});
}
function sbKind(sid,k){sbPatch(sid,x=>Object.assign(x,{k:k}))}
function sbHard(sid,z){const m=sbAim();sbPatch(sid,x=>Object.assign(x,{tgt:z?sbTgt(m,z):null}))}
function sbLong(sid,by){sbPatch(sid,function(x){const L=SB_LIM[x.dur.t],h=sbHop(x,by),v=x.dur.v;x.dur={t:x.dur.t,v:clamp(by>0?(Math.floor(v/h)+1)*h:(Math.ceil(v/h)-1)*h,L[0],L[1])};return x})}
/* The other way of measuring starts from a round length of its own. */
function sbBy(sid,k){sbPatch(sid,function(x){if(x.dur.t!==k)x.dur=k==='time'?{t:'time',v:300}:{t:'dist',v:SB.sport==='swim'?200:1000};return x})}
function sbEdge(sid,k,by){sbPatch(sid,function(x){const g=Object.assign({},x.tgt);g[k]=clamp(g[k]+by,20,200);if(g.lo>g.hi)g[k==='lo'?'hi':'lo']=g[k];x.tgt=g;return x})}
function sbHopTo(sid,by){const w=stwWhere(SB.steps,sbId(sid));if(sbSet(stwMove(SB.steps,w.rep,w.at,w.at+by)))stwFind(SB.steps,sbId(sid)).k==='rep'?sbRepSheet(sid):sbStep(sid)}
function sbAfter(sid){const s=stwIds([Object.assign(stwS('rest',2),{tgt:sbTgt(sbAim(),1)})])[0];if(sbSet(stwChange(SB.steps,sbId(sid),x=>[x,s])))sbStep(safeId(s.id))}
/* Undo belongs to the last change: with the next one it goes, so it never takes more back than it says. */
let SBTOAST=null;
function sbUndo(was,msg){toast(t(msg),{kind:'ok',action:{label:t('build.undo'),fn(){SBTOAST=null;if(SB&&NAV[NAV.length-1]===SB.e)sbSet(was)}}});SBTOAST=$('#island')}
function sbToastOff(){if(SBTOAST){SBTOAST.remove();SBTOAST=null}}
function sbDel(sid){
  const was=SB.steps, id=sbId(sid), rep=stwFind(was,id).k==='rep';closeSheet();
  if(sbSet(stwChange(was,id,()=>[])))sbUndo(was,rep?'build.removedR':'build.removed');
}
function sbRepSheet(sid){
  const id=sbId(sid), x=stwFind(SB.steps,id), w=stwWhere(SB.steps,id), q="'"+sid+"'"; if(!x)return;
  sheet('<h3>'+esc(t('build.repeat')+' '+t('build.times',{n:x.n}))+'</h3>'+uiStack(uiList([w.at>0?uiRow({raw:true,pic:uiPic('up'),label:esc(t('build.up')),onclick:'sbHopTo('+q+',-1)'}):'',w.at<w.list.length-1?uiRow({raw:true,pic:uiPic('down'),label:esc(t('build.down')),onclick:'sbHopTo('+q+',1)'}):'',
    uiRow({raw:true,cls:'zn-row',pic:uiPic('undo'),label:esc(t('build.open')),onclick:'sbOpenRep('+q+')'}),SB.steps.length>1?uiRow({raw:true,cls:'zn-row',pic:uiPic('trash'),label:esc(t('build.delRep')),onclick:'sbDel('+q+')'}):''].filter(Boolean)),uiBtn(t('build.ready'),'closeSheet()','primary')));
}
function sbOpenRep(sid){const was=SB.steps;closeSheet();if(sbSet(stwChange(SB.steps,sbId(sid),x=>x.steps)))sbUndo(was,'build.opened')}
function sbTplSheet(){
  const keys=Object.keys(STW_TPL).filter(k=>STW_TPL[k].sports.indexOf(SB.sport)>=0), date=sbDate();
  sheet('<h3>'+esc(t('build.tplT'))+'</h3>'+uiStack('<p class="sm muted">'+esc(t('build.tplSub'))+'</p>',sportIn(SB.sport,'<div class="cal-tpls">'+keys.map(k=>{const x={src:'stw',sport:SB.sport,date:date,steps:calTplOnce(k,SB.sport).steps};
    return'<button type="button" class="cal-tpl" onclick="sbTpl(\''+k+'\')"><span class="cal-t"><b>'+esc(calTplName(k,SB.sport))+'</b></span>'+calGraph(x,26)+'<small>'+esc(calLine(x))+'</small></button>'}).join('')+'</div>')));
}
function sbTpl(k){const was=SB.steps, m=sbAim();closeSheet();if(sbSet(stwAim(stwFromTpl(k,SB.sport).steps,m,sbTgt)))sbUndo(was,'build.replaced')}

/* ---------- saving ---------- */
function sbSave(){
  const p=calNav(), name=String(($('#sb_n')||{}).value||'').trim().slice(0,60)||sbAuto(SB.sport,SB.steps), w={id:p.id||uid(),name:name,sport:SB.sport,tpl:'',steps:SB.steps}, id=sbDraft(p), keep=SB.keep;
  if(stwCheck(w).length){sbNo(SB.steps);return}
  if(p.id){uiFormDone(id);stwSave(w);navBack();toast(t('build.saved'),{kind:'ok'});return}
  if(p.cal){
    const x=calGet(p.cal), mine=sbMineOf(x); if(!x){uiFormDone(id);navBack();toast(t('cal.gone'),{kind:'warn'});return}
    if(sbOver(x)||SB.from!==sbSig(sbBase(p))){render();return}
    if(mine)w.id=mine.id;
    const set={steps:JSON.parse(JSON.stringify(w.steps)),name:name,stw:keep||mine?w.id:''}, all=[x].concat(SB.later?sbLater(x):[]);
    uiFormDone(id);if(keep)stwSave(w);calWrite(all.map(y=>Object.assign({},y,JSON.parse(JSON.stringify(set)))));navBack();toast(t('build.saved'),{kind:'ok'});return;
  }
  uiFormDone(id);if(keep)stwSave(w);
  /* from "Plan a workout": its day and its weeks are the ones chosen there */
  const at={date:sbDate()}, n=+p.rep||1, prev=NAV[NAV.length-2]; if(prev&&prev.screen==='calAdd')NAV.pop();
  calAdded(n>1?calSeries(at,n,w):[calPut(at,w)].filter(Boolean),keep);
}
function sbMineDel(){const id=calNav().id;confirmSheet(t('build.mineDel')+'?',t('cal.delB'),t('cal.delOk'),function(){uiFormDone(sbDraft(calNav()));stwOff(id);closeSheet();navBack();toast(t('build.mineGone'),{kind:'ok',action:{label:t('build.undo'),fn(){const w=(ST.stw||[]).find(x=>x.id===id);if(w){stwSave(w);render()}}}})})}
/* The day and the weeks a new one was meant for, out of its draft. */
function sbDay(id){try{const o=JSON.parse(formDraftOf(id).f.sb_w);return calDay(o.date)?{date:o.date,rep:+o.rep||1}:null}catch(e){return null}}
uiFormDef('sb',{get title(){return t('build.title')},open:function(f,id){const k=String(id||'').split(':');go('calEdit',k[1]==='c'?{cal:k.slice(2).join(':')}:k[1]==='w'?{id:k.slice(2).join(':')}:Object.assign({sport:k[2]},(o=>o?{date:o.date,rep:o.rep}:{})(sbDay(id))))}});
