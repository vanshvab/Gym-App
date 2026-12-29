/* OVERHUMAN — Sport on a computer: the week as a board, the chosen workout under it, the person's state beside it
   Ivan, 24 Dec, of the mockup sport-pc-2: «Виглядає ок, публікуй». From 1280 px Gym, Bike, Run and Swim are one page:
     the top      the sport, the week or a longer period, a workout to build
     the board    seven days, a card for a workout: its name, one picture, one line; dragged to another day
     below        the chosen workout with one bright button; beside it the muscles and the form; the history under both
     at the end   the program and what is managed, the screen's own cards, moved there by the plan (ui/desktop.js)
   Nothing is worked out here: plans and states come from domain/calendar.js, load from train-load.js, the program from
   meso.js. What the phone draws and this page says in its own way stands hidden (.dsp-gone), so its ids and handlers
   live on. The phone never gets here. */

let DKS_ON=true;                        // false puts the page of before back
const DKS_SPORTS=['gym','bike','run','swim'], DKS_MORE=8;
/* What is looked at now: a place, not a choice; a new day starts afresh. sel: {k: the key of a workout, d: its day}. */
let DKS={}, DKSDRAG=null, DKSTIP=0;
function dksS(){const T=today();if(DKS.on!==T)DKS={on:T,q:'',more:DKS_MORE,sel:null,ex:-1,fm:false,mv:null,at:'',fk:''};return DKS}
const dksScope=()=>{const sc=scopeOf('sport.scope',sportScopes(),'gym');return sc==='gym'&&viewOf('desk.sport.all','n')==='y'?'all':sc};
const dksSp=calModeOf;                  // an added sport (padel, yoga) goes by its own name and sign
const dksDone=i=>!!i.fact;
const dksOf=(l,sc)=>sc==='all'?l:l.filter(i=>dksSp(i)===sc);
const dksMeso=x=>x&&x.src==='meso'?calGymOf(x):null;
const dksName=i=>i.plan?calName(i.plan):calFactName(i.fact);
/* On a card a gym day is its own name: which day of the program it is stands in the heading below. */
function dksShort(i){const m=dksMeso(i.plan);return m?dayBare(m.days[i.plan.meso.d].name):dksName(i)}
const dksBtn=(label,fn,cls,extra)=>'<button type="button" class="dsp-b'+(cls?' '+cls:'')+'" onclick="'+uiAttr(fn)+'"'+(extra||'')+'>'+label+'</button>';
const dksK=k=>' data-k="'+uiAttr(k)+'"';
function dksDraw(){deskCols()}

/* ---------- a workout in figures ---------- */
/* Minutes of a gym day of the program by the same model as everywhere (session-time.js): an estimate, always with ≈. */
function dksGymMin(m,x){
  const day={slots:m.days[x.meso.d].slots.map((s,k)=>Object.assign({},s,{sets:plannedSets(m,x.meso.d,k,x.meso.w)}))};
  return day.slots.some(s=>s.sets>0)?Math.round(dayMinutes(day,timeScale(ST.sessions).scale)/5)*5:0;
}
/* {a, b, est, load, plan}: minutes and load done and planned, null where it is not known. */
function dksSize(i){
  const p=i.plan?calPlan(i.plan):{}, f=i.fact?calFactSize(i.fact):{}, m=dksMeso(i.plan), g=m?dksGymMin(m,i.plan):0;
  return{a:f.min||null,b:p.min||g||null,est:!p.min&&!!g,load:f.load||null,plan:p.load||null,dist:f.dist||null,pdist:p.dist||null};
}
const dksN=v=>fmtNum(Math.round(v));
function dksTime(i){
  const z=dksSize(i);
  if(dksDone(i))return z.a?calHM(z.a):z.dist?t('cal.km',{v:fmtNum(Math.round(z.dist*10)/10)}):'';
  return z.b?(z.est?'≈ ':'')+calHM(z.b):z.pdist?t('cal.km',{v:fmtNum(Math.round(z.pdist*10)/10)}):'';
}
/* The muscles of exactly this workout: what it targets bright, what assists pale. */
function dksMus(ids){
  const w={};
  ids.map(exById).filter(e=>e&&exCountsVolume(e)).forEach(e=>{(e.sec||[]).forEach(k=>{if(MUS[k]&&!w[k])w[k]=.2});(e.pri||[]).forEach(k=>{if(MUS[k])w[k]=1})});
  return w;
}
function dksExs(i){
  if(i.fact&&i.fact.k==='sess')return(i.fact.rec.entries||[]).filter(e=>workSets(e).length).map(e=>e.exId);
  const m=dksMeso(i.plan);return m?m.days[i.plan.meso.d].slots.map(s=>s.exId):[];
}
/* Both sides of the body, close to what the day trains: the upper half, the legs, or the whole figure. */
function dksFig(w){
  const ks=Object.keys(w).filter(k=>w[k]===1); if(!ks.length)return'';
  const legs=MUS_GROUPS.find(G=>G.k==='legs').mus, low=ks.filter(k=>legs.indexOf(k)>=0).length/ks.length;
  const near=low>=.75?[347,470,330]:low<=.25?[347,120,330]:null;
  return['f','b'].map(s=>'<span>'+bplBody(s,w,undefined,'',near?'small':'small',near||[40,44,944])+'</span>').join('');
}
/* The done workout itself: the line of power or pulse this device holds (data/ride-traces.js), else its laps, else ''.
   Traces are read once each; when some arrive the page is drawn again. */
const DKS_TR={};
let DKS_TRQ=0;
function dksTrace(a){
  if(DKS_TR[a.id]!==undefined)return DKS_TR[a.id];
  DKS_TR[a.id]=null; if(!traceExts(a).length)return null;
  DKS_TRQ++;
  traceGet(a).then(tr=>{DKS_TR[a.id]=tr},()=>{}).then(()=>{if(!--DKS_TRQ&&dksOn())renderBg()});
  return null;
}
function dksRide(i,h){
  const a=i.fact&&i.fact.k==='act'?i.fact.rec:null, W=320; if(!a)return'';
  const tr=dksTrace(a), svg=g=>'<svg class="cal-g" viewBox="0 0 '+W+' '+h+'" preserveAspectRatio="none" height="'+h+'" aria-hidden="true">'+g+'</svg>';
  if(tr){
    const k=tr.pw&&dksSp(i)==='bike'||!tr.hr?'pw':'hr', p=traceLine(tr,k), v=p.filter(o=>o.v!=null).map(o=>o.v);
    if(v.length>2){
      const top=Math.max.apply(null,v), lo=k==='pw'?0:Math.min.apply(null,v)*.85, X=n=>(n/(p.length-1)*W).toFixed(1), Y=x=>(h-3-(x-lo)/((top-lo)||1)*(h-6)).toFixed(1);
      let run=[], out='';
      const end=()=>{if(run.length>1){const l=run.map(n=>X(n)+' '+Y(p[n].v)).join('L');out+='<path d="M'+X(run[0])+' '+h+'L'+l+'L'+X(run[run.length-1])+' '+h+'Z" fill="var(--sport,var(--acc))" opacity=".3"/><path d="M'+l+'" fill="none" stroke="var(--sport,var(--acc))" stroke-width="1.6" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'}run=[]};
      p.forEach((o,n)=>{if(o.v==null)end();else run.push(n)});end();
      if(out)return svg(out);
    }
  }
  const l=(a.laps||[]).filter(o=>o&&o.s>0), f=l.length>1&&[o=>o.pw,o=>o.km/o.s,o=>o.hr].find(g=>l.every(o=>g(o)>0)); if(!f)return'';
  const T=l.reduce((n,o)=>n+o.s,0), mx=Math.max.apply(null,l.map(f)); let at=0;
  return svg(l.map(function(o){const b=o.s/T*W, H=Math.max(4,f(o)/mx*(h-2)), X=at; at+=b;
    return'<rect x="'+(X+.6).toFixed(1)+'" y="'+(h-H).toFixed(1)+'" width="'+Math.max(1,b-1.2).toFixed(1)+'" height="'+H.toFixed(1)+'" rx="1.5" fill="var(--sport,var(--acc))" opacity=".7"/>'}).join(''));
}
function dksPic(i){
  const sp=dksSp(i), fig=sp==='gym'?dksFig(dksMus(dksExs(i))):''; if(fig)return'<span class="pic b" aria-hidden="true">'+fig+'</span>';
  const x=i.plan, g=dksRide(i,46)||(x&&x.src==='stw'?calGraph(x,46):''), big=sportBigSrc(sp);
  return'<span class="pic'+(!g&&big?' w':'')+'" aria-hidden="true">'+(g||(big?'<img src="'+big+'" alt="" decoding="async">':sportPic(sp)))+'</span>';
}
/* The steps of a workout, drawn to the same scale as everywhere, without the empty height above the hardest of them. */
function dksSteps(x,h){
  const g=calGraph(x,h), y=(g.match(/ y="([\d.]+)"/g)||[]).map(s=>+s.slice(4,-1)); if(!y.length)return g;
  const cut=Math.floor(Math.min.apply(null,y));
  return g.replace('viewBox="0 0 320 '+h+'"','viewBox="0 '+cut+' 320 '+(h-cut)+'"').replace(' height="'+h+'"',' height="'+(h-cut)+'"');
}

