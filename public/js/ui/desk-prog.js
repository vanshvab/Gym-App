/* OVERHUMAN — the program editor on a computer: the whole week in sight, the chosen day as a table, the week's sets beside it
   Ivan, 25 Dec, of the mockup prog-pc-1: «На екрані комп'ютера наче виглядає ок», «Публікуй». From 1024 px the editor
   (route mesoEdit, ui/screen-meso.js) is drawn here:
     the top      back, whether it is saved, Undo; the name, the week and how many reps to spare, the priority
     the days     a card each: its muscles lit, how much is in it; dragged into another order
     below        the chosen day as a table, every number changed in place; beside it the week's sets per muscle and the
                  pace, or the picker of an exercise in the same place
   The program is the phone's: the same record, the same domain functions (plan-edit.js, meso.js), every number from the
   rules the rest of the app reads (training.js volZone, mesoForecast). Every change is saved at once and can be taken
   back (domain/plan-undo.js). What the mouse drags, the row's menu and the keys do too. The phone never gets here. */

const DPE_MQ='(min-width:1024px)', DPE_ATT=6, DPE_LIST=30;
/* What is looked at now. d: the day, w: the week when it is not the one the lifter is in, op: the open row, mu: the open
   muscle, pick: the picker's filter or null, swap: the row being swapped, ren: what is being renamed, fk: who has the keys. */
let DPE={}, DPEDRAG=null, DPEPTR=false, DPEOWE=0, DPESAVED=true, DPENOTE=null;
const dpeOn=()=>typeof deskOn==='function'&&deskOn(DPE_MQ);
const dpeHere=()=>!!document.querySelector('#view .dpe')&&!document.getElementById('scrim');
function dpeS(m){
  if(DPE.id!==m.id){const a=String(viewOf('desk.prog.day','')).split(':');DPE={id:m.id,d:a[0]===m.id?+a[1]||0:0,w:null,op:-1,mu:'',pick:null,swap:-1,q:'',ren:'',fk:''}}
  DPE.d=Math.max(0,Math.min(DPE.d,m.days.length-1));
  DPE.sd=DPE.d;                                          // the day in sight, for the step a change makes (dpeDo)
  if(DPE.op>=m.days[DPE.d].slots.length)DPE.op=-1;
  if(DPE.swap>=m.days[DPE.d].slots.length){DPE.swap=-1;DPE.pick=null}
  return DPE;
}
const dpeW=m=>{const w=DPE.w==null?viewWeek(m):DPE.w;return m.plain?w:clamp(w,1,totalWeeks(m))};
/* A week behind the lifter is history: its sets are read, not written. */
const dpePast=(m,w)=>!m.plain&&w<mesoWeek(m);
const dpeK=k=>' data-k="'+uiAttr(k)+'"';
const dpeN=v=>fmtNum(Math.round(v*10)/10);
const dpeLow=k=>mnIn(k).toLowerCase();
const dpeB=(label,fn,cls,k,extra)=>'<button type="button" class="dsp-b'+(cls?' '+cls:'')+'"'+(k?dpeK(k):'')+' onclick="'+uiAttr(fn)+'"'+(extra||'')+'>'+label+'</button>';
const dpeI=(ic,label,fn,k,extra)=>dpeB(icon(ic,18),fn,'i q',k,' aria-label="'+uiAttr(esc(label))+'" title="'+uiAttr(esc(label))+'"'+(extra||''));

