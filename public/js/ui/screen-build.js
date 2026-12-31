/* OVERHUMAN — building a workout, one logic for every sport: the graph, what is worth saying about it, the steps; a step
   opens where it stands, on the same screen (Ivan, 25 Dec: «багато екранів і зайвих кроків»), and every number is typed. The look Ivan said yes to on 24 Dec («Хочу ще прописувати», «Роби, як це
   роблять професійні додатки»). The rules are domain/workout-build.js, what is said is domain/workout-verdict.js.
   Reached from the calendar: a new one for a day, the steps of a planned one, one of My workouts.
   Spec: docs/team/specs/bike.md 4 (7), docs/redesign/calendar.md. */

const SB_K={warm:'cal.warm',work:'cal.work',rest:'build.rest',cool:'cal.cool'}, SB_AIM={power:'build.power',pace:'build.pace',css:'build.pace',hr:'build.hr'};
const SB_ZN=['zones.z1','zones.z2','zones.z3','zones.z4','zones.z5'];
/* What is being built. e — the place in the stack it belongs to: opened anew, it starts anew (or from the draft). */
let SB=null;
/* Percent of the threshold a new one starts with. A run's easy pace is nearer to its threshold than a rider's easy watts. */
const SB_NEW={bike:[[50,60],[65,75],[50,55]],run:[[70,77],[78,87],[65,77]],swim:[[75,85],[88,94],[70,80]],other:[[60,75],[81,89],[60,75]]};
const sbNew=sp=>{const m=STW_METRICS[sp][0], g=SB_NEW[sp];return stwIds([stwS('warm',10,m,g[0][0],g[0][1]),stwS('work',30,m,g[1][0],g[1][1]),stwS('cool',5,m,g[2][0],g[2][1])])};
function sbBase(p){
  const x=p.cal?calGet(p.cal):null, mine=p.id?stwList().find(w=>w.id===p.id):null;
  if(x&&x.src==='stw')return{sport:x.sport,name:sbTplOf(x)?'':sbTyped(x),tpl:sbTplOf(x),steps:stwIds(x.steps),keep:false};
  if(mine)return{sport:mine.sport,name:sbTyped(mine),steps:stwIds(mine.steps),keep:true};
  if(p.cal||p.id)return null;
  const sp=STW_METRICS[p.sport]?p.sport:'bike';
  /* tpl: a copy of a ready workout to change (the ready workout's own sheet, ui/screen-cal.js) */
  const tp=p.tpl&&calTplKeys(sp).indexOf(p.tpl)>=0?stwFromTpl(p.tpl,sp):null;
  return{sport:sp,name:'',tpl:tp?p.tpl:'',steps:tp?tp.steps:sbNew(sp),keep:true,date:p.date||'',rep:+p.rep||1};
}
const sbDraft=p=>'sb:'+(p.cal?'c:'+p.cal:p.id?'w:'+p.id:'n:'+(p.sport||'bike')+(p.tpl?':'+p.tpl:''));
/* from: what was there when the work began, so a draft is never laid over a plan that has changed since; ids are made
   anew on every opening and say nothing. old: such a draft, kept until it is asked for. */
const sbSig=b=>JSON.stringify([b.steps,b.name],(k,v)=>k==='id'?undefined:v);
const sbPack=()=>JSON.stringify({steps:SB.steps,name:SB.name,keep:SB.keep,later:!!SB.later,date:SB.date,rep:SB.rep,from:SB.from,old:SB.old||null});
/* What the builder was opened with; open — the path of the step that is unfolded, which outlives a reload. */
const sbP=()=>{const e=SB&&SB.e||NAV[NAV.length-1];return e.params||(e.params={})};
const sbDate=()=>{const p=sbP(),x=p.cal?calGet(p.cal):null;return x?x.date:calDay(p.date)&&p.date>=today()?p.date:today()};
const sbOk=l=>!stwCheck({sport:SB.sport,steps:l}).length;
function sbNo(l){let n=0;stwEach(l,1,(s,mult)=>{n+=mult});toast(n>STW_MAX.steps?t('build.badN',{n:STW_MAX.steps}):t('build.bad'),{kind:'warn'})}
/* A workout with no name is called by its main part: the first repeat, or the longest step. Work set by a distance whose time
   cannot be known is that part, never the warm-up beside it. */
function sbAuto(sport,steps,old){
  const out=steps.find(x=>x.k==='rep'), set=out&&out.steps.find(x=>x.k==='rep'), rep=set||out, l=stwFlat(rep?rep.steps:steps), sec=x=>stwSec(x,sport,today())||0, far=x=>!rep&&x.k==='work'&&x.dur.t==='dist'&&!sec(x),
    s=l.find(x=>rep&&x.k==='work')||l.find(far)||l.slice().sort((a,b)=>sec(b)-sec(a))[0], z=s?sbZone(s):0;
  /* several steps are named by the main one alone: its minutes beside the whole length read as two answers */
  if(s&&!rep&&!old&&steps.length>1&&s.k==='work'){const T=stwTotals({sport:sport,steps:steps},today());if(!T.unknown)return t(z?SB_ZN[z-1]:sbWord(sport,s))}
  return s?(rep&&old!==1?t('build.ints'):t(z?SB_ZN[z-1]:SB_K[s.k]))+' '+(set?t('build.times',{n:out.n})+' ':'')+(rep?t('build.times',{n:rep.n})+' ':'')+sbLen(s):t('build.auto');
}
/* The name a person gave; one the app made up, now or before 24 Dec, follows the steps, so it is not a name to keep. */
const sbTyped=x=>x.name&&x.name!==sbAuto(x.sport,x.steps)&&x.name!==sbAuto(x.sport,x.steps,1)&&x.name!==sbAuto(x.sport,x.steps,2)?x.name:'';
/* A ready workout keeps its own name ("Sweet spot 3 × 12") for as long as its main part is still the one it is named by. */
const sbTplOf=x=>{const k=calTpl(x);return x.prep?'':!x.name&&CAL_TPL_NAME[k]?k:calTplKeys(x.sport).find(k=>x.name===calTplName(k,x.sport))||''};
const sbOwn=()=>{const a=sbAuto(SB.sport,SB.steps), k=SB.tpl;return k&&STW_TPL[k]&&a===sbAuto(SB.sport,calTplOnce(k,SB.sport).steps)?calTplName(k,SB.sport):a};
/* A long name goes on to the next line (31 Dec); it is one line of text all the same. */
function sbNameFit(el){el.style.height='auto';el.style.height=el.scrollHeight+'px'}
function sbName(el){if(/[\r\n]/.test(el.value))el.value=el.value.replace(/[\r\n]+/g,' ');sbNameFit(el);SB.name=el.value;const h=$('#sb_w');if(h)h.value=sbPack();uiDirty(el);sbToolsNow()}
/* One place every change goes through: drawn, and kept in the draft at once. A change made with a tap leaves the steps where
   they stand under the finger, however tall what is said above them becomes (sbHold); let_: the tap was on
   what is said, or in a sheet, so no step is under it. */
function sbSet(steps,keep,let_){
  if(steps&&!sbOk(steps)){sbNo(steps);return false}
  if(steps&&steps!==SB.steps){const c=sbCur();sbPast(SB.steps);SB.steps=steps;sbToastOff();if(c)sbP().open=sbPath(c.id)} if(keep!=null)SB.keep=keep;
  const h=$('#sb_w'); if(h){h.value=sbPack();uiFormKeep()}
  sbHold(render,let_); return true;
}
/* ---------- back a step, and back to the start (Ivan, 25 Dec) ----------
   Every state of the steps that was left, the newest last; one number typed is one step back, however many digits it had.
   The start is what the builder would open with: a planned workout as it stands in the plan, a new one as a new one. */
const SB_PAST=60;
function sbPast(l){const h=SB.hist||(SB.hist=[]);if(h[h.length-1]!==l){h.push(l);if(h.length>SB_PAST)h.shift()}}
const sbSame=l=>sbSig({steps:l,name:''})===sbSig({steps:SB.steps,name:''});
const sbCanUndo=()=>(SB.hist||[]).some(l=>!sbSame(l)), sbAtStart=()=>sbSig(SB)===SB.start;
function sbBackOne(){
  const h=SB.hist||[]; let l=h.pop(); while(l&&sbSame(l))l=h.pop(); if(!l)return;
  const c=sbCur();SB.typing=null;SB.edge=null;SB.steps=l;sbToastOff();if(c)sbP().open=sbPath(c.id);sbSet();
}
function sbAnew(){SB.back=0;sbReset()}
function sbReset(){
  const b=sbBase(sbP()), was=SB.steps, name=SB.name; if(!b)return;
  SB.name=b.name;SB.typing=null;SB.edge=null;sbSet(b.steps);
  toast(t('build.isReset'),{kind:'ok',action:{label:t('build.undo'),fn(){SBTOAST=null;if(SB&&NAV[NAV.length-1]===SB.e){SB.name=name;sbSet(was)}}}});SBTOAST=$('#island');
}
const sbTool=(id,ic,l,go,on)=>'<button type="button" class="iconbtn plain" id="'+id+'" aria-label="'+esc(t(l))+'" onclick="'+go+'"'+(on?'':' disabled')+'>'+icon(ic,21)+'</button>';
const sbTools=()=>sbTool('sb_undo','undo','build.backOne','sbBackOne()',sbCanUndo())+sbTool('sb_reset','reset','build.reset','sbReset()',!sbAtStart());
function sbToolsNow(){const a=$('#sb_undo'), b=$('#sb_reset');if(a)a.disabled=!sbCanUndo();if(b)b.disabled=sbAtStart()}
function sbHold(draw,let_){
  const el=()=>document.querySelector('#view .sb-steps'), y=()=>el().getBoundingClientRect().top; if(!el()||NAV[NAV.length-1]!==SB.e){draw();return}
  const was=y(), slot=()=>$('#sb_ver'), end=()=>$('#sb_end');
  if(let_){
    SB.vh=SB.eh=0;draw();const d=el()?was-y():0;
    if(d&&el().animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)el().parentNode.animate([{transform:'translateY('+d+'px)'},{transform:'none'}],{duration:200,easing:'ease-out'});
    return;
  }
  const at=window.scrollY; draw(); if(!el())return;
  if(Math.abs(window.scrollY-at)>=1)window.scrollTo(0,at);
  let d=y()-was; if(Math.abs(d)<1)return;
  if(d>0){const room=document.documentElement.scrollHeight-innerHeight-window.scrollY;if(room<d){SB.eh=(SB.eh||0)+Math.ceil(d-room);end().style.height=SB.eh+'px'}}
  else if(window.scrollY<-d){SB.vh=slot().getBoundingClientRect().height-d-window.scrollY;slot().style.minHeight=SB.vh+'px';d=-window.scrollY}
  if(d)window.scrollTo(0,window.scrollY+d);
  /* The room under the steps holds a button under the finger; it is never the whole screen. With the last of the steps above the
     upper third it goes, and the page ends where the steps do (30 Dec: a black screen after a step was removed). */
  const add=document.querySelector('#view .sb-add');
  if(SB.eh&&add&&add.getBoundingClientRect().bottom<innerHeight*SB_SEEN){SB.eh=0;end().style.height='0px'}
}
const SB_SEEN=1/3;
/* The room goes as the page is scrolled up from it, so no hole is left behind. */
function sbRoomLess(){
  const e=SB&&SB.eh&&$('#sb_end'); if(!e||NAV[NAV.length-1]!==SB.e)return;
  const spare=document.documentElement.scrollHeight-innerHeight-window.scrollY; if(spare<1)return;
  SB.eh=Math.max(0,Math.floor(SB.eh-spare));e.style.height=SB.eh+'px';
}
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('scroll',sbRoomLess,{passive:true});
/* A row (with its open step) brought between the top of the page and the bar at the bottom, when it is not there. */
function sbInSight(sid){
  const b=document.querySelector('.sb-st[data-sid="'+sid+'"]'), n=b&&b.closest('.sb-node'); if(!n)return;
  const bar=document.querySelector('.k-bar'), low=(bar?Math.min(bar.getBoundingClientRect().top,innerHeight):innerHeight)-12, r=n.getBoundingClientRect(), top=80;
  const by=r.top<top?r.top-top:r.bottom>low?Math.min(r.top-top,r.bottom-low):0; if(by)window.scrollBy(0,by);
}
/* The same while a number is being typed: nothing is drawn again but what the number changes, and the word about it waits
   for the typing to pause, so a half-typed 3:2 is never called too fast. */
