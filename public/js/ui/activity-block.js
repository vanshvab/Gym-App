/* OVERHUMAN — the Activity card on Sport, back on 22 Dec 2026 (Ivan: «Ти повинен повернути той блок»;
   «Мені подобається реалізація календаря, але не більше»): a period, four numbers, and the days.
   A week is bars of working sets, a month the dates with a flat mark under a day trained (the calendar he likes, actCalendar
   in screen-train.js), three months a heat map, a year its months. Week and month page back with the arrows.
   The mannequins of each sport and their totals are a summary of the month and the year in Statistics (activityCard). */
let ACBOFF=0;
/* Only the card is drawn again, never the page around it. */
function acbDraw(){
  const c=document.querySelector('#view .tile.acb'); if(!c){render();return}
  const at=[...c.querySelectorAll('button')].indexOf(document.activeElement);
  const n=document.createElement('div'); n.innerHTML=tr(activityBlock()); const e=n.firstElementChild; c.replaceWith(e);
  const b=at>=0&&e.querySelectorAll('button')[at]; if(b)b.focus({preventScroll:true});
}
function setActRange(r){ACBOFF=0;viewSet('act.range',r);acbDraw()}
function acbShift(n){ACBOFF=Math.min(0,ACBOFF+n);acbDraw()}
/* One counted phrase as a large number with its words beside it: the key holds the whole phrase ('{n} active days'). */
function acbNum(key,n){
  const s=t(key,{n:n}), num=fmtNum(n);
  return'<div><b class="num">'+esc(num)+'</b><span>'+esc(s.replace(num,'').trim())+'</span></div>';
}
function acbWindow(r){
  const now=today();
  if(r==='q')return{from:addDays(weekStart(now),-7*12),to:addDays(weekStart(now),6)};
  if(r==='y'){const d=new Date(now+'T12:00:00');d.setDate(1);d.setMonth(d.getMonth()-11);return{from:iso(d),to:now}}
  return actWindow(r,ACBOFF);
}
function activityBlock(){
  const r=actRange(), W=acbWindow(r), D=actDays(), now=today(), end=W.to<now?W.to:now;
  let lifted=0,active=0;
  for(let d=W.from;d<=end;d=addDays(d,1)){lifted+=D.log[d]||0;if(D.by[d])active++}
  const span=Math.max(1,Math.round((new Date(end)-new Date(W.from))/864e5)+1), open=r==='m'&&W.to>now;
  const title=r==='w'?fmtD(W.from)+' – '+fmtD(W.to):r==='m'?new Date(W.from+'T12:00:00').toLocaleDateString(LOC(),{month:'long',year:'numeric'}):t(r==='q'?'train.acbLast3':'train.acbLast12');
  const nav=r==='w'||r==='m'?'<div class="acbnav"><button class="iconbtn sm" aria-label="'+esc(t('train.actBack'))+'" onclick="acbShift(-1)">'+icon('back',16)+'</button>'+
    '<button class="iconbtn sm" aria-label="'+esc(t('train.actFwd'))+'"'+(ACBOFF>=0?' disabled':'')+' onclick="acbShift(1)">'+icon('fwd',16)+'</button></div>':'';
  const legend=x=>'<div class="acblegend">'+x+'</div>', other='<span><u class="mvk"></u>'+esc(t('train.legendOther'))+'</span>', moved=Object.keys(D.by).some(d=>acbMoved(D,d));
  const body=r==='w'?acbWeek(W,D)+legend('<span>'+esc(t('train.acbSetsDay'))+'</span>'+(moved?other:''))
    :r==='m'?actCalendar(W,D,'all','gym')+legend('<span><u class="onk"></u>'+esc(t('train.acbWorkout'))+'</span>'+other)
    :r==='q'?acbHeat(W,D)+legend('<span class="scale">'+esc(t('train.acbLess'))+' <i></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> '+esc(t('train.acbMore'))+'</span>'+(moved?other:''))
    :acbYear(W,D)+legend('<span>'+esc(t('train.acbPerMonth'))+'</span>');
  return'<div class="tile w2 acb"><div class="cap" style="margin-top:0">'+esc(t('train.actTitle'))+'</div>'+
    '<div class="seg" style="margin-top:12px">'+ACT_RANGES.map(([k,l])=>'<button aria-pressed="'+(r===k)+'" onclick="setActRange(\''+k+'\')">'+esc(t(l))+'</button>').join('')+'</div>'+
    '<div class="spread acbhead"><b>'+esc(title)+'</b>'+nav+'</div>'+
    '<div class="acbstats'+(r==='w'?'':' x4')+'">'+
      '<div><b class="num">'+lifted+'</b><span>'+wordSessions(lifted)+'</span></div>'+acbNum('train.acbDays',active)+
      (r==='w'?'':open?acbNum('train.acbSoFar',span):'<div><b class="num">'+fmtNum(fnum(lifted/(span/7),1))+'</b><span>'+esc(t('train.acbPerWk'))+'</span></div>')+
      '<div class="acbstk"><b class="num">'+weekStreak()+'</b><span>'+esc(t('train.acbStreak'))+uiInfo({label:t('train.streakTitle'),onclick:'actStreakInfo()'})+'</span></div>'+
    '</div>'+body+'</div>';
}
/* Another kind of movement that day, beside or instead of the gym. */
const acbMoved=(D,d)=>Object.keys(D.by[d]||{}).some(k=>k!=='gym');
function acbLevel(n,mx){if(!n)return 0;const k=n/Math.max(mx,1);return k>0.75?4:k>0.5?3:k>0.25?2:1}
function acbWeek(W,D){
  const now=today(), ds=[0,1,2,3,4,5,6].map(i=>addDays(W.from,i)), mx=Math.max(12,...ds.map(d=>D.sets[d]||0));
  return'<div class="acbweek" role="group" aria-label="'+esc(t('train.mapName'))+'" onclick="actTap(event)">'+ds.map((d,i)=>{const n=D.sets[d]||0, fut=d>now;
    return'<div data-d="'+d+'" class="'+(d===now?'today ':'')+(fut?'fut':'')+'"><em class="num">'+(n||'')+'</em>'+
      '<span class="bar'+(acbMoved(D,d)&&!fut?' mv':'')+'"><i style="height:'+(n?Math.max(10,n/mx*100):0).toFixed(0)+'%"></i></span><small>'+tr(WD7[i])+'</small></div>'}).join('')+'</div>';
}
/* One day is a cell: the level is how many sets, a ring is another kind of movement, a short bar is today, a faint dot a day
   to come. A month is named over the column of its first Monday, so two names never collide. */
