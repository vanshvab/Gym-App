/* OVERHUMAN — screen: body
   Weight, the tape and progress photos in one place. Weight is a number a
   day and feeds the expenditure maths; the tape and the photos are a
   check-in every week or two that a person reads. Both were stored before
   this screen existed, but the only way in was a chart button and an import.

   The check-in has a day of the week the person picks. When it comes the
   app marks it (a badge on More and on the tile, a card at the top here, a
   banner once a day) and the server sends a push: at the chosen hour, twice
   more that day four hours apart, then once on each of the next two days,
   and never again for that round once the tape has been written.

   Photos never leave the device: IndexedDB, as workout photos (photos.js).
   Layer rule: files under domain/ and core/ never touch the DOM.          */

const BP_POSES=['front','side','back'];
const MS_MAIN=['waist','chest','hips','shoulder','bicepR','thighR'];
const WD_NAMES=['Понеділок','Вівторок','Середа','Четвер','Пʼятниця','Субота','Неділя'];

/* ---------- when the check-in is due ---------- */
/* The coming measurement weekday, for its wake time (no history needed). */
function msDueRaw(day){let d=today();const k=typeof day==='number'?day:6;for(let i=0;i<7&&((new Date(d+'T00:00:00').getDay()+6)%7)!==k;i++)d=addDays(d,1);return d}
function msSet(){
  const s=ST.settings;
  /* The hour is My day's: an hour after getting up on the measurement day. */
  return {day:typeof s.msDay==='number'?s.msDay:6, hour:typeof dayMorningHour==='function'?dayMorningHour(msDueRaw(s.msDay)):9,
    every:s.msEvery===2?2:1, on:s.msRemind!==false};
}
const msLast=()=>{const a=msRows();return a.length?a[0].date:null};
const bpList=()=>ST.profile.bp||(ST.profile.bp=[]);
/* The check-in date this round: the chosen weekday, once the interval has
   nearly run since the last one (three days of slack either way, so a
   Saturday check-in done on Sunday does not push the next one a week). */
/* D13. The first day of anything at all: the earliest workout or weigh-in
   on record. A person who has measured nothing has nothing to be late for,
   so the first round is counted from when they started using the app and
   not from six days before they opened it — which is what put a red badge
   on the tab bar of a brand-new install, over a reminder about a
   measurement nobody had ever taken. */
function msStarted(){
  const days=[];
  (ST.sessions||[]).forEach(function(x){if(x&&x.date)days.push(x.date)});
  ((ST.profile||{}).bw||[]).forEach(function(x){const d=x&&(x.date||x.d);if(d)days.push(d)});
  days.sort();
  return days[0]||null;
}
/* The measuring day after `last`, the day the thing was last done (null: never). */
function msDueAfter(last){
  const s=msSet();
  const wd=x=>(new Date(x+'T00:00:00').getDay()+6)%7;
  /* Never measured: the clock starts at the first day of use, so the first
     reminder comes after a week of training rather than on the first
     screen. With nothing logged at all there is nothing to remind about. */
  const began=last?null:msStarted();
  if(!last&&!began){let d=today();while(wd(d)!==s.day)d=addDays(d,1);if(d<=today())d=addDays(d,7);return d}
  let d=last?addDays(last,s.every*7-3):addDays(began,s.every*7-3);
  while(wd(d)!==s.day)d=addDays(d,1);
  /* A round that went by without a check-in does not stay in the past: once
     its two catch-up days are over, the next one is the chosen weekday from
     today. (It used to keep pointing at a Sunday weeks ago, so the screen
     promised "next: 8 Nov" in December and the server, past its window,
     sent nothing.) */
  if(d<addDays(today(),-2)){d=today();while(wd(d)!==s.day)d=addDays(d,1)}
  return d;
}
const bpLast=()=>{const a=bpList().filter(r=>r&&r.date&&Array.isArray(r.poses)&&r.poses.length).map(r=>r.date).sort();return a.length?a[a.length-1]:null};
/* The tape and the photos, each on its own clock (Ivan, 22 Dec: «separate dates»); a skip counts as that day
   (domain/checkin.js). */
const tapeDue=()=>msDueAfter(ckLater(msLast(),ckSkipped('tape')));
const photoDue=()=>msDueAfter(ckLater(bpLast(),ckSkipped('photo')));
/* The round as the reminder, the badge and the "Time to measure" card know it: either of the two done answers
   it, as it always did, and so does putting off everything of it the person has on screen. */
function msDue(){
  const put=[['ms','tape'],['bp','photo']].filter(x=>typeof cardOn!=='function'||cardOn(x[0])).map(x=>ckSkipped(x[1]));
  const skip=put.length&&put.every(Boolean)?put.sort()[0]:null;
  return msDueAfter(ckLater(ckLater(msLast(),bpLast()),skip));
}
const msIsDue=()=>msDue()<=today();

/* ---------- the screen ---------- */
function viewBody(){
  let h=bodyDue();
  h+=bodyWeight()+bodyTape()+bodyFat()+bodyRecomp()+bodyPhotos()+bodyRemind();   // «Склад тіла» under Body fat (Ivan, 21 Dec; ui/screen-bfai.js)
  /* On the kit: the icon Back and the title like every other screen (design audit V12). */
  return uiScreen({title:'Тіло',body:'<div class="bodyscr">'+h+'</div>'});
}