/* ---------- the week ---------- */
const DKS_ST={partial:'warn',more:'warn',ask:'warn',missed:'bad',skipped:''};
function dksCard(i,sc){
  const k=calKey(i), sp=dksSp(i), S=dksS(), on=S.sel&&S.sel.k===k, w=DKS_ST[i.st]!==undefined, tm=dksTime(i), st=t(CAL_ST[i.st]);
  return'<button type="button" class="it '+i.st+(sc!=='all'&&sp!==sc?' off':'')+(on?' sel':'')+'"'+sportAttr(sp)+dksK(k)+' data-id="'+uiAttr(k)+'" data-d="'+i.date+'"'+(calCanMove(i)?' draggable="true"':'')+(on?' aria-pressed="true"':'')+
    ' aria-label="'+uiAttr(esc([SCOPE_LABEL[sp]?SCOPE_LABEL[sp]():smoName(sp),dksName(i),st,tm].filter(Boolean).join(', ')))+'" onclick="dksPick('+uiAttr(calArg(k))+',\''+i.date+'\')"><span class="h">'+esc(dksShort(i))+'</span>'+dksPic(i)+
    '<span class="f">'+icon(smoIc(sp),15)+(w?'<span class="'+DKS_ST[i.st]+'">'+esc(st)+'</span>':'<span>'+esc(tm||st)+'</span>')+(i.st==='done'?'<span class="ck">'+icon('check',16)+'</span>':'')+'</span></button>';
}
/* What is done and what is still ahead that day; est: a likely day of the program is in it. */
function dksDayLoad(items){
  let v=0,est=false;
  items.forEach(i=>{const z=dksSize(i);if(i.fact)v+=z.load||0;else if(CAL_AHEAD.indexOf(i.st)>=0&&z.plan){v+=z.plan;if(i.st==='forecast')est=true}});
  return{v:Math.round(v),est:est};
}
function dksWeek(sc){
  const ws=calBlockWeek(), T=today(), S=dksS(), by=calByDay(calItems(ws,addDays(ws,6),'all')), from=S.mv?dksFrom():'', any=Object.keys(by).length>0;
  return'<div class="board" role="group" aria-label="'+esc(t('cal.week'))+'">'+[0,1,2,3,4,5,6].map(function(n){
    const d=addDays(ws,n), l=by[d]||[], L=dksDayLoad(dksOf(l,sc)), v=(L.est?'≈ ':'')+fmtNum(L.v), can=S.mv&&d>=from;
    return'<section class="day'+(any?'':' nw')+(d===T?' now':'')+(S.sel&&!S.sel.k&&S.sel.d===d?' sel':'')+(S.mv?can?' can':' no':'')+(S.mv&&S.mv.at===d?' drop':'')+'" data-d="'+d+'" aria-label="'+uiAttr(esc(calLong(d)))+'"'+(d===T?' aria-current="date"':'')+'>'+
      '<div class="dh"><span>'+esc(calWd(d))+'</span><b>'+(+d.slice(8))+'</b>'+(L.v?'<em title="'+esc(t('dsport.loadDay'))+'">'+esc(d===T?t('dsport.loadShort',{v:v}):v)+'</em>':'')+
      (d>=T&&!S.mv?'<button type="button" class="add"'+dksK('add'+d)+' aria-label="'+esc(t('cal.addOn',{date:calDate(d,1)}))+'" onclick="'+uiAttr(dksNew(sc,d))+'">'+icon('plus',16)+'</button>':'')+'</div>'+
      l.map(i=>dksCard(i,sc)).join('')+(can?'<button type="button" class="put"'+dksK('put'+d)+' onclick="dksPut(\''+d+'\')" aria-label="'+uiAttr(esc(calLong(d)))+'"></button>':'')+'</section>';
  }).join('')+'</div>';
}
const dksNew=(sc,d)=>sc==='all'?"go('calAdd',{date:'"+d+"'})":calNew(sc,d);

/* ---------- a month, three months, a year ---------- */
const dksMonthOf=()=>addDays(calBlockWeek(),3).slice(0,7);
function dksMonth(sc){
  const ym=dksMonthOf(), first=ym+'-01', gs=weekStart(first), last=addDays(calMonthStep1(first),-1), n=loadDiff(gs,weekStart(last))+7, T=today(), S=dksS(), from=S.mv?dksFrom():'';
  const all=calItems(gs,addDays(gs,n-1),'all'), by=calByDay(all);
  const cell=function(d){
    const can=S.mv&&d>=from;
    return'<div class="md'+(d<first||d>last?' out':'')+(d===T?' now':'')+(S.sel&&S.sel.d===d?' sel':'')+(S.mv?can?' can':' no':'')+'" data-d="'+d+'"><button type="button" class="dn"'+dksK('m'+d)+' aria-label="'+uiAttr(esc(calLong(d)))+'" onclick="'+(can?'dksPut':'dksDay')+'(\''+d+'\')">'+(+d.slice(8))+'</button>'+
      (by[d]||[]).map(i=>'<button type="button" class="ml '+i.st+(sc!=='all'&&dksSp(i)!==sc?' off':'')+'"'+sportAttr(dksSp(i))+dksK(calKey(i))+' data-id="'+uiAttr(calKey(i))+'" data-d="'+d+'"'+(calCanMove(i)?' draggable="true"':'')+' title="'+uiAttr(esc(dksName(i)+', '+t(CAL_ST[i.st])))+'" onclick="dksPick('+uiAttr(calArg(calKey(i)))+',\''+d+'\')">'+
        icon(smoIc(dksSp(i)),13)+'<span>'+esc(dksShort(i))+'</span></button>').join('')+'</div>';
  };
  return'<div class="mon"><div class="mh" aria-hidden="true">'+[0,1,2,3,4,5,6].map(k=>'<span>'+esc(calWd(addDays(gs,k)))+'</span>').join('')+'</div><div class="mr">'+
    Array.from({length:n},(_,k)=>cell(addDays(gs,k))).join('')+'</div>'+dksCount(first,last,sc)+'</div>';
}
function dksCount(from,to,sc){
  const l=calFacts(from,to).filter(f=>sc==='all'||f.sport===sc), min=l.reduce((a,f)=>a+(calFactSize(f).min||0),0), days={};
  l.forEach(f=>{days[f.date]=1});
  return'<div class="cnt">'+[t('dsport.nWork',{n:l.length}),t('dsport.nDays',{n:Object.keys(days).length}),min?t('dsport.nTime',{v:calHM(min)}):'',t('dsport.nStreak',{n:weekStreak()})].filter(Boolean).map(s=>'<span>'+esc(s)+'</span>').join('')+
    uiInfo({label:t('train.streakTitle'),onclick:'actStreakInfo()'})+'</div>';
}
function dksHeat(weeks,sc){
  const T=today(), from=addDays(weekStart(T),-7*(weeks-1)), by={};
  calFacts(from,T).filter(f=>sc==='all'||f.sport===sc).forEach(f=>{const o=by[f.date]||(by[f.date]={v:0,n:0});o.v+=calFactSize(f).load||0;o.n++});
  const mx=Math.max.apply(null,[1].concat(Object.keys(by).map(d=>by[d].v)));
  return'<div class="mon"'+(sc==='all'?'':sportAttr(sc))+'><div class="heat" style="--n:'+weeks+'">'+Array.from({length:weeks},(_,w)=>'<div class="c"><small>'+(function(){const d=addDays(from,7*w);return+d.slice(8)<=7?esc(calCap(fmtDate(d,{month:'short'}).replace(/\.$/,''))):''})()+'</small>'+
    [0,1,2,3,4,5,6].map(function(k){const d=addDays(from,7*w+k), o=by[d]; if(d>T)return'<i class="o"></i>';
      const tip=calDate(d,1)+(o?': '+t('dsport.nWork',{n:o.n})+(o.v?', '+t('cal.load',{v:dksN(o.v)}):''):'');
      return o?'<button type="button" class="l'+(o.v?Math.max(1,Math.ceil(o.v/mx*4)):1)+'"'+dksK('h'+d)+' title="'+uiAttr(esc(tip))+'" aria-label="'+uiAttr(esc(tip))+'" onclick="dksDay(\''+d+'\')"></button>':'<i title="'+uiAttr(esc(tip))+'"></i>'}).join('')+'</div>').join('')+'</div>'+
    dksCount(from,T,sc)+'</div>';
}

