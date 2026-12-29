/* OVERHUMAN — the day card on Sport: one block, one day, one Start (Ivan, 22 Dec: «От, один найкраще виглядає»)

   What it says, in his order: the day of the plan and its name, the gym (a tap chooses or edits it), exercises, sets and
   minutes, how the muscles are (a tap opens the short soreness check), Start and Another day. The mannequin shows what
   the day trains, what hurts in red. A day between two workouts is a rest day (domain/week-flow.js planToday).
   The name never runs into the figure: it has a column of its own and dyFit() picks the size that fits it. */

/* Which half and which side of the body: a leg day shows the legs, what hurts is turned to the front. */
function dyLook(m,i){
  const w={};
  dayMuscles(m,i).forEach(k=>{const s=soreNow(k), l=s?s.level:0;w[k]=l===2?'hurt':l===1?'near':1});
  return dyTurn(w);
}
/* The workout done today: what it really trained, not what its day in the plan holds. */
function dyDid(m){
  const w={}, d=today();
  (ST.sessions||[]).forEach(s=>{if(s.mesoId===m.id&&s.date===d)Object.keys(sessMuscles(s)).forEach(k=>{w[k]=1})});
  return dyTurn(w);
}
function dyTurn(w){
  const legs=MUS_GROUPS.find(G=>G.k==='legs').mus, ks=Object.keys(w), sore=ks.filter(k=>w[k]!==1), look=sore.length?sore:ks;
  const seen=side=>look.filter(k=>BPL_PATH[bplSex()+(side==='b'?'-back':'-front')][k]).length;
  return{w:w,side:seen('b')>seen('f')?'b':'f',low:ks.length>0&&ks.filter(k=>legs.indexOf(k)>=0).length*2>ks.length};
}
/* The light sheet ends below the hips and is violet only (bplBody): a leg day needs the legs whole (Ivan, 23 Dec: «Обрізало
   ноги і купа вільного місця»), and what hurts needs its red. */
const dyHow=L=>L.low||Object.keys(L.w).some(k=>L.w[k]!==1)?undefined:'lite';
/* The name in two lines at most, each whole inside the column beside the figure: 34 px down to 16. The width is the real
   one of the letters, not a guess, in whatever font the phone has at hand (Ivan, 22 Dec: «ламається upper, переноситься R»). */
let DY_CTX=null;
function dyWide(s,fs,w){
  if(!DY_CTX){const c=document.createElement('canvas');DY_CTX=c.getContext&&c.getContext('2d')}
  if(!DY_CTX)return s.length*fs*.6;   // nowhere to measure letters: an average one
  DY_CTX.font=(w||800)+' '+fs+'px '+getComputedStyle(document.body).fontFamily;
  return DY_CTX.measureText(s).width;
}
/* How many lines the words take at this size in a column this wide; 9 when one word alone does not fit. */
function dyLines(name,fs,col,w){
  let lines=1,line='';
  return String(name).trim().split(/\s+/).every(function(s){
    if(dyWide(s,fs,w)>col)return false;
    if(line&&dyWide(line+' '+s,fs,w)>col){lines++;line=s}else line=line?line+' '+s:s;
    return true})?lines:9;
}
const dyCol=k=>{const W=Math.min(window.innerWidth,430);return W-76-Math.min(206,W*.53)*k-4};
function dyFit(name,low){
  const col=dyCol(low?.92:.72);
  for(let fs=34;fs>16;fs--)if(dyLines(name,fs,col)<=2)return fs;
  return 16;
}
/* The gym on one line, 15 px down to 12.5; a longer one on two, each word whole. The pin, the arrow and their gaps take 44 px. */
function dyGymFs(name){
  const col=dyCol(.84)-44;
  for(let fs=15;fs>=12.5;fs-=.5)if(dyLines(name,fs,col,600)===1)return fs;
  for(let fs=15;fs>11;fs-=.5)if(dyLines(name,fs,col,600)<=2)return fs;
  return 11;
}
const dyName=(name,low)=>'<h3 class="dc-name" style="font-size:'+dyFit(name,low)+'px">'+esc(name)+'</h3>';
const dyDay=n=>'<div class="dy-n">'+esc(t('train.dayN',{n:n}))+'</div>';