/* ---------- the drawing ---------- */
function dpeView(m){
  const S=dpeS(m), w=dpeW(m); if(typeof queueMicrotask==='function')queueMicrotask(dpeAfter);
  return'<div class="dpe'+(S.pick?' pk':'')+'">'+dpeTop(m,w)+dpeDays(m,w)+'<div class="ed">'+dpeDay(m,w)+'<aside class="sd">'+(S.pick?dpePicker(m,w):dpeVol(m,w)+dpePace(m,w))+'</aside></div></div>';
}
function dpeSaved(){
  if(!DPESAVED)return'<span class="saved bad" role="status">'+icon('warn',15)+esc(t('dprog.notSaved'))+'</span>';
  const off=typeof navigator!=='undefined'&&navigator.onLine===false&&signedIn();
  return'<span class="saved" role="status"'+(off?' title="'+esc(t('dprog.savedNet'))+'"':'')+'>'+icon('check',15)+esc(t(off?'dprog.savedHere':'dprog.saved'))+'</span>';
}
function dpeSpare(m,w){const r=rirLabel(m,w);return/^\d+$/.test(r)?t('dprog.spare',{n:+r}):t('dprog.spareOver',{r:r})}
function dpeName(what,text,max,label,size){
  return DPE.ren===what?'<input class="nme" data-ren="'+what+'"'+dpeK('ren')+' maxlength="'+max+'" value="'+esc(text)+'" aria-label="'+esc(label)+'" autocomplete="off">':
    '<button type="button" class="nmb"'+dpeK('nm'+what)+' title="'+esc(t('dprog.rename'))+'" onclick="dpeRen(\''+what+'\')">'+esc(text)+icon('edit',size)+'</button>';
}
function dpeTop(m,w){
  const from=NAV.length>1?NAV[NAV.length-2].screen:'', dl=isDeload(m,w), any=m.days.some(d=>d.slots.length), v=prioOf(m), now=mesoWeek(m);
  const what=m.plain?t('dprog.noBlock'):dl?t('dprog.deload'):t('dprog.weekOf',{w:w,n:m.weeks});
  return'<div class="top">'+dpeB(icon('back',16)+esc(from==='plans'?t('plans.title'):t('dprog.back')),'navBack()','q back','back')+'<div class="act">'+dpeSaved()+
      dpeB(esc(t('dprog.undo')),'dpeUndo()','q','undo',planCanUndo(m.id)?'':' disabled')+dpeI('more',t('dprog.acts'),'dpeMenu(this)','acts',' aria-haspopup="menu"')+'</div></div>'+
    '<div class="ttl"><div class="tt"><h1>'+dpeName('plan',m.name,60,t('dprog.name'),18)+'</h1><div class="meta"><span>'+esc(t('dprog.meta',{what:what,spare:dpeSpare(m,w)}))+abbrInfo('RIR')+'</span>'+
      (any?'<button type="button"'+dpeK('prio')+' onclick="go(\'planPrio\',{id:\''+m.id+'\'})">'+esc(t('dprog.prioIs',{list:v.length?v.map(dpeLow).join(', '):t('dprog.prioNone')}))+'</button>':'')+
      (m.plain?'<button type="button"'+dpeK('meso')+' onclick="runFromPlan(\''+m.id+'\')">'+esc(t('dprog.startMeso'))+'</button>':'')+'</div></div>'+
    (m.plain?'':'<div class="wks"><span>'+esc(t('dprog.week'))+'</span><div class="rng" role="group" aria-label="'+esc(t('dprog.week'))+'">'+Array.from({length:totalWeeks(m)},function(_,i){const n=i+1, d=n>m.weeks;
      return'<button type="button"'+dpeK('w'+n)+' aria-pressed="'+(n===w)+'"'+(n===now?' class="nowk"':'')+' aria-label="'+esc(d?t('dprog.deload'):t(n===now?'dprog.weekNow':'dprog.weekN',{n:n}))+'" onclick="dpeWeek('+n+')">'+(d?esc(t('dprog.deload')):n)+'</button>'}).join('')+'</div></div>')+'</div>';
}
function dpeFig(d){
  const f=dksFig(dksMus(d.slots.map(s=>s.exId)));
  return'<span class="fg'+(f?'':' no')+'" aria-hidden="true">'+(f||['f','b'].map(s=>'<span>'+bplBody(s,{},undefined,'','small',[40,44,944])+'</span>').join(''))+'</span>';
}
const dpeDaySets=(m,di,w)=>m.days[di].slots.reduce((a,_,si)=>a+plannedSets(m,di,si,w),0);
function dpeDays(m,w){
  return'<div class="days" role="group" aria-label="'+esc(t('dprog.days'))+'" style="--n:'+m.days.length+'">'+m.days.map(function(d,i){
    const n=d.slots.length;
    return'<div class="dc'+(i===DPE.d?' sel':'')+'" role="button" tabindex="0" aria-pressed="'+(i===DPE.d)+'" draggable="true" data-d="'+i+'"'+dpeK('d'+i)+' onclick="dpeGo('+i+')">'+dpeFig(d)+'<b>'+esc(dayBare(d.name))+'</b><small>'+
      esc(n?t('dprog.daySum',{ex:t('dprog.exs',{n:n}),sets:t('dprog.sets',{n:dpeDaySets(m,i,w)})}):t('dprog.empty'))+'</small></div>'}).join('')+
    (m.days.length<PLAN_DAY_MAX?'<button type="button" class="addd"'+dpeK('addday')+' aria-label="'+esc(t('dprog.addDay'))+'" onclick="dpeAddDay()">'+icon('plus',18)+'<span>'+esc(t('dprog.day'))+'</span></button>':'')+'</div>';
}
/* What one set is: 8–10, or 0:45, or 10 min. */
function dpeAmount(s){return!trackHasReps(exTrack(exById(s.exId)))?fmtLen(slotSec(s)):s.repLow===s.repHigh?String(s.repLow):s.repLow+'–'+s.repHigh}
function dpeDay(m,w){
  const di=DPE.d, d=m.days[di], n=d.slots.length, mins=n?dksGymMin(m,{meso:{d:di,w:w}}):0;
  const add=dpeB(icon('plus',16)+esc(t('dprog.addEx')),'dpePick()','p','add');
  const h='<div class="dhd"><h2>'+dpeName('day',dayBare(d.name),40,t('dprog.dayName'),16)+'</h2><div class="act">'+(n?add:'')+dpeI('more',t('dprog.dayActs'),'dpeDayMenu(this)','dacts',' aria-haspopup="menu"')+'</div></div>';
  if(!n)return'<section class="sf dt">'+h+'<div class="emp"><h3>'+esc(t('dprog.emptyT'))+'</h3><p>'+esc(t('dprog.emptyB'))+'</p>'+add+'</div></section>';
  const past=dpePast(m,w);
  return'<section class="sf dt">'+h+(mins?'<p class="meta">'+esc(t('dprog.about',{v:calHM(mins)}))+'</p>':'')+(past?'<p class="meta">'+esc(t('dprog.behind'))+'</p>':'')+
    '<table class="pt"><thead><tr><th></th><th>'+esc(t('dprog.thEx'))+'</th><th class="c">'+esc(t('dprog.thSets'))+'</th><th class="wd">'+esc(t('dprog.thReps'))+'</th><th class="wd">'+esc(t('dprog.thRest'))+'</th><th></th></tr></thead><tbody>'+
    d.slots.map((s,si)=>dpeRow(m,di,s,si,w,past)).join('')+'</tbody></table></section>';
}
function dpeRow(m,di,s,si,w,past){
  const op=DPE.op===si, e=exById(s.exId), name=exTitle(s.exId), tk=exTrack(e), hs=trackHasSets(tk), n=plannedSets(m,di,si,w), at=' data-x="'+si+'" data-ex="'+uiAttr(esc(s.exId))+'"';
  const amt=dpeAmount(s), rest=hs?fmtDur(restFor(s)):'', st=(sign,dir,label,off)=>'<button type="button"'+dpeK(dir+si)+(off?' disabled':'')+' aria-label="'+uiAttr(esc(label))+'" onclick="dpeSets(this,'+(dir==='p'?1:-1)+')">'+sign+'</button>';
  return'<tr class="m'+(op?' op':'')+'"'+at+' draggable="'+!op+'" onclick="dpeOpen(event,this)"><td class="h">'+icon('drag',16)+'</td><td><div class="ex">'+dksPic1(s.exId)+'<span class="nx"><button type="button" class="xn"'+dpeK('x'+si)+' aria-expanded="'+op+'">'+esc(name)+'</button><small>'+
      esc((e&&e.pri||[]).map(dpeLow).concat(s.note?t('dprog.hasNote'):[]).join(', '))+'</small><small class="nr">'+esc([amt,rest].filter(Boolean).join(', '))+'</small></span></div></td>'+
    '<td class="c">'+(hs?'<span class="st">'+st('−','m',t('dprog.fewer',{name:name}),past||n<=0)+'<b>'+n+'</b>'+st('+','p',t('dprog.more',{name:name}),past||n>=SLOT_MAX)+'</span>':'')+'</td><td class="nb wd">'+esc(amt)+'</td><td class="nb wd d">'+esc(rest)+'</td>'+
    '<td class="chv"><span>'+dpeI('more',t('dprog.exActs',{name:name}),'event.stopPropagation();dpeRowMenu(this)','xm'+si,' aria-haspopup="menu"')+'<i aria-hidden="true">'+icon('down',16)+'</i></span></td></tr>'+
    (op?'<tr class="op mx"'+at+'><td colspan="6">'+dpeFields(m,di,s,si,tk)+'</td></tr>':'');
}
function dpeFields(m,di,s,si,tk){
  const inp=(f,v,label,cls,extra)=>'<input'+(cls?' class="'+cls+'"':'')+' data-f="'+f+'"'+dpeK('f'+f+si)+' value="'+uiAttr(esc(v))+'" autocomplete="off"'+(label?' aria-label="'+esc(label)+'"':'')+(extra||'')+'>', num=' inputmode="numeric" maxlength="6"';
  const sec=slotSec(s), last=planLast(m,di,si);
  return'<div class="fl">'+(trackHasReps(tk)?'<div class="f">'+esc(t('dprog.repsFT'))+'<span class="two">'+inp('lo',s.repLow,t('dprog.repsF'),'',num)+'–'+inp('hi',s.repHigh,t('dprog.repsT'),'',num)+'</span></div>':
      '<label class="one">'+esc(t(tk==='time'?'dprog.hold':'dprog.dur'))+inp('sec',tk==='time'?sec:sec%60?fmtDur(sec):sec/60,'','',num)+'</label>')+
    (trackHasSets(tk)?'<label class="one" title="'+esc(t('dprog.restHow'))+'">'+esc(t('dprog.rest'))+inp('rest',fmtDur(restFor(s)),'','',' inputmode="numeric" maxlength="6"')+'</label>':'')+
    '<label class="nt">'+esc(t('dprog.note'))+'<textarea data-f="note" rows="1" maxlength="300"'+dpeK('fnote'+si)+' placeholder="'+esc(t('dprog.notePh'))+'">'+esc(s.note||'')+'</textarea></label></div>'+
    '<div class="ft"><p>'+esc(last?t('train.peLast',{date:fmtD(last.date),v:peSetsText(s.exId,last.sets)}):t('dprog.notDone'))+'</p>'+
    dpeB(esc(t('dprog.how')),'openEx(this.closest("tr").dataset.ex)','q','how'+si)+dpeB(esc(t('dprog.swap')),'dpeSwap(this)','q','sw'+si)+dpeI('trash',t('dprog.remove'),'dpeDrop(this)','del'+si).replace('dsp-b i q','dsp-b i q bad')+'</div>';
}