/* ---------- the top and the line under it ---------- */
function dksTop(sc){
  const r=actRange(), ws=calBlockWeek(), e=addDays(ws,6), m=r==='m', cur=m?dksMonthOf()===today().slice(0,7):ws===weekStart(today());
  const lab=m?calMonthName(dksMonthOf()+'-01'):ws.slice(0,7)===e.slice(0,7)?(+ws.slice(8))+'–'+calDate(e):calDate(ws)+' – '+calDate(e);
  const arrow=(n,k,ic)=>dksBtn(icon(ic,18),'dksStep('+n+')','i q',' aria-label="'+esc(t(k))+'"'+dksK('st'+n));
  const tabs=[['all',t('dsport.all'),'overall']].concat(scopeItems(sportScopes()));
  return'<div class="top"><div class="tabs" role="tablist" aria-label="'+esc(t('dsport.sports'))+'">'+tabs.map(x=>'<button type="button" role="tab" class="tab"'+(x[0]==='all'?'':sportAttr(x[0]))+dksK('t'+x[0])+' data-scope="'+x[0]+'" aria-selected="'+(x[0]===sc)+'" tabindex="'+(x[0]===sc?0:-1)+'" onclick="dksTab(\''+x[0]+'\')">'+icon(x[2],17)+esc(x[1])+'</button>').join('')+'</div>'+
    '<div class="wk">'+(r==='w'||m?(cur?'':dksBtn(esc(t('dsport.today')),'dksNow()','q',dksK('now')))+arrow(-1,m?'cal.prevMonth':'cal.prev','back')+'<b aria-live="polite">'+esc(lab)+'</b>'+arrow(1,m?'cal.nextMonth':'cal.next','fwd'):'')+'</div>'+
    '<div class="rng" role="group" aria-label="'+esc(t('dsport.showBy'))+'">'+[['w','dsport.week'],['m','dsport.month'],['q','dsport.q'],['y','dsport.year']].map(x=>'<button type="button"'+dksK('r'+x[0])+' aria-pressed="'+(r===x[0])+'" onclick="dksRange(\''+x[0]+'\')">'+esc(t(x[1]))+'</button>').join('')+'</div>'+
    dksBtn(icon('plus',16)+esc(t('dsport.build')),dksBuild(sc),'q',dksK('build'))+'</div>';
}
/* A workout to build for the chosen day, or for today when that day is behind. */
function dksBuild(sc){const S=dksS(), d=S.sel&&S.sel.d>today()?S.sel.d:today();return dksNew(sc,d)}
function dksProg(){return(ST.mesos||[]).find(m=>m&&m.active)||null}
function dksBar(sc){
  const S=dksS(), m=sc==='all'||sc==='gym'?dksProg():null, ws=calBlockWeek(), l=dksOf(calItems(ws,addDays(ws,6),'all'),sc);
  if(S.mv){const i=dksFind(S.mv.k,S.mv.d);return'<div class="bar" role="status"><b>'+esc(t(S.mv.copy?'dsport.copyTo':'dsport.whereTo'))+'</b><span>'+esc(t('dsport.pickDay',{name:i?dksName(i):''}))+'</span>'+dksBtn(esc(t('dsport.cancel')),'dksMove(null)','q',dksK('cancel'))+'</div>'}
  let h='';
  if(m){const w=mesoWeek(m), r=rirLabel(m,w);h+='<button type="button" class="pm"'+dksK('pm')+' aria-haspopup="menu" title="'+esc(t('dsport.program'))+'" onclick="dksProgMenu(this)">'+esc(m.name||t('dsport.program'))+icon('down',14)+'</button><span>'+esc(m.plain?t('dsport.weekN',{w:w,r:r}):t('dsport.weekOf',{w:Math.min(w,totalWeeks(m)),n:totalWeeks(m),r:r}))+abbrInfo('RIR')+'</span>'}
  if(actRange()==='w'){
    let a=0,b=0,c=0,d=0,est=false;
    l.forEach(i=>{const z=dksSize(i);if(i.fact){a+=z.a||0;c+=z.load||0}if(i.plan&&i.st!=='skipped'){b+=z.b||0;d+=z.plan||0;if(!i.fact&&z.est||i.st==='forecast')est=true}});
    const e=est?'≈ ':'';
    if(!Object.keys(calByDay(calItems(ws,addDays(ws,6),'all'))).length)h+='<span class="sp">'+esc(t('dsport.emptyWeek'))+'</span>';
    else if(a||b||c||d)h+='<span class="sp"'+(est?' title="'+esc(t('dsport.likelyIn'))+'"':'')+'>'+esc(b||d?t('dsport.doneOf',{a:a?calHM(a):'0',b:e+calHM(b),c:dksN(c),d:e+dksN(d)}):t('dsport.doneLoad',{a:calHM(a),c:dksN(c)}))+'</span>';
  }
  /* the clock of a run, a ride, a swim starts here too, as on the phone's page (cardioEntry, ui/cardio.js) */
  const go=cardioEntryOf(sc);
  return'<div class="bar">'+h+(go?dksBtn(icon('play',14)+esc(go),"cardioOpen({mode:'"+sc+"'})",'start cd end',sportAttr(sc)+dksK('cardio')):'')+dksBtn(icon('calendar',18),"calOpen('"+sc+"',{v:'m'})",'i q'+(go?'':' end'),' title="'+esc(t('cal.full'))+'" aria-label="'+esc(t('cal.full'))+'"'+dksK('cal'))+'</div>';
}