let SBSAY=0;
function sbType(steps){
  if(!sbOk(steps))return false;
  sbPast(SB.typing?SB.typing.steps:SB.steps);SB.steps=steps;sbToastOff();sbToolsNow();const h=$('#sb_w');if(h){h.value=sbPack();uiDirty(h)}
  clearTimeout(SBSAY);SBSAY=setTimeout(sbSay,450);
  const ts=$('#sb_ts'); if(ts)sbTpls().forEach((x,i)=>{if(ts.children[i])ts.children[i].setAttribute('aria-pressed',String(sbIsTpl(x)))});
  const n=$('#sb_n'), top=$('#sb_top'); if(n)n.placeholder=sbOwn(); if(top)top.innerHTML=sbTop(sbDate());
  const c=sbCur(), row=c&&document.querySelector('.sb-st[data-sid="'+safeId(c.id)+'"]');
  if(row){row.querySelector('b').textContent=sbCall(c);row.querySelector('small').textContent=sbUnder(c);row.querySelector('em').textContent=sbLen(c);row.querySelector('.sb-zc').style.background=sbHue(sbZone(c))}
  return true;
}
function sbSay(){
  clearTimeout(SBSAY);SBSAY=0; if(!SB)return;
  const st=$('#sb_stv'), x=sbCur(); if(st&&x)st.innerHTML=sbUnderNo(x);
  if($('#sb_ver')&&NAV[NAV.length-1]===SB.e)sbHold(()=>{const v=$('#sb_ver');v.innerHTML=sbVerdict(sbDate())});
}
/* Another day for a new one: a change like the rest, kept in the draft. */
function sbDayTo(d){SB.date=d;sbSet()}
/* The draft is read once, when the screen is opened; after that what is on the screen is the truth. */
function sbArrive(p){
  setTimeout(function(){
    const c=NAV[NAV.length-1]; if(!c||!SB||SB.e!==c||!$('#sb_w'))return;
    const id=sbDraft(p), was=sbPack();
    sbFromDraft(p);
    if(sbPack()!==was){render();return}
    uiFormDraft(id,'.k-screen');
    $('#sb_w').value=was;if($('#sb_n'))$('#sb_n').value=SB.name;
    if(was!==SB.was&&(formDraftOf(id)||{f:{}}).f.sb_w!==was)uiFormKeep();
  },0);
}
function sbFromDraft(p){
  if(SB.read)return;
  const d=formDraftOf(sbDraft(p)), o=d&&sbRead(d.f.sb_w); SB.read=1; if(!o)return;
  if(o.from!==SB.from){SB.old=o;return}
  sbTake(o);SB.back=1;                                                // said above the steps, with a way to a new one
  /* opened from Sport no day was asked for, so the one the draft was meant for is still the day */
  if(!p.cal&&!p.id&&!p.date&&o.date>=today()){SB.date=p.date=o.date;if(o.rep>1)SB.rep=p.rep=o.rep}   // with the weeks it was meant for
}
function sbTake(o){['steps','name','keep','later'].forEach(k=>{SB[k]=o[k]});if(o.old)SB.old=o.old}
function sbOld(){const o=SB.old;SB.old=null;sbTake(o);sbSet(null,null,1)}
function sbRead(v){try{const o=JSON.parse(v);return o&&sbOk(o.steps)?{steps:o.steps,name:String(o.name||''),keep:!!o.keep,later:!!o.later,date:calDay(o.date)?o.date:'',rep:+o.rep||1,from:o.from,old:o.old?sbRead(JSON.stringify(Object.assign({},o.old,{old:null}))):null}:null}catch(e){return null}}
const sbLen=s=>s.dur.t==='lap'?t('build.lap'):s.dur.t==='dist'?(s.dur.v%1000?t('build.m',{v:fmtNum(s.dur.v)}):t('cal.km',{v:fmtNum(s.dur.v/1000)})):s.dur.v<60?t('cal.sec',{n:s.dur.v}):s.dur.v%60?t('build.ms',{m:Math.floor(s.dur.v/60),s:s.dur.v%60}):t('cal.min',{n:s.dur.v/60});
const sbZone=s=>stwZ(s.tgt,sbDate());
/* The five shades of the sport's own colour, the harder the stronger; without a target, grey. */
const SB_MIX=[30,48,66,84,100], SB_H=[34,48,62,78,100];
const sbHue=z=>z?'color-mix(in srgb,var(--sport,var(--acc)) '+SB_MIX[z-1]+'%,var(--bg))':'var(--ctl)';
const sbZc=z=>'<i class="sb-zc" style="background:'+sbHue(z)+'"></i>';
/* ---------- a target the way it is said: 4:20–4:30 /km · 210–230 W · 150 bpm ---------- */
/* How a zone feels, for someone with no threshold yet: the talk test. */
const SB_TALK=[,'build.talk1','build.talk2','build.talk3','build.talk4','build.talk5'];
const sbM=()=>SB.sport==='swim'?100:1000, sbPace=m=>m==='pace'||m==='css';
const sbNum=(m,x)=>sbPace(m)?stwMS(sbM()/x):String(Math.round(x));
const sbUnit=(m,v)=>t(m==='power'?'cal.watts':m==='hr'?'cal.bpm':m==='css'?'build.per100':'build.perKm',{v:v});
const sbThr=m=>m==='hr'?hrOn(sbDate(),SB.sport).thr:thrAt(STW_THR[m][0],STW_THR[m][1],sbDate());
/* easy: the first zone of a run or a swim in words, as nobody runs an easy step by its slow end */
function sbSaid(g,easy){
  if(!g)return t('build.feel');
  const lo=stwOpenLo(g), hi=stwOpenHi(g), a=stwAbs(g,SB.sport,sbDate()), m=g.m, u=v=>sbUnit(m,v);
  if(g.ramp){const e=a?[sbNum(m,a.lo),sbNum(m,a.hi)]:[g.lo,g.hi].map(x=>fmtNum(Math.round(x))), v=(g.ramp==='up'?e:e.reverse()).join(' → ');return a?u(v):t('cal.ofThr',{v:v})}
  if(lo&&easy&&sbPace(m))return t(SB.sport==='run'?'build.easyRun':'build.easy');
  if(!a&&!g.of&&stwZ(g))return t(SB_ZN[stwZ(g)-1]);   // no threshold: a zone by name, not per cent of a number nobody has
  if(!a){const r=x=>fmtNum(Math.round(x));return t('cal.ofThr',{v:r(g.lo)===r(g.hi)?r(g.lo):r(g.lo)+'–'+r(g.hi)})}
  const L=sbNum(m,a.lo), H=sbNum(m,a.hi);
  if(lo)return t(sbPace(m)?'build.slower':'build.upTo',{v:u(H)});
  if(hi)return t(sbPace(m)?'build.faster':'build.fromV',{v:u(L)});
  return u(L===H?L:sbPace(m)?H+'–'+L:L+'–'+H);
}
/* A cadence the way it is said in this sport: 90 rpm, 170–180 steps/min. Not asked for in "other". */
const SB_CAD={bike:'build.rpm',run:'build.spm',swim:'build.strokes'};
const sbCadSaid=x=>x.cad&&SB_CAD[SB.sport]?t(SB_CAD[SB.sport],{v:x.cad.lo===x.cad.hi?x.cad.lo:x.cad.lo+'–'+x.cad.hi}):'';
/* A repeat with a repeat inside is a number of sets. */
const sbIsSet=x=>x.k==='rep'&&x.steps.some(y=>y.k==='rep');
/* What a row is called: hard work by its feel, the rest by what it is. */
/* The one list of words for a step: the builder, the plan's card, the player and the laps read it. */
const sbWord=(sp,x)=>x.k==='work'&&stwZ(x.tgt)>=4?(sp==='run'||sp==='swim'?'build.fast':'build.strong'):SB_K[x.k]||SB_K.work;
const sbCall=x=>t(sbWord(SB.sport,x));
const sbUnder=x=>[sbSaid(x.tgt,1),sbCadSaid(x)].filter(Boolean).join(' · ');
function sbList(l,rep){
  return'<div class="sb-list'+(rep?' in':'')+'" data-sort="sbMoved" data-sortarg="'+safeId(rep)+'">'+l.map(function(x){
    const sid=safeId(x.id), id="'"+sid+"'";
    if(x.k==='rep')return'<div class="sb-node" data-sortrow><div class="sb-rep"><div class="sb-reph"><button type="button" class="sb-rept" onclick="sbRepSheet('+id+')">'+icon('repeat',20)+'<span>'+esc(t(sbIsSet(x)?'build.sets':'build.repeat'))+'</span></button><span class="sb-n" data-nosort><button type="button" aria-label="'+esc(t('build.fewer'))+'" data-padkeep onclick="sbRep('+id+',-1)">'+icon('minus',20)+'</button>'+
      '<label>'+uiPadField({id:'sbn_'+sid,value:x.n,label:t(sbIsSet(x)?'build.howManyS':'build.howMany'),max:2,pad:'set',oninput:'sbRepIn('+id+',this)',attrs:' data-nodraft data-sbleave'})+'</label>'+
      '<button type="button" aria-label="'+esc(t('build.more'))+'" data-padkeep onclick="sbRep('+id+',1)">'+icon('plus',20)+'</button></span></div>'+sbList(x.steps,x.id)+(x.steps.some(y=>y.k==='rest')?'':'<button type="button" class="sb-rin" onclick="sbRestIn('+id+')">'+icon('plus',18)+esc(t('build.restBetween'))+'</button>')+'</div></div>';
    const on=x===sbCur();
    return'<div class="sb-node'+(on?' on':'')+'" data-sortrow><button type="button" class="sb-st" data-sid="'+sid+'" aria-expanded="'+on+'" onclick="sbStep('+id+')">'+sbZc(sbZone(x))+'<span class="sb-stm"><b>'+esc(sbCall(x))+'</b><small>'+esc(sbUnder(x))+'</small></span><em>'+esc(sbLen(x))+'</em><i class="sb-ch" aria-hidden="true">'+icon('down',18)+'</i></button>'+(on?sbEdit(x):'')+'</div>';
  }).join('')+'</div>';
}
/* The steps as bars, one tile each: width is time, height and shade the zone. A step whose time cannot be known is drawn as
   long as the average one, and one until the Lap button fades out, for nobody knows where it ends. A ramp is a slope from
   the height and shade it starts with to those it ends with. */