/* ---------- the week's sets ---------- */
/* Each muscle by the app's own rules (volZone, holdSets, mevFor, the words of vcAdvice). Nothing is counted here. */
function dpeMus(m,w){
  const pv=plannedWeeklyVol(m,w), pi=plannedIndirect(m,w), all=plannedDirect(m,w), R={none:0,low:1,slow:2,above:3,over:4,prod:5};
  return Object.keys(MUS).filter(k=>lm(k)&&(pv[k]||pi[k]||!MUS[k].opt)).map(function(k){
    const n=pv[k]||0, i=pi[k]||0, st=volZone(k,n,i), hs=holdSets(m,k), held=hs!=null&&n>0&&n>=hs&&n<=lm(k).mav, easy=(all[k]||0)-n>=VC_EASY_MIN&&(st==='low'||st==='slow'||st==='prod');
    const mev=mevFor(k), need=st==='none'?mev||FRAC_MIN:st==='low'||st==='slow'?Math.max(0,mev-n):0;
    return{k:k,n:n,i:i,all:all[k]||0,st:st,held:held,easy:easy,need:need,look:!held&&(st!=='prod'||easy)&&(n>0||!MUS[k].opt)};
  }).sort((a,b)=>R[a.st]-R[b.st]||b.need-a.need||b.n-a.n);
}
function dpeMusText(o){
  const v=dpeN(o.n);
  if(o.held)return[t('dprog.held',{v:v}),''];
  if(o.easy)return[t('dprog.tooEasy',{v:v}),'warn'];
  if(o.st==='over')return[t('dprog.over',{v:v}),'warn'];
  if(o.st==='above')return[t('dprog.above',{v:v}),'bad'];
  if(o.st==='prod')return[t('dprog.sets',{n:Math.round(o.n*10)/10}),''];
  if(!o.need)return[t('dprog.little',{v:v}),'warn'];
  return[o.n>0?t('dprog.needMore',{v:v,n:dpeN(o.need)}):t('dprog.needNone',{n:dpeN(o.need)}),'warn'];
}
function dpeMusRow(m,o,quiet){
  const L=lm(o.k), mx=L.mrv*1.1, p=q=>Math.min(100,q/mx*100).toFixed(1), x=dpeMusText(o), op=DPE.mu===o.k, short=!quiet&&o.look&&(o.st==='none'||o.st==='low'||o.st==='slow')&&!o.easy;
  return'<div class="vr'+(op?' op':'')+'"><button type="button" class="vb"'+dpeK('mu'+o.k)+' aria-expanded="'+op+'" onclick="dpeMu(\''+o.k+'\')"><b>'+esc(mnIn(o.k))+'</b><em class="'+(quiet?'':x[1])+'">'+esc(quiet?t('dprog.sets',{n:Math.round(o.n*10)/10}):x[0])+'</em>'+
      '<span class="tk" aria-hidden="true"><i style="left:'+p(L.mev)+'%;right:'+(100-p(L.mav))+'%"></i><u style="width:'+p(o.n)+'%"></u></span></button>'+
      (short?dpeI('plus',t('dprog.pickForM',{name:mnIn(o.k)}),"dpePick('="+o.k+"')",'mp'+o.k):'')+
    (op?'<div class="vd"><p>'+esc(vcAdvice(o.k,Math.round(o.n*10)/10,Math.round(o.i*10)/10,undefined,m,o.all))+'</p><dl>'+['MEV','MAV','MRV'].map(a=>'<div><dt>'+a+abbrInfo(a)+'</dt><dd>'+L[a.toLowerCase()]+'</dd></div>').join('')+'</dl>'+
      dpeB(esc(t('dprog.pickFor')),"dpePick('="+o.k+"')",'lk','mg'+o.k)+dpeB(esc(t('dprog.limits')),"vcLmSheet('"+o.k+"')",'lk','ml'+o.k)+'</div>':'')+'</div>';
}
function dpeVol(m,w){
  const h='<section class="sf vol"><h3>'+esc(t('dprog.volT'))+infoBtn('MEV')+'</h3>';
  if(!m.days.some(d=>d.slots.length))return h+'<p>'+esc(t('dprog.volNone'))+'</p></section>';
  const dl=isDeload(m,w), l=dpeMus(m,w), all=viewOf('desk.prog.all','n')==='y', look=dl?[]:l.filter(o=>o.look), held=dl?[]:l.filter(o=>o.held), ok=l.filter(o=>!o.look&&!o.held&&o.n>0), list=all?l:look.slice(0,DPE_ATT);
  const more=look.length-DPE_ATT, names=x=>x.map(o=>dpeLow(o.k)).join(', ');
  return h+(dl?'<p>'+esc(t('dprog.volDl'))+'</p>':'')+(list.length?'<div class="vl">'+list.map(o=>dpeMusRow(m,o,dl)).join('')+'</div>':'')+
    (all||dl?'':(more>0?'<p>'+esc(t('dprog.moreAtt',{n:more}))+'</p>':'')+(!look.length&&!held.length?'<p><b>'+esc(t('dprog.allOk'))+'</b></p>':ok.length?'<p>'+esc(t('dprog.restOk',{list:names(ok)}))+'</p>':'')+(held.length?'<p>'+esc(t('dprog.heldOk',{list:names(held)}))+'</p>':''))+
    dpeB(esc(t(all?'dprog.less':'dprog.allMus'))+icon('down',15),"dpeView1('desk.prog.all')",'lk','vall',' aria-expanded="'+all+'"')+'</section>';
}
/* The app's forecast (mesoForecast), shown when the phone shows it: not in a deload and not after the end. */
function dpePace(m,w){
  if(isDeload(m,w)||mesoFinished(m))return'';
  const f=mesoForecast(m).slice().sort((a,b)=>a.zone-b.zone); if(!f.length)return'';
  const a=f[0], now=Math.min(mesoWeek(m),m.weeks), open=viewOf('desk.prog.pace','n')==='y';
  const one=a.zone<=now?t('dprog.paceTop',{name:mnIn(a.k)}):!m.plain&&a.zone>m.weeks?t('dprog.paceNone'):t('dprog.paceIn',{name:mnIn(a.k),n:a.zone});
  return'<section class="sf pc"><h3>'+esc(t('dprog.paceT'))+'</h3><p>'+esc(one)+'</p>'+(open?'<p>'+esc(t('dprog.paceHow'))+'</p><div class="fc">'+f.map(r=>'<span>'+esc(mnIn(r.k))+'</span><span>'+esc(t('dprog.paceFrom',{a:r.start,b:r.now}))+'</span><span'+(r.mrv?' class="bad"':r.strikes?' class="warn"':'')+'>'+
      esc(r.mrv?t('dprog.paceMrv',{n:r.mrv}):r.strikes?t('dprog.paceDown'):t('dprog.weekN',{n:r.zone}))+'</span>').join('')+'</div>':'')+
    dpeB(esc(t(open?'dprog.less':'dprog.more2'))+icon('down',15),"dpeView1('desk.prog.pace')",'lk','pace',' aria-expanded="'+open+'"')+'</section>';
}