/* How the muscles of the day are: {k, title, sub}. What the person said today stands above the hours. */
function dyCond(m,i,why,sore){
  const ks=dayMuscles(m,i), rec=muscleTiredness(), lvl=k=>{const s=soreNow(k);return s?s.level:-1};
  const list=a=>a.map(mn).join(', '), sub=a=>t(a.length<ks.length?'sore.restReady':'sore.rate');
  const hard=ks.filter(k=>lvl(k)===2), bit=ks.filter(k=>lvl(k)===1), wait=ks.filter(k=>rec[k]&&lvl(k)<0);
  if(hard.length)return{k:'bad',title:t('sore.isHard',{mus:list(hard)}),sub:sub(hard.concat(bit))};
  const moved=c=>Object.assign(c,{sub:t('sore.soToday',{day:dayBare(m.days[i].name)}),why:true});
  if(!bit.length&&why.length)return moved(sore?{k:'warn',title:t('sore.isHard',{mus:list(why)})}:{k:'warn',title:t('sore.isWait',{mus:list(why)})});
  if(bit.length)return{k:'warn',title:t('sore.isBit',{mus:list(bit)}),sub:sub(bit)};
  if(wait.length)return{k:'warn',title:t('sore.isWait',{mus:list(wait)}),sub:t('sore.rate')};
  /* the muscles are ready, and the morning's readings say otherwise: the same verdict as the recovery card on Health
     (domain/one-week.js wkoReady; check 8 of 28 Dec: Sport said "Ready to start" while Health said to take it easy) */
  const R=WKO_ON.verdict&&typeof wkoReady==='function'?wkoReady():null;
  if(R&&R.known&&R.word!=='go'){const D=wkoDay(), cut=R.word==='easy'&&D.sets&&D.sets.after<D.sets.before;
    return{k:'warn',title:t(R.word==='easy'?'rec.vEasyT':'rec.vCarefulT'),sub:cut?t('rec.vEasySets',{n:D.sets.after,of:D.sets.before}):t(R.word==='easy'?'rec.vEasyS2':'rec.vCarefulS2')}}
  return{k:'ok',title:t('sore.isOk'),sub:t('sore.canGo')};
}
function dyCondRow(m,w,i){
  /* Why this day and not the next in order. When cardio alone moved it, the line about the legs says so (ready-hint.js). */
  const r=weekRecDay(m,w), all=openDaysAllSore(m,w), legs=typeof legsWhy==='function'?legsWhy(m,w):null;
  const c=dyCond(m,i,r.passed>=0&&!(legs&&legs.only)?r.because:[],r.sore);
  let h='<button type="button" class="dy-c '+c.k+'" id="sorechk" onclick="soreSheet(1)">'+icon(c.k==='ok'?'check':'warn',20)+
    '<span><b>'+esc(c.title)+'</b><small'+(c.why?' id="recwhy"':'')+'>'+esc(c.sub)+'</small></span>'+icon('fwd',14)+'</button>';
  if(all.length)h+='<p class="tiny warnline" id="soreadvice">'+esc(t('sore.allSore',{list:all.map(mn).join(', ')}))+'</p>';
  return h;
}
const dyOther=(m,wide)=>'<button class="btn '+(wide?'block ':'')+'dc-other" id="otherday" onclick="otherDaySheet(\''+m.id+'\')">'+esc(t('train.otherDay'))+'</button>';

/* The next workout under the figure, on one line there: 22 px down to 16. The card's own padding takes 76 px of the width. */
function dyNextFs(name){
  const col=Math.min(window.innerWidth,430)-76;
  for(let fs=22;fs>16;fs--)if(dyLines(name,fs,col)===1)return fs;
  return 16;
}
const dyFigure=L=>'<div class="dy-pic" aria-hidden="true">'+bplBody(L.side,L.w,undefined,undefined,dyHow(L))+'</div>';

/* i: the recommended day, -1 when the week has nothing open. */
function gymDayCard(m,w,i){
  const d=m.days[i], P=planToday(m,w), name=dayBare(d.name);
  if(P.rest){
    /* The armchair is for a day of rest; the day of a workout keeps the mannequin, with what was trained (Ivan, 26 Dec:
       «Тут фото не відповідає тренуванню»). */
    const n=weekRecDay(m,w,Date.now()+P.left*864e5).day, D=P.done?dyDid(m):null, next=dayBare(m.days[n<0?i:n].name);
    return'<div class="hero dc dy '+(D?'done'+(D.low?' low':''):'rest')+'" data-next="'+(n<0?i:n)+','+w+'">'+
      (D?dyFigure(D):'<div class="dy-pic" aria-hidden="true"><img class="gy-sc" src="/img/places/armchair.webp" alt=""></div>')+'<div class="dy-in">'+
      dyDay(P.day)+(D?dyName(t('train.restDone'),D.low):dyName(t('train.rest')))+
      '<div class="dy-next"><span>'+esc(P.left===1?t('train.restNext1'):t('train.restNextN',{n:P.left}))+'</span><b'+(D?' style="font-size:'+dyNextFs(next)+'px"':'')+'>'+esc(next)+'</b></div>'+
      /* the gym rests for a start of today or tomorrow (domain/week-flow.js weekRaceRest): said in one line */
      (WKO_ON.why&&P.race&&!D?'<div class="tiny muted" id="restrace">'+esc(t('ready.restRace',{sport:smoName(P.race.sport),when:t(P.race.date===today()?'ready.dayLater':'ready.dayTomorrow')}))+'</div>':'')+'</div>'+
      '<div class="dy-act one">'+dyOther(m,true)+'</div></div>';
  }
  const ex=(d.slots||[]).length, start=label=>'<button class="btn primary wkstart" onclick="startDay(\''+m.id+'\','+i+','+w+')">'+esc(label)+'</button>';
  if(!ex)return'<div class="hero dc dy empty" data-next="'+i+','+w+'"><div class="dy-in">'+dyDay(P.day)+dyName(name)+gyDayPin()+'<div class="tiny muted">'+esc(t('train.emptyHint'))+'</div></div>'+
    '<div class="dy-act one">'+start(t('train.emptyStart'))+'<button class="btn" onclick="go(\'mesoEdit\',{id:\''+m.id+'\'})">'+esc(t('train.emptyFill'))+'</button></div></div>';
  /* A slot in a block carries no set count: this week's number comes from its ramp (plannedSets). */
  const sets=d.slots.reduce((a,x,si)=>a+(illPlanned(m,i,si,w)||0),0), L=dyLook(m,i), more=openDays(m,w).length>1;
  return'<div class="hero dc dy'+(L.low?' low':'')+'" data-next="'+i+','+w+'">'+dyFigure(L)+'<div class="dy-in">'+
    dyDay(P.day)+dyName(name,L.low)+gyDayPin()+dayFigures(m,i,w,ex,sets)+'</div>'+dyCondRow(m,w,i)+
    /* The legs after cardio and today's budget (🧠 ui/ready-hint.js). */
    (typeof brainDayRows==='function'?brainDayRows(m,w,i):'')+
    '<div class="dy-act'+(more?'':' one')+'">'+start(t('train.startDay'))+(more?dyOther(m):'')+'</div></div>';
}