function sbHgt(g,p){                                                 // a percent between the middles of the zones
  const c=[1,2,3,4].map(z=>{const x=stwZoneTgt(g.m,z);return z===1?(x.lo+x.hi)/2+10:(x.lo+x.hi)/2}), b=c.concat(2*c[3]-c[2]);
  let i=0;while(i<3&&p>b[i+1])i++;
  return Math.max(SB_H[0]-8,SB_H[i]+(SB_H[i+1]-SB_H[i])*(p-b[i])/(b[i+1]-b[i]));
}
/* Numbers with no threshold have no zone: grey, and as high as they are beside the hardest one of the workout. */
const sbTall=p=>SB_H[0]+(100-SB_H[0])*p/100;
function sbSlope(own){
  const g=stwDraw(own,SB.steps,sbDate()), un=!stwRel(own,sbDate()), e=stwEnds(g), q=e.map(p=>un?sbTall(p):sbHgt(g,p)), over=Math.max(100,q[0],q[1])/100, h=q.map(x=>x/over), top=Math.max(h[0],h[1]), y=h.map(x=>(100-x/top*100).toFixed(1)+'%'), z=e.map(p=>un?0:zoneOf(STW_ZKIND[g.m],p/100)||1);
  return'height:'+top.toFixed(1)+'%;background:linear-gradient(90deg,'+sbHue(z[0])+','+sbHue(z[1])+');clip-path:polygon(0 '+y[0]+',100% '+y[1]+',100% 100%,0 100%)';
}
function sbGraph(date){
  const l=stwFlat(SB.steps).map(s=>({s:s,z:sbZone(s),sec:stwSec(s,SB.sport,date)})), k=l.filter(o=>o.sec>0), avg=k.length?k.reduce((a,o)=>a+o.sec,0)/k.length:1;
  return'<div class="sb-gr" style="gap:'+(l.length>90?0:l.length>40?1:3)+'px" aria-hidden="true">'+l.map(o=>'<i style="flex:'+Math.round(o.sec||avg)+' 1 0;'+(o.s.tgt&&o.s.tgt.ramp&&o.s.tgt.lo<o.s.tgt.hi?sbSlope(o.s.tgt):'height:'+(o.s.tgt&&!o.z?sbTall(stwF(stwDraw(o.s.tgt,SB.steps,date))*100):SB_H[Math.max(1,o.z)-1])+'%;background:'+sbHue(o.z))+'"'+(o.s.dur.t==='lap'?' class="lap"':'')+'></i>').join('')+'</div>';
}
const sbHM=sec=>{const m=Math.round(sec/60);return m<60?sec%60&&sec<600?sbLen({dur:{t:'time',v:Math.round(sec)}}):t('cal.min',{n:m}):m%60?t('build.hm',{h:Math.floor(m/60),m:m%60}):t('build.h',{h:m/60})};
const sbDistS=m=>SB.sport==='swim'||m<1000?t('build.m',{v:fmtNum(Math.round(m))}):t('cal.km',{v:fmtNum(Math.round(m/100)/10)});
function sbTop(date){
  const T=stwTotals({sport:SB.sport,steps:SB.steps},date), flat=stwFlat(SB.steps), ds=flat.map(s=>stwDist(s,stwSec(s,SB.sport,date),date)), m=T.unknown?T.m:ds.every(d=>d!=null)?ds.reduce((a,d)=>a+d,0):0;
  /* with a step until the Lap button, or a distance whose time cannot be known, only the rest is known, and that is said: "from 42 min" */
  const least=v=>T.unknown?t('build.fromV',{v:v}):v, exact=flat.every(s=>s.dur.t==='dist'||s.dur.t==='lap');
  return'<div class="sb-sum"><span>'+esc(T.unknown&&!T.sec?t('build.noTime'):least(sbHM(T.sec)))+'</span>'+(m?'<span>'+esc(exact?least(sbDistS(m)):T.unknown?least(sbDistS(SB.sport==='swim'?Math.floor(m/50)*50:m)):t('build.about',{v:sbDistS(SB.sport==='swim'?Math.round(m/50)*50:m)}))+'</span>':'')+'</div>'+sbGraph(date);
}
/* ---------- the one thing worth saying ---------- */
const sbWhat=v=>v.m==='hr'?t('build.hardHr',{v:sbUnit(v.m,sbNum(v.m,v.v))}):t(sbPace(v.m)?(v.many?'build.tooFast':'build.fastest'):v.many?'build.tooHard':'build.hardest',{v:sbPace(v.m)?sbNum(v.m,v.v):sbUnit(v.m,sbNum(v.m,v.v))});
const sbBest=v=>t(v.m==='hr'?'build.bestHr':sbPace(v.m)?'build.bestPace':'build.bestW',{len:sbLen({dur:{t:'time',v:Math.round(v.s)}}),v:sbUnit(v.m,sbNum(v.m,v.best))});
function sbVerdict(date){
  const v=SB.v=stwVerdict({sport:SB.sport,steps:SB.steps},date); if(!v)return'';
  if(v.k==='ok')return'<div class="sb-ok">'+icon('check',20)+'<div><b>'+esc(t('build.ok'))+'</b><small>'+esc(t('build.okSub',{date:calDate(v.act.date),len:sbHM(v.act.dur*60)}))+'</small></div></div>';
  const size=x=>v.u==='m'?sbDistS(x):sbHM(x);
  const less=v.fix?v.n?t(SB.steps.some(sbIsSet)?'build.leaveS':'build.leave',{n:v.n}):v.to?t('build.cutTo',{v:sbLen({dur:v.to})}):'':'';
  const say=v.k==='hard'?[sbWhat(v),sbBest(v),t('build.setTo',{v:sbSaid(v.tgt)})]:
    v.k==='long'?[t('build.longest',{v:size(v.v)}),t(SB.sport==='run'?'build.longRun':SB.sport==='bike'?'build.longRide':'build.longSwim',{v:size(v.best)}),less]:
    v.k==='much'?[t(SB.sport==='run'?'build.muchRun':SB.sport==='bike'?'build.muchRide':'build.muchSwim'),t('build.muchSub',{n:Math.round(v.by*100)}),less]:
    v.k==='rest'?[t('build.restHard'),t('build.restSub',{a:sbSaid(v.work),b:sbSaid(v.rest)}),t('build.restFix')]:[t('avoid.sport',{area:tr(v.area)}),'',''];
  return'<div class="sb-ad">'+icon('warn',20)+'<div>'+(say[1]?'<b>'+esc(say[0])+'</b><p>'+esc(say[1])+'</p>':'<p>'+esc(say[0])+'</p>')+(say[2]?'<button type="button" class="sb-fix" onclick="sbFix()">'+esc(say[2])+'</button>':'')+'</div></div>';
}
function sbFix(){const v=SB.v, was=SB.steps;if(v&&v.fix&&sbSet(v.fix,null,1))sbUndo(was,'build.fixed')}
/* A new one that nobody has chosen a day for: it is asked when the workout is saved (Ivan, 28 Dec: «Воно відразу дало календар на
   сьогодні»). */