/* ---------- the chosen workout ---------- */
const dksFind=(k,d)=>k?calItems(d,d,'all').find(i=>calKey(i)===k)||null:null;
/* Today's workout still to do, else today's, else the next ahead this week, else the day itself. */
function dksSel(sc){
  const S=dksS(), T=today();
  if(S.sc&&S.sc!==sc)S.sel=null; S.sc=sc;      // the sport was changed elsewhere (another device): its own workout, not the old one
  if(S.sel){if(!S.sel.k)return null;const i=dksFind(S.sel.k,S.sel.d);if(i)return i}
  const l=dksOf(calItems(T,addDays(T,6),'all'),sc).filter(i=>i.st!=='skipped'), n=l.filter(i=>i.date===T), i=n.find(x=>!x.fact)||n[0]||l[0]||null;
  S.sel=i?{k:calKey(i),d:i.date}:{k:'',d:T};
  return i;
}
const dksWhen=d=>d===today()?t('dsport.today'):d===addDays(today(),1)?t('dsport.tomorrow'):calLong(d);
function dksDetail(sc,own){
  const i=dksSel(sc), S=dksS();
  if(!i){
    if(own)return'<div class="dt sf">'+own+'</div>';
    const d=S.sel.d;
    return'<div class="dt sf"><h2>'+esc(dksWhen(d))+'</h2><p class="meta">'+esc(t(d<today()?'dsport.emptyPast':'dsport.emptyDay'))+'</p>'+(d>=today()?'<p class="one">'+dksBtn(icon('plus',16)+esc(t('cal.add')),dksNew(sc,d),'',dksK('plan'))+'</p>':'')+'</div>';
  }
  const x=i.plan, m=dksMeso(x), done=dksDone(i), z=dksSize(i), sp=dksSp(i), T=today(), ahead=calCanMove(i), go=m&&!done&&ahead&&m.active&&mesoWeek(m)===x.meso.w;
  const km=v=>t('cal.km',{v:fmtNum(Math.round(v*10)/10)}), of=(a,b)=>b?t('dsport.timeOf',{a:a,b:b}):a;
  const sets=done&&i.fact.k==='sess'?sessionStats(i.fact.rec).sets:m?m.days[x.meso.d].slots.reduce((a,s,k)=>a+(plannedSets(m,x.meso.d,k,x.meso.w)||0),0):0;
  const facts=[done?z.a?of(calHM(z.a),z.b?(z.est?'≈ ':'')+calHM(z.b):''):'':z.b?z.est?t('dsport.about',{v:calHM(z.b)}):calHM(z.b):'',sets?t('cal.sets',{n:sets}):'',done?z.dist?km(z.dist):'':z.pdist?km(z.pdist):'',
    done?z.load?of(t('cal.load',{v:dksN(z.load)}),z.plan?dksN(z.plan):''):t('form.unk'):z.plan?t('cal.load',{v:dksN(z.plan)}):'',done&&!x?t('dsport.noPlan'):'',DKS_ST[i.st]?t(CAL_ST[i.st]).toLowerCase():''].filter(Boolean).join(', ');
  const q=(l,fn,k)=>dksBtn(esc(l),fn,'q',dksK(k)), K=calArg(calKey(i));
  const acts=(go?'<button type="button" class="dsp-b start wkstart"'+dksK('start')+' onclick="startDay(\''+m.id+'\','+x.meso.d+','+x.meso.w+')">'+icon('play',14)+esc(t('cal.start'))+'</button>':'')+
    '<span class="gap"></span>'+(done?q(t('dsport.openFull'),calFactOpen(i.fact),'open'):
      (m?q(t('dsport.edit'),"go('mesoEdit',{id:'"+m.id+"'})",'edit'):x.src==='stw'&&ahead&&i.date>=T?q(t('dsport.edit'),'go(\'calEdit\',{cal:'+calArg(x.id)+'})','edit'):'')+
      (ahead?q(t(x.est?'cal.pin':'cal.move'),'dksMove('+K+",'"+i.date+"')",'move'):''))+
    dksBtn(icon('more',18),'dksMenu(this,'+K+",'"+i.date+"')",'i q',' aria-haspopup="menu" aria-label="'+esc(t('dsport.moreActs'))+'"'+dksK('more'));
  /* What stands on the phone's day card: how the muscles are, the legs after cardio, today's budget, another day, the gym. */
  const w=m?x.meso.w:0, day=m&&go&&weekRecDay(m,w).day===x.meso.d;
  const own2=go?'<div class="dc-in">'+(m.days[x.meso.d].slots.length?gyDayPin():'')+(openDays(m,w).length>1?dyOther(m):'')+(day?'<button type="button" class="btn dc-other" id="illdesk" onclick="'+(illNow()?'illBetter()':'illMark()')+'">'+esc(t(illNow()?'ill.better':'ill.row'))+'</button>':'')+'</div>':'', brain=day?brainDayRows(m,w,x.meso.d):'';
  /* How the muscles are and that the day is a likely one: one quiet line. */
  const likely=i.st==='forecast'?'<span class="est">'+esc(t('dsport.likely'))+uiInfo({label:t('dsport.likely'),onclick:'dksLikely()'})+'</span>':'';
  const quiet=day||likely?'<div class="qr">'+(day?dyCondRow(m,w,x.meso.d):'')+likely+'</div>':'';
  const hurt=!done&&ahead?sportMarked(sp):'';
  const why=i.st==='skipped'?'<p class="why">'+esc(t('dsport.skipNote'))+' '+q(t('cal.restore'),'calSkipDo('+calArg(x.id)+',false)','back')+'</p>':i.st==='missed'?'<p class="why">'+esc(t('dsport.missNote'))+'</p>':'';
  const ask=i.ask?'<p class="why">'+esc(t('cal.askT'))+'</p>'+uiList(i.ask.map(a=>uiRow({raw:true,pic:sportPic(a.sport),label:esc(calFactName(a)),sub:esc(calLine(null,a)),onclick:'calPick('+calArg(x.id)+",'"+a.k+"','"+safeId(a.id)+"')"}))
    .concat(uiRow({raw:true,label:esc(t(i.ask.length>1?'cal.askNone':'cal.other')),onclick:'calPick('+calArg(x.id)+')'}))):'';
  const gym=done&&i.fact.k==='sess'?dksDoneTable(i):m?dksPlanTable(m,x):'', wk=x&&x.src==='stw'?x:null, rg=wk?'':dksRide(i,120), ride=rg?'<div class="gr">'+rg+'</div>':'';
  return'<div class="dt sf"'+sportAttr(sp)+'><div class="dhd"><h2>'+esc(dksName(i))+'</h2><span class="when">'+esc(calCap(dksWhen(i.date)))+'</span><div class="act">'+acts+'</div></div><div class="ln"><p class="meta">'+esc(calCap(facts))+'</p>'+own2+'</div>'+quiet+why+(hurt?'<p class="why">'+esc(t('avoid.sport',{area:tr(hurt)}))+'</p>':'')+ask+brain+gym+
    (wk?'<div class="gr">'+(dksRide(i,120)||dksSteps(wk,150))+'</div>'+calSteps(wk)+(done?'':wsRowIn(wk,i)):ride)+'</div>';
}
const dksLikely=()=>sheet('<h3>'+esc(t('dsport.likely'))+'</h3><p class="sm">'+esc(t('dsport.estNote'))+'</p>');
const wsRowIn=(x,i)=>{const r=i.date>=today()&&calCanMove(i)&&typeof wsRow==='function'?[wtRow(x),wsRow(x)].filter(Boolean):[];return r.length?uiList(r):''};
const dksPic1=id=>{const e=exById(id);return e?exPic(e,44,{fig:1}):''};
function dksRow(n,id,cells,more){
  const op=dksS().ex===n, e=exById(id), mus=e?(e.pri||[]).map(mn).join(', '):'';
  return'<tr class="m'+(op?' op':'')+'" onclick="dksOpen('+n+')"><td><div class="ex">'+dksPic1(id)+'<span><button type="button"'+dksK('x'+n)+' aria-expanded="'+op+'">'+esc(exTitle(id))+'</button>'+(mus?'<small>'+esc(mus)+'</small>':'')+'</span></div></td>'+cells.map(c=>'<td>'+c+'</td>').join('')+'<td class="chv">'+icon('down',16)+'</td></tr>'+
    (op?'<tr class="op mr1"><td colspan="'+(cells.length+2)+'"><dl>'+more().filter(Boolean).map(x=>'<div><dt>'+x[0]+'</dt><dd>'+x[1]+'</dd></div>').join('')+dksBtn(esc(t('dsport.openEx')),"openEx('"+id+"')",'',dksK('ox'+n))+'</dl></td></tr>':'');
}
const dksTable=(heads,rows)=>'<table class="tx"><thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join('')+'<th></th></tr></thead><tbody>'+rows.join('')+'</tbody></table>';
function dksPlanTable(m,x){
  const di=x.meso.d, w=x.meso.w, now=m.active&&mesoWeek(m)===w, slots=m.days[di].slots; if(!slots.length)return'<p class="why">'+esc(t('train.emptyHint'))+'</p>';
  const heads=[t('dsport.exercise'),t('dsport.sets'),t('dsport.last')].concat(now?t('dsport.goal'):[]);
  return dksTable(heads,slots.map(function(s,k){
    const last=planLast(m,di,k), reps=calReps(s), timed=!trackHasReps(exTrack(exById(s.exId)));
    const sg=now&&!timed?suggestLoad(s.exId,m,w,{dayIdx:di,lo:s.repLow,hi:s.repHigh}):null, sw=now&&!timed&&!sg?slotStartW(s):null;
    const goal=sg?[+sg.w>0?t('dsport.kg',{v:kgStr(wShow(sg.w,s.exId))}):'',sg.reps].filter(Boolean).join(' × '):sw?t('dsport.kg',{v:kgStr(wShow(sw,s.exId))}):'';
    return dksRow(k,s.exId,[esc([plannedSets(m,di,k,w),reps].filter(Boolean).join(' × ')),'<span class="d">'+(last?esc(peSetsText(s.exId,last.sets)):'')+'</span>'].concat(now?'<b>'+esc(goal)+'</b>':[]),
      ()=>[['RIR',targetRIR(m,w,s.exId)],[esc(t('dsport.rest')),esc(fmtRest(restFor(s)))],s.note?[esc(t('dsport.note')),esc(s.note)]:0,sg&&sg.why?[esc(t('dsport.why')),esc(tr(sg.why))]:0]);
  }));
}
function dksDoneTable(i){
  const l=(i.fact.rec.entries||[]).filter(e=>e.exId&&(e.sets||[]).length);
  return dksTable([t('dsport.exercise'),t('dsport.sets'),t('dsport.did')],l.map(function(e,k){
    const s=workSets(e), rir=s.map(setRIR).filter(v=>v!=null);
    return dksRow(k,e.exId,[fmtNum(s.length),'<b>'+esc(peSetsText(e.exId,s))+'</b>'],()=>[rir.length?['RIR',esc(rir.join(', '))]:0,e.note?[esc(t('dsport.note')),esc(e.note)]:0]);
  }));
}
/* Nothing at all yet: where to begin, each way that the phone offers. */
function dksStart(){
  const row=(sp,ic,k,a,b,fn)=>'<button type="button"'+sportAttr(sp)+dksK(k)+' onclick="'+uiAttr(fn)+'"><span class="ic">'+icon(ic,20)+'</span><span><b>'+esc(t(a))+'</b><small>'+esc(t(b))+'</small></span>'+icon('fwd',16)+'</button>';
  return'<h2>'+esc(t('dsport.newT'))+'</h2><p class="meta">'+esc(t('dsport.newB'))+'</p><div class="steps">'+row('gym','gym','newGym','dsport.newGym','dsport.newGymB',"go('how')")+row('gym','edit','newOwn','dsport.newOwn','dsport.newOwnB','mbQuick()')+row('bike','bike','newRide','dsport.newRide','dsport.newRideB',"go('calAdd',{date:'"+today()+"',sport:'bike'})")+row('other','download','newImp','dsport.newImp','dsport.newImpB',"go('progImport')")+'</div>';
}