/* ---------- the picker, in the same place ---------- */
/* The movements for what is typed and the muscle chosen: the app's own search. With nothing typed: what the week lacks first,
   what the person has done more often before the rest, what the day already has last. For a swap, the app's own stand-ins. */
function dpeFound(m,w){
  const day=m.days[DPE.d], has={}, q=DPE.q.trim(); day.slots.forEach(s=>{has[s.exId]=1});
  if(DPE.swap>=0&&DPE.pick==='alike'&&!q){const s=day.slots[DPE.swap], r=swapPlan(s.exId,{taken:Object.keys(has),lo:s.repLow,hi:s.repHigh});return r.exact.concat(r.near).map(x=>exById(x.id)).filter(Boolean)}
  const l=exFilter(DPE.q,DPE.pick==='all'||DPE.pick==='alike'?'':DPE.pick,''); if(q)return l;
  const z={}, use=exUsage(), cat={}; allEx().forEach((e,i)=>{cat[e.id]=i});        // the catalogue names the staple movements first
  dpeMus(m,w).forEach(o=>{z[o.k]=o.look&&(o.st==='none'||o.st==='low'||o.st==='slow')?0:o.st==='prod'||o.held?1:2});
  const rank=e=>has[e.id]?9:bodyBlocked(e.id)?8:z[(e.pri||[])[0]]==null?3:z[e.pri[0]];
  return l.map(e=>[e,rank(e),use[e.id]||0,cat[e.id]]).sort((a,b)=>a[1]-b[1]||b[2]-a[2]||a[3]-b[3]).map(x=>x[0]);
}
function dpeList(m,w){
  const l=dpeFound(m,w), day=m.days[DPE.d], pv=plannedWeeklyVol(m,w), swap=DPE.swap>=0; if(!l.length)return'<p class="no0">'+esc(t('dprog.nothing'))+'</p>';
  return l.slice(0,DPE_LIST).map(function(e){
    const k=(e.pri||[])[0], hb=bodyBlocked(e.id), hn=hb?null:exNearInjury(e.id); let sub=(e.pri||[]).map(dpeLow).join(', ');
    if(day.slots.some(s=>s.exId===e.id))sub=t('dprog.inDay');
    else if(!swap&&k&&exCountsVolume(e)){const s=planNewSlot(m,e.id), n=(isDeload(m,w)?s.dl:s.ws[Math.min(w,m.weeks)-1])*slotWorth(s);if(n>0)sub=t('dprog.grow',{name:mnIn(k),a:dpeN(pv[k]||0),b:dpeN((pv[k]||0)+n)})}
    return'<button type="button" class="pr"'+dpeK('e'+e.id)+' data-e="'+uiAttr(esc(e.id))+'" onclick="dpeTake(this.dataset.e)">'+dksPic1(e.id)+'<span><b>'+esc(exShown(e))+'</b><small>'+esc(sub)+'</small>'+(hb||hn?'<small class="warn">'+esc(t(hb?'avoid.search':'avoid.near',{area:tr(bodyPlace(hb||{area:hn}))}))+'</small>':'')+'</span>'+icon(swap?'repeat':'plus',17)+'</button>'}).join('');
}
function dpePicker(m,w){
  const day=m.days[DPE.d], swap=DPE.swap>=0, one=DPE.pick.charAt(0)==='='?DPE.pick:'';
  const chips=(swap?[['alike',t('dprog.alike')]]:[]).concat(one?[[one,mnIn(one.slice(1))]]:[],[['all',t('dprog.all')]],MUS_GROUPS.map(g=>[g.k,tr(g.n)]));
  return'<section class="sf pk1"><div class="pkh"><h3>'+esc(swap?t('dprog.pickSwap',{name:exTitle(day.slots[DPE.swap].exId)}):t('dprog.pickTo',{name:dayBare(day.name)}))+'</h3>'+dpeB(esc(t('dprog.done')),'dpePickEnd()','q','pdone')+'</div>'+
    '<label class="srch0">'+icon('search',16)+'<input id="dpeq" type="search"'+dpeK('q')+' value="'+uiAttr(esc(DPE.q))+'" placeholder="'+esc(t('dprog.search'))+'" aria-label="'+esc(t('dprog.searchL'))+'" autocomplete="off" oninput="dpeQuery(this)"></label>'+
    '<div class="chips">'+chips.map(c=>'<button type="button"'+dpeK('c'+c[0])+' aria-pressed="'+(DPE.pick===c[0])+'" onclick="dpeChip(\''+c[0]+'\')">'+esc(c[1])+'</button>').join('')+'</div>'+
    '<div class="pl2" id="dpelist">'+dpeList(m,w)+'</div>'+dpeB(esc(t('dprog.full')),'dpeFull()','lk','full')+'</section>';
}