const sbNoDay=p=>!p.cal&&!p.id&&!(calDay(p.date)&&p.date>=today());
/* The day a workout is for beside its sport, as in the calendar: "Run, Thu 24 December". */
const sbTitle=(p,date)=>SCOPE_LABEL[SB.sport]()+(p.id||sbNoDay(p)?'':', '+fmtDate(date,{weekday:'short',day:'numeric',month:'long'}).replace(/^([^\s,]+?)\.?,\s*/,'$1 '));
/* What is being built, for either screen; e — the builder's place in the stack. */
function sbOpen(e){
  const p=e.params||{}, b=sbBase(p), from=b&&(p.cal||p.id)?sbSig(b):'';
  /* Opened, or changed under the hand by another device: what stands in the plan now, with the work so far one tap away. */
  if(!SB||SB.e!==e||!b||SB.from!==from){
    const mine=SB&&SB.e===e&&b&&sbPack()!==SB.was?sbRead(sbPack()):null, read=SB&&SB.e===e;
    SB=b?Object.assign(b,{e:e,from:from,read:read,old:mine,mode:{}}):null;if(SB){SB.was=sbPack();SB.start=sbSig(SB)}
  }
  return SB;
}
const sbDots=()=>'<button type="button" class="iconbtn plain" aria-label="'+esc(t('build.moreT'))+'" onclick="sbMore()">'+icon('more',22)+'</button>';
const sbHid=()=>'<input type="hidden" id="sb_w" value="'+esc(SB.was)+'" data-was="'+esc(SB.was)+'">';
function viewCalEdit(p){
  p=p||{}; const e=NAV[NAV.length-1], gone=k=>uiScreen({title:t('build.titleE'),body:'<div class="card"><p class="sm muted">'+esc(t(k))+'</p></div>'});
  if(!sbOpen(e))return gone('cal.gone');
  const x=p.cal?calGet(p.cal):null, later=x?sbLater(x).length:0;
  if(x&&sbOver(x))return gone('build.over2');
  sbArrive(p);
  const date=sbDate(), m=sbAim(), out=[];
  if(SB.back&&!p.cal&&!p.id)out.push('<div class="sb-dr"><span><b>'+esc(t('build.draft'))+'</b></span>'+uiBtn(t('build.draftNew'),'sbAnew()','sm')+'</div>');
  if(SB.old)out.push(uiList([uiRow({raw:true,cls:'zn-row',pic:uiPic('undo'),label:esc(t('build.old')),sub:esc(t('build.oldSub')),onclick:'sbOld()'})]));
  out.push('<div class="sb-head"><textarea rows="1" id="sb_n" class="sb-name" maxlength="60" autocomplete="off" placeholder="'+esc(sbOwn())+'" aria-label="'+esc(t('build.name'))+'" enterkeyhint="done" onkeydown="if(event.key===\'Enter\'){event.preventDefault();this.blur()}" oninput="sbName(this)">'+esc(SB.name)+'</textarea><div class="sb-tl"><div id="sb_top">'+sbTop(date)+'</div><div class="sb-tools">'+sbTools()+'</div></div>'+sbHid()+
    '<div id="sb_ver" aria-live="polite" style="min-height:'+(SB.vh||0)+'px">'+sbVerdict(date)+'</div></div>');
  const isNew=!p.cal&&!p.id, rep=+p.rep||1, tp=isNew?sbTpls():[];
  if(tp.length)out.push(sbTplStrip(tp,date));
  out.push('<div class="sb-steps">'+sbList(SB.steps,'')+'<div class="sb-add"><button type="button" onclick="sbAddStep()">'+icon('plus',20)+esc(t('build.addStep'))+'</button><button type="button" onclick="sbAddRest()">'+icon('pause',20)+esc(t('build.rest'))+'</button><button type="button" onclick="sbAddRep()">'+icon('repeat',20)+esc(t('build.addRep'))+'</button></div></div>');
  const more=[]; if(!(sbThr(m)>0))more.push(sbNoThr(m)); if(later)more.push(sbCk(SB.later,'build.later','build.laterSub',{n:later},'SB.later=!SB.later;sbSet()'));
  if(more.length)out.push(uiList(more));
  return uiScreen({title:sbTitle(p,date),compact:true,right:sbDots(),body:uiPinBar({title:sbTitle(p,date),name:'#sb_n',sub:'#sb_top .sb-sum span',right:sbDots()})+sportIn(SB.sport,'<div class="sb">'+uiBlocks(out)+'<div id="sb_end" style="height:'+(SB.eh||0)+'px"></div></div>'),
    bar:p.pick?uiBtn(t('build.use'),'sbStart()','primary grow cd-go',sportAttr(SB.sport)+' id="sb_use"'):isNew?(sbCanGo(p)?uiBtn(t('cal.startNow'),'sbStart()','grow',' id="sb_go"'):'')+uiBtn(rep>1&&!sbNoDay(p)?t('build.saveN',{n:rep,date:calDate(date,1)}):t('build.toCal'),'sbSave()','primary grow'):uiBtn(t('build.save'),'sbSave()','primary k-idle grow',' data-save')});
}
/* A template is one tap and stands above the steps of a new workout; the one the steps still are is marked. */
const sbTpls=()=>Object.keys(STW_TPL).filter(k=>STW_TPL[k].sports.indexOf(SB.sport)>=0).map(k=>[k,calTplName(k,SB.sport)]);
const sbTplStrip=(tp,date)=>'<div class="sb-zs sb-ts" id="sb_ts" role="group" aria-label="'+esc(t('build.tplT'))+'">'+tp.map(x=>'<button type="button" aria-pressed="'+sbIsTpl(x)+'" onclick="sbTpl(\''+x[0]+'\')">'+calGraph({src:'stw',sport:SB.sport,date:date,steps:calTplOnce(x[0],SB.sport).steps},22)+'<b>'+esc(x[1])+'</b></button>').join('')+'</div>';
const sbTplSteps=k=>stwAim(stwFromTpl(k,SB.sport).steps,sbAim(),sbTgt), sbIsTpl=x=>sbSig({steps:sbTplSteps(x[0]),name:''})===sbSig({steps:SB.steps,name:''});
const sbNoThr=m=>uiRow({pic:uiPic(m==='hr'?'heart':SCOPE_ICON[SB.sport]),raw:true,cls:'zn-row',label:esc(t('build.noThr')),sub:esc(t(m==='hr'?'build.noThrH':m==='power'?'build.noThrW':'build.noThrP')),chev:true,onclick:"go('thrEdit',{kind:'"+m+"',sc:'"+SB.sport+"'})"});
/* The rest of the builder behind the dots: its numbers, the day, a template, the measure of all the steps, where it is kept. */
function sbMore(){
  const p=sbP(), date=sbDate(), w={sport:SB.sport,steps:SB.steps}, T=stwTotals(w,date), n=v=>fmtNum(Math.round(v)), c=(v,k)=>'<div><b>'+esc(v)+'</b><small>'+esc(t(k))+'</small></div>', thr=SB.sport==='bike'?thrAt('power','bike',date):null;
  const flat=stwFlat(SB.steps), pw=stwRide(SB.steps,date), over=flat.reduce((a,s)=>{const g=stwRel(s.tgt,date), sec=g?stwSec(s,SB.sport,date):0;return a+(sec?stwPieces(Object.assign({},s,{tgt:g}),sec).reduce((b,q)=>b+(q.f>1?q.sec:0),0):0)},0), x=p.cal?calGet(p.cal):null, mine=sbMineOf(x), ms=STW_METRICS[SB.sport], tpl=calTplKeys(SB.sport).length;
  sheet('<h3>'+esc(SB.name||sbOwn())+'</h3>'+sportIn(SB.sport,uiStack(
    '<div class="card fm-card"><div class="cal-four">'+c(T.unknown?T.sec?t('build.fromV',{v:calHM(T.sec/60)}):'—':calHM(T.sec/60),'build.time')+c(T.load==null||T.open||T.unknown?'—':n(T.load),'build.load')+(thr&&pw.length?c(T.unknown?'—':n(stwWeighted(pw)*thr),'build.np'):'')+c(T.unknown?'—':calHM(over/60),'build.over')+'</div></div>',
    uiList([!p.cal&&!p.id?uiRow({raw:true,pic:uiPic('calendar'),label:esc(t('cal.day')),value:sbNoDay(p)?t('build.noDay'):calDate(date,1),chev:true,onclick:'calDays(null)'}):'',
      tpl?uiRow({raw:true,pic:uiPic('note'),label:esc(t('build.addTpl')),chev:true,onclick:'sbTplSheet()'}):'',
      p.id?'':sbCk(sbKeep(mine),mine?'build.keepIn':'build.keep',mine?'build.keepInSub':ownRoom('workouts')?'build.keepSub':'build.keepFull',{n:ownHeld('workouts')},'sbKeepSet()')].filter(Boolean)),
    ms.length>1?'<div class="k-group"><div class="k-sec">'+esc(t('build.aim'))+'</div>'+uiSeg({id:'sbaim',label:t('build.aim'),cur:sbAim(),act:'sbAimSet({v});sbMore()',items:ms.map(k=>[k,t(SB_AIM[k])])})+'</div>':'',
    '<p class="sm muted">'+esc(t('build.holdHint'))+'</p>',
    p.id?uiBtn(t('build.mineDel'),'sbMineDel()','ghost danger'):'',
    uiBtn(t('build.ready'),'closeSheet()','primary'))));
}
const sbCk=(on,l,sub,v,go)=>uiRow({raw:true,cls:'zn-row',label:esc(t(l,v)),sub:esc(t(sub,v)),attr:'role="checkbox" aria-checked="'+!!on+'"',end:'<span class="sb-ck'+(on?' on':'')+'">'+(on?icon('check',16):'')+'</span>',onclick:go});
/* Kept in My workouts: one that is there already always, a new one while there is room (domain/own-room.js). The calendar
   takes the workout either way. */
const sbKeep=mine=>SB.keep&&(!!mine||ownRoom('workouts'));
function sbKeepSet(){
  const p=sbP(), mine=sbMineOf(p.cal?calGet(p.cal):null), on=sbKeep(mine);
  if(!on&&!mine&&!ownRoom('workouts')){uiFormKeep();proDoor('workouts');return}
  sbSet(null,!on);sbMore();
}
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
  const from=sbAim(), was=SB.steps, mem=SB.mem||{}, next={}, same=(a,b)=>a.m===b.m&&a.lo===b.lo&&a.hi===b.hi&&a.ramp===b.ramp&&a.of===b.of; if(m===from)return;
  if(!stwFlat(was).some(x=>x.tgt)){SB.aim=m;render();return}
  const go=l=>l.map(function(x){
    if(x.k==='rep')return Object.assign({},x,{steps:go(x.steps)}); if(!x.tgt||x.tgt.m===m)return x;
    const o=mem[x.id], g=o&&o.from.m===m&&same(o.now,x.tgt)?o.from:stwAs(x.tgt,m,sbTgt); next[x.id]={from:x.tgt,now:g};
    return Object.assign({},x,{tgt:g});
  });
  if(sbSet(go(was))){SB.mem=next;sbUndo(was,'build.aimed')}
}
function sbMoved(rep,from,to){const r=rep?sbId(rep):'';sbSet(stwMove(SB.steps,r,from,to))}
/* An id as it stands in the workout, from the safe one in the markup. */
function sbId(sid){let r='';(function walk(l){l.forEach(x=>{if(safeId(x.id)===sid)r=x.id;if(x.k==='rep')walk(x.steps)})})(SB.steps);return r}
/* − and + write the number into its box; nothing is drawn again, so what is under the finger and an open pad stay. */
function sbRep(sid,by){
  const id=sbId(sid), next=stwChange(SB.steps,id,x=>[Object.assign({},x,{n:clamp(x.n+by,1,STW_MAX.rounds)})]), el=$('#sbn_'+sid);
  if(!sbType(next)){sbNo(next);return}
  if(el){el.value=String(stwFind(SB.steps,id).n);sbBad(el,0)} uiFormKeep();sbSay();
}
function sbRepIn(sid,el){const n=/^\d+$/.test(el.value)?+el.value:0;sbFrom(el);sbBad(el,!(n>=1&&n<=STW_MAX.rounds&&sbType(stwChange(SB.steps,sbId(sid),x=>[Object.assign({},x,{n:n})]))))}
/* New ones go in before the cool-down, where they are ridden. */
function sbPut(node){const l=SB.steps, at=l.length&&l[l.length-1].k==='cool'?l.length-1:l.length;return sbSet(l.slice(0,at).concat(node,l.slice(at)))}
function sbAddStep(){const s=stwIds([Object.assign(stwS('work',5),{tgt:sbTgt(sbAim(),2)})])[0];if(sbPut(s)){sbStep(safeId(s.id));sbInSight(safeId(s.id))}}
/* A rest goes after the step that is open, else after the last one before the cool-down; in a repeat, at its end. */
const sbRestNew=()=>stwIds([Object.assign(stwS('rest',2),{tgt:sbTgt(sbAim(),1)})])[0];
function sbAddRest(){const s=sbRestNew(), c=sbCur();if(c?sbSet(stwChange(SB.steps,c.id,x=>[x,s])):sbPut(s)){sbStep(safeId(s.id));sbInSight(safeId(s.id))}}
function sbRestIn(sid){const s=sbRestNew();if(sbSet(stwChange(SB.steps,sbId(sid),x=>[Object.assign({},x,{steps:x.steps.concat(s)})])))sbStep(safeId(s.id))}
function sbAddRep(){const m=sbAim();sbPut(stwIds([stwR(4,[Object.assign(stwS('work',3),{tgt:sbTgt(m,4)}),Object.assign(stwS('rest',2),{tgt:sbTgt(m,1)})])])[0])}

