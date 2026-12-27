/* OVERHUMAN — Statistics: the ways in, as one strip of tiles

   Ivan, 27 Dec, of the four cards one under another in Gym: «Прогрес певно слайдером. Зручніше і стильовіше. Редизайн
   блоку без втрати функцій». The weekly report, the recaps, the comparison of two periods and the statistics each keep
   their name, their line of text and the screen they open; a tile adds a small picture of what is inside.

     progStrip(sc)     the strip for a scope of Statistics; the gym alone has the Statistics tile

   Nothing is counted here: a picture reads the same selectors as the screen behind it, so its figure is that screen's
   figure. Too little data is a tile without a figure, never a zero or a dash. */
const PGS_ICON={week:'note',recap:'calendar',duo:'lookCols',stats:'prog'};

/* o: k, title, sub, js, pro (closed by the plan), pic (html), v and unit (the figure). The name comes first in the
   button, as it did on the card. */
function pgsTile(o){
  return'<button type="button" class="antile pgtile" data-pg="'+o.k+'" onclick="'+uiAttr(o.js)+'">'+
    '<span class="anth"><span>'+esc(o.title)+'</span>'+(o.pro?uiPro({in:true}):'')+icon('fwd',16)+'</span><span class="ants">'+esc(o.sub)+'</span>'+
    '<span class="antb pgpic">'+(o.pic||'<span class="pgic">'+icon(PGS_ICON[o.k],28)+'</span>')+'</span>'+
    (o.v?'<span class="antv"><b class="num">'+esc(o.v)+'</b><span>'+esc(o.unit)+'</span></span>':'')+'</button>';
}
/* A counted line ("137 sets · 30 days") as the figure and the words after it. */
function pgsSay(o,s){const m=/^([\d\s.,]*\d)\s+(.*)$/.exec(s);if(m){o.v=m[1];o.unit=m[2]}return o}
/* The seven days the report is about: gym full, another sport quieter, as in the recaps. */
function pgsWeek(){
  const w=weeklyWindow(new Date()), day=calDone().day, days=[0,1,2,3,4,5,6].map(i=>addDays(w.from,i));
  const n=ST.sessions.filter(s=>s.date>=w.from&&s.date<=w.to&&sessionCounted(s)).length;
  const o={k:'week',title:t('weekly.title'),sub:t('weekly.openSub'),js:"go('weekly')",
    pic:'<span class="pgwk" aria-hidden="true">'+days.map(d=>{const l=day[d]||[];
      return'<span><i class="'+(l.some(f=>f.sport==='gym')?'on':l.length?'oth':'')+'"></i>'+esc(fmtDate(d,{weekday:'short'}))+'</span>'}).join('')+'</span>'};
  return n?pgsSay(o,t('pgs.workouts',{n})):o;
}
/* The last finished month as its calendar, a square a day, always six weeks tall. */
function pgsMonth(ym){
  const day=calDone().day, r=monthRange(ym), f=(new Date(r.from+'T12:00:00').getDay()+6)%7;let n=0,h='';
  for(let i=0;i<r.days;i++){const l=day[addDays(r.from,i)]||[];if(l.length)n++;
    h+='<rect class="'+(l.some(x=>x.sport==='gym')?'on':l.length?'oth':'off')+'" x="'+(i+f)%7*13+'" y="'+Math.floor((i+f)/7)*13+'" width="11" height="11" rx="3"/>'}
  return{n,svg:'<svg viewBox="0 0 89 76" aria-hidden="true">'+h+'</svg>'};
}
function pgsRecap(){
  const ym=recapLast();
  if(!ym)return recapYears().length?{k:'recap',title:t('recap.all'),sub:t('recap.allSub'),js:"go('recapList')"}:null;   // a year may have a story while no finished month has one
  const m=pgsMonth(ym), o={k:'recap',title:t('recap.all'),sub:t('recap.allSub'),js:"go('recapList')",pic:'<span class="pgmon">'+m.svg+'</span>'};
  return m.n?pgsSay(o,t('pgs.days',{n:m.n,m:recapName(ym)})):o;
}
/* Workouts of the two periods the screen opens with, as two bars; the figure is the change that screen shows. */
function pgsDuo(sc){
  if(!duoSome())return null;
  const o={k:'duo',title:t('periods.row'),sub:t('periods.rowSub'),js:'periodsOpen('+(sc==='run'||sc==='bike'?"'"+sc+"'":'')+')',pro:!proHas('periods')};
  if(o.pro)return o;
  const P=ppPair(), r=duoWork(P); if(!r||!(r.a>0||r.b>0))return o;
  const H=ppHeads(P), top=Math.max(r.a,r.b), f=PP_FMT[r.f], a=f(r.a), b=f(r.b);
  const bar=(k,name,v,s)=>'<span><small>'+esc(name)+'</small><span class="pgdbar"><i class="'+k+'" style="width:'+Math.max(2,v/top*100).toFixed(1)+'%"></i></span><b>'+esc(s)+'</b></span>';
  o.pic='<span class="pgduo">'+bar('a',H[0],r.a,a[1])+bar('b',H[1],r.b,b[1])+'</span>';
  o.v=ppChange(r.f,a[0],b[0]); o.unit=t('pgs.chgWork');
  return o;
}
/* Working sets of the period chosen on the Statistics screen, by week, by month from a year up. */
function pgsStats(){
  const per=statsPref().per, o={k:'stats',title:t('stats.title'),sub:t('stats.openSub'),js:"go('stats')"};
  const d=stMemo('pgsStats',[per,today()],function(){
    const r=statsBuckets(per,per==='y1'||per==='all'?'m':'w'), from=r.range.from, to=r.range.to;
    const v=r.buckets.map(b=>countSets(statsSessions(b.from<from?from:b.from,b.to>to?to:b.to)));
    return{n:sum(v),v};
  });
  if(!(d.n>0))return o;
  const W=200,H=56,st=W/d.v.length,w=Math.min(st*.7,22),top=Math.max.apply(null,d.v);
  o.pic='<svg class="pgcols" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true">'+d.v.map((v,i)=>{const h=v?Math.max(3,v/top*H):2;
    return'<rect'+(v?i===d.v.length-1?' class="now"':'':' class="off"')+' x="'+(i*st+(st-w)/2).toFixed(1)+'" y="'+(H-h).toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="'+Math.min(3,w/3,h/3).toFixed(1)+'"/>'}).join('')+'</svg>';
  return pgsSay(o,t('pgs.sets',{n:d.n,per:t(STATS_PER_KEY[per])}));
}
function progStrip(sc){
  const l=[pgsWeek(),pgsRecap(),pgsDuo(sc),sc==='gym'?pgsStats():null].filter(Boolean);
  return'<div class="hstrip anstrip pgstrip" id="pgstrip">'+l.map(pgsTile).join('')+'</div>';
}