/* "Time to measure", when it is: its own function so the new design's Health
   draws the same card (ui/screen-health.js). */
function bodyDue(){
  if(!msIsDue())return'';
  /* It has to read as "do this today" (Ivan, 20 Dec: «воно зливається з фоном»):
     the same red "!" as the tab's badge on the ruler, "Today" over the title, and
     how long ago the last check-in was. Ivan's pick, variant A. */
  /* Only the photos due (the tape has its own later day): the title and the line under it speak of the photos. */
  const T=today(), pics=(typeof cardOn!=='function'||cardOn('bp'))&&photoDue()<=T&&tapeDue()>T;
  const s=msSet(), last=pics?bpLast():[msLast(),(bpList()[0]||{}).date].filter(Boolean).sort().pop();
  const n=last?Math.round((new Date(today()+'T00:00:00')-new Date(last+'T00:00:00'))/864e5):0;
  const sub=last?t('body.dueLast',{date:fmtD(last),n:n}):pics?t('checkin.never'):t(s.every===2?'body.dueEvery2':'body.dueEvery1');
  return'<div class="card bdue"><span class="metic bdue-ic">'+icon('ruler',20)+'<i class="badge bdue-bang" role="img" aria-label="'+esc(t('body.dueBadge'))+'">!</i></span>'+
    '<div class="grow"><em class="bdue-day">'+esc(t('body.dueToday'))+'</em><b>'+esc(t(pics?'body.duePics':'body.dueTitle'))+'</b><span>'+esc(sub)+'</span></div>'+
    '<button class="btn sm primary" onclick="msSheet()">'+esc(t('body.dueStart'))+'</button></div>';
}
const bodyWeightPts=()=>(ST.profile.bw||[]).slice(0,60).reverse();
/* The weight's line; o.w and o.h draw it for a box of that size (a computer's, ui/desk-pages.js). */
const bodyWeightLine=(pts,o)=>lineChart(pts.map(b=>({l:fmtD(b.date),v:b.kg,date:b.date})),Object.assign({label:t('body.bwChart'),mark:(typeof cycleMarks==='function'?cycleMarks(pts):[])},o));
function bodyWeight(){
  const bw=ST.profile.bw||[], last=bw[0], wp=weightPace(), pts=bodyWeightPts();
  let h='<div class="sectitle">'+esc(tr('Вага'))+'</div><div class="card">'+
    '<div class="bhead"><div><b class="num">'+(last?fmtNum(last.kg,{maximumFractionDigits:1}):'—')+'<small> '+esc(tr('кг'))+'</small></b>'+
    '<span>'+(last?esc(fmtD(last.date))+(wp?' · '+esc(tr(weightPaceText(wp))):''):esc(tr('ще не записано')))+'</span></div></div>'+
    '<div class="bwin"><input type="text" inputmode="decimal" autocomplete="off" step="0.1"  id="bwin" aria-label="'+esc(t('body.bwLabel'))+'" placeholder="'+(last?fmtNum(last.kg,{maximumFractionDigits:1}):'—')+'">'+
    '<button class="btn primary" onclick="bodyBW()">'+esc(tr('Записати'))+'</button></div>';
  if(pts.length>1)h+='<div class="chartbox" style="margin-top:14px">'+bodyWeightLine(pts)+'</div>'+
    (typeof cycleChartNote==='function'?cycleChartNote(pts):'');   // the dotted marks said once, and a way into the cycle
  else h+='<p class="tiny dim" style="margin:10px 0 0">'+esc(tr('Зважуйся зранку, після туалету, до їжі. Важить тренд, не окремий день.'))+'</p>';
  return h+'</div>';
}
/* id: the field it reads — the Weight card's, or the check-in's (ui/screen-checkin.js). Says whether it wrote. */
function bodyBW(id){
  const v=decNum($('#'+(id||'bwin')).value);
  if(!(v>25&&v<350)){toast('Введи вагу');return false}
  addBW(Math.round(v*10)/10);toast(tr('Вагу записано'));render();return true;
}

/* ---------- the tape (Measurements, design A — Ivan via the coordinator, 11 Dec) ----------
   Six sites as tiles: the value, the change with its unit against that SITE's
   own previous measurement (a check-in that skipped a site — 25 Oct held only
   the abdomen — is not "no change"), the date it is measured from, and a trend
   line over every check-in of that site. A change of 0 says "0 cm": it used to
   be left blank, so an unchanged waist (84 → 84) looked like a missing one.
   A tile opens that site's history. Good or bad is said only where the phase
   rules say it, from the data: the waist and the abdomen, on a cut or a bulk,
   for a change measured inside the current phase (see msTone). */
/* One site's history, newest first: only the check-ins that measured it. */
function msSeries(k){return msRows().filter(r=>r[k]!=null&&isFinite(+r[k])).map(r=>({d:r.date,v:+r[k]}))}
const msFmt=v=>fmtNum(v,{maximumFractionDigits:1});
/* "+1 cm", "−0.5 cm", "0 cm" — a true minus, the unit, and zero said as zero. */
function msDelta(d){const a=Math.round(Math.abs(d)*10)/10;return t('body.msDelta',{sign:d>0&&a?'+':d<0&&a?'−':'',n:msFmt(a)})}
/* The phase's own rule, and nothing past it: on a cut the waist (and the
   abdomen) going down is the fat going, up is the wrong way; on a bulk a waist
   that grows is the gain going to fat. Limbs get no verdict — they shrink on a
   cut too. Only a change whose earlier value was measured inside the current
   phase is read: a change that spans two phases says nothing about this one. */