/* ---------- one step: it opens under its own row ---------- */
/* How far one tap moves a length: finer where it is short. */
const sbHop=(s,by)=>{const v=s.dur.v+(by<0?-1:0);return s.dur.t==='dist'?(SB.sport==='swim'?(v<400?25:100):v<2000?100:500):v<120?15:v<1800?60:300};
const SB_LIM={time:[10,21600],dist:[25,200000]};
/* One tap on the pad's − and + in a target. */
const SB_TAP={power:5,hr:1,pace:5,css:1};
/* Where the pad's − and + begin in an empty cadence box; nothing is filled in by itself. */
const SB_CAD0={bike:90,run:170,swim:60};
/* Where a step stands: "1.0" — the first inside the second. It outlives a reload, which an id made on opening does not. */
function sbPath(id){let r=null;(function walk(l,p){l.forEach((x,i)=>{if(x.id===id)r=p.concat(i);if(x.k==='rep')walk(x.steps,p.concat(i))})})(SB.steps,[]);return r?r.join('.'):''}
const sbAt=path=>String(path||'').split('.').reduce((x,i)=>x&&x.steps?x.steps[+i]:null,{steps:SB.steps});
/* Under the typed numbers: what is wrong with them, else which zone they are. On the strip of zones the chosen one says it. */
function sbUnderNo(s){
  const say=sbStepSay(s), z=sbZone(s); if(say||!z||sbMode(s)==='zone')return say;
  return sbZc(z)+'<span>'+z+' · '+esc(t(SB_ZN[z-1]))+'</span>';
}
/* The step that is unfolded; a repeat never is, its count stands on it. */
function sbCur(){const o=SB&&sbP().open, x=o?sbAt(o):null;return x&&x.k!=='rep'&&x.dur?x:null}
/* One is open at a time. The row that was tapped stays where it is, whatever closes above it. */
function sbStep(sid){
  if(SB.typing){const el=document.getElementById(SB.typing.id);if(el)sbLeave(el);SB.typing=null}   // a number half typed is left first, as by a tap elsewhere
  const id=sbId(sid), c=sbCur(), row=()=>document.querySelector('.sb-st[data-sid="'+sid+'"]'), y=()=>row()?row().getBoundingClientRect().top:null, was=y(); if(!id)return;
  sbP().open=c&&c.id===id?'':sbPath(id);SB.edge=null;SB.zx=null;SB.more=0;render();
  const now=y();if(was!=null&&now!=null&&Math.abs(now-was)>=1)window.scrollBy(0,now-was);
}
function sbMoreOn(){SB.more=!SB.more;sbSet()}
/* The strips of zones and templates: the chosen one in sight when they come, then where the finger left them. */
function sbSettle(){
  if(!SB)return;
  const n=$('#sb_n'); if(n)sbNameFit(n);
  [['#sb_zs','zx'],['#sb_ts','tx']].forEach(function(q){
    const z=$(q[0]), k=q[1]; if(!z)return;
    if(SB[k]==null){const on=z.querySelector('[aria-checked="true"],[aria-pressed="true"]');SB[k]=on?Math.max(0,on.offsetLeft-z.offsetLeft-(z.clientWidth-on.offsetWidth)/2):0}
    z.scrollLeft=SB[k];z.onscroll=function(){if(SB)SB[k]=z.scrollLeft};
  });
}
/* The leaves in the order they stand, a repeat counted once. */
const sbLeaves=()=>{const r=[];stwEach(SB.steps,1,s=>r.push(s));return r};
const sbMult=id=>{let r=1;stwEach(SB.steps,1,(s,n)=>{if(s.id===id)r=n});return r};
/* How it is aimed: the person's choice on this screen, else a zone while the target is exactly one, else its measure. */
function sbMode(s){
  const m=SB.mode[s.id]; if(m)return m;
  if(s.tgt&&(s.tgt.of||s.tgt.ramp&&sbThr(s.tgt.m)>0))return s.tgt.m;
  if(!s.tgt||!(sbThr(s.tgt.m)>0))return'zone';
  const z=sbZone(s), g=sbTgt(s.tgt.m,z);return g.lo===s.tgt.lo&&g.hi===s.tgt.hi?'zone':s.tgt.m;
}
/* The words under the numbers: too much for this step, or a recovery no easier than its work. Their place is kept. */
function sbStepSay(s){
  const date=sbDate(), v=verStep(s,SB.sport,date,sbMult(s.id)), r=v?null:verRest(SB.steps), say=v?[sbWhat(v)+'.',sbBest(v)]:r&&r.id===s.id?[t('build.restHard')+'.',t('build.restSub',{a:sbSaid(r.work),b:sbSaid(r.rest)})]:null;
  return say?icon('warn',20)+'<span><b>'+esc(say[0])+'</b> '+esc(say[1])+'</span>':'';
}
/* A box with a number: the field is as wide as what is in it, so the number and its unit stand in the middle together. */
const sbWide=v=>[].reduce.call(String(v)||'—',(a,c)=>a+(/[:.,]/.test(c)?.45:1),.2).toFixed(2)+'ch';
function sbBox(o){
  return'<label class="sb-f">'+uiPadField({id:o.id,value:o.v,label:o.label,max:8,pad:o.pad,oninput:o.fn+';sbFit(this)',attrs:' data-nodraft data-sbleave data-padgroup="sb" data-bump="sbBump" data-t="'+esc(o.v)+'" placeholder="—" style="width:'+sbWide(o.v)+'"'})+(o.unit?'<small id="'+o.id+'u">'+esc(o.unit)+'</small>':'')+'</label>';
}
function sbFit(el){el.style.width=sbWide(el.value)}
const sbDurText=s=>s.dur.t==='lap'?'':s.dur.t==='time'?stwMS(s.dur.v):SB.sport==='swim'?String(s.dur.v):fmtNum(s.dur.v/1000,{maximumFractionDigits:3});
const sbDurUnit=s=>t(s.dur.t==='time'?(s.dur.v>=3600?'build.uH':'build.uMin'):SB.sport==='swim'?'build.uM':'build.uKm');
/* The two numbers of a target as they stand in the boxes: the faster pace first, the lower watts or pulse first. An edge the
   zone does not have is an empty box. */