/* ---------- drawing again, in place ---------- */
/* Only what differs is replaced (viewPut, app.js), so a field being typed in and the place in a list stay. */
function dpeDraw(){
  DPEOWE=0; if(!dpeHere()&&!document.querySelector('#view .dpe'))return;
  const l=document.getElementById('dpelist'), y=l?l.scrollTop:0;
  BGNOW=true;try{render()}finally{BGNOW=false}
  const n=document.getElementById('dpelist'); if(n&&n!==l)n.scrollTop=y;
  dpeAfter();
}
/* A field answered on the way to another click: the click is let through first. */
function dpeLater(){DPEOWE++;setTimeout(function(){if(DPEOWE&&!DPEPTR)dpeDraw()},0)}
function dpeAfter(){
  const v=document.querySelector('#view .dpe'); if(!v)return;
  const a=document.activeElement;
  v.querySelectorAll('[data-f]').forEach(function(e){if(e!==a&&e.value!==e.defaultValue)e.value=e.defaultValue;if(e.tagName==='TEXTAREA'){e.style.height='auto';e.style.height=e.scrollHeight+'px'}});
  if(!DPE.fk||a&&a!==document.body||document.getElementById('scrim'))return;
  const e=[].find.call(v.querySelectorAll('[data-k]'),x=>x.dataset.k===DPE.fk); if(!e||e.disabled)return;
  e.focus({preventScroll:true}); if(e.dataset.ren||e.dataset.f&&e.tagName==='INPUT')e.select();
}
/* One change: fn(plan), kept as a step that can be taken back. o: {msg, fk: who takes the keys after it, join}. */
function dpeDo(fn,o){
  const m=peM(); if(!m)return; o=o||{}; const isl=document.getElementById('island'); if(isl&&isl.dpe)isl.remove();
  const S=planSteps(m.id), top=S.u[S.u.length-1], day=DPE.sd, r=planEditStep(m,()=>fn(m),o.join), st=S.u[S.u.length-1];
  if(st&&st!==top)st.see=[day,DPE.d]; if(o.fk!=null)DPE.fk=o.fk;
  if(o.fk!=null&&document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();
  if(o.fk!=null)DPE.fk=o.fk;
  if(o.later)dpeLater();else dpeDraw();
  if(o.msg){toast(o.msg,{kind:'info',sub:o.sub||'',action:{label:t('dprog.undo'),fn:dpeUndo}});const i=document.getElementById('island');if(i)i.dpe=1}
  return r;
}
function dpeBack(back){
  const m=peM(); if(!m)return; dpeFlush();
  /* Taking a step back shows the day it was made on, with that day where it stood. */
  const S=planSteps(m.id), l=back?S.u:S.r, st=l[l.length-1], r=planGoBack(m,back); if(r==='none')return;
  if(r!=='moved'&&st.see){DPE.d=st.see[back?0:1];viewSet('desk.prog.day',DPE.id+':'+DPE.d)}
  DPE.op=-1;DPE.swap=-1;if(DPE.pick==='alike')DPE.pick=null;dpeDraw();
  toast(t(r==='moved'?'dprog.moved':r==='fail'?'dprog.notSaved':back?'dprog.undone':'dprog.redone'),{kind:r==='ok'?'ok':'warn'});
}
const dpeUndo=()=>dpeBack(true), dpeRedo=()=>dpeBack(false);

/* The row a button stands in, checked against the program as it is now: another tab or device may have moved it. */
function dpeAt(el){
  const r=el&&el.closest&&el.closest('[data-x]'), m=peM(); if(!r||!m)return null;
  const di=DPE.d, l=m.days[di]?m.days[di].slots:[], x=r.dataset.ex; let si=+r.dataset.x;
  if(!l[si]||l[si].exId!==x)si=l.findIndex(s=>s.exId===x);
  if(si<0){dpeDraw();return null}
  return{m:m,di:di,si:si,s:l[si],name:tr(exTitle(l[si].exId))};
}
function dpeWeek(n){DPE.w=n;dpeDraw()}
function dpeGo(i){if(i!==DPE.d){DPE.d=i;DPE.op=-1;if(DPE.swap>=0){DPE.swap=-1;DPE.pick=null}viewSet('desk.prog.day',DPE.id+':'+i)}dpeDraw()}
function dpeView1(k){viewSet(k,viewOf(k,'n')==='y'?'n':'y');dpeDraw()}
function dpeMu(k){DPE.mu=DPE.mu===k?'':k;dpeDraw()}
function dpeOpen(e,r){
  if(e&&e.target.closest('button:not(.xn),input,textarea,.k-info'))return;
  const a=dpeAt(r); if(!a)return; DPE.op=DPE.op===a.si?-1:a.si; dpeDraw();
}
function dpeSets(el,by){
  const a=dpeAt(el); if(!a)return; const w=dpeW(a.m), n=plannedSets(a.m,a.di,a.si,w)+by;
  if(dpePast(a.m,w)||n<0||n>SLOT_MAX||!trackHasSets(exTrack(exById(a.s.exId))))return;
  dpeDo(m=>setPlannedFrom(m,a.di,a.si,w,n));
}
function dpeDrop(el){
  const a=dpeAt(el); if(!a)return; const n=a.m.days[a.di].slots.length-1; DPE.op=-1; if(DPE.swap>=0){DPE.swap=-1;DPE.pick=null}
  dpeDo(m=>planDropSlot(m,a.di,a.si),{msg:t('dprog.removed'),sub:a.name,fk:n?'x'+Math.min(a.si,n-1):'add'});
}
function dpeMove(a,to){
  if(to<0||to>=a.m.days[a.di].slots.length||to===a.si)return; DPE.op=-1;
  dpeDo(m=>planMoveSlot(m,a.di,a.si,to),{fk:'x'+to});
}
function dpeToDay(a,d){
  if(!a.m.days[d]||d===a.di)return; DPE.op=-1; if(DPE.swap>=0){DPE.swap=-1;DPE.pick=null}
  const n=a.m.days[a.di].slots.length-1;
  dpeDo(m=>planSlotToDay(m,a.di,a.si,d),{msg:t('dprog.wentTo',{day:dayBare(a.m.days[d].name)}),sub:a.name,fk:n?'x'+Math.min(a.si,n-1):'d'+a.di});
}
function dpeMoveDay(i,to){
  const m=peM(); if(!m||to<0||to>=m.days.length||to===i)return;
  /* the chosen day stays chosen wherever it stands now */
  const o=m.days.map((_,n)=>n); o.splice(to,0,o.splice(i,1)[0]); DPE.d=Math.max(0,o.indexOf(DPE.d));
  dpeDo(x=>planMoveDay(x,i,to),{fk:'d'+to}); viewSet('desk.prog.day',DPE.id+':'+DPE.d);
}
function dpeAddDay(){
  const m=peM(); if(!m||m.days.length>=PLAN_DAY_MAX)return;
  DPE.op=-1; dpeDo(function(x){const at=planAddDay(x,t('dprog.dayN',{n:x.days.length+1}));if(at>=0)DPE.d=at;return at}); dpePick();
}
function dpeRen(what){DPE.ren=what;DPE.fk='ren';if(document.activeElement)document.activeElement.blur();DPE.fk='ren';dpeDraw()}
function dpeRenEnd(el,ok){
  if(!DPE.ren)return; const what=DPE.ren, v=el.value.trim(), was=el.defaultValue; DPE.ren='';
  const go=ok&&v&&v!==was, fn=m=>what==='plan'?planRename(m,v):planRenameDay(m,DPE.d,v);
  if(go)dpeDo(fn,{later:true});else dpeLater();
}

/* ---------- the fields of a row ---------- */
/* 1:45, 1.45, 105 or 2: minutes and seconds as people write them. unit: what a bare number is. */
function dpeSec(v,unit){
  const x=String(v).trim().match(/^(\d{1,3})(?:\s*[:.,]\s*(\d{1,2}))?$/); if(!x)return null;
  return x[2]!=null?+x[1]*60+ +x[2]:unit==='min'?+x[1]*60:unit==='s'||+x[1]>10?+x[1]:+x[1]*60;
}
function dpeField(el){
  if(el.value===el.defaultValue||el.dataset.f==='note')return; const a=dpeAt(el), f=el.dataset.f, v=el.value; if(!a)return;
  const s=a.s, was=el.defaultValue, no=()=>{el.defaultValue=was;el.value=was}, set=fn=>dpeDo(fn,{later:true}); el.defaultValue=v;
  if(f==='lo'||f==='hi'){
    const n=clamp(parseInt(v,10)||0,0,50); if(n<1){no();return}
    /* the two ends never cross: the one that was not typed follows */
    const lo=f==='lo'?n:Math.min(s.repLow,n), hi=f==='hi'?n:Math.max(s.repHigh,n);
    if(lo===s.repLow&&hi===s.repHigh){no();return} set(m=>planSetReps(m,a.di,a.si,lo,hi));
  }else{
    const n=dpeSec(v,f==='sec'?(exTrack(exById(s.exId))==='time'?'s':'min'):''); if(n==null||n===(f==='rest'?restFor(s):slotSec(s))){no();return}
    set(m=>f==='rest'?planSetRest(m,a.di,a.si,n):planSetDur(m,a.di,a.si,n));
  }
}
/* A note is kept as it is typed, all of one visit to the field as one step (exNotePlanTyped, domain/session.js: the
   person's own note follows the movement into the gym). */
function dpeNoteIn(el){
  const a=dpeAt(el); if(!a)return;
  if(!DPENOTE||DPENOTE.el!==el)DPENOTE={el:el,j:'note'+Date.now(),base:exNoteBase(a.s.exId),was:a.s.note||''};
  const N=DPENOTE, v=el.value.slice(0,300); el.style.height='auto';el.style.height=el.scrollHeight+'px';
  planEditStep(a.m,function(){exNotePlanTyped(a.s.exId,N.base,N.was,v);return planSetNote(a.m,a.di,a.si,v)},N.j);
}
/* What is typed and not yet taken: before an undo, and when the page is hidden or closed. */
function dpeFlush(){
  const e=document.activeElement; if(!e||!e.closest||!e.closest('.dpe'))return;
  if(e.dataset.ren&&DPE.ren&&e.value.trim()&&e.value!==e.defaultValue)dpeRenEnd(e,true);else if(e.dataset.f)dpeField(e);
}

/* ---------- the picker's actions ---------- */
function dpePick(k){DPE.pick=k||'all';DPE.q='';DPE.swap=-1;dpeToSearch()}
function dpeSwap(el){const a=dpeAt(el);if(!a)return;DPE.swap=a.si;DPE.pick='alike';DPE.q='';dpeToSearch()}
function dpeToSearch(){if(document.activeElement)document.activeElement.blur();DPE.fk='q';dpeDraw()}
function dpePickEnd(){const s=DPE.swap;DPE.pick=null;DPE.swap=-1;DPE.q='';if(document.activeElement)document.activeElement.blur();DPE.fk=s>=0?'x'+s:'add';dpeDraw()}
function dpeChip(k){DPE.pick=k;dpeDraw();const l=document.getElementById('dpelist');if(l)l.scrollTop=0}
function dpeQuery(el){
  DPE.q=el.value; if(DPE.q&&DPE.pick==='alike')DPE.pick='all'; const m=peM(), l=document.getElementById('dpelist'); if(!m||!l)return;
  l.innerHTML=tr(dpeList(m,dpeW(m)));l.scrollTop=0;
  document.querySelectorAll('.dpe .chips button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.k==='c'+DPE.pick)));
}
function dpeTake(id){
  const m=peM(); if(!m||!exById(id))return; const di=DPE.d, si=DPE.swap;
  if(si>=0){
    DPE.swap=-1;DPE.pick=null;DPE.q='';
    dpeDo(x=>planSwapSlot(x,di,si,id),{msg:t('dprog.swapped'),sub:tr(exTitle(id)),fk:'x'+si});return;
  }
  dpeDo(x=>planAddSlot(x,di,id),{msg:t('dprog.added'),sub:tr(exTitle(id))});
}
function dpeFull(){pickExercise(function(id){dpeTake(id)})}

/* ---------- menus ---------- */
function dpeMenuAt(el,title,items,x,y){const r=el.getBoundingClientRect();dksMenuAt(x==null?r.left:x,y==null?r.bottom+4:y,title,items,el)}
function dpeMenu(el){
  const m=peM(); if(!m)return; const out=[[t('dprog.rename'),'edit',()=>dpeRen('plan')]];
  if(m.days.some(d=>d.slots.length))out.push([t('dprog.prio'),'star',()=>go('planPrio',{id:m.id})]);
  if(m.plain)out.push([t('dprog.startMeso'),'meso',()=>runFromPlan(m.id)]);else if(m.active)out.push([t('plans.wayHow'),'meso',()=>planWaySheet(m.id)]);
  out.push([t('dprog.keys'),'info',dpeKeysSheet],null,[t('dprog.del'),'trash',()=>delMeso(m.id),1]);
  dpeMenuAt(el,m.name,out);
}
function dpeDayMenu(el,i,x,y){
  const m=peM(); if(!m)return; if(i==null)i=DPE.d; const d=m.days[i], n=m.days.length, name=dayBare(d.name), out=[[t('dprog.rename'),'edit',()=>{DPE.d=i;dpeRen('day')}]];
  if(d.slots.length&&n<PLAN_DAY_MAX)out.push([t('dprog.dayCopy'),'copy',()=>{DPE.op=-1;dpeDo(function(m){const at=planCopyDay(m,i,t('train.planCopyName',{name:name}).slice(0,40));if(at>=0)DPE.d=at;return at},{msg:t('train.dayCopied')})}]);
  if(i>0)out.push([t('dprog.earlier'),'back',()=>dpeMoveDay(i,i-1)]);
  if(i<n-1)out.push([t('dprog.later'),'fwd',()=>dpeMoveDay(i,i+1)]);
  if(n>1)out.push(null,[t('dprog.dayDel'),'trash',function(){
    DPE.op=-1;DPE.pick=null;DPE.swap=-1;if(DPE.d>i||DPE.d===n-1)DPE.d--;
    dpeDo(m=>planDropDay(m,i),{msg:t('dprog.dayGone',{name:name}),sub:t('dprog.dayGoneB'),fk:'d'+Math.max(0,DPE.d)})},1]);
  dpeMenuAt(el,n>1?name:t('dprog.lastDay'),out,x,y);
}
function dpeRowMenu(el,x,y){
  const a=dpeAt(el); if(!a)return; const n=a.m.days[a.di].slots.length, out=[];
  if(a.si>0)out.push([t('dprog.up'),'up',()=>dpeMove(a,a.si-1)]);
  if(a.si<n-1)out.push([t('dprog.down'),'down',()=>dpeMove(a,a.si+1)]);
  a.m.days.forEach((d,i)=>{if(i!==a.di)out.push([t('dprog.toDay',{name:dayBare(d.name)}),'fwd',()=>dpeToDay(a,i)])});
  if(out.length)out.push(null);
  out.push([t('dprog.how'),'play',()=>openEx(a.s.exId)],[t('dprog.swap'),'repeat',()=>{DPE.swap=a.si;DPE.pick='alike';DPE.q='';dpeToSearch()}],
    [t('dprog.remove'),'trash',()=>{const r=document.querySelector('.dpe tr.m[data-x="'+a.si+'"]');if(r)dpeDrop(r)},1]);
  dpeMenuAt(el,a.name,out,x,y);
}
function dpeKeysSheet(){
  const mac=/Mac|iP/.test(navigator.platform||''), alt=mac?'\u2325':'Alt', cmd=mac?'\u2318':'Ctrl', row=(k,s)=>'<dt>'+k.map(x=>'<kbd>'+esc(x)+'</kbd>').join(' ')+'</dt><dd>'+esc(s)+'</dd>';
  /* the four arrow keys, as they are printed on the keys */
  const up='\u2191', down='\u2193', left='\u2190', right='\u2192';
  sheet('<h3>'+esc(t('dprog.keys'))+'</h3><dl class="dpe-keys">'+row([up,down],t('dprog.kPick'))+row(['+','−'],t('dprog.kSets'))+row(['Enter'],t('dprog.kOpen'))+row([alt+' '+up,alt+' '+down],t('dprog.kMove'))+row([alt+' '+left,alt+' '+right],t('dprog.kDay'))+
    row(['Delete'],t('dprog.kDel'))+row(['1','…','7'],t('dprog.kDays'))+row(['A'],t('dprog.kAdd'))+row([cmd+' Z'],t('dprog.kUndo'))+row([mac?'\u21e7 \u2318 Z':'Ctrl Y'],t('dprog.kRedo'))+row(['?'],t('dprog.kThis'))+'</dl>');
}

/* ---------- keys ---------- */
function dpeFocus(k){DPE.fk=k;const e=[].find.call(document.querySelectorAll('.dpe [data-k]'),x=>x.dataset.k===k);if(e){e.focus();return true}return false}
function dpeKeys(e){
  if(!dpeHere()||document.querySelector('.dsp-menu')||e.defaultPrevented)return;
  const el=e.target, k=e.key, field=el.closest&&el.closest('input,textarea,select,[contenteditable]'), inn=el.closest&&el.closest('.dpe'), m=peM(); if(!m)return;
  const eat=()=>{e.preventDefault();return true};
  if(field&&inn){
    if(field.dataset.ren){if(k==='Enter'){eat();DPE.fk='nm'+DPE.ren;dpeRenEnd(field,true);field.blur();DPE.fk=DPE.fk||''}else if(k==='Escape'){eat();const w=DPE.ren;dpeRenEnd(field,false);field.blur();DPE.fk='nm'+w}return}
    if(field.id==='dpeq'){if(k==='Escape'){eat();if(DPE.q){field.value='';dpeQuery(field)}else dpePickEnd()}else if(k==='ArrowDown'){const f=document.querySelector('#dpelist .pr');if(f){eat();f.focus()}}else if(k==='Enter'&&DPE.q.trim()){const f=document.querySelector('#dpelist .pr');if(f){eat();f.click()}}return}
    if(field.dataset.f){if(k==='Enter'&&field.tagName==='INPUT'){eat();dpeField(field)}else if(k==='Escape'){eat();if(field.dataset.f!=='note')field.value=field.defaultValue;const r=field.closest('tr');DPE.op=-1;field.blur();DPE.fk='x'+r.dataset.x;dpeDraw()}return}
    return;
  }
  if(field)return;
  if((e.metaKey||e.ctrlKey)&&!e.altKey){
    if(e.code==='KeyZ'){eat();e.shiftKey?dpeRedo():dpeUndo()}else if(e.code==='KeyY'&&!e.metaKey){eat();dpeRedo()}
    return;
  }
  if(el!==document.body&&!inn)return;                     // the sidebar and the bars keep their own keys
  const row=el.closest&&el.closest('tr[data-x]'), card=el.closest&&el.closest('.dc'), pr=el.closest&&el.closest('.pr'), up=k==='ArrowUp'?-1:k==='ArrowDown'?1:0, side=k==='ArrowLeft'?-1:k==='ArrowRight'?1:0;
  if(e.altKey){
    if(row&&up){eat();const a=dpeAt(row);if(a)dpeMove(a,a.si+up)}
    else if(row&&side){eat();const a=dpeAt(row);if(a)dpeToDay(a,a.di+side)}
    else if(card&&(side||up)){eat();dpeMoveDay(+card.dataset.d,+card.dataset.d+(side||up))}
    return;
  }
  if(pr&&up){eat();const n=up>0?pr.nextElementSibling:pr.previousElementSibling;if(n)n.focus();else if(up<0)dpeFocus('q');return}
  if(k==='Escape'){if(DPE.pick){eat();dpePickEnd()}else if(DPE.op>=0){eat();const o=DPE.op;DPE.op=-1;DPE.fk='x'+o;dpeDraw()}return}
  if(card&&side){eat();dpeFocus('d'+(+card.dataset.d+side));return}
  if(card&&(k==='Enter'||k===' ')){eat();card.click();return}
  if(up){const n=m.days[DPE.d].slots.length;if(!n)return;eat();dpeFocus('x'+clamp(row?+row.dataset.x+up:up>0?0:n-1,0,n-1));return}
  if(row&&(k==='+'||k==='=')){eat();dpeSets(row,1);return}
  if(row&&(k==='-'||k==='−')){eat();dpeSets(row,-1);return}
  if(row&&(k==='Delete'||k==='Backspace')){eat();dpeDrop(row);return}
  if(/^[1-7]$/.test(k)){if(m.days[+k-1]){eat();DPE.fk='d'+(+k-1);if(el!==document.body)el.blur();DPE.fk='d'+(+k-1);dpeGo(+k-1)}return}
  if(e.code==='KeyA'&&!e.shiftKey||k==='/'){eat();dpePick();return}
  if(k==='?'){eat();dpeKeysSheet()}
}

/* ---------- mouse ---------- */
function dpeMarks(){document.querySelectorAll('.dpe :is(.over,.bef,.aft,.drg)').forEach(e=>e.classList.remove('over','bef','aft','drg'))}
function dpeDragStart(e){
  const n=e.target.closest&&e.target.closest('.dpe [draggable=true]'); if(!n||!dpeHere())return;
  dpeFlush(); DPEDRAG=n.dataset.d!=null?{d:+n.dataset.d}:{row:n}; e.dataTransfer.setData('text/plain','');e.dataTransfer.effectAllowed='move'; setTimeout(()=>{if(DPEDRAG)n.classList.add('drg')},0);
}
function dpeDragOver(e){
  if(!DPEDRAG)return; const c=e.target.closest&&e.target.closest('.dpe .dc'), r=DPEDRAG.row&&e.target.closest&&e.target.closest('.dpe tr.m');
  document.querySelectorAll('.dpe :is(.over,.bef,.aft)').forEach(x=>x.classList.remove('over','bef','aft'));
  if(c){e.preventDefault();c.classList.add('over')}
  else if(r){e.preventDefault();const b=r.getBoundingClientRect();r.classList.add(e.clientY<b.top+b.height/2?'bef':'aft')}
}
function dpeDrop1(e){
  if(!DPEDRAG)return; const D=DPEDRAG, c=e.target.closest&&e.target.closest('.dpe .dc'), r=D.row&&e.target.closest&&e.target.closest('.dpe tr.m'), aft=r&&r.classList.contains('aft');
  DPEDRAG=null;dpeMarks();e.preventDefault();
  if(D.d!=null){if(c)dpeMoveDay(D.d,+c.dataset.d);return}
  const a=dpeAt(D.row); if(!a)return;
  if(c)dpeToDay(a,+c.dataset.d);else if(r){let to=+r.dataset.x+(aft?1:0);if(to>a.si)to--;dpeMove(a,to)}
}
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('keydown',dpeKeys);
  document.addEventListener('dragstart',dpeDragStart);document.addEventListener('dragover',dpeDragOver);document.addEventListener('drop',dpeDrop1);
  document.addEventListener('dragend',()=>{if(DPEDRAG){DPEDRAG=null}dpeMarks()});
  document.addEventListener('contextmenu',function(e){
    if(!dpeHere()||!e.target.closest||e.target.closest('input,textarea'))return; const r=e.target.closest('.dpe tr[data-x]'), c=e.target.closest('.dpe .dc');
    if(r){e.preventDefault();dpeRowMenu(r,e.clientX,e.clientY)}else if(c){e.preventDefault();dpeDayMenu(c,+c.dataset.d,e.clientX,e.clientY)}});
  document.addEventListener('focusin',function(e){const n=e.target.closest&&e.target.closest('.dpe [data-k]');if(n)DPE.fk=n.dataset.k;else if(e.target!==document.body)DPE.fk='';
    if(n&&n.tagName==='INPUT'&&n.dataset.f)n.select()});
  document.addEventListener('focusout',function(e){const n=e.target;if(!n.closest||!n.closest('.dpe'))return;
    if(n.dataset.ren&&n.isConnected&&DPE.ren)dpeRenEnd(n,true);else if(n.dataset.f==='note'&&DPENOTE&&DPENOTE.el===n){DPENOTE=null;dpeLater()}
    setTimeout(function(){if(n.isConnected&&document.activeElement===document.body)DPE.fk=''},0)});
  document.addEventListener('change',e=>{const n=e.target;if(n.dataset&&n.dataset.f&&n.closest('.dpe'))dpeField(n)});
  document.addEventListener('input',e=>{const n=e.target;if(n.dataset&&n.dataset.f==='note'&&n.closest('.dpe'))dpeNoteIn(n)});
  document.addEventListener('pointerdown',()=>{DPEPTR=true},true);
  ['pointerup','pointercancel','dragend'].forEach(k=>document.addEventListener(k,function(){DPEPTR=false;if(DPEOWE)setTimeout(function(){if(DPEOWE&&!DPEPTR)dpeDraw()},0)},true));
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')dpeFlush()});
  window.addEventListener('pagehide',dpeFlush);
  ['online','offline'].forEach(k=>window.addEventListener(k,()=>{if(document.querySelector('#view .dpe'))renderBg()}));
  if(window.matchMedia){const q=window.matchMedia(DPE_MQ), f=()=>{const n=NAV[NAV.length-1];if(n&&n.screen==='mesoEdit')render()};if(q.addEventListener)q.addEventListener('change',f)}
  saveHook('after',function(ok){if(SAVEHOLD)return;const was=DPESAVED;DPESAVED=ok!==false;if(was!==DPESAVED&&document.querySelector('#view .dpe'))dpeLater()});
}