function msTone(k,cur,prev){
  if(!(k==='waist'||k==='abdomen')||!prev)return'';
  const ph=(typeof curPhase==='function')?curPhase():null;
  if(!ph||!ph.start||prev.d<ph.start)return'';
  const d=Math.round((cur.v-prev.v)*10)/10; if(!d)return'';
  if(ph.kind==='cut')return d<0?'good':'bad';
  if(ph.kind==='bulk')return d>0?'bad':'';
  return'';
}
function msSpark(s){
  const v=s.slice().reverse().map(x=>x.v); if(v.length<2)return'';
  const W=96,H=24,mx=Math.max.apply(null,v),mn=Math.min.apply(null,v),r=(mx-mn)||1;
  const pts=v.map((y,i)=>[(i/(v.length-1)*(W-4)+2).toFixed(1),(H-2-(y-mn)/r*(H-4)).toFixed(1)]), last=pts[pts.length-1];
  return'<svg class="msspark" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+pts.map(p=>p.join(',')).join(' ')+
    '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>'+
    '<circle cx="'+last[0]+'" cy="'+last[1]+'" r="2.4" fill="currentColor"/></svg>';
}
function bodyTape(){
  const ms=msRows(), cur=ms[0];
  let h='<div class="sectitle">'+esc(tr('Заміри'))+'</div><div class="card">';
  if(!cur)return h+'<p class="sm muted" style="margin:0 0 12px">'+esc(t('food.msFirst'))+'</p>'+
    '<button class="btn block primary" onclick="msSheet()">'+icon('ruler',18)+esc(tr('Перші заміри'))+'</button></div>';
  const prevAll=ms[1]?ms[1].date:null;
  h+='<div class="mshead">'+esc(t('body.msLatest',{date:fmtD(cur.date)}))+(prevAll?' · '+esc(t('body.msVs',{date:fmtD(prevAll)})):'')+'</div>';
  /* a check-in on a water day of the cycle says so (ui/screen-cycle.js; rule E) */
  const cyt=typeof cycleTapeNote==='function'?cycleTapeNote(cur.date):'';
  if(cyt)h+='<p class="tiny dim">'+esc(cyt)+'</p>';
  h+='<div class="msgrid">'+MS_MAIN.filter(k=>cur[k]!=null).map(function(k){
    const s=msSeries(k), c=s[0], p=s[1], tone=msTone(k,c,p);
    const d=p?Math.round((c.v-p.v)*10)/10:null;
    return'<button type="button" class="mstile'+(tone?' '+tone:'')+'" onclick="msSite(\''+k+'\')"><span>'+esc(tr(mLabel(k)))+'</span>'+
      '<b class="num">'+msFmt(c.v)+'<small> '+esc(t('body.msCm'))+'</small></b>'+
      '<em class="num">'+(d==null?esc(t('body.msFirst')):esc(msDelta(d))+(p.d!==prevAll?' <i>'+esc(t('body.msSince',{date:fmtD(p.d)}))+'</i>':''))+'</em>'+
      msSpark(s)+'</button>';
  }).join('')+'</div>';
  const rest=MEASURE_KEYS.filter(k=>MS_MAIN.indexOf(k)<0&&cur[k]!=null);
  if(rest.length)h+='<details class="msmore"><summary><span><b>'+esc(tr('Усі заміри'))+'</b><small>'+esc(t('body.msMore',{n:rest.length,list:rest.slice(0,3).map(k=>tr(mLabel(k)).toLowerCase()).join(', ')}))+'</small></span><i aria-hidden="true">›</i></summary>'+rest.map(function(k){
    const s=msSeries(k), p=s[1];
    return'<div class="msline"><span>'+esc(tr(mLabel(k)))+'</span><b class="num">'+msFmt(cur[k])+' '+esc(t('body.msCm'))+'</b><em class="num">'+(p?esc(msDelta(s[0].v-p.v)):'')+'</em></div>';
  }).join('')+'</details>';
  if(ms.length>1)h+='<details class="msmore"><summary><span><b>'+esc(tr('Історія'))+'</b><small>'+esc(t('body.msChecks',{n:ms.length,date:fmtD(ms[ms.length-1].date)}))+'</small></span><i aria-hidden="true">›</i></summary>'+ms.slice(0,24).map(r=>
    '<button class="msline" onclick="msSheet(\''+r.date+'\')"><span>'+esc(fmtD(r.date))+'</span><b class="num">'+(r.waist!=null?esc(tr('Талія'))+' '+msFmt(r.waist):'')+'</b><em>›</em></button>').join('')+'</details>';
  h+='<button class="btn block" style="margin-top:12px" onclick="msSheet()">'+icon('plus',18)+esc(tr('Нові заміри'))+'</button>';
  return h+'</div>';
}
/* One site's history: every check-in that measured it, newest first, each
   with its change from the one before. Read only — editing a check-in is its
   own sheet, reached from History. */
function msSite(k){
  const s=msSeries(k);
  let h='<h3>'+esc(tr(mLabel(k)))+'</h3>'+(s.length>1?'<div class="mssite-sp">'+msSpark(s)+'</div>':'')+
    '<div class="mssite">'+s.map(function(x,i){const p=s[i+1];
      return'<div class="msline"><span>'+esc(fmtD(x.d))+'</span><b class="num">'+msFmt(x.v)+' '+esc(t('body.msCm'))+'</b><em class="num">'+(p?esc(msDelta(x.v-p.v)):'')+'</em></div>'}).join('')+'</div>';
  sheet(h);
}