function sbEdges(s,m){
  const g=s.tgt&&s.tgt.m===m?s.tgt:null, a=g?stwAbs(g,SB.sport,sbDate()):null; if(!a)return['',''];
  const lo=stwOpenLo(g)?'':sbNum(m,a.lo), hi=stwOpenHi(g)?'':sbNum(m,a.hi);
  return g.ramp?(g.ramp==='up'?[lo,hi]:[hi,lo]):sbPace(m)?[hi,lo]:[lo,hi];
}
function sbEdit(s){
  const q="'"+safeId(s.id)+"'", w=stwWhere(SB.steps,s.id), z=sbZone(s), mode=sbMode(s), ms=STW_METRICS[SB.sport], zm=s.tgt?s.tgt.m:sbAim(), can=sbLeaves().length>1, up=s.tgt&&s.tgt.ramp||'', lap=s.dur.t==='lap', cu=SB_CAD[SB.sport]?t(SB_CAD[SB.sport],{v:''}).trim():'', cad=cu&&(s.cad||(SB.cad||{})[s.id]);
  const seg=(id,l,cur,act,items)=>uiSeg({id:id,label:t(l),cur:cur,act:act,items:items}), pace=SB.sport==='run'||SB.sport==='swim', how=pace?'build.howFast':'build.hard';
  const tile=k=>'<button type="button" role="radio" aria-checked="'+(z===k&&!up&&(!k||sbExact(s.tgt)))+'" onclick="sbHard('+q+','+k+')">'+sbZc(k)+'<b>'+(k?k+' · '+esc(t(SB_ZN[k-1])):esc(t('build.free')))+'</b>'+(k?'<small>'+esc(sbThr(zm)>0?sbSaid(sbTgt(zm,k)):t(SB_TALK[k]))+'</small>':'')+'</button>';
  const ed=mode==='zone'?null:sbEdges(s,mode), unit=mode==='zone'?'':sbUnit(mode,'').trim(), side=k=>t(up?k?'build.rampTo':'build.rampFrom':k?'build.to':'build.from')+', '+unit;
  const box=k=>sbBox({id:'sb_'+'ab'[k],v:ed[k],label:side(k),fn:'sbAimIn('+q+',this)',pad:sbPace(mode)?'clock':'set',unit:k?unit:''});
  const out=[
    '<div class="sb-g">'+seg('sbby','build.length',s.dur.t,'sbBy('+q+',{v})',[['time',t('build.byTime')],['dist',t('build.byDist')],['lap',t('build.byLap')]])+
      (lap?'<p class="sb-lap">'+esc(t('build.lapSub'))+'</p>':'<div class="sb-fl"><button type="button" class="sb-pm" data-padkeep aria-label="'+esc(t('build.shorter'))+'" onclick="sbLong('+q+',-1)">'+icon('minus',20)+'</button>'+sbBox({id:'sb_d',v:sbDurText(s),label:t(s.dur.t==='time'?'build.byTime':'build.byDist')+', '+sbDurUnit(s),fn:'sbDurIn('+q+')',pad:s.dur.t==='time'?'clock':'set',unit:sbDurUnit(s)})+
      '<button type="button" class="sb-pm" data-padkeep aria-label="'+esc(t('build.longer'))+'" onclick="sbLong('+q+',1)">'+icon('plus',20)+'</button></div>')+'</div>',
    '<div class="sb-g">'+seg('sbhow',how,mode,'sbMeasure('+q+',{v})',[['zone',t('build.zone')]].concat(ms.map(k=>[k,t(SB_HOW[k])])))+
      (mode==='zone'?'<div class="sb-zs" id="sb_zs" role="radiogroup" aria-label="'+esc(t(how))+'">'+(sbThr(zm)>0?[1,2,3,4,5,0]:[0,1,2,3,4,5]).map(tile).join('')+'</div>'
        :'<div class="sb-fl" data-padrow>'+box(0)+'<span class="sb-d" aria-hidden="true">'+(up?'→':'–')+'</span>'+box(1)+'</div>'+(sbThr(mode)>0?'':uiList([sbNoThr(mode)]))+
      /* Room for the word about a typed number is kept, so that nothing jumps when it comes; a zone is judged above the steps. */
      '<p class="sb-ds" id="sb_stv" aria-live="polite">'+sbUnderNo(s)+'</p>')+'</div>',
    cad?'<div class="sb-g" id="sb_cad"><span class="sb-cap">'+esc(t('build.cad'))+'</span><div class="sb-fl" data-padrow>'+[0,1].map(k=>sbBox({id:'sb_'+'ce'[k],v:s.cad?String(k?s.cad.hi:s.cad.lo):'',label:t('build.cad')+', '+t(k?'build.to':'build.from')+', '+cu,fn:'sbCadIn('+q+',this)',pad:'set',unit:k?cu:''})).join('<span class="sb-d" aria-hidden="true">–</span>')+
      '<button type="button" class="sb-pm" aria-label="'+esc(t('build.cadOff'))+'" onclick="sbCadOff('+q+')">'+icon('trash',20)+'</button></div></div>':'',
    /* what an ordinary step does not need: one tap away */
    '<button type="button" class="sb-more" aria-expanded="'+!!SB.more+'" onclick="sbMoreOn()">'+esc(t('build.moreT'))+'<i class="sb-ch" aria-hidden="true">'+icon('down',18)+'</i></button>',
    SB.more?'<div class="sb-g">'+'<div class="sb-kd" role="tablist" aria-label="'+esc(t('build.kind'))+'">'+STW_KINDS.map(k=>'<button type="button" role="tab" aria-selected="'+(k===s.k)+'" onclick="sbKind('+q+',\''+k+'\')">'+esc(t(SB_K[k]))+'</button>').join('')+'</div>'+
      uiList([!lap&&(sbThr(zm)>0||s.tgt&&s.tgt.of)?sbCk(!!up,'build.ramp','build.rampSub',{},'sbRamp('+q+')'):'',cu&&!cad?uiRow({raw:true,cls:'zn-row',label:esc(t('build.cad')),sub:esc(t('build.cadSub',{v:cu})),end:'<span class="sb-pl">'+icon('plus',20)+'</span>',onclick:'sbCadOn('+q+')'}):'',
        w.at>0?uiRow({raw:true,pic:uiPic('up'),label:esc(t('build.up')),onclick:'sbHopTo('+q+',-1)'}):'',w.at<w.list.length-1?uiRow({raw:true,pic:uiPic('down'),label:esc(t('build.down')),onclick:'sbHopTo('+q+',1)'}):'',
        uiRow({raw:true,pic:uiPic('plus'),label:esc(t('build.after')),onclick:'sbAfter('+q+')'}),uiRow({raw:true,pic:uiPic('copy'),label:esc(t('build.copy')),onclick:'sbCopy('+q+')'}),can?uiRow({raw:true,pic:uiPic('trash'),label:esc(t('build.del')),onclick:'sbDel('+q+')'}):''].filter(Boolean))+'</div>':''];
  return'<div class="sb-ed" data-nosort>'+out.join('')+'</div>';
}
/* A target that is one zone to the per cent, by the zone's own edges or by the highest pulse. */
const sbExact=g=>{if(!g||g.ramp||g.of)return false;const z=zoneOf(STW_ZKIND[g.m],stwF(g))||1, x=sbTgt(g.m,z);return stwZoneOf(g)>0||x.lo===g.lo&&x.hi===g.hi};
const SB_HOW={power:'build.mPower',pace:'build.mPace',css:'build.mPace',hr:'build.mHr'};
/* A change by a tap, drawn at once; VoiceOver stays on the control it was on. */
function sbPatch(sid,f){
  const id=sbId(sid), a=document.activeElement, on=a&&a.closest('.sb')&&a.tagName==='BUTTON'?(a.getAttribute('aria-label')||a.textContent):'';
  if(!sbSet(stwChange(SB.steps,id,x=>[f(Object.assign({},x))])))return;
  const b=on&&[].find.call(document.querySelectorAll('.sb button'),e=>(e.getAttribute('aria-label')||e.textContent)===on);if(b)b.focus({preventScroll:true});
}
function sbKind(sid,k){sbPatch(sid,x=>Object.assign(x,{k:k}))}
function sbHard(sid,z){const s=stwFind(SB.steps,sbId(sid)), m=s.tgt?s.tgt.m:sbAim();SB.mode[s.id]='zone';sbPatch(sid,x=>Object.assign(x,{tgt:z?sbTgt(m,z):null}))}
/* The measure of this step: the same zone of it, and back again the exact numbers that were typed. */
function sbMeasure(sid,m){
  const id=sbId(sid), s=stwFind(SB.steps,id), g=s.tgt; SB.mode[id]=m;
  if(m==='zone'||!g||g.m===m||!(sbThr(m)>0)){render();return}
  const mem=SB.mem||(SB.mem={}), o=mem[id], same=(a,b)=>a.m===b.m&&a.lo===b.lo&&a.hi===b.hi&&a.ramp===b.ramp&&a.of===b.of, to=o&&o.from.m===m&&same(o.now,g)?o.from:stwAs(g,m,sbTgt);
  if(to.m!==m){render();return}                                       // its zone is not known, so there is nothing to turn it into
  mem[id]={from:g,now:to};sbPatch(sid,x=>Object.assign(x,{tgt:to}));
}
const sbHopped=(x,by)=>{const L=SB_LIM[x.dur.t],h=sbHop(x,by),v=x.dur.v;return clamp(by>0?(Math.floor(v/h)+1)*h:(Math.ceil(v/h)-1)*h,Math.min(v,L[0]),Math.max(v,L[1]))};
function sbLong(sid,by){
  const id=sbId(sid), next=stwChange(SB.steps,id,x=>[Object.assign({},x,{dur:{t:x.dur.t,v:sbHopped(x,by)}})]);
  if(!sbType(next)){sbNo(next);return}
  uiFormKeep();sbSay();sbLeave($('#sb_d'));
}
/* The other way of measuring starts from a round length of its own; the length a step had by a way comes back with it. A ramp
   needs a length, so with none it is a range. */
function sbBy(sid,k){
  sbPatch(sid,function(x){
    if(x.dur.t===k)return x;
    const mem=SB.len||(SB.len={}), had=mem[x.id]||(mem[x.id]={}), old=x.dur.t==='lap'?had.lap:null; if(x.dur.t!=='lap')had[x.dur.t]=x.dur;if(k==='lap')had.lap={dur:x.dur,tgt:x.tgt};
    x.dur=k==='lap'?{t:'lap',v:0}:had[k]?had[k]:k==='time'?{t:'time',v:300}:{t:'dist',v:SB.sport==='swim'?200:1000};
    if(x.tgt&&x.tgt.ramp&&k==='lap')x.tgt=Object.assign({m:x.tgt.m,lo:x.tgt.lo,hi:x.tgt.hi},x.tgt.of?{of:x.tgt.of}:{});
    else if(old&&old.tgt&&old.tgt.ramp&&x.tgt&&k!=='lap'&&old.tgt.m===x.tgt.m&&old.tgt.lo===x.tgt.lo&&old.tgt.hi===x.tgt.hi&&old.tgt.of===x.tgt.of)x.tgt=old.tgt;
    return x;
  });
}
/* ---------- a ramp ----------
   Switched on it runs between the two numbers the step has, a cool-down downwards; switched off they are a range again. An
   edge a zone does not have gets a number of its own, for a ramp has to start and end somewhere. */