/* ---------- beside it: the muscles and the form ---------- */
/* Muscles in everyday words: a group most of which is meant goes by its own name («legs»), any other muscle by its. */
function dksMusWords(ks){
  const out=[];
  MUS_GROUPS.forEach(function(G){const l=G.mus.filter(k=>ks.indexOf(k)>=0); if(l.length>1&&l.length*2>=G.mus.length)out.push({n:l.length,w:tr(G.n)});else l.forEach(k=>out.push({n:1,w:mn(k)}))});
  out.sort((a,b)=>b.n-a.n); const w=out.map(o=>o.w.toLowerCase());
  return calCap(w.length>3?t('dsport.recMore',{list:w.slice(0,3).join(', '),n:w.length-3}):w.join(', '));
}
function dksRecovery(){
  const tired=muscleTiredness(), h=soreHoursSince(), now=Date.now(), w={}, ks=Object.keys(tired); ks.forEach(k=>{w[k]=1});
  if(!ST.sessions.length&&!ks.length)return'<section class="sf"><h3>'+esc(t('dsport.recovery'))+'</h3><p>'+esc(t('dsport.recNone'))+'</p></section>';
  /* When the last of them is ready; not known for a muscle somebody marked as very sore, and then nothing is promised. */
  const C=cardioTired(now), at=k=>{const g=tired[k]==='hours'?muscleRestH(k):tired[k]==='min'?SORE_MIN_H:0, c=C[k]?C[k].until:0;return tired[k]==='strong'?0:Math.max(c,g&&h[k]!=null?now+(g-h[k])*3600e3:0)};
  const ends=ks.map(at), end=ends.every(Boolean)?Math.max.apply(null,[0].concat(ends)):0;
  const list=dksMusWords(ks), d=end>now?iso(new Date(end)):'';
  const when=d?t('dsport.recReady',{day:d===today()?t('dsport.recToday'):d===addDays(today(),1)?t('dsport.recTomor'):calDate(d),time:brainHour(end)}):t('dsport.recNow');
  return'<section class="sf"><h3>'+esc(t('dsport.recovery'))+'</h3><div class="man"><div class="figs" aria-hidden="true">'+['f','b'].map(s=>bplBody(s,w,undefined,'','small')).join('')+'</div><div>'+
    (ks.length?'<p><b>'+esc(list)+'</b>'+esc(when)+'</p><p><b>'+esc(t('dsport.recRest'))+'</b><span class="ok">'+esc(t('dsport.recRestOk'))+'</span></p>':'<p><b>'+esc(t('dsport.recAll'))+'</b><span class="ok">'+esc(t('dsport.recAllOk'))+'</span></p>')+
    '</div></div>'+(dksProg()?dksBtn(esc(t('dsport.recAsk')),'soreSheet(1)','lk',dksK('sore')):'')+'</section>';
}
const dksKv=(l,sub,v,spark,fn,k)=>'<button type="button" class="kv"'+dksK(k)+' onclick="'+uiAttr(fn)+'"><span>'+esc(l)+'<small>'+esc(sub)+'</small></span><b>'+esc(v)+'</b>'+(spark||'<i></i>')+'</button>';
function dksSpark(v){
  v=v.filter(x=>x!=null&&isFinite(x)); if(v.length<3)return'';
  let a=Math.min.apply(null,v), b=Math.max.apply(null,v); const r=Math.max(b-a,Math.abs(b)*.1)||1;
  return'<svg viewBox="0 0 64 24" width="64" height="24" aria-hidden="true"><polyline points="'+v.map((x,i)=>(i/(v.length-1)*60+2).toFixed(1)+','+(20-(x-a)/r*16).toFixed(1)).join(' ')+'" fill="none" stroke="var(--sport,var(--fg-2))" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>';
}
function dksForm(sc){
  const T=today(), end=STW_METRICS[sc]&&!formIdle(sc)?sc:null, F=loadState(T,end), go="go('form',{sc:'"+(end||'all')+"'})", S=dksS();
  const head='<h3>'+esc(t('dsport.form')+(end?', '+SCOPE_LABEL[end]().toLowerCase():''))+'</h3>';
  const top=F.word?'<div class="big"><span>'+esc(formWord(F.word))+'</span><b class="num">'+esc(uiSigned(F.form,0)||'0')+'</b></div><p>'+esc(t(DKS_FORM[F.word]))+'</p>':'<p>'+esc(t('dsport.formNone',{n:LOAD.NEED_FIT}))+'</p>';
  let all='';
  if(S.fm){
    const R=loadSeries(addDays(T,-83),T,end), n=R.length, w7=loadState(addDays(T,-7),end).load7, ws=weekStart(T), pw=addDays(ws,-7), st=stimIn(ws,addDays(ws,7)), sp=stimIn(pw,ws), bw=weightPace(), last=(ST.profile.bw||[]).filter(b=>+b.kg>0).sort((a,b)=>a.date<b.date?1:-1)[0], g=sc==='all'||sc==='gym';
    const d=(a,b,k)=>a!=null&&b!=null?t(k,{v:uiSigned(a-b,0)||'0'}):'';
    if(F.load7)all+=dksKv(t('dsport.l7'),w7>0?t('dsport.l7sub',{v:(uiSigned((F.load7/w7-1)*100,0)||'0')+' %'}):t('dsport.l7same'),dksN(F.load7),dksSpark(R.slice(-42).map(r=>r.load)),go,'k7');
    if(F.fitness!=null)all+=dksKv(t('dsport.fitness'),d(F.fitness,R[n-29].fitness,'dsport.in4w'),dksN(F.fitness),dksSpark(R.slice(-42).map(r=>r.fitness)),go,'kf');
    if(F.fatigue!=null)all+=dksKv(t('dsport.fatigue'),d(F.fatigue,R[n-8].fatigue,'dsport.in1w'),dksN(F.fatigue),dksSpark(R.slice(-42).map(r=>r.fatigue)),go,'ka');
    all+=last?dksKv(t('dsport.weight'),bw?weightPaceText(bw):calDate(last.date),t('dsport.kg',{v:kgStr(+last.kg)}),dksSpark((ST.profile.bw||[]).slice().sort((a,b)=>a.date<b.date?-1:1).slice(-30).map(b=>+b.kg)),'bwSheet()','kw'):dksBtn(icon('plus',16)+esc(t('dsport.addWeight')),'bwSheet()','lk',dksK('kw'));
    if(g&&ST.sessions.length)all+=dksKv(t('dsport.stim'),st.unrated?t('dsport.stimUn',{n:st.unrated}):t('dsport.stimSub',{n:fmtNum(sp.stim)}),fmtNum(st.stim),'','stimSheet()','ks');
    if(weekStreak())all+=dksKv(t('dsport.streak'),t('dsport.streakSub'),fmtNum(weekStreak()),'','actStreakInfo()','kr');
  }
  return'<section class="sf"'+(end?sportAttr(end):'')+'>'+head+top+(S.fm?'<div class="kvs">'+all+'</div>'+dksBtn(esc(t('dsport.howRead')),go,'lk',dksK('how')):'')+
    dksBtn(esc(t(S.fm?'dsport.less':'dsport.details'))+icon('down',16),'dksForm1()','lk',' aria-expanded="'+S.fm+'"'+dksK('fm'))+'</section>';
}