/* ---------- body fat: the tape, the photo and both together ----------
   The main number is the combined estimate (domain/bodyfat.js bfCombine):
   the newest tape reading and the newest photo estimate, each brought to
   today along the weight change and weighed by how far each can be trusted.
   Under it, each source as it was taken; on the chart, a line for each and
   one for the combined. With nothing to go on it asks for the one missing
   piece. */
const bfOne=v=>fmtNum(v,{minimumFractionDigits:1,maximumFractionDigits:1});
function bodyFat(){
  const sex=SEX(), s=bfSummary(sex,HEIGHT(),ST.profile.ms), c=bfCombine(bfInputs());
  let h='<div class="sectitle">'+esc(t('body.bfTitle'))+'</div><div class="card" id="bfcard">';
  if(!c){
    const msg=s.need==='sex'?t('body.bfNeedSex'):s.need==='height'?t('body.bfNeedHeight'):sex==='f'?t('body.bfNeedF'):t('body.bfNeedM');
    return h+'<p class="sm muted bfneed">'+esc(msg)+'</p>'+bfaiEntry()+'</div>';
  }
  const both=c.parts.length>1;
  h+='<div class="bhead"><div><b class="num">'+bfOne(c.bf)+'<small> %</small></b>'+
      '<span>'+esc(both?t('body.bfComb',{se:bfOne(c.se)}):c.parts[0].kind!=='photo'?t('body.bfEst',{err:c.parts[0].se}):t('body.bfPhotoOnly',{se:bfOne(c.se)}))+'</span></div>'+
    '<button class="iconbtn bfinfo" aria-label="'+esc(t('body.bfInfoTitle'))+'" onclick="bfInfo()">'+uiInfoGlyph()+'</button></div>';
  const rows=[];
  c.parts.forEach(function(p){
    rows.push(uiRow({label:p.kind==='tape'?t('body.bfFromTape'):p.kind==='entered'?t('body.bfFromEntered'):p.kind==='scale'?t('body.bfFromScale'):t('body.bfFromPhoto'),sub:fmtD(p.date),
      value:p.kind!=='photo'?t('body.bfPm',{v:bfOne(p.v),se:p.se}):t('body.aiRange',{lo:fmtNum(p.lo),hi:fmtNum(p.hi)})}));
  });
  const wp=typeof weightPace==='function'?weightPace():null;
  if(wp)rows.push(uiRow({label:t('body.aiWeight'),value:weightPaceText(wp),cls:'k-wrapv'}));
  h+='<div class="bfparts">'+uiList(rows)+'</div>';
  if(c.apart)h+='<p class="sm bfaiwarn">'+esc(t('body.aiApart',{n:Math.round(c.gap)}))+'</p>';
  if(s.delta!=null&&!both)h+='<p class="sm bfdelta">'+
    esc(t('body.bfChange',{delta:(s.delta>0?'+':s.delta<0?'−':'')+bfOne(Math.abs(s.delta)),date:fmtD(s.since)}))+'</p>';
  h+=bfChart();
  return h+bfaiEntry()+'</div>';
}
/* Three lines on one date axis: combined (solid), tape (dashed), photo
   (dotted). Monochrome, told apart by the stroke and named in the legend. */