function sbRamp(sid){
  const id=sbId(sid), s=stwFind(SB.steps,id), m=s.tgt?s.tgt.m:sbAim(), g=s.tgt||sbTgt(m,2); SB.mode[id]=m;SB.edge=null;
  sbPatch(sid,function(x){
    const own=g.of?{of:g.of}:{};
    if(g.ramp){x.tgt=Object.assign({m:m,lo:g.lo,hi:g.hi},own);return x}
    const lo=stwOpenLo(g)?Math.min(50,g.hi):g.lo, hi=stwOpenHi(g)?g.lo+10:g.hi;
    x.tgt=Object.assign({m:m,lo:lo,hi:hi,ramp:x.k==='cool'?'down':'up'},own);return x;
  });
  const a=$('#sb_a');if(a&&a.getBoundingClientRect().top<0)a.closest('.k-group').scrollIntoView({block:'start'});
}
/* ---------- cadence ---------- */
function sbCadOn(sid){const id=sbId(sid);(SB.cad||(SB.cad={}))[id]=1;render();const el=$('#sb_c');if(el)el.focus({preventScroll:true})}
function sbCadOff(sid){const id=sbId(sid);if(SB.cad)delete SB.cad[id];SB.edge=null;sbPatch(sid,x=>{x.cad=null;return x})}
/* One number is a cadence; the second box makes it a range. As in a target, one typed past the other takes it along. */
function sbCadIn(sid,el){
  const id=sbId(sid), a=$('#sb_c'), b=$('#sb_e'), read=x=>x.value.trim()===''?null:/^\d+$/.test(x.value)&&+x.value>=STW_CAD.lo&&+x.value<=STW_CAD.hi?+x.value:undefined;
  if(!SB.edge||SB.edge.id!==id||SB.edge.m!=='cad')SB.edge={id:id,m:'cad',hit:{}};
  const E=SB.edge; E.hit[el.id]=1;sbFrom(el);
  let x=read(a), y=read(b); sbBad(a,x===undefined);sbBad(b,y===undefined); if(x===undefined||y===undefined)return;
  if(x==null)x=y; if(y==null)y=x;
  if(x!=null&&x>y&&!(E.hit.sb_c&&E.hit.sb_e)){if(E.hit.sb_c)y=x;else x=y}
  sbType(stwChange(SB.steps,id,n=>[Object.assign({},n,{cad:x==null?null:{lo:Math.min(x,y),hi:Math.max(x,y)}})]));
}
/* ---------- what is typed ---------- */
const sbBad=(el,bad)=>{if(bad)el.setAttribute('aria-invalid','true');else el.removeAttribute('aria-invalid')};
const sbReadDur=(s,v)=>s.dur.t==='time'?stwLong(v):stwMetres(v,SB.sport);
function sbDurIn(sid){
  sbFrom($('#sb_d'));
  const id=sbId(sid), s=stwFind(SB.steps,id), el=$('#sb_d'), v=sbReadDur(s,el.value), ok=v>0&&v<=(s.dur.t==='time'?STW_MAX.sec:SB_LIM.dist[1])&&sbType(stwChange(SB.steps,id,x=>[Object.assign({},x,{dur:{t:s.dur.t,v:v}})]));
  sbBad(el,!ok);const u=$('#sb_du');if(ok&&u)u.textContent=sbDurUnit(stwFind(SB.steps,id));
}
/* What the two boxes start from: percents of the threshold; with none, the numbers themselves, an open side null. */
function sbEdgeOf(g,m){
  if(!g||g.m!==m)return null; if(sbThr(m)>0)return stwRel(g,sbDate()); if(!g.of)return null;
  return{m:m,lo:stwOpenLo(g)?null:g.lo*g.of/100,hi:stwOpenHi(g)?null:g.hi*g.of/100,ramp:g.ramp};
}
/* A typed edge as percent: undefined for what is not a value yet, null for an empty box (no limit on that side). */
function sbReadEdge(m,el,was){
  const v=el.value.trim(); if(v==='')return null;
  if(v===el.getAttribute('data-t')&&was!=null)return was;           // not touched: the percent it had, to the last decimal
  const n=sbPace(m)?stwClock(v):/^\d+$/.test(v)?+v:null, thr=sbThr(m); if(!(n>0))return undefined;
  if(!(thr>0)){const r=sbPace(m)?sbM()/n:n;return r>=STW_RAW[m][0]&&r<=STW_RAW[m][1]?r:undefined}   // no threshold: the number itself
  const p=stwPct(sbPace(m)?sbM()/n:n,thr);return p>=STW_PCT[0]&&p<=stwTop(m)?p:undefined;
}
/* Both numbers typed upside down are turned the right way round; one typed past the other takes it along. */
function sbAimIn(sid,el){
  const id=sbId(sid), s=stwFind(SB.steps,id), m=SB.mode[id]||sbMode(s), pc=sbPace(m), Z1=stwZoneTgt(m,1).lo, Z5=stwZoneTgt(m,5).hi;
  if(!SB.edge||SB.edge.id!==id||SB.edge.m!==m)SB.edge={id:id,m:m,g:sbEdgeOf(s.tgt,m),hit:{}};
  const E=SB.edge, g=E.g, raw=!(sbThr(m)>0), up=g&&g.ramp, a=$('#sb_a'), b=$('#sb_b'); SB.mode[id]=m;E.hit[el.id]=1;sbFrom(el);
  let x=sbReadEdge(m,a,g?((up?up==='down':pc)?g.hi:g.lo):null), y=sbReadEdge(m,b,g?((up?up==='down':pc)?g.lo:g.hi):null);
  if(up){                                                             // a ramp goes from the first to the second, whichever is harder, and has both
    if(x===null)x=undefined; if(y===null)y=undefined; sbBad(a,x===undefined);sbBad(b,y===undefined);
    if(x!==undefined&&y!==undefined)sbType(stwChange(SB.steps,id,n=>[Object.assign({},n,{tgt:raw?(r=>stwOwn(m,r.lo,r.hi,r.ramp))(stwRamp(m,x,y,up)):stwRamp(m,x,y,up)})]));
    return;
  }
  sbBad(a,x===undefined);sbBad(b,y===undefined);
  if(x===undefined||y===undefined||(x==null&&y==null))return;
  if(x!=null&&y!=null&&(pc?x<y:x>y)&&!(E.hit.sb_a&&E.hit.sb_b)){if(E.hit.sb_a)y=x;else x=y}
  if(raw){if(x==null&&!E.hit.sb_a)x=y;if(y==null&&!E.hit.sb_b)y=x}     // one number is that number; a box emptied by hand is no limit
  let lo=pc?y:x, hi=pc?x:y;
  if(raw){const a=lo!=null&&hi!=null;sbType(stwChange(SB.steps,id,n=>[Object.assign({},n,{tgt:stwOwn(m,a?Math.min(lo,hi):lo,a?Math.max(lo,hi):hi)})]));return}
  if(lo==null)lo=Math.min(Z1,hi); if(hi==null)hi=Math.max(Z5,lo);
  sbType(stwChange(SB.steps,id,n=>[Object.assign({},n,{tgt:{m:m,lo:Math.min(lo,hi),hi:Math.max(lo,hi)}})]));
}
/* The steps as they were before this field was typed into: what ends as no number leaves them so. */
function sbFrom(el){if(!SB.typing||SB.typing.id!==el.id)SB.typing={id:el.id,steps:SB.steps}}
/* Where − and + begin in an empty box with no threshold: a plain number to go on from, no advice. */
const SB_FROM={bike:100,run:360,swim:120};
/* The pad's − and +: the next number, or null for the pad's own arithmetic. */
function sbBump(el,by){
  const s=sbCur(); if(!s)return null;
  if(el.id==='sb_d'){const v=sbReadDur(s,el.value)||s.dur.v;return sbDurText({dur:{t:s.dur.t,v:sbHopped({dur:{t:s.dur.t,v:v}},by)}})}
  if(el.id==='sb_c'||el.id==='sb_e')return String(clamp((+el.value||+$(el.id==='sb_c'?'#sb_e':'#sb_c').value||SB_CAD0[SB.sport]-by)+by,STW_CAD.lo,STW_CAD.hi));
  const m=sbMode(s), pc=sbPace(m), other=$(el.id==='sb_a'?'#sb_b':'#sb_a').value, read=v=>pc?stwClock(v):+v||null, v=read(el.value)||read(other)||(sbThr(m)>0?Math.round(pc?sbM()/sbThr(m):sbThr(m)):SB_FROM[SB.sport]-by*SB_TAP[m]), n=Math.max(1,v+by*SB_TAP[m]);
  return pc?stwMS(n):String(n);
}
/* Why a number was not taken, with what is: a box that goes back to its last number without a word looks broken. */
function sbWhy(el){
  const say=s=>toast(s,{kind:'warn'}), of=(a,b)=>say(t('build.range',{a:a,b:b}));
  if(/^sbn_/.test(el.id)){const n=/^\d+$/.test(el.value)?+el.value:0;if(!(n>=1&&n<=STW_MAX.rounds))of(1,STW_MAX.rounds);else sbNo(stwChange(SB.steps,sbId(el.id.slice(4)),x=>[Object.assign({},x,{n:n})]));return}
  const s=sbCur(); if(!s)return;
  if(el.id==='sb_c'||el.id==='sb_e'){of(STW_CAD.lo,t(SB_CAD[SB.sport],{v:STW_CAD.hi}));return}
  if(el.id==='sb_d'){
    const v=sbReadDur(s,el.value), top=s.dur.t==='time'?STW_MAX.sec:SB_LIM.dist[1];
    if(!(v>0))say(t(s.dur.t==='time'?'build.badTime':'build.badDist'));else if(v>top)say(t('build.most',{v:s.dur.t==='time'?sbHM(top):sbDistS(top)}));else sbNo(stwChange(SB.steps,s.id,x=>[Object.assign({},x,{dur:{t:s.dur.t,v:v}})]));
    return;
  }
  const m=sbMode(s), thr=sbThr(m), at=p=>sbNum(m,m==='power'||m==='hr'?(p===STW_PCT[0]?Math.ceil:Math.floor)(thr*p/100):thr*p/100); if(!(thr>0)){const R=STW_RAW[m];if(R)sbPace(m)?of(sbNum(m,R[1]),sbUnit(m,sbNum(m,R[0]))):of(R[0],sbUnit(m,R[1]));return}
  sbPace(m)?of(at(stwTop(m)),sbUnit(m,at(STW_PCT[0]))):of(at(STW_PCT[0]),sbUnit(m,at(stwTop(m))));
}
/* A field that is left says its number the way the app does: 45 becomes 45:00, an upside-down range the right way up, and what
   was no number goes back to the last one that was. */
function sbLeave(el,to){
  if(!SB||!el||!document.contains(el))return;
  const f=SB.typing; SB.typing=null; if(el.getAttribute('aria-invalid')==='true'&&el.value.trim())sbWhy(el);
  if(f&&f.id===el.id&&el.hasAttribute('aria-invalid')&&f.steps!==SB.steps){sbType(f.steps);uiFormKeep()}
  if(SBSAY)sbSay();
  const put=(e,v)=>{if(!e)return;sbBad(e,0);if(e.value!==v){e.value=v;sbFit(e)}e.setAttribute('data-t',v)};
  if(/^sbn_/.test(el.id)){const x=stwFind(SB.steps,sbId(el.id.slice(4)));if(x){el.value=String(x.n);sbBad(el,0)}return}
  const s=sbCur(); if(!s||!$('#sb_d')&&el.id==='sb_d')return;
  if(el.id==='sb_d'){put(el,sbDurText(s));$('#sb_du').textContent=sbDurUnit(s);return}
  if(el.id==='sb_c'||el.id==='sb_e'){put($('#sb_c'),s.cad?String(s.cad.lo):'');put($('#sb_e'),s.cad?String(s.cad.hi):'');if(!(to&&/^sb_[ce]$/.test(to.id)))SB.edge=null;return}
  const m=sbMode(s), ed=sbEdges(s,m);put($('#sb_a'),ed[0]);put($('#sb_b'),ed[1]);
  if(SB.edge)SB.edge=to&&/^sb_[ab]$/.test(to.id)&&s.tgt&&s.tgt.m===m?Object.assign(SB.edge,{g:sbEdgeOf(s.tgt,m)}):null;
}
if(typeof document!=='undefined'&&document.addEventListener)['focusout','padclose'].forEach(k=>document.addEventListener(k,e=>{if(e.target&&e.target.matches&&e.target.matches('[data-sbleave]'))sbLeave(e.target,e.relatedTarget)},true));