/* ---------- the history ---------- */
const DKS_FORM={fresh:'dsport.fresh',steady:'dsport.steady',building:'dsport.building',tired:'dsport.tired'};
const DKS_COLS=[['date','dsport.cDate'],['name','dsport.cName'],['min','dsport.cTime',1],['dist','dsport.cDist',1],['load','dsport.cLoad',1],['vol','dsport.cVol',1],['hr','dsport.cHr',1]];
const dksSort=()=>{const v=String(viewOf('desk.sport.sort','date-')), k=v.slice(0,-1);return DKS_COLS.some(c=>c[0]===k)?[k,v.slice(-1)==='+'?1:-1]:['date',-1]};
function dksRows(sc){
  return calFacts('0000-00-00',today()).filter(f=>sc==='all'||f.sport===sc).map(f=>{const z=calFactSize(f);
    return{f:f,date:f.date,name:calFactName(f),min:z.min||0,dist:z.dist||0,load:z.load||0,vol:f.k==='sess'?sessionStats(f.rec).vol:0,hr:+f.rec.hr||0}})
    /* A sport's own table has the cardio done inside gym workouts too, opening that workout; in "All" the workout itself is the row. */
    .concat(sc==='all'?[]:actsAll().filter(a=>a.source==='session'&&actSport(a.type)===sc).map(a=>({f:{k:'sess',id:a.sess,date:a.date,sport:sc,rec:(ST.sessions||[]).find(s=>s.id===a.sess)},
      date:a.date,name:actCalled(a)+' · '+t('nd.inGym'),min:a.dur,dist:a.dist,load:0,vol:0,hr:0})));
}
function dksHist(sc){
  const S=dksS(), all=dksRows(sc), q=S.q.trim().toLowerCase(), so=dksSort(), cols=DKS_COLS.filter(c=>c[0]==='date'||c[0]==='name'||all.some(r=>r[c[0]]));
  if(!all.length)return'<p class="d">'+esc(t('dsport.noHist'))+'</p>';
  const text=r=>[r.name,tr(r.name),SCOPE_LABEL[r.f.sport]?SCOPE_LABEL[r.f.sport]():'',calDate(r.date)].concat(r.f.k==='sess'?(r.f.rec.entries||[]).map(e=>exTitle(e.exId)):[]).join(' ').toLowerCase();
  const l=all.filter(r=>!q||text(r).indexOf(q)>=0).sort((a,b)=>{const x=a[so[0]], y=b[so[0]];return(x>y?1:x<y?-1:a.date>b.date?1:a.date<b.date?-1:0)*so[1]});
  const none='<span class="d">–</span>', show={date:r=>esc(calDate(r.date,1)),name:r=>'<button type="button" class="nm"'+sportAttr(r.f.sport)+dksK('r'+r.f.k+r.f.id)+'>'+icon(smoIc(r.f.sport),16)+esc(r.name)+'</button>',min:r=>r.min?esc(calHM(r.min)):none,dist:r=>r.dist?esc(t('cal.km',{v:fmtNum(Math.round(r.dist*10)/10)})):none,
    load:r=>r.load?dksN(r.load):none,vol:r=>r.vol?esc(r.vol>=1000?t('dsport.ton',{v:fmtNum(Math.round(r.vol/100)/10)}):t('dsport.kg',{v:dksN(r.vol)})):none,hr:r=>r.hr?dksN(r.hr):none};
  const rest=l.length-S.more;
  return'<table class="ht"><thead><tr>'+cols.map(c=>'<th'+(c[2]?' class="r"':'')+(so[0]===c[0]?' aria-sort="'+(so[1]>0?'ascending':'descending')+'"':'')+'><button type="button"'+dksK('s'+c[0])+' onclick="dksSortBy(\''+c[0]+'\')">'+esc(t(c[1]))+(so[0]===c[0]?icon('down',13):'')+'</button></th>').join('')+'</tr></thead><tbody>'+
    (l.slice(0,S.more).map(r=>'<tr'+(S.sel&&S.sel.f===r.f.k+r.f.id?' class="sel"':'')+' onclick="dksRowTap(\''+r.f.k+'\','+uiAttr(calArg(r.f.id))+',\''+r.date+'\')">'+cols.map(c=>'<td'+(c[2]?' class="r"':'')+'>'+show[c[0]](r)+'</td>').join('')+'</tr>').join('')||'<tr><td colspan="'+cols.length+'" class="d">'+esc(t('dsport.notFound'))+'</td></tr>')+'</tbody></table>'+
    (rest>0?dksBtn(esc(t('dsport.more',{n:Math.min(20,rest)})),'dksMore()','one',dksK('hmore')):'');
}
/* The program's week: sets done of sets planned, muscle by muscle. */
function dksVol(i){
  const m=dksMeso(i.plan), w=i.plan.meso.w, P=plannedWeeklyVol(m,w), D=volumeOf(ST.sessions.filter(s=>s.mesoId===m.id&&s.week===w)).dir, n=v=>fmtNum(Math.round(v*10)/10);
  return'<div class="vol">'+[].concat.apply([],MUS_GROUPS.map(G=>G.mus)).filter(k=>P[k]).map(k=>'<div><span>'+esc(mn(k))+'</span><b>'+n(D[k]||0)+'<small> '+esc(t('cal.of',{v:n(P[k])}))+'</small></b><i><u style="width:'+Math.min(100,(D[k]||0)/P[k]*100).toFixed(0)+'%"></u></i></div>').join('')+'</div>'+
    dksBtn(esc(t('dsport.planVol')),"go('mesoEdit',{id:'"+m.id+"'})",'lk',dksK('pv'));
}
function dksUnder(sc){
  const S=dksS(), i=S.sel&&S.sel.k?dksFind(S.sel.k,S.sel.d):null, vol=i&&dksMeso(i.plan), cur=vol&&viewOf('desk.sport.tab','hist')==='vol'?'vol':'hist';
  const tab=(k,l)=>'<button type="button" role="tab"'+dksK('u'+k)+' aria-selected="'+(cur===k)+'" onclick="dksTab2(\''+k+'\')">'+esc(l)+'</button>';
  return'<section class="sf under"><div class="tb2"><div role="tablist">'+tab('hist',t('dsport.history'))+(vol?tab('vol',t('dsport.perMus')):'')+'</div>'+
    (cur==='hist'?'<label class="srch0">'+icon('search',16)+'<input type="search" id="dksq"'+dksK('q')+' value="'+uiAttr(esc(S.q))+'" placeholder="'+esc(t('dsport.find'))+'" aria-label="'+esc(t('dsport.findL'))+'" oninput="dksFindIn(this)"></label>':'')+'</div><div id="dkshist">'+(cur==='hist'?dksHist(sc):dksVol(i))+'</div></section>';
}

/* ---------- what a click does ---------- */
function dksGo(sel,ws){const S=dksS();S.sel=sel;S.ex=-1;if(ws)calBlockNav().ws=weekStart(sel.d);dksDraw()}
function dksPick(k,d){const i=dksFind(k,d);dksGo({k:k,d:d,f:i&&i.fact?i.fact.k+i.fact.id:''})}
function dksDay(d){const S=dksS(), l=dksOf(calItems(d,d,'all'),dksScope()), i=l[0];dksGo(i?{k:calKey(i),d:d,f:i.fact?i.fact.k+i.fact.id:''}:{k:'',d:d})}
/* The page of a workout: what calFactOpen() and calSee() (screen-cal.js) write into an onclick, called here. A string is
   never run as code: the live site's security policy refuses it without a word (test/no-eval.test.js). */
function dksFactPage(f){const id=safeId(f.id);if(f.k==='mind')go('smhist',{k:'meditate'});else if(f.k==='sess')histOpen(id);else actDetail(id)}
function dksPage(i){const x=i.plan;if(!x)dksFactPage(i.fact);else go('calItem',x.est?{m:safeId(x.meso.id),w:x.meso.w,d:x.meso.d,date:x.date}:{id:x.id})}
/* A row of the history: the workout, whichever plan it answers. */
function dksRowTap(k,id,d){
  const f=calFacts(d,d).find(x=>x.k===k&&String(x.id)===String(id)); if(!f)return;
  const near=calList().filter(x=>x.fact&&x.fact.k===k&&x.fact.id===f.id).map(x=>x.date).concat(d), at=near.find(y=>calItems(y,y,'all').some(i=>i.fact===f)), i=at&&calItems(at,at,'all').find(j=>j.fact===f);
  if(!i){dksFactPage(f);return}
  dksGo({k:calKey(i),d:at,f:k+f.id},1);window.scrollTo({top:0,behavior:ntCalm()?'auto':'smooth'});
}
function dksOpen(n){const S=dksS();S.ex=S.ex===n?-1:n;dksDraw()}
function dksForm1(){const S=dksS();S.fm=!S.fm;dksDraw()}
function dksMore(){dksS().more+=20;dksDraw()}
function dksTab(k){
  const S=dksS(), was=scopeOf('sport.scope',sportScopes(),'gym'), to=k==='all'?'gym':k; S.sel=null;S.mv=null;S.ex=-1;
  viewSet('desk.sport.all',k==='all'?'y':'n');if(to!==was)viewSet('sport.scope',to);render();
}
function dksTab2(k){viewSet('desk.sport.tab',k);dksDraw()}
function dksSortBy(k){const s=dksSort();viewSet('desk.sport.sort',k+(s[0]===k?s[1]>0?'-':'+':k==='name'?'+':'-'));dksDraw()}
function dksRange(r){setActRange(r);dksDraw()}
function dksStep(n){
  if(actRange()==='m'){const f=dksMonthOf()+'-01', x=iso(new Date(+f.slice(0,4),+f.slice(5,7)-1+n,1));calBlockNav().ws=weekStart(addDays(x,3))}
  else calBlockNav().ws=addDays(calBlockWeek(),7*n);
  dksDraw();
}
function dksNow(){calBlockNav().ws='';dksS().sel=null;dksDraw()}
/* Typing redraws only the list under the field. */
function dksFindIn(e){const S=dksS();S.q=e.value;S.more=DKS_MORE;const h=document.getElementById('dkshist');if(h)h.innerHTML=tr(dksHist(dksScope()))}

/* ---------- moving and copying ---------- */
const dksKey=i=>i.plan.est?{m:i.plan.meso.id,w:i.plan.meso.w,d:i.plan.meso.d}:i.plan.id;
function dksFrom(){const S=dksS(), i=S.mv&&dksFind(S.mv.k,S.mv.d);return i&&i.plan&&!S.mv.copy?calMoveFrom(calKeyGym(dksKey(i)),74):today()}
function dksMove(k,d,copy){const S=dksS();S.mv=k?{k:k,d:d,copy:!!copy,at:''}:null;if(k&&addDays(calBlockWeek(),6)<today())calBlockNav().ws='';dksDraw();if(k)window.scrollTo(0,0)}
function dksPut(d){
  const S=dksS(), mv=S.mv, i=mv&&dksFind(mv.k,mv.d); if(!i||!i.plan)return;
  if(d<dksFrom()){toast(t('dsport.past'));return}
  const x=i.plan, undo=fn=>({kind:'ok',action:{label:t('cal.undo'),fn(){fn();S.sel={k:mv.k,d:mv.d};render()}}}); S.mv=null;
  if(mv.copy){
    const r=calPut(Object.assign({},x,{id:'',ser:'',date:d}),x.src==='stw'?{id:/^tpl:/.test(x.stw)?'':x.stw,tpl:/^tpl:/.test(x.stw)?x.stw.slice(4):'',sport:x.sport,name:x.name,steps:x.steps}:undefined);
    if(r){S.sel={k:r.id,d:d};render();toast(t('dsport.copied',{date:calDate(d,1)}),undo(()=>calOff(r.id)))}return;
  }
  if(d===i.date&&!x.est){dksDraw();return}
  const r=x.est?calPut({date:d,meso:{id:x.meso.id,w:x.meso.w,d:x.meso.d}}):calMove(x.id,d); if(!r){dksDraw();return}
  S.sel={k:r.id,d:d};render();toast(t('cal.moved',{date:calDate(d,1)}),undo(()=>x.est?calOff(r.id):calSet(x.id,{date:i.date})));
}