function bfChart(){
  const L=bfLines(bfInputs()), all=L.comb.concat(L.tape,L.photo);
  if(L.comb.length<2&&L.tape.length<2&&L.photo.length<2)return'';
  const days=all.map(x=>x.date).sort(), d0=days[0], d1=days[days.length-1], span=Math.max(1,bfDays(d0,d1));
  const vals=all.map(x=>x.v), mn=Math.min.apply(null,vals), mx=Math.max.apply(null,vals);
  /* Whole-number grid: the three labels are the values their lines stand at (14.7 was drawn on a line
     labelled 15). The span is even, so the middle line is whole too. */
  const mid=(mn+mx)/2, half=Math.max((mx-mn)/2,2)*1.15;
  let y0=Math.floor(mid-half), y1=Math.ceil(mid+half); if((y1-y0)%2)y1++;
  const W=320,H=130,Lm=34,R=8,T=10,B=22;
  const X=d=>Lm+bfDays(d0,d)/span*(W-Lm-R), Y=v=>T+(1-(v-y0)/(y1-y0))*(H-T-B);
  const path=(pts,dash,w,op)=>pts.length?'<path d="'+pts.map((p,i)=>(i?'L':'M')+X(p.date).toFixed(1)+' '+Y(p.v).toFixed(1)).join(' ')+'" fill="none" stroke="currentColor" stroke-width="'+w+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+' opacity="'+op+'" stroke-linecap="round" stroke-linejoin="round"/>'+
    pts.map(p=>'<circle cx="'+X(p.date).toFixed(1)+'" cy="'+Y(p.v).toFixed(1)+'" r="2.2" fill="currentColor" opacity="'+op+'"/>').join(''):'';
  let g='';[0,.5,1].forEach(f=>{const v=y0+(y1-y0)*f,y=Y(v).toFixed(1);
    g+='<line x1="'+Lm+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" stroke="currentColor" stroke-width=".5" opacity=".18"/>'+
       '<text x="'+(Lm-5)+'" y="'+(+y+3.5)+'" font-size="11" text-anchor="end" fill="currentColor">'+fmtNum(v,{maximumFractionDigits:0})+'</text>'});
  g+='<text x="'+Lm+'" y="'+(H-6)+'" font-size="11" fill="currentColor">'+esc(fmtD(d0))+'</text><text x="'+(W-R)+'" y="'+(H-6)+'" font-size="11" text-anchor="end" fill="currentColor">'+esc(fmtD(d1))+'</text>';
  const key=(dash,txt)=>'<span class="bfkey"><svg width="22" height="8" aria-hidden="true"><line x1="1" y1="4" x2="21" y2="4" stroke="currentColor" stroke-width="2"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/></svg>'+esc(txt)+'</span>';
  return'<div class="chartbox bfchart"><svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(t('body.bfChart'))+'">'+g+
    path(L.tape,'5 4',1.5,.7)+path(L.photo,'1.5 3.5',1.5,.7)+path(L.comb,'',2.4,1)+'</svg>'+
    '<div class="bflegend">'+key('',t('body.bfLineComb'))+(L.tape.length?key('5 4',t('body.bfFromTape')):'')+(L.photo.length?key('1.5 3.5',t('body.bfFromPhoto')):'')+'</div></div>';
}
/* The way to the photo estimate: off until the person turns it on there. */
function bfaiEntry(){
  const l=Array.isArray(ST.profile.bfAi)?ST.profile.bfAi:[], last=l[0];
  return'<div class="bfailink">'+uiList([uiRow({label:t('body.aiRow'),value:ST.settings.bfAiOn!==true?t('body.aiOff'):last?t('body.aiRange',{lo:fmtNum(last.lo),hi:fmtNum(last.hi)}):'',chev:true,onclick:"go('bfAi')"})])+'</div>';
}
/* Where each number comes from, how rough each is, and why they differ. */
function bfInfo(){
  const sex=SEX(), c=bfCombine(bfInputs());
  let h='<h3>'+esc(t('body.bfInfoTitle'))+'</h3>';
  if(c)h+='<p class="sm"><b>'+esc(t('body.bfRange',{bf:bfOne(c.bf),lo:bfOne(Math.max(0,c.bf-c.se)),hi:bfOne(c.bf+c.se)}))+'</b></p>';
  h+='<p class="sm muted">'+esc(t('body.bfInfoTape',{err:sex==='f'?BF_ERR.f:BF_ERR.m}))+'</p>'+
    '<p class="sm muted">'+esc(t('body.bfInfoPhoto'))+'</p>'+
    '<p class="sm muted">'+esc(t('body.bfInfoComb'))+'</p>'+
    '<p class="sm muted">'+esc(t('body.bfInfoWhy'))+'</p>'+
    '<p class="sm muted">'+esc(sex==='f'?t('body.bfSitesF'):t('body.bfSitesM'))+'</p>';
  sheet(h);
}

/* One sheet for a whole check-in: the date, every site with the last value
   as its placeholder, and the three photos underneath. Only what is typed is
   written — a day where only the waist was measured keeps the rest blank. */
/* The «Time to measure» card leads to the check-in, where the tape is one of three (Ivan, 22 Dec). The card's own
   markup is held as it was photographed (test/block-moved.test.js), so the sheet it names decides: a tap that came
   from the card opens the check-in, every other caller (Body, Strategy, the tab shortcut, the camera's Back, a draft
   carried on, the check-in itself) gets the tape. */
const msFromDue=()=>{const e=typeof window!=='undefined'&&window.event, el=e&&e.target;return !!(el&&el.closest&&el.closest('.bdue'))};
function msSheet(date){
  if(!date&&msFromDue()){go('checkin');return}
  const d=date||today(), ms=msRows(), saved=ms.find(r=>r.date===d)||{}, prev=ms.find(r=>r.date<d)||ms[0]||{};
  /* What was typed before the sheet showed a photo's menu comes back as it was. */
  const row=MSDRAFT&&MSDRAFT.date===d?Object.assign({},saved,MSDRAFT.vals):saved;
  let h='<h3>'+esc(tr(date?'Заміри':'Нові заміри'))+'</h3>'+
    '<div class="field"><span>'+esc(tr('Дата'))+'</span>'+dtField('ms_d',{kind:'date',value:d,max:today()})+'</div>'+
    '<p class="tiny dim" style="margin:8px 0 12px">'+esc(tr('Зранку, до їжі, стрічка щільно, але без затискання. Обидві сторони окремо.'))+'</p>'+
    '<div class="msform">'+MEASURE.map(function(m){
      const k=m[0];
      return'<label><span>'+esc(tr(m[1]))+'</span><input type="text" inputmode="decimal" autocomplete="off" step="0.1"  id="ms_'+k+'" value="'+(row[k]!=null?row[k]:'')+'" placeholder="'+(prev[k]!=null?prev[k]:'—')+'"><i>'+esc(tr('см'))+'</i></label>';
    }).join('')+
    '<label><span>'+esc(tr('Жир, %'))+'</span><input type="text" inputmode="decimal" autocomplete="off" step="0.1"  id="ms_fat" value="'+(row.fat!=null?row.fat:'')+'" placeholder="'+(prev.fat!=null?prev.fat:'—')+'"><i>%</i></label></div>'+
    '<div class="sectitle" style="margin-top:18px">'+esc(tr('Фото'))+'</div>'+bpSlots(d)+
    '<button class="btn block primary" style="margin-top:16px" onclick="msSave()">'+esc(tr('Зберегти'))+'</button>';
  sheet(h);hydratePhotos();
  /* Everything typed in here is kept as it is typed, and again the moment the
     page is hidden, and comes back after a restart — one line, the shared
     layer in ui/form-draft.js. The draft is named after the day, so two
     check-ins never fill each other in. The photos already survive on their
     own: bpStore writes each one the moment it is picked, and the date coming
     back with the form is what brings them with it. */
  uiFormDraft('ms:'+d,'#scrim');
}
/* The typed values while the same sheet shows a photo's menu (rule 11: the
   next step replaces the sheet's content, never a popup over it). Held for
   this session; keeping it across closing the app is the shared draft
   mechanism's job (🧩). Cleared once saved. */