function sbHopTo(sid,by){const id=sbId(sid), w=stwWhere(SB.steps,id), rep=stwFind(SB.steps,id).k==='rep';if(sbSet(stwMove(SB.steps,w.rep,w.at,w.at+by))&&rep)sbRepSheet(sid)}
function sbAfter(sid){const s=stwIds([Object.assign(stwS('rest',2),{tgt:sbTgt(sbAim(),1)})])[0];if(sbSet(stwChange(SB.steps,sbId(sid),x=>[x,s]))){sbStep(safeId(s.id));sbInSight(safeId(s.id))}}
/* The same step (or repeat) once more, right after it. */
function sbCopy(sid){
  const id=sbId(sid), x=stwFind(SB.steps,id), c=x&&stwIds([x])[0]; if(!c)return; closeSheet();
  if(!sbSet(stwChange(SB.steps,id,y=>[y,c])))return;
  if(c.k!=='rep'){sbStep(safeId(c.id));sbInSight(safeId(c.id))}
}
/* Undo belongs to the last change: with the next one it goes, so it never takes more back than it says. */
let SBTOAST=null;
function sbUndo(was,msg){toast(t(msg),{kind:'ok',action:{label:t('build.undo'),fn(){SBTOAST=null;if(SB&&NAV[NAV.length-1]===SB.e)sbSet(was)}}});SBTOAST=$('#island')}
function sbToastOff(){if(SBTOAST){SBTOAST.remove();SBTOAST=null}}
function sbDel(sid){
  const was=SB.steps, id=sbId(sid), rep=stwFind(was,id).k==='rep', next=stwChange(was,id,()=>[]);closeSheet();
  if(!sbOk(next)){sbNo(next);return}
  /* what stood after it, or before it at the end, is what the person looks at next */
  const w=stwWhere(was,id), by=w.list[w.at+1]||w.list[w.at-1], leaf=by&&(by.k==='rep'?stwFlat(by.steps)[0]:by);
  sbSet(next);if(leaf)sbInSight(safeId(leaf.id));
  sbUndo(was,rep?sbIsSet(stwFind(was,id))?'build.removedS':'build.removedR':'build.removed');
}
function sbRepSheet(sid){
  const id=sbId(sid), x=stwFind(SB.steps,id), w=stwWhere(SB.steps,id), q="'"+sid+"'"; if(!x)return;
  const set=sbIsSet(x);
  sheet('<h3>'+esc(t(set?'build.sets':'build.repeat')+' '+t('build.times',{n:x.n}))+'</h3>'+uiStack(uiList([!set&&!w.rep?uiRow({raw:true,cls:'zn-row',pic:uiPic('repeat'),label:esc(t('build.mkSets')),sub:esc(t('build.mkSetsSub',{n:SB_SETS})),onclick:'sbMkSets('+q+')'}):'',w.at>0?uiRow({raw:true,pic:uiPic('up'),label:esc(t('build.up')),onclick:'sbHopTo('+q+',-1)'}):'',w.at<w.list.length-1?uiRow({raw:true,pic:uiPic('down'),label:esc(t('build.down')),onclick:'sbHopTo('+q+',1)'}):'',
    uiRow({raw:true,pic:uiPic('copy'),label:esc(t(set?'build.copyS':'build.copyR')),onclick:'sbCopy('+q+')'}),
    uiRow({raw:true,cls:'zn-row',pic:uiPic('undo'),label:esc(t(set?'build.openS':'build.open')),onclick:'sbOpenRep('+q+')'}),SB.steps.length>1?uiRow({raw:true,cls:'zn-row',pic:uiPic('trash'),label:esc(t(set?'build.delSets':'build.delRep')),onclick:'sbDel('+q+')'}):''].filter(Boolean)),uiBtn(t('build.ready'),'closeSheet()','primary')));
}
/* Without the sets their long rest has nothing to stand between, so it goes with them. */
function sbOpenRep(sid){const was=SB.steps, id=sbId(sid), set=sbIsSet(stwFind(was,id));closeSheet();if(sbSet(stwChange(was,id,x=>set?x.steps.filter((y,i,l)=>!(i===l.length-1&&y.k==='rest')):x.steps)))sbUndo(was,set?'build.openedS':'build.opened')}
/* Sets: the repeat a few times over, with a long rest after each. */
const SB_SETS=3;
function sbMkSets(sid){
  const was=SB.steps, m=sbAim();closeSheet();
  if(sbSet(stwChange(was,sbId(sid),x=>[Object.assign(stwR(SB_SETS,[x,Object.assign(stwS('rest',5),{id:uid(),tgt:sbTgt(m,1)})]),{id:uid()})])))sbUndo(was,'build.madeSets');
}
function sbTplSheet(){
  const keys=Object.keys(STW_TPL).filter(k=>STW_TPL[k].sports.indexOf(SB.sport)>=0), date=sbDate();
  sheet('<h3>'+esc(t('build.tplT'))+'</h3>'+uiStack('<p class="sm muted">'+esc(t('build.tplSub'))+'</p>',sportIn(SB.sport,'<div class="cal-tpls">'+keys.map(k=>{const x={src:'stw',sport:SB.sport,date:date,steps:calTplOnce(k,SB.sport).steps};
    return'<button type="button" class="cal-tpl" onclick="sbTpl(\''+k+'\')"><span class="cal-t"><b>'+esc(calTplName(k,SB.sport))+'</b></span>'+calGraph(x,26)+'<small>'+esc(calLine(x))+'</small></button>'}).join('')+'</div>')));
}
function sbTpl(k){const was=SB.steps;closeSheet();if(sbSet(sbTplSteps(k),null,1))sbUndo(was,'build.replaced')}

/* ---------- saving ---------- */
function sbSave(){
  const p=sbP(), name=String(($('#sb_n')||{}).value||'').trim().slice(0,60)||sbOwn(), w={id:p.id||uid(),name:name,sport:SB.sport,tpl:'',steps:SB.steps}, id=sbDraft(p), keep=sbKeep(p.cal?sbMineOf(calGet(p.cal)):null);
  if(stwCheck(w).length){sbNo(SB.steps);return}
  const kept=stwList().find(y=>y.id===p.id); if(kept&&kept.imp)w.imp=kept.imp;   // one from a file stays one from a file
  if(p.id){uiFormDone(id);stwSave(w);navBack();toast(t('build.saved'),{kind:'ok'});return}
  if(p.cal){
    const x=calGet(p.cal), mine=sbMineOf(x); if(!x){uiFormDone(id);navBack();toast(t('cal.gone'),{kind:'warn'});return}
    if(sbOver(x)||SB.from!==sbSig(sbBase(p))){render();return}
    if(mine){w.id=mine.id;if(mine.imp)w.imp=mine.imp}
    const set={steps:JSON.parse(JSON.stringify(w.steps)),name:name,stw:keep||mine?w.id:''}, all=[x].concat(SB.later?sbLater(x):[]);
    uiFormDone(id);if(keep)stwSave(w);calWrite(all.map(y=>Object.assign({},y,JSON.parse(JSON.stringify(set)))));navBack();toast(t('build.saved'),{kind:'ok'});return;
  }
  if(sbNoDay(p)){sbWhen(p);return}
  uiFormDone(id);if(keep)stwSave(w);
  /* from "Plan a workout": its day and its weeks are the ones chosen there, and it is done with. The library (only) stays under the
     calendar, so Back leads to the list the copy was made from. */
  const at={date:sbDate()}, n=+p.rep||1, prev=NAV[NAV.length-2]; if(prev&&prev.screen==='calAdd'&&!(prev.params||{}).only)NAV.splice(NAV.length-2,1);
  calAdded(n>1?calSeries(at,n,w):[calPut(at,w)].filter(Boolean),keep);
}
/* ---------- starting it ----------
   A workout just built is started like one of the library: the start screen carries it whole (put: 'raw|…', calPutOf in
   ui/screen-cal.js) and nothing is written until the clock runs. Opened from a start (pick), it goes back to that start. */
const sbCanGo=p=>!!CARDIO_MODE_GO[SB.sport]&&!smoRun()&&(sbNoDay(p)||p.date===today());
function sbStart(){
  const p=sbP(), name=String(($('#sb_n')||{}).value||'').trim().slice(0,60)||sbOwn(), w={sport:SB.sport,steps:SB.steps};
  if(stwCheck(w).length){sbNo(SB.steps);return}
  if(smoRun()){cardioOpen({});return}
  const o={put:['raw',encodeURIComponent(JSON.stringify({n:name,s:SB.steps,k:sbKeep(null)?1:0,d:sbDraft(p)})),SB.sport,p.pick?1:+p.rep||1].join('|')};
  if(p.pick&&plrTake(o))return;
  cardioOpen(Object.assign({mode:SB.sport},o));
}
/* The clock has started: it is kept if that was ticked, its draft is done with, and the builder is not on the way back. */
function sbStarted(q){
  if(q.keep&&ownRoom('workouts'))stwSave(q.w);
  if(q.draft)uiFormDone(q.draft);
  for(let i=NAV.length-1;i>=0;i--)if(NAV[i].screen==='calEdit')NAV.splice(i,1);
}
/* The day, asked as a ready workout's own card asks it (calWSheet). */
function sbWhen(p){
  const T=today(), rep=+p.rep||1, day=(l,d,id)=>uiRow({raw:true,pic:uiPic('calendar'),label:esc(l),sub:esc(calDate(d,1)),onclick:"closeSheet();sbSaveOn('"+d+"')",attr:'id="'+id+'"'});
  sheet('<h3>'+esc(t('play.when'))+'</h3>'+(rep>1?'<p class="sm muted">'+esc(t('cal.repN',{n:rep}))+'</p>':'')+uiList([day(t('cal.today'),T,'sb_today'),day(t('cal.tomorrow'),addDays(T,1),'sb_tom'),
    uiRow({raw:true,pic:uiPic('calendar'),label:esc(t('cal.moveT')),chev:true,onclick:'calDays({build:1})',attr:'id="sb_pick"'})]));
}
function sbSaveOn(d){sbP().date=d;SB.date=d;sbSave()}
function sbMineDel(){const id=sbP().id;confirmSheet(t('build.mineDel')+'?',t('cal.delB'),t('cal.delOk'),function(){uiFormDone(sbDraft(sbP()));stwOff(id);closeSheet();navBack();toast(t('build.mineGone'),{kind:'ok',action:{label:t('build.undo'),fn(){const w=(ST.stw||[]).find(x=>x.id===id);if(w){stwSave(w);render()}}}})})}
/* The day and the weeks a new one was meant for, out of its draft. */
function sbDay(id){try{const o=JSON.parse(formDraftOf(id).f.sb_w);return calDay(o.date)?{date:o.date,rep:+o.rep||1}:null}catch(e){return null}}
uiFormDef('sb',{get title(){return t('build.title')},open:function(f,id){const k=String(id||'').split(':');go('calEdit',k[1]==='c'?{cal:k.slice(2).join(':')}:k[1]==='w'?{id:k.slice(2).join(':')}:Object.assign({sport:k[2]},(o=>o?{date:o.date,rep:o.rep}:{})(sbDay(id))))}});