/* ---------- a menu ---------- */
function dksMenuShut(){const m=document.querySelector('.dsp-menu');if(!m)return;const b=m.__by;m.remove();if(b&&b.isConnected&&b.focus)b.focus({preventScroll:true})}
/* items: [label, icon, what it does, bad]; null is a line between. */
function dksMenuAt(x,y,title,items,by){
  dksMenuShut(); const m=document.createElement('div'); m.className='dsp-menu'; m.setAttribute('role','menu'); m.setAttribute('aria-label',title); m.__by=by;
  m.innerHTML='<div class="ti">'+esc(title)+'</div>';
  items.forEach(function(i){
    if(!i){m.appendChild(document.createElement('hr'));return}
    const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.className=i[3]?'bad':'';b.innerHTML=icon(i[1],16)+'<span>'+esc(i[0])+'</span>';b.onclick=function(){dksMenuShut();i[2]()};m.appendChild(b)});
  document.body.appendChild(m); const r=m.getBoundingClientRect();
  m.style.left=Math.max(8,Math.min(x,innerWidth-r.width-8))+'px';m.style.top=Math.max(8,Math.min(y,innerHeight-r.height-8))+'px';m.querySelector('button').focus({preventScroll:true});
}
function dksMenu(el,k,d,x,y){
  const i=dksFind(k,d); if(!i)return; const p=i.plan, m=dksMeso(p), can=calCanMove(i), out=[];
  if(m&&can&&!i.fact&&m.active&&mesoWeek(m)===p.meso.w)out.push([t('cal.start'),'play',()=>startDay(m.id,p.meso.d,p.meso.w)]);
  out.push([t('dsport.openFull'),'fwd',()=>dksPage(i)]);
  if(can&&!i.fact&&(m||p.src==='stw'&&i.date>=today()))out.push([t('dsport.edit'),'edit',()=>m?go('mesoEdit',{id:m.id}):go('calEdit',{cal:p.id})]);
  if(p&&(can||!m))out.push(null);
  if(can)out.push([t(p.est?'cal.pin':'cal.move'),'calendar',()=>dksMove(k,d)]);
  if(p&&!m)out.push([t('dsport.copy'),'copy',()=>dksMove(k,d,1)]);
  if(p&&!p.est&&!i.fact&&!i.ask){out.push(null,[t(p.skip?'cal.restore':'cal.skip'),p.skip?'undo':'pause',()=>calSkipDo(p.id,!p.skip)]);
    out.push([t('cal.del'),'trash',()=>{calOff(p.id);dksS().sel=null;render();toast(t('cal.removed'),{kind:'ok',action:{label:t('cal.undo'),fn(){calSet2(p);render()}}})},1])}
  const r=el&&el.getBoundingClientRect?el.getBoundingClientRect():{left:x,bottom:y};
  dksMenuAt(x==null?r.left:x,y==null?r.bottom+4:y,dksName(i),out,el);
}
/* A removed plan put back whole. */
const calSet2=x=>calWrite([Object.assign({},x,{off:false})]);
function dksProgMenu(el){
  const m=dksProg(), r=el.getBoundingClientRect(); if(!m)return; const w=mesoWeek(m), done=m.days.length-openDays(m,w).length, fin=mesoFinished(m), out=[[t('dsport.planVol'),'meso',()=>go('mesoEdit',{id:m.id})],[t('plans.title'),'folder',()=>go('plans')],[t('dsport.otherProg'),'download',()=>go('how')]];
  if(!fin&&m.days.length<PLAN_DAY_MAX)out.push([t('dsport.addDay'),'plus',()=>trainAddDay(m.id)]);
  out.push(null);
  if(!fin&&done<m.days.length&&(done>0||weekOverdue(m,w)))out.push([t('train.endWeek'),'check',()=>endWeekSheet(m.id)]);
  if(calList().some(x=>x.date>=today()&&!x.skip&&x.src!=='meso'))out.push([t('dsport.pause'),'pause',()=>calPauseSheet(3,'shift')]);
  if(!out[out.length-1])out.pop();
  dksMenuAt(r.left,r.bottom+4,m.name||t('dsport.program'),out,el);
}

/* ---------- the plan of the page ---------- */
function dkSport(v){
  if(!DKS_ON||cedOn('sport'))return null;
  const sc=dksScope(), gym=sc==='gym'||sc==='all', root=gym?v:v.querySelector(':scope>.sportin>.k-blocks'); if(!root||!gym&&DKS_SPORTS.indexOf(sc)<0)return null;
  const kids=dkKids(root).filter(e=>!e.classList.contains('k-segbar')), P=gym?dksGymPlaces(kids):dksEndPlaces(kids);
  const mk=h=>dkOwn('<div class="dsp">'+tr(h)+'</div>'), r=actRange();
  const detail=mk(dksDetail(sc,P.own)), week=r==='w'?dksWeek(sc):r==='m'?dksMonth(sc):dksHeat(r==='q'?13:53,sc);
  const rec=gym||ST.sessions.length?dksRecovery():'', form=dksForm(sc);
  return{root:root,after:dksAfter,tree:[{c:'dsp-tw',n:[mk(dksTop(sc))]},{c:'',n:[mk(dksBar(sc)+week)]},
    {c:'dsp-low',n:[{c:'dsp-main',n:P.top.concat(detail)},mk('<aside class="st8">'+(gym?rec+form:form+rec)+'</aside>'),mk(dksUnder(sc))]},
    {c:'dkg dsp-more',n:[P.left.length&&{c:(P.right.length?'s6':'')+(gym?'':' dkstk'),n:P.left},P.right.length&&{c:(P.left.length?'s6':'')+(gym?'':' dkstk'),n:P.right}].filter(Boolean)},
    {c:'dsp-gone',n:P.gone}]};
}
/* Gym: what the page says in its own way is put away, the program's weeks and days go to the left, the rest to the right. */
function dksGymPlaces(kids){
  const at=s=>kids.findIndex(e=>e.matches(s)), hero=kids.findIndex(e=>e.matches('.hero')), strip=at('#hstrip'), P={top:[],left:[],right:[],gone:[],own:''};
  if(hero<0){   // no program
    const cards=kids.filter(e=>e.matches('.card')&&e.querySelector('[onclick*="how"]')), imp=kids.filter(e=>e.matches('[onclick*="progImport"]')), away=cards.concat(imp,kids.filter(e=>e.matches('.traincal,.bento,#nohist')));
    P.gone=away;P.right=kids.filter(e=>away.indexOf(e)<0);P.own=dksStart();return P;
  }
  const next=kids[hero].hasAttribute('data-next'), man=at('#trainmanage');
  kids.forEach(function(e,n){
    if(e.matches('#plansentry,#pdline'))P.right.push(e);
    else if(n<hero)P.top.push(e);
    else if(n===hero)(next?P.gone:P.top).push(e);
    else if(e.matches('.traincal,.bento,#hstrip')||n===strip-1)P.gone.push(e);
    else(man>=0&&n>=man?P.right:P.left).push(e);
  });
  return P;
}
/* Bike, Run, Swim: planning ahead, thresholds and what is managed stay as they are. */
function dksEndPlaces(kids){
  /* g: Start and logging a finished one, first on the phone since 28 Dec; here they head the left column. The left column ends where the
     form tiles begin (this page has its own form), or after the last workouts. */
  const P={top:[],left:[],right:[],gone:[],own:''}, p=kids.findIndex(e=>e.querySelector('#sportplan')), c=kids.findIndex(e=>e.querySelector('.calb')), g=kids.findIndex(e=>e.querySelector('#sportgo')),
    f=kids.findIndex(e=>e.querySelector('[onclick*="\'form\'"]')), log=f>p?f-1:Math.max(p,c,kids.findIndex(e=>e.querySelector('.actlist')));
  /* Today's ready workout of a day with no programme (sportFree, ui/sport-day-card.js): its place, its Start and «Another» are
     the phone's first card, so the wide page keeps the card itself at the head of its main column rather than putting it away */
  const free=kids.findIndex(e=>e.querySelector('#spdcard.free'));
  kids.forEach(function(e,n){
    if(n===free)P.top.push(e);
    else if(n===g)P.left.push(e);
    else if(n<p||e.querySelector('.calb')||e.querySelector('.actlist')||n===log+1&&e.querySelector('[onclick*="\'form\'"]'))P.gone.push(e);
    else if(n<=log)(n===c+1&&e.querySelector('[onclick*="calItem"]')?P.gone:P.left).push(e);
    else P.right.push(e);
  });
  return P;
}
/* The place of the keyboard outlives a redraw: the same button takes the focus back. */
function dksAfter(){
  const S=dksS(), a=document.activeElement; if(!S.fk||a&&a!==document.body)return;
  const e=[].find.call(document.querySelectorAll('.dsp [data-k]'),x=>x.dataset.k===S.fk); if(e)e.focus({preventScroll:true});
}