function acbHeat(W,D){
  const now=today(); let mx=0,cols='',labs='';
  Object.keys(D.sets).forEach(d=>{if(d>=W.from)mx=Math.max(mx,D.sets[d])});
  for(let ws=W.from;ws<=W.to;ws=addDays(ws,7)){
    const mm=new Date(ws+'T12:00:00');
    labs+='<span>'+(mm.getDate()<=7?mm.toLocaleDateString(LOC(),{month:'short'}).replace(/\.$/,''):'')+'</span>';
    cols+='<div>'+[0,1,2,3,4,5,6].map(i=>{const d=addDays(ws,i);
      return'<i data-d="'+d+'" class="'+(d>now?'fut':D.sets[d]?'l'+acbLevel(D.sets[d],mx):'')+(acbMoved(D,d)&&d<=now?' mv':'')+(d===now?' today':'')+'"></i>'}).join('')+'</div>';
  }
  return'<div class="acbheat"><div class="side"><span></span>'+WD7.map(x=>'<span>'+tr(x)+'</span>').join('')+'</div><div class="main"><div class="mos">'+labs+'</div>'+
    '<div class="cols" role="group" aria-label="'+esc(t('train.mapName'))+'" onclick="actTap(event)">'+cols+'</div></div></div>';
}
function acbYear(W,D){
  const ms=[], d=new Date(W.from+'T12:00:00'), cur=today().slice(0,7);
  for(let i=0;i<12;i++){ms.push({k:iso(d).slice(0,7),l:d.toLocaleDateString(LOC(),{month:'short'}).replace(/\.$/,'').slice(0,3),n:0});d.setMonth(d.getMonth()+1)}
  Object.keys(D.log).forEach(x=>{const m=ms.find(m=>m.k===x.slice(0,7));if(m)m.n+=D.log[x]});
  const mx=Math.max(8,...ms.map(m=>m.n));
  return'<div class="acbweek year">'+ms.map(m=>'<div class="'+(m.k===cur?'today':'')+'"><em class="num">'+(m.n||'')+'</em><span class="bar"><i style="height:'+
    (m.n?Math.max(8,m.n/mx*100):0).toFixed(0)+'%"></i></span><small>'+esc(m.l)+'</small></div>').join('')+'</div>';
}