let MSDRAFT=null;
function msGather(){
  const d=msDate(), vals={};
  MEASURE_KEYS.concat(['fat']).forEach(function(k){const el=$('#ms_'+k);if(el&&el.value!=='')vals[k]=el.value});
  return{date:d,vals:vals};
}
/* How to reopen this form when the app offers to carry on with it. */
if(typeof uiFormDef==='function')uiFormDef('ms',{title:'Нові заміри',open:function(f){
  TAB='me';NAV=[{screen:'body',params:{}}];render();msSheet(f&&f.ms_d?f.ms_d:null);
}});
function msSave(){
  const d=$('#ms_d').value||today(), rec={date:d}; let n=0;
  MEASURE_KEYS.concat(['fat']).forEach(function(k){
    const el=$('#ms_'+k); if(!el||el.value==='')return;
    const v=decNum(el.value); if(v>0&&v<300){rec[k]=Math.round(v*10)/10;n++}
  });
  const hasPh=bpList().some(x=>x.date===d);
  if(!n&&!hasPh){toast('Введи хоча б один замір');return}
  if(n)addMeasure(rec);
  MSDRAFT=null;
  /* Saved, so the draft has done its job. */
  if(typeof uiFormDone==='function')uiFormDone('ms:'+d);
  save();closeSheet();toast(tr('Заміри збережено'));
  if(typeof remindSync==='function')remindSync();
  render();
}

/* ---------- progress photos ----------
   This card shows the newest day against an earlier one; the full compare
   (one pose, a slider) and the in-app camera with its pose guide are screens
   of their own (ui/screen-bphoto.js). */
const bpId=(d,p)=>'bp-'+d+'-'+p;
/* The three poses of a check-in. A tap does not open the phone's camera
   straight away: it offers the app's own camera (with the pose guide and
   the timer) or the photo library, where several pictures can be picked at
   once. The choice appears inside this same sheet, so what was typed above
   stays where it is. */
/* tap: what a tile runs instead, given its pose (the check-in goes straight to the camera's screen). */
function bpSlots(d,tap){
  const r=bpList().find(x=>x.date===d)||{poses:[]};
  return'<div class="bpslots">'+BP_POSES.map(function(p){
    const has=r.poses.indexOf(p)>=0;
    return'<button type="button" class="bpslot'+(has?' has':'')+'" data-pose="'+p+'" aria-label="'+esc(bpPoseName(p))+'" onclick="'+(tap||'bpSlotTap')+'(\''+p+'\')">'+
      (has?'<img data-miss="'+esc(t('body.notHereShort'))+'" data-photo="'+bpId(d,p)+'" alt="">':bpMan(p))+
      '<span>'+esc(bpPoseName(p))+'</span></button>';
  }).join('')+'</div>';
}
const msDate=()=>{const e=$('#ms_d');return e&&e.value?e.value:today()};
/* A tile's menu, in place of the measurements: the app's camera (pose guide,
   timer), the photo library (several at once), and Delete when there is a
   photo. Back returns to the measurements with what was typed. */
function bpSlotTap(pose){
  MSDRAFT=msGather();
  bpSlotMenu(pose,null);
}
function bpSlotMenu(pose,ask){
  const d=MSDRAFT?MSDRAFT.date:today(), has=bpHas(bpList().find(x=>x.date===d),pose);
  let h='<div class="bpmenuhead">'+uiBack("msSheet('"+d+"')")+'</div>'+
    '<h3>'+esc(bpPoseName(pose))+' · '+esc(fmtD(d))+'</h3>';
  if(has)h+='<img class="bpbig bpmenuimg" data-photo="'+bpId(d,pose)+'" data-miss="'+esc(t('body.notHere'))+'" alt="">';
  if(ask){
    h+='<p class="sm">'+esc(t('body.takenOn',{date:fmtD(ask)}))+'</p><div class="menu">'+
      '<button onclick="bpOneSave(\''+ask+'\',\''+pose+'\')"><span class="grow">'+esc(fmtD(ask))+'</span></button>'+
      '<button onclick="bpOneSave(\''+d+'\',\''+pose+'\')"><span class="grow">'+esc(fmtD(d))+'</span></button></div>';
  }else{
    h+=bpRules()+'<div class="menu">'+
      '<button onclick="bpRulesDone();msToCam(\''+pose+'\')">'+icon('camera',20)+'<span class="grow">'+esc(t('body.inApp'))+'</span></button>'+
      '<button id="bppick" onclick="bpRulesDone();bpPickFiles(\''+pose+'\')">'+icon('upload',20)+'<span class="grow">'+esc(t('body.fromPhotos'))+'</span></button>'+
      (has?'<button id="bpdel" onclick="bpDelInline(\''+pose+'\')">'+icon('trash',20)+'<span class="grow bad">'+esc(t('body.delPhoto'))+'</span></button>':'')+
      '</div>';
  }
  sheet(h);hydratePhotos();
}
/* The library, opened from a tap (no file field drawn in the sheet: a
   popup holds no input, rule 11). No `capture`, so iOS offers the library,
   files and the camera, and several can be picked at once. */