/* ---------- mouse and keys ---------- */
const dksOn=()=>DKS_ON&&!!document.querySelector('#view .dsp')&&!document.getElementById('scrim');
const dksIt=e=>e.target.closest&&e.target.closest('.dsp [data-id]'), dksCell=e=>e.target.closest&&e.target.closest('.dsp :is(.day,.md)');
function dksTipShut(){clearTimeout(DKSTIP);const n=document.querySelector('.dsp-tip');if(n)n.remove()}
/* What is behind a card, on a pause of the mouse; the same stands in the chosen workout below. */
function dksTip(el){
  dksTipShut(); if(!el||DKSDRAG||dksS().mv)return;
  DKSTIP=setTimeout(function(){
    const i=el.isConnected&&!document.querySelector('.dsp-menu')&&dksFind(el.dataset.id,el.dataset.d); if(!i)return;
    const m=dksMeso(i.plan), z=dksSize(i), row=(a,b)=>'<div><span>'+esc(a)+'</span><span>'+esc(b)+'</span></div>', n=document.createElement('div'), ex=i.fact&&i.fact.k==='sess'?(i.fact.rec.entries||[]).filter(e=>workSets(e).length).map(e=>[exTitle(e.exId),t('cal.sets',{n:workSets(e).length})]):m?m.days[i.plan.meso.d].slots.map((s,k)=>[exTitle(s.exId),[plannedSets(m,i.plan.meso.d,k,i.plan.meso.w),calReps(s)].filter(Boolean).join(' × ')]):[];
    n.className='dsp-tip';n.setAttribute('aria-hidden','true');
    n.innerHTML=tr('<b>'+esc(dksName(i))+'</b><p>'+esc([calLong(i.date),dksTime(i),t(CAL_ST[i.st]).toLowerCase()].filter(Boolean).join(', '))+'</p>'+(z.load||z.plan?row(t('dsport.cLoad'),z.load?z.plan?t('dsport.timeOf',{a:dksN(z.load),b:dksN(z.plan)}):dksN(z.load):dksN(z.plan)):'')+(z.dist?row(t('dsport.cDist'),t('cal.km',{v:fmtNum(Math.round(z.dist*10)/10)})):'')+ex.map(x=>row(x[0],x[1])).join(''));
    document.body.appendChild(n); const r=el.getBoundingClientRect(), q=n.getBoundingClientRect();
    n.style.left=(r.right+10+q.width<innerWidth?r.right+10:r.left-10-q.width)+'px';n.style.top=Math.max(8,Math.min(r.top,innerHeight-q.height-8))+'px';
  },450);
}
/* One day this way with the keys, while a workout is being moved. */
function dksWalk(n){
  const S=dksS(), from=dksFrom(); let d=addDays(S.mv.at||(S.mv.d>from?S.mv.d:from),S.mv.at?n:0); if(d<from)d=from;
  S.mv.at=d;calBlockNav().ws=weekStart(d);dksDraw();const b=[].find.call(document.querySelectorAll('.dsp .put'),x=>x.dataset.k==='put'+d);if(b)b.focus({preventScroll:true});
}
function dksKeys(e){
  const menu=document.querySelector('.dsp-menu'), k=e.key;
  if(menu){
    const l=[].slice.call(menu.querySelectorAll('button')), n=l.indexOf(document.activeElement);
    if(k==='Escape'||k==='Tab'){e.preventDefault();dksMenuShut()}else if(k==='ArrowDown'||k==='ArrowUp'){e.preventDefault();l[(n+(k==='ArrowDown'?1:-1)+l.length)%l.length].focus()}
    return;
  }
  if(!dksOn()||NAV.length||TAB!=='train'||e.metaKey||e.ctrlKey||e.altKey)return;
  const S=dksS(), el=e.target, side=k==='ArrowRight'?1:k==='ArrowLeft'?-1:0;
  if(k==='Escape'){if(S.mv){e.preventDefault();dksMove(null)}else if(el.id==='dksq'&&el.value){e.preventDefault();el.value='';dksFindIn(el)}return}
  if(el.closest&&el.closest('input,textarea,select,[contenteditable]'))return;
  const tab=el.closest&&el.closest('.dsp .tab');
  if(tab&&side){e.preventDefault();const l=[].slice.call(tab.parentNode.children), to=l[(l.indexOf(tab)+side+l.length)%l.length].dataset.scope;S.fk='t'+to;dksTab(to);return}
  if(S.mv&&side){e.preventDefault();dksWalk(side);return}
  const it=dksIt(e);
  if(it&&side&&actRange()==='w'){e.preventDefault();const l=[].slice.call(document.querySelectorAll('.dsp .board .it')), o=l[l.indexOf(it)+side];if(o)o.focus()}
  else if(k==='/'){const q=document.getElementById('dksq');if(q){e.preventDefault();q.focus()}}
}
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('keydown',dksKeys);
  document.addEventListener('focusin',e=>{const n=e.target.closest&&e.target.closest('.dsp [data-k]');dksS().fk=n?n.dataset.k:''});
  document.addEventListener('focusout',e=>{const n=e.target;setTimeout(()=>{if(n.isConnected&&document.activeElement===document.body)dksS().fk=''},0)});
  document.addEventListener('pointerdown',e=>{dksTipShut();if(!(e.target.closest&&e.target.closest('.dsp-menu')))dksMenuShut()});
  document.addEventListener('mouseover',e=>{if(!dksOn())return;const n=e.target.closest&&e.target.closest('.dsp .it');if(n!==DKS.hov){DKS.hov=n;dksTip(n)}});
  document.addEventListener('scroll',()=>{dksTipShut()},{passive:true});
  document.addEventListener('contextmenu',e=>{const n=dksOn()&&dksIt(e);if(!n)return;e.preventDefault();dksMenu(n,n.dataset.id,n.dataset.d,e.clientX,e.clientY)});
  document.addEventListener('dragstart',e=>{const n=dksOn()&&dksIt(e);if(!n||n.getAttribute('draggable')!=='true')return;dksTipShut();DKSDRAG={k:n.dataset.id,d:n.dataset.d,copy:false,at:''};dksS().mv=DKSDRAG;e.dataTransfer.setData('text/plain','');e.dataTransfer.effectAllowed='move';
    const from=dksFrom();document.querySelectorAll('.dsp :is(.day,.md)').forEach(x=>x.classList.toggle('no',x.dataset.d<from));setTimeout(()=>{if(DKSDRAG)n.classList.add('drag')},0)});   // after the browser has taken its picture of it: the place is then empty
  document.addEventListener('dragover',e=>{if(!DKSDRAG)return;const c=dksCell(e), ok=c&&!c.classList.contains('no');document.querySelectorAll('.dsp .drop').forEach(x=>{if(x!==c)x.classList.remove('drop')});if(ok){e.preventDefault();c.classList.add('drop')}});
  document.addEventListener('drop',e=>{if(!DKSDRAG)return;const c=dksCell(e);DKSDRAG=null;e.preventDefault();if(c&&!c.classList.contains('no'))dksPut(c.dataset.d);else dksMove(null)});
  document.addEventListener('dragend',()=>{if(DKSDRAG){DKSDRAG=null;dksMove(null)}});
}
DESK_PLANS.train=v=>dkSport(v)||dkEndur(v);

/* ---------- the sidebar: the pages of Sport under its name ---------- */
const DKS_SIDE=[
  {k:'plans',l:()=>t('plans.title'),on:/^plans$/,go:()=>go('plans')},
  {k:'exList',l:()=>t('tabsc.exercises'),on:/^(exList|ex|lib)$/,go:()=>go('exList')},
  {k:'meso',l:()=>t('dsport.planVol'),show:()=>!!dksProg(),on:/^mesoEdit$/,go:()=>go('mesoEdit',{id:dksProg().id})},
  {k:'gear',l:()=>t('gear.title'),show:()=>GEAR_OPEN,on:/^gear/,go:()=>go('gear')}];
function dksSideGo(k){const x=DKS_SIDE.find(i=>i.k===k);NAV=[];x.go()}
/* Called by renderTabs(): stands after the Sport tab, seen from 1280 px while Sport is open (index.html). */
function dksSide(bar){
  const b=bar.querySelector&&bar.querySelector('button[data-tab="train"]'); if(!b||!b.insertAdjacentElement)return;
  let e=bar.querySelector('.tsub'); const l=DKS_ON?DKS_SIDE.filter(x=>!x.show||x.show()):[], cur=NAV.length?NAV[NAV.length-1].screen:'';
  const h=l.map(x=>'<button type="button" data-sub="'+x.k+'"'+(x.on.test(cur)?' aria-current="true"':'')+' onclick="dksSideGo(\''+x.k+'\')">'+esc(x.l())+'</button>').join('');
  if(!h){if(e)e.remove();return}
  if(!e){e=document.createElement('div');e.className='tsub';b.insertAdjacentElement('afterend',e)}
  if(e.__h!==h){e.__h=h;e.innerHTML=h}
}