function bpPickFiles(pose){
  const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.multiple=true;
  inp.onchange=function(){bpPicked(inp,pose)};
  inp.click();
}
/* Delete asks once, on the same row: a second tap on "Delete for good". */
function bpDelInline(pose){
  const b=$('#bpdel'); if(!b)return;
  if(!b.dataset.sure){b.dataset.sure='1';b.querySelector('span').textContent=t('body.delSure');return}
  const d=MSDRAFT?MSDRAFT.date:today();
  bpDel(d,pose);msSheet(d);
}
/* Whatever was typed is kept before the sheet gives way to a screen. */
function msKeepTyped(){
  const g=MSDRAFT||msGather(), rec={date:g.date}; let n=0;
  Object.keys(g.vals).forEach(function(k){const v=decNum(g.vals[k]);if(v>0&&v<300){rec[k]=Math.round(v*10)/10;n++}});
  if(n){addMeasure(rec);toast(tr('Заміри збережено'))}
  MSDRAFT=null;
  return g.date;
}
function msToCam(pose){const d=msKeepTyped();closeSheet();go('bpCam',{pose:pose,date:d})}
/* Picked from the library: one picture goes to the tapped pose (asking
   first if it was taken on another day); several go to a screen where each
   is given its pose and day. */
async function bpPicked(input,pose){
  const files=Array.prototype.slice.call(input.files||[]); if(!files.length)return;
  const d=MSDRAFT?MSDRAFT.date:today();
  if(files.length>1){msKeepTyped();closeSheet();bpSortOpen(files,d,pose);return}
  const f=files[0], shot=await photoFileDate(f);
  window.__bpf=f;
  if(shot&&shot!==d){bpSlotMenu(pose,shot);return}
  bpOneSave(d,pose);
}
async function bpOneSave(day,pose){
  const f=window.__bpf; window.__bpf=null; if(!f)return;
  const d=MSDRAFT?MSDRAFT.date:today();
  try{
    const blob=await photoShrink(f); await bpStore(day,pose,blob);
    if(day!==d)toast(t('body.savedTo',{date:fmtD(day)}));
  }catch(e){toast(t('body.saveFail'))}
  msSheet(d);
}
/* Keep one picture: into the device store, then the day's list of poses. */
async function bpStore(d,pose,blob){
  await photoPut(bpId(d,pose),blob);
  const l=bpList(); let r=l.find(x=>x.date===d);
  if(!r){r={date:d,poses:[]};l.push(r);l.sort((a,b)=>a.date<b.date?1:-1)}
  if(r.poses.indexOf(pose)<0)r.poses.push(pose);
  save();
}
function bodyPhotos(){
  const l=bpList();
  let h='<div class="sectitle">'+esc(tr('Фото'))+'</div><div class="card">';
  if(!l.length)return h+'<p class="sm muted" style="margin:0 0 12px">'+esc(tr('Три кадри — спереду, збоку, ззаду — при тому самому світлі й місці. Через місяць саме вони покажуть, що змінилось.'))+'</p>'+
    '<button class="btn block primary" onclick="go(\'bpCam\')">'+icon('camera',18)+esc(t('body.addPhotos'))+'</button></div>';
  const v=bpView(), a=v.b||l[0].date, b=v.a&&v.a!==a?v.a:null;
  const row=r=>bpList().find(x=>x.date===r);
  h+='<div class="bhead"><div><span>'+(b?esc(fmtD(b))+' → '+esc(fmtD(a)):esc(fmtD(a)))+'</span></div>'+
    (l.length>1?'<button class="btn sm bpgo" onclick="go(\'bpCmp\')">'+esc(t('body.compare'))+'</button>':'')+'</div>';
  h+='<div class="bpcmp">'+BP_POSES.map(function(p){
    /* A photo opens big on a tap, so it is a button with a name VoiceOver reads (a11y-lint). */
    const cell=d=>bpHas(row(d),p)?'<button class="bpcell" aria-label="'+esc(t('body.openPhoto',{pose:bpPoseName(p),date:fmtD(d)}))+'" onclick="bpOpen(\''+d+'\',\''+p+'\')"><img data-miss="'+esc(t('body.notHereShort'))+'" data-photo="'+bpId(d,p)+'" alt=""></button>':'<span class="bpno">—</span>';
    return'<div class="bppose"><div class="bppair">'+(b?cell(b):'')+cell(a)+'</div><span>'+esc(bpPoseName(p))+'</span></div>';
  }).join('')+'</div>';
  return h+'</div>';
}
function bpOpen(d,p){
  /* The sheet's own close sits top right; Delete is at the bottom, apart from it. */
  sheet('<h3>'+esc(fmtD(d))+' · '+esc(bpPoseName(p))+'</h3>'+
    '<img class="bpbig" data-photo="'+bpId(d,p)+'" data-miss="'+esc(t('body.notHere'))+'" alt="">'+
    '<div class="menu bpodel"><button onclick="bpDelAsk(\''+d+'\',\''+p+'\')">'+icon('trash',20)+'<span class="grow bad">'+esc(t('body.delPhoto'))+'</span></button></div>');
  hydratePhotos();
}
function bpDelAsk(d,p){confirmSheet(t('body.delAsk'),t('body.delBody'),t('body.del'),function(){bpDel(d,p)})}
function bpDel(d,p){
  photoDel(bpId(d,p));
  const l=bpList(), r=l.find(x=>x.date===d);
  if(r){r.poses=r.poses.filter(x=>x!==p);if(!r.poses.length)ST.profile.bp=l.filter(x=>x!==r)}
  save();render();
}

/* ---------- the reminder ----------
   One switch first; the day, the rhythm and the hour only once it is on. Then
   the plan in plain words: the date of the next check-in, written out, and
   exactly when the pushes come (worker/push.js remindNow: at the hour, then
   every four hours until 22:00 — three at most that day — then once on each
   of the next two days), and that a written check-in stops them. */
function msDayLong(d){return new Date(d+'T00:00:00').toLocaleDateString(LOC(),{weekday:'long',day:'numeric',month:'long'})}
function msTimes(h){const out=[];for(let i=0,t=Math.max(8,h);i<3&&t<22;i++,t+=4)out.push(String(t).padStart(2,'0')+':00');return out}
function bodyRemind(){
  const s=msSet(), due=msDue(), now=due<=today();
  const every=tr(s.every===2?'раз на 2 тижні':'щотижня');
  const wd=new Date(2024,0,1+s.day).toLocaleDateString(LOC(),{weekday:'long'});
  let h='<div class="sectitle">'+esc(tr('Нагадування'))+'</div><div class="card setcard">'+
    switchRow('Нагадувати про заміри',!!s.on,'msSetOn',{icon:'bell',sub:s.on?wd+' · '+String(s.hour).padStart(2,'0')+':00 · '+every:'Вимкнено'});
  if(!s.on)return h+'</div>';
  h+='<div class="setrow2"><span>'+esc(tr('День'))+'</span><div class="wdpick">'+WD_NAMES.map((n,i)=>
      '<button aria-pressed="'+(s.day===i)+'" onclick="msSetDay('+i+')">'+esc(new Date(2024,0,1+i).toLocaleDateString(LOC(),{weekday:'short'}).replace(/\.$/,''))+'</button>').join('')+'</div></div>'+
    pillRow('Як часто',[['1','Щотижня'],['2','Раз на 2 тижні']],String(s.every),'msSetEvery')+
    uiRow({cls:'remhour',label:esc(tr('Година')),raw:true,sub:esc(t('day.morning'))+' · '+esc(t('day.open')),value:String(s.hour).padStart(2,'0')+':00',chev:true,onclick:'dayOpen()'});
  /* On a due day the red card at the top asks for the check-in and «New measurements» stands under the numbers: here
     are settings only. On any other day the box says when the next is and when the reminders come. */
  if(!now)h+='<div class="msnext">'+
    '<div class="msnhead">'+icon('calendar',18)+'<div class="grow"><span>'+esc(t('body.msNext'))+'</span><b>'+esc(msDayLong(due))+'</b></div></div>'+
    '<p>'+esc(tr('Того дня нагадаю о'))+' '+esc(msTimes(s.hour).join(', '))+'. '+esc(tr('Якщо не запишеш — ще по разу в наступні два дні. Щойно заміри записано — нагадування зупиняються.'))+
      (signedIn()&&typeof pushLive==='function'&&!pushLive()?' '+esc(storeApp()?t('set.nNoneApp')+'.':tr('Щоб нагадування приходили на телефон, увімкни сповіщення в налаштуваннях.')):'')+'</p>'+
    '</div>';
  return h+'</div>';
}
function msSetDay(i){ST.settings.msDay=i;save();remindSync();render()}
function msSetEvery(v){ST.settings.msEvery=v==='2'?2:1;save();remindSync();render()}
function msSetOn(v){ST.settings.msRemind=v==='1';save();remindSync();render()}

/* The server sends the push, so it is told the plan: the due date, the hour,
   the time zone. Recomputed after every check-in, so a written tape stops
   the reminders for that round. */
async function remindSync(){
  if(!signedIn())return;
  const s=msSet();
  try{await api('reminders',{method:'POST',body:{kind:'measure',on:s.on,due:msDue(),hour:s.hour,
    tz:(Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC')}})}catch(e){}
}
/* Once a day inside the app, the first time it is opened on or after the
   due date. */
function remindBanner(){
  if(typeof onboardStep==='function'&&onboardStep())return;
  if(!msIsDue()||!msSet().on)return;
  if(ST.settings.msNagged===today())return;
  ST.settings.msNagged=today();save();
  /* An Undo on screen is the only way back to what was just taken off, so the banner waits until it is gone. */
  setTimeout(function say(){
    if(document.querySelector('#island .iact')){setTimeout(say,500);return}
    toast(tr('Час замірів'),{kind:'info',sub:tr('Сантиметр і три фото'),action:{label:tr('Почати'),fn:function(){checkinOpen()}}})},1200);
}
document.addEventListener('DOMContentLoaded',function(){setTimeout(function(){try{remindBanner();remindSync()}catch(e){}},0)});
