/* OVERHUMAN — the yearly recap: the month's story (ui/screen-recap.js) told of a year.

   Ivan, 22 Dec: «Річну частину дуже гарно виглядає… прям капець як подобається», of the sports in their colours
   «Класно. Прям дуже», of the radar «Радар класно» (its switch a rectangle, not an oval). Up to ten screens, one
   figure or picture on each; what each says is domain/recap-year.js, and one with nothing behind it is not drawn.

   The shell, the taps, the swipe and the kept place are the month's: this file adds the screens, the year's own
   controls (it plays by itself, held or paused it stands still; a screen can be sent as a picture) and the poster.
   The weight, sleep and food screen has no Share and is in no picture until the person adds it to the poster.

     recapYCard()       Statistics: the year's card while it is up        recapYRows(Y)   the years in the list
     recapYTools(R,i)   Share, pause                                      recapYShot(…)   a screen as a picture
     recapYPoster(…)    the poster's spec for ui/share-card.js */

/* A sport after "days with …": its key is recap.with.<sport of the menu>. */
const RECAP_YW={gym:'recap.with.gym',bike:'recap.with.bike',run:'recap.with.run',swim:'recap.with.swim',hike:'recap.with.hike',walk:'recap.with.walk',climb:'recap.with.climb',snow:'recap.with.snow',xcski:'recap.with.xcski',kayak:'recap.with.kayak',canoe:'recap.with.canoe',sup:'recap.with.sup',row:'recap.with.row',padel:'recap.with.padel',tennis:'recap.with.tennis',squash:'recap.with.squash',badminton:'recap.with.badminton',tabletennis:'recap.with.tabletennis',pickleball:'recap.with.pickleball',football:'recap.with.football',basketball:'recap.with.basketball',volleyball:'recap.with.volleyball',yoga:'recap.with.yoga',pilates:'recap.with.pilates',martial:'recap.with.martial',other:'recap.with.other'};
const RECAP_WD=['recap.wd.0','recap.wd.1','recap.wd.2','recap.wd.3','recap.wd.4','recap.wd.5','recap.wd.6'];
/* the parts of the day: on a row, after a weekday ("on Saturday evenings"), on their own ("in the evening") */
const RECAP_PT=[['recap.pMorning','recap.pw.0','recap.pi.0'],['recap.pDay','recap.pw.1','recap.pi.1'],['recap.pEvening','recap.pw.2','recap.pi.2'],['recap.pNight','recap.pw.3','recap.pi.3']];
const recapYAt=ym=>t(RECAP_AT[recapMi(ym)-1]);
/* Held against the year before, when that year was recorded (domain/recap-year.js decides). */
function recapYVs(n,prev,R,f){
  if(prev==null)return'';
  const y=String(+R.ym-1);if(R.now)return n>prev?t('recap.yMoreNow',{n:f(n-prev),y}):n<prev?t('recap.yLessNow',{n:f(prev),y}):t('recap.ySameNow',{y});
  return n>prev?t('recap.yMore',{n:f(n-prev),y}):n<prev?t('recap.yLess',{n:f(prev),y}):t('recap.ySame',{y});
}
/* a sport's name and hue are its menu's (smoName, sportHue: ui/sport-hue.js holds the one palette) */
const recapYKName=k=>smoName(k);
const recapYHue=k=>sportHue(k);
const recapYT=kg=>recapN(kg/1000,kg<10000?1:0);
/* A round step so that the most a column or a sport takes is at most `most` tiles. */
function recapYStep(max,most){
  const b=Math.pow(10,Math.floor(Math.log10(Math.max(max/most,1e-6))));
  for(const m of[1,2,5,10])if(max/(m*b)<=most)return m*b;
  return 10*b;
}
const recapYLetters=R=>R.range.months.map(ym=>new Date(ym+'-15T12:00:00').toLocaleDateString(LOC(),{month:'narrow'}));
const recapYAxis=(R,on)=>'<div class="rc-mon" style="--n:'+R.range.months.length+'" aria-hidden="true">'+recapYLetters(R).map((x,i)=>'<span'+(i===on?' class="on"':'')+'>'+esc(x)+'</span>').join('')+'</div>';
const recapYSince=R=>R.range.part?t('recap.ySince',{m:t(RECAP_SINCE[R.range.since-1])}):'';
const RECAP_SINCE=['recap.from.1','recap.from.2','recap.from.3','recap.from.4','recap.from.5','recap.from.6','recap.from.7','recap.from.8','recap.from.9','recap.from.10','recap.from.11','recap.from.12'];

/* ---------- the days ----------
   Ivan, 22 Dec, of the three drawings: the calm one, one violet by how much was done, and «подобається, що можна його
   було обирати по кліку знизу, слайдер»: a sport tapped in the strip lights only its days, in its own colour. */
const recapYDayPick=R=>{const v=viewOf('recap.day','all');return v==='all'||recapYDayKinds(R)[v]?v:'all'};
/* {sport: on how many days}, the strip's order: the gym, then the most frequent */
function recapYDayKinds(R){
  const c={}, o={};Object.keys(R.days.on).forEach(d=>{const x=R.days.on[d];if(x.gym)c.gym=(c.gym||0)+1;Object.keys(x.kinds).forEach(k=>{c[k]=(c[k]||0)+1})});
  Object.keys(c).sort((a,b)=>(b==='gym')-(a==='gym')||c[b]-c[a]).forEach(k=>{o[k]=c[k]});return o;
}
const recapYDid=(x,k)=>!!x&&(k==='gym'?x.gym>0:!!x.kinds[k]);
/* The chosen sport tapped again gives every day back. Only the words and the days are drawn anew: the strip stays
   under the finger where it was slid to. */
function recapYDaySet(v){
  const N=RECAP_NOW, main=document.querySelector('#view .rc-main');if(!N||!main||!main.querySelector('.rc-pick'))return;
  if(v===recapYDayPick(N.R))v='all';
  viewSet('recap.day',v);N.html[N.i]=null;
  const was=main.querySelector('.rc-pick'), box=document.createElement('div');box.innerHTML=recapHtml(N,N.i);
  ['.rc-text','.rc-stage'].forEach(q=>main.querySelector(q).replaceWith(box.querySelector(q)));
  was.querySelectorAll('.rc-chip').forEach(b=>{const on=b.dataset.k===v;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  recapYStripTo(main);
}
/* The chosen sport is whole in view, without moving the strip more than that takes. */
function recapYStripTo(main){
  const p=main&&main.querySelector('.rc-pick'), b=p&&p.querySelector('.on');if(!b)return;
  const P=p.getBoundingClientRect(), B=b.getBoundingClientRect(), pad=20, dx=B.left<P.left+pad?B.left-P.left-pad:B.right>P.right-pad?B.right-P.right+pad:0;
  if(dx)p.scrollBy({left:dx,behavior:ntCalm()?'auto':'smooth'});
}
const recapYDark=()=>{const a=document.documentElement.getAttribute('data-theme');return a?a==='dark':!matchMedia('(prefers-color-scheme: light)').matches};

/* The sculpted figure (ui/body-figure.js) with every muscle by its share of the most trained one: four steps of the
   violet the week's volume bands already use, so that more sets still read as brighter. */
function recapYFig(side,w){
  const now=bodyFig(bodyData(),side,w), v={};if(!bodyPlaceOn('recap'))return now;
  Object.keys(w).forEach(m=>{v[m]=w[m]>.75?'mav':w[m]>.5?'mev':w[m]>.25?'low':'sec'});
  return bplOr(bplKind(v),now,()=>bplFig(side,v));
}
Object.assign(RECAP_SCREENS,{
ydays(R){
  const D=R.days, pick=recapYDayPick(R), kinds=recapYDayKinds(R), M=R.range.months, ds=Object.keys(D.on);
  const mins=ds.map(d=>D.on[d].min).filter(v=>v>0).sort((a,b)=>a-b), q=[.25,.5,.75].map(p=>mins[Math.floor(mins.length*p)]);
  /* four strengths of one hue, by the quarters of this person's own days; a day with no length known is the second */
  const lvl=x=>x.min>0&&mins.length>3?1+q.filter(v=>x.min>v).length:2;
  const n=pick==='all'?D.n:ds.filter(d=>recapYDid(D.on[d],pick)).length, mixed=pick==='all'?D.mixed:ds.filter(d=>{const x=D.on[d];return recapYDid(x,pick)&&(x.gym?1:0)+Object.keys(x.kinds).length>1}).length;
  let h='';
  M.forEach((ym,m)=>{const r=monthRange(ym);for(let d=0;d<r.days;d++){const day=addDays(r.from,d);if(day>R.range.to)break;const x=D.on[day], did=pick==='all'?!!x:recapYDid(x,pick);
    h+='<i class="rc-t '+(did?(pick==='all'?'l'+lvl(x):'hue'):x?'quiet':'off')+'" style="left:calc((100% + 4px)/'+M.length+'*'+m+');top:calc((100% + 3px)/31*'+d+');width:calc((100% + 4px)/'+M.length+' - 4px);height:calc((100% + 3px)/31 - 3px)"></i>'}});
  const btn=(k,l,c)=>'<button type="button" class="rc-chip'+(pick===k?' on':'')+'" data-k="'+k+'" aria-pressed="'+(pick===k)+'"'+(c?' aria-label="'+uiAttr(esc(t('recap.yChip',{s:l,n:kinds[k]})))+'"':'')+' onclick="recapYDaySet(\''+k+'\')">'+(c?'<i style="background:'+c+'"></i>':'')+esc(l)+(c?'<small>'+recapN(kinds[k],0)+'</small>':'')+'</button>';
  return{area:'train',num:recapN(n,0),h:pick==='all'?recapLab('recap.yDays',{n}):recapLab('recap.yDaysOf',{n,s:t(RECAP_YW[pick]||RECAP_YW.other)}),
    p:(pick==='all'?[recapYSince(R),recapYVs(D.n,D.prev,R,v=>recapN(v,0)),t(recapYDark()?'recap.yBright':'recap.yFull')]:[recapYSince(R),mixed?t('recap.yMixed',{n:mixed}):'']).filter(Boolean).join(' '),
    a:t('recap.aYDays',{n}),kind:'y-field',stage:'<div class="rc-plot" style="--hue:'+recapYHue(pick)+'">'+h+'</div>'+recapYAxis(R),
    bot:Object.keys(kinds).length>1?'<div class="rc-pick" role="group" aria-label="'+uiAttr(esc(t('recap.yPick')))+'">'+btn('all',t('recap.yAll'))+Object.keys(kinds).map(k=>btn(k,recapYKName(k),recapYHue(k))).join('')+'</div>':''};
},
yvol(R){
  const L=R.lifted, top=Math.max.apply(null,L.kg), u=recapYStep(top/1000,16)*1000, N=L.kg.length, bi=R.range.months.indexOf(L.best), rows=Math.max(16,Math.ceil(top/u));
  let h='';
  L.kg.forEach((kg,i)=>{const n=kg>0?Math.max(1,Math.round(kg/u)):0;for(let j=0;j<n;j++)h+=rcTile({x:'calc((100% + 4px)/'+N+'*'+i+')',y:'calc((100% + 3px)/'+rows+'*'+(rows-1-j)+')',w:'calc((100% + 4px)/'+N+' - 4px)',h:'calc((100% + 3px)/'+rows+' - 3px)',c:i===bi?'on':'dim2'})});
  const bn=Math.round(top/u);
  return{area:'train',num:recapYT(L.all),unit:t('recap.t'),mid:true,h:t('recap.yVol'),p:[t('recap.yVolBest',{at:recapYAt(L.best)}),recapYVs(L.all,L.prev,R,v=>t('recap.tV',{v:recapYT(v)}))].filter(Boolean).join(' '),a:t('recap.aYVol',{at:recapYAt(L.best),v:t('recap.tV',{v:recapYT(top)})}),kind:'y-stack',
    stage:'<div class="rc-plot">'+h+'<span class="rc-lab" style="left:clamp(24px,'+((bi+.5)/N*100).toFixed(2)+'%,calc(100% - 24px));bottom:calc((100% + 3px)/'+rows+'*'+bn+' + 3px)">'+esc(t('recap.tV',{v:recapYT(top)}))+'</span></div>'+recapYAxis(R,bi),
    bot:'<div class="rc-l">'+esc(t('recap.yVolTile',{v:u>=1000?t('recap.tV',{v:recapN(u/1000,0)}):t('recap.kgV',{v:recapN(u,0)})}))+'</div>'};
},
ylift(R){
  const L=R.lift, N=L.v.length, has=L.v.filter(v=>v!=null), lo=Math.min.apply(null,has), hi=L.now, base=Math.max(0,lo-(hi-lo)*.5), s=v=>(v-base)/(hi-base||1);
  let mx=-1;const at=L.v.map(v=>{if(v==null)return null;const on=v>mx;mx=Math.max(mx,v);return{v,on}}), i0=L.v.findIndex(v=>v!=null), i1=L.v.indexOf(hi);
  const lab=(i,v)=>'<span class="rc-lab" style="left:clamp(22px,'+((i+.5)/N*100).toFixed(2)+'%,calc(100% - 22px));bottom:calc(8px + (100% - 8px)*'+s(v).toFixed(4)+' + 5px)">'+recapN(v,2)+'</span>';
  return{area:'train',num:'+'+recapN(L.gain,2),unit:t('recap.kg'),mid:true,h:exTitle(L.id),p:t(L.free?'recap.yLiftFree':'recap.yLift'),a:t('recap.aYLift',{a:recapN(L.was,2),b:recapN(L.now,2)}),kind:'cols',
    stage:'<div class="rc-plot wide">'+rcCols(at,x=>x&&{s:s(x.v),c:x.on?'on':'dim2'}).replace(/2\.6px/g,'4px')+lab(i0,L.v[i0])+(i1!==i0?lab(i1,hi):'')+'</div>'+recapYAxis(R),bot:''};
},
yrec(R){
  const X=R.rec, bar=x=>{const a=x.asst?1:Math.max(0,Math.min(1,x.was/x.now)), k=Math.round(a*20);let h='';for(let i=0;i<20;i++)h+='<i'+(i<k&&k<20||k===20&&i<19?'':' class="on"')+'></i>';return'<div class="rc-bar" aria-hidden="true">'+h+'</div>'};
  return{area:'train',num:recapN(X.n,0),h:recapLab('recap.yRec',{n:X.n})+' '+t('recap.yRecIn',{n:X.ex}),p:t('recap.yRecNote'),a:'',kind:'y-list',
    stage:'<div class="rc-recs">'+X.rows.slice(0,6).map(x=>'<div class="rc-r2">'+exPic(exById(x.id),44,{fig:1,place:'recap'})+'<div class="g"><div class="h"><span>'+esc(exTitle(x.id))+'</span><b>'+esc(t(x.asst?'recap.gainAsst':'recap.gain',{n:recapN(x.gain,2)}))+'</b></div>'+bar(x)+
      '<div class="f"><span>'+esc(t('recap.kgV',{v:recapN(x.was,2)}))+'</span><span>'+esc(t('recap.kgV',{v:recapN(x.now,2)}))+' × '+x.reps+'</span></div></div></div>').join('')+'</div>',bot:''};
},
ymus(R){
  const M=R.mus, look=recapLook();if(look!=='body')return recapRadar(R,look);
  const w={}, top=M.all[0].n;M.all.forEach(x=>{w[x.m]=Math.max(.12,Math.pow(x.n/top,1.5))});
  const row=(x,q)=>'<div class="rc-row mus"><div class="g">'+esc(mnIn(x.m))+'</div><div class="k">'+esc(q)+'</div><div class="v">'+esc(t('recap.shSets',{n:Math.round(x.n)}))+'</div></div>';
  return{area:'train',num:recapN(M.sets,0),mid:true,h:recapLab('recap.ySets',{n:M.sets}),p:'',a:t('recap.aYMus',{m:mnIn(M.all[0].m)}),kind:'body',top:recapLookSeg(look),
    stage:'<div class="rc-plot"><div class="rc-body rc-in">'+recapYFig('f',w)+recapYFig('b',w)+'</div></div>',
    bot:row(M.all[0],t('recap.yMost'))+row(M.all[1],'')+row(M.all[M.all.length-1],t('recap.yLeast'))};
},
yhour(R){
  const H=R.hour, T=H.top, max=Math.max.apply(null,H.grid.map(g=>Math.max.apply(null,g))), P=RECAP_Y_PARTS;
  /* Ivan, 22 Dec: «не розумію… що за 31, за 35?» No bare figures: the shade says how often, and the fullest tile alone
     says it in words, the same fact as the sentence above. Below it at most 60 % of the hue, so that it stands out. */
  const tile=(n,r,i)=>{const best=T&&T.wd===i&&T.part===r;
    return'<i class="rc-t'+(best?' on':'')+'"'+(n&&!best?' style="background:color-mix(in srgb,var(--a) '+Math.round(14+n/max*46)+'%,var(--tile-2))"':'')+'>'+(best?'<b>'+recapN(n,0)+'</b><small>'+esc(recapLab('recap.yTimes',{n}))+'</small>':'')+'</i>'};
  const h=H.grid.map((g,r)=>'<div class="rc-part"><b>'+esc(t(RECAP_PT[r][0]))+'</b> <small>'+P[r]+'–'+P[(r+1)%P.length]+'</small></div>'+g.map((n,i)=>tile(n,r,i)).join('')).join('');
  const fact=!T?'':T.wd==null?t('recap.yOftenPart',{p:t(RECAP_PT[T.part][2]),n:T.n,y:R.ym}):t('recap.yOften',{d:t(RECAP_WD[T.wd]),p:t(RECAP_PT[T.part][1]),n:T.n,y:R.ym});
  return{area:'train',num:Math.floor(H.usual/60)+':'+recapP2(H.usual%60),mid:true,h:t('recap.yHour'),p:[fact,t(recapYDark()?'recap.yOftBright':'recap.yOftFull')].filter(Boolean).join(' '),
    a:t('recap.aYHour'),kind:'y-hours',
    stage:'<div class="rc-hours" style="grid-template-rows:auto '+H.grid.map(g=>sum(g)?'minmax(0,1fr)':'34px').join(' ')+'">'+rcWeek()+h+'</div>',
    bot:'<div class="rc-l">'+esc(t('recap.yHourN',{n:H.n}))+'</div>'};
},
ysport(R){
  const S=R.sport, km=S.unit==='km', val=x=>km?x.km:x.min/60, all=km?S.km:S.min/60, show=S.rows.filter(x=>val(x)>0).slice(0,3), rest=S.rows.filter(x=>show.indexOf(x)<0), u=recapYStep(sum(show.map(val)),85);
  const v=x=>km?t('recap.kmV',{v:recapN(x,x<100?1:0)}):t('recap.hV',{v:recapN(x,x<100?1:0)});
  return{area:'train',num:recapN(all,all<100?1:0),unit:t(km?'recap.km':'recap.h'),mid:true,h:t('recap.ySport'),
    p:km&&S.far?t('recap.yFar',{s:recapYKName(S.far.k).toLowerCase(),v:v(S.far.max)}):'',a:'',kind:'y-list',
    stage:'<div class="rc-sports">'+show.map(x=>'<div class="rc-sp" style="--hue:'+recapYHue(x.k)+'"><div class="h"><b>'+esc(recapYKName(x.k))+'</b><span>'+esc(v(val(x)))+'</span></div><div class="f">'+esc(t('recap.times',{n:x.n}))+(km&&x.min?', '+esc(t('recap.hV',{v:recapN(x.min/60,0)})):'')+'</div>'+
      '<div class="rc-flow" aria-hidden="true">'+'<i></i>'.repeat(Math.max(1,Math.round(val(x)/u)))+'</div></div>').join('')+'</div>',
    bot:'<div class="rc-l">'+esc(t('recap.yVolTile',{v:km?t('recap.kmV',{v:recapN(u)}):t('recap.hV',{v:recapN(u)})}))+(rest.length?'<br>'+esc(t('recap.yRest',{list:recapList(rest.map(x=>recapYKName(x.k)+' '+recapN(x.n,0)))})):'')+'</div>'};
},
ynum(R){
  const X=R.num, a=[];
  if(X.kg>=1000)a.push([recapYT(X.kg)+' '+t('recap.t'),t('recap.yVol')]);
  a.push([recapN(X.workouts,0),recapLab('recap.gym',{n:X.workouts})]);
  if(X.min>=60)a.push([recapN(Math.round(X.min/60),0),recapLab('recap.yHours',{n:Math.round(X.min/60)})]);
  if(X.sets)a.push([recapN(X.sets,0),recapLab('recap.shSets',{n:X.sets})]);
  if(X.reps)a.push([recapN(X.reps,0),recapLab('recap.yReps',{n:X.reps})]);
  if(X.rec)a.push([recapN(X.rec,0),recapLab('recap.shRec',{n:X.rec})]);
  if(X.run>1)a.push([recapN(X.run,0),recapLab('recap.yRun',{n:X.run})]);
  return{area:'train',num:'',h:t('recap.yNum',{y:R.ym}),bare:true,p:'',a:'',kind:'y-tiles',stage:'<div class="rc-tiles'+(a.length%2?' lead':'')+'">'+a.map((x,i)=>'<div class="b'+(i%5)+'"><b>'+esc(x[0])+'</b><span>'+esc(x[1])+'</span></div>').join('')+'</div>',bot:''};
},
yme(R){
  const M=R.me, w=M.wt, two=[];
  if(M.sleep)two.push(recapTwo(t('recap.nAvg'),recapHm(M.sleep.avg),null));
  if(M.food){if(!w)two.push(recapTwo(t('recap.kcalDay'),recapN(M.food.kcal,0),null));two.push(recapTwo(t('recap.protDay'),t('recap.gV',{v:recapN(M.food.p,0)}),null))}
  const lock='<div class="rc-l rc-lock">'+icon('lock',18)+'<span>'+esc(t('recap.yPriv'))+'</span></div>', bot='<div class="rc-two">'+two.join('')+'</div>'+(M.food?'<div class="rc-l">'+esc(t('recap.foodDays',{n:M.food.days}))+'</div>':'')+lock;
  if(!w)return{area:'food',num:M.sleep?recapHm(M.sleep.avg):recapN(M.food.kcal,0),mid:true,h:t(M.sleep?'recap.sleep':'recap.kcal'),p:'',a:'',kind:'next',stage:'<div class="rc-plot"></div>',bot};
  const v=w.pts.map(p=>p.k), lo=Math.min.apply(null,v)-.5, hi=Math.max.apply(null,v)+.5, n=v.length, X=i=>(i+.5)/n*100, Y=k=>(1-(k-lo)/(hi-lo))*100, k=Math.min(8,n-1);
  /* each end's figure stands on the side its line does not go to */
  const s=v[k]<=v[0]?'over':'under', e=v[n-1]>=v[n-1-k]?'over':'under';
  return{area:'food',num:recapSigned(w.d),unit:t('recap.kg'),mid:true,h:t('recap.yWt'),p:t('recap.wtSub'),a:t('recap.aWt',{a:recapN(w.start),b:recapN(w.end)}),kind:'line',
    stage:'<div class="rc-plot line">'+w.pts.map((p,i)=>rcTile({x:'calc('+X(i).toFixed(2)+'% - 3px)',y:'calc('+Y(p.k).toFixed(2)+'% - 3px)',w:'6px',h:'6px',c:'on sm'})).join('')+
      '<span class="rc-end s '+s+'" style="top:'+Y(v[0]).toFixed(2)+'%">'+esc(t('recap.kgV',{v:recapN(w.start)}))+'</span><span class="rc-end e '+e+'" style="top:'+Y(v[n-1]).toFixed(2)+'%">'+esc(t('recap.kgV',{v:recapN(w.end)}))+'</span></div>'+
      '<div class="rc-axis"><span class="s">'+esc(recapYDate(w.from))+'</span><span class="e">'+esc(recapYDate(R.range.to))+'</span></div>',bot};
},
yph(R){
  const P=R.ph, x=recapYPhAt(R), D=recapYPhDay(x.date);
  return{area:'train',num:'',h:t('recap.yPhotos'),bare:true,p:'',a:'',kind:'y-photo',
    stage:'<div class="rc-big"><img data-photo="'+esc(x.id)+'" data-miss="'+uiAttr(esc(t('body.notHere')))+'" alt="'+uiAttr(esc(recapYPhName(x)))+'"><div class="rc-bigd"><b>'+esc(D.d)+'</b><span>'+esc(D.m)+'</span></div>'+'</div>',
    bot:'<div class="rc-pick rc-phs" role="group" aria-label="'+uiAttr(esc(t('recap.yPhMon')))+'">'+R.range.months.map((ym,i)=>{const s=P.find(p=>p.ym===ym), l='<small aria-hidden="true">'+esc(recapYLetters(R)[i])+'</small>';
        return s?'<button type="button" class="rc-ph'+(s===x?' on':'')+'" data-k="'+ym+'" aria-pressed="'+(s===x)+'" aria-label="'+uiAttr(esc(recapYPhName(s)))+'" onclick="recapYPhSet(\''+ym+'\')"><img data-th="'+esc(s.id)+'" alt="">'+l+'</button>':'<span class="rc-ph" aria-hidden="true"><i></i>'+l+'</span>'}).join('')+'</div>'+
      '<div class="rc-l rc-lock">'+icon('lock',18)+'<span>'+esc(t('recap.yPhLock'))+'</span></div>'};
},
yend(R){
  recapYPreview(R);
  return{area:'train',num:'',h:t('recap.yEnd'),bare:true,p:'',a:'',kind:'y-poster',stage:'<div class="rc-poster'+(RECAP_YPREV&&RECAP_YPREV.y===R.ym?'':' wait')+'"><img id="rcyimg" alt="'+uiAttr(t('share.alt'))+'"'+(RECAP_YPREV&&RECAP_YPREV.y===R.ym?' src="'+RECAP_YPREV.url+'"':'')+'>'+uiWaitIn(t('share.drawing'))+'</div>',
    bot:uiBtn(t('recap.yShare'),"recapShare('"+R.ym+"')",'primary grow')+uiBtn(t('recap.ySaveAll'),"recapYSaveAll(this,'"+R.ym+"')",'')+(R.shots?uiBtn(t('recap.yPhotos'),"go('recapPhotos',{ym:'"+R.ym+"'})",''):'')};
}});

/* ---------- the photos of the year ----------
   The big photo first, the months under it: a tap on a month or a swipe over the photo goes to the next chosen one,
   past the last one on to the next screen. Never in a picture sent (recapYCanShare). */
const recapYPhAt=R=>R.ph.find(p=>p.ym===viewOf('recap.ph',''))||R.ph[0];
const recapYPhDay=d=>{const o={};new Intl.DateTimeFormat(LOC(),{day:'numeric',month:'long'}).formatToParts(new Date(d+'T12:00:00')).forEach(p=>{o[p.type]=p.value});return{d:o.day,m:o.month}};
const recapYPhName=s=>t(s.pose?'recap.yPhBody':'recap.yPhGym',{pose:s.pose?bpPoseName(s.pose):'',date:fmtD(s.date)});
function recapYPhSet(ym){
  const N=RECAP_NOW, main=document.querySelector('#view .rc-main');if(!N||!main||!main.querySelector('.rc-phs'))return;
  viewSet('recap.ph',ym);N.html[N.i]=null;
  const box=document.createElement('div');box.innerHTML=recapHtml(N,N.i);
  main.querySelector('.rc-stage').replaceWith(box.querySelector('.rc-stage'));
  main.querySelectorAll('button.rc-ph').forEach(b=>{const on=b.dataset.k===ym;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  hydratePhotos();recapYStripTo(main);
}
/* A sideways swipe that began on the big photo: true when it went to another month. */
function recapYPhSwipe(y,d){
  const N=RECAP_NOW, b=document.querySelector('#view .rc-big');if(!N||N.R.screens[N.i]!=='yph'||!b)return false;
  const r=b.getBoundingClientRect(), P=N.R.ph, x=P[P.indexOf(recapYPhAt(N.R))+d];if(y<r.top||y>r.bottom||!x)return false;
  RECAP_YSTAY=recapYHere();recapYPhSet(x.ym);recapYClock(true);return true;
}
/* Small pictures are made small, one after another: forty camera frames at once would empty a phone's memory.
   One that is not on this phone leaves its tile empty and in its place. */
async function recapYThumbs(){
  for(const im of document.querySelectorAll('#view img[data-th]')){
    if(!im.isConnected||im.dataset.done)continue;im.dataset.done=1;
    try{const b=await photoGet(im.dataset.th);if(!b)continue;
      const u=URL.createObjectURL(await photoShrink(b,360));im.onload=()=>URL.revokeObjectURL(u);im.src=u}catch(e){}
  }
}
function viewRecapPhotos(p){
  const y=p&&recapYOk(p.ym)?p.ym:today().slice(0,4), r=recapYRange(y), S=recapYShots(r), c=recapYChosen(y);
  setTimeout(recapYThumbs,0);
  return uiScreen({title:t('recap.yPhotos'),body:uiStack.apply(null,['<p class="sm muted">'+esc(t(S.length?'recap.yPhHint':'recap.yPhNone'))+'</p>'].concat(
    r.months.map(ym=>{const l=S.filter(s=>s.ym===ym);return l.length?'<div class="k-group"><div class="k-sec">'+esc(recapName(ym))+'</div><div class="rc-pgrid" data-ym="'+ym+'">'+l.map(s=>
      '<button type="button" aria-pressed="'+(c[ym]===s.id)+'" aria-label="'+uiAttr(esc(recapYPhName(s)))+'" data-id="'+esc(s.id)+'" onclick="recapYPhTap(this,\''+y+'\')"><img data-th="'+esc(s.id)+'" alt=""><span aria-hidden="true">'+icon('check',18)+'</span></button>').join('')+'</div></div>':''}).filter(Boolean)))});
}
function recapYPhTap(b,y){
  const g=b.closest('.rc-pgrid');recapYPick(y,g.dataset.ym,b.dataset.id);
  const c=recapYChosen(y)[g.dataset.ym];g.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.id===c));
}
const recapYDate=d=>new Date(d+'T12:00:00').toLocaleDateString(LOC(),{day:'numeric',month:'long'});

/* ---------- the year's controls: it plays, stands while held or paused, and sends a screen ---------- */
const RECAP_Y_MS=8000;                     // one screen's time, long enough to read the busiest (six rows)
const recapYPlays=()=>viewOf('recap.play','on')!=='off'&&!ntCalm();
let RECAP_YSTAY='';                       // the screen something was chosen on: it stands until the person moves on
const recapYHere=()=>RECAP_NOW?RECAP_NOW.ym+':'+RECAP_NOW.R.screens[RECAP_NOW.i]:'', recapYGoes=()=>recapYPlays()&&(!RECAP_YSTAY||RECAP_YSTAY!==recapYHere());
let RECAP_YT=0, RECAP_YHOLD=0, RECAP_YLEFT=RECAP_Y_MS, RECAP_YAT=0;
/* Every page can be sent but the person's own (weight, sleep, food, photos); the last one has its own Share below. */
const recapYCanShare=(R,i)=>['yme','yph','yend','wt','sleep','end'].indexOf(R.screens[i])<0;
function recapYTools(R,i){
  const shot='<button type="button" class="rc-x rc-shot" aria-label="'+uiAttr(esc(t('recap.yShot')))+'" onclick="recapYSend(this)"'+(recapYCanShare(R,i)?'':' hidden')+'>'+icon('share',21)+'</button>';
  return!R.year?shot:shot+'<button type="button" class="rc-x rc-edit" aria-label="'+uiAttr(esc(t('recap.yPhEdit')))+'" onclick="go(\'recapPhotos\',{ym:\''+R.ym+'\'})"'+(R.screens[i]==='yph'?'':' hidden')+'>'+icon('edit',21)+'</button>'+
    (ntCalm()?'':'<button type="button" class="rc-x rc-play" aria-label="'+uiAttr(esc(t(recapYGoes()?'recap.pause':'recap.play')))+'" onclick="recapYToggle()">'+icon(recapYGoes()?'pause':'play',21)+'</button>');
}
function recapYMark(){
  const r=document.querySelector('#view .rcs');if(!r)return;
  const last=RECAP_NOW&&RECAP_NOW.i>=RECAP_NOW.R.screens.length-1;
  r.classList.toggle('playing',recapYGoes()&&!last);r.classList.toggle('held',!!RECAP_YHOLD);
  const b=r.querySelector('.rc-play'), k=recapYGoes()?'pause':'play';if(b&&b.dataset.k!==k){b.dataset.k=k;b.setAttribute('aria-label',t('recap.'+k));b.innerHTML=icon(k,21)}
}
/* The clock of one screen. `on` = go on from where a held finger stopped it, otherwise the screen's time is whole. */
function recapYClock(on){
  if(RECAP_YT){clearTimeout(RECAP_YT);RECAP_YLEFT-=Date.now()-RECAP_YAT}
  RECAP_YT=0;if(on!==true||RECAP_YLEFT<0)RECAP_YLEFT=RECAP_Y_MS;recapYMark();
  const N=RECAP_NOW;if(!N||!N.R.year||!recapYGoes()||RECAP_YHOLD||document.hidden||N.i>=N.R.screens.length-1)return;
  RECAP_YT=setTimeout(()=>{RECAP_YT=0;if(RECAP_NOW===N&&document.querySelector('#view .rcs')&&!$('#scrim'))recapStep(1)},RECAP_YLEFT);RECAP_YAT=Date.now();
}
/* called while the page is being drawn: the clock starts once the story is on it */
function recapYStarted(){clearTimeout(RECAP_YT);setTimeout(()=>{recapYClock();recapYThumbs();recapYStripTo(document.querySelector('#view .rc-main'))},0)}
function recapYMoved(root,R,i){const b=root.querySelector('.rc-shot');if(b)b.hidden=!recapYCanShare(R,i);const e=root.querySelector('.rc-edit');if(e)e.hidden=R.screens[i]!=='yph';if(!R.year)return;RECAP_YSTAY='';recapYClock();recapYThumbs();recapYStripTo(root.querySelector('.rc-main'))}
function recapYToggle(){const go=!recapYGoes();RECAP_YSTAY='';viewSet('recap.play',go?'on':'off');recapYClock()}
const RECAP_Y_HOLD=250;                    // a finger down longer than this holds the story, a shorter one is a tap
if(typeof document!=='undefined'&&document.addEventListener){
  const on=e=>RECAP_NOW&&RECAP_NOW.R.year&&e.target&&e.target.closest&&e.target.closest('.rcs');
  document.addEventListener('touchstart',e=>{if(on(e)){RECAP_YHOLD=Date.now();recapYClock(true)}},{passive:true});
  const up=()=>{if(!RECAP_YHOLD)return;if(Date.now()-RECAP_YHOLD>RECAP_Y_HOLD)RECAP_SWT=Date.now();RECAP_YHOLD=0;recapYClock(true)};
  document.addEventListener('touchend',up,{passive:true});document.addEventListener('touchcancel',up,{passive:true});
  document.addEventListener('visibilitychange',()=>recapYClock());
  /* someone using a control reads or chooses: the story waits for a tap from then on this screen */
  document.addEventListener('click',e=>{if(on(e)&&e.target.closest('.rc-main button')){RECAP_YSTAY=recapYHere();recapYClock(true)}},true);   // captured: the tap may redraw the button away
}

/* ---------- Statistics: the card, the rows ---------- */
function recapYCard(){
  const y=recapYearDue();if(!y)return'';
  return'<div class="card wkopen rcrow rcopen"><button type="button" class="rcgo" onclick="recapOpen(\''+y+'\')">'+icon('calendar',20)+
    '<span class="grow"><b>'+esc(t('recap.yCard',{y}))+'</b><small>'+esc(t('recap.yCardSub'))+'</small></span></button>'+
    '<button type="button" class="rchide" aria-label="'+uiAttr(esc(t('recap.yCardClose')))+'" onclick="recapHide(\''+y+'\')">'+icon('close',18)+'</button></div>';
}
/* Two years with nearly as many days look like one: the row says from which month a year was recorded, when not from
   January, and what it was mostly made of. */
const RECAP_YMAIN={gym:'recap.gym',run:'recap.run',swim:'recap.swim',bike:'recap.bike'};
function recapYRowSub(R){
  const m=recapYMain(R), s=!m?'':(RECAP_YMAIN[m.k]?t(RECAP_YMAIN[m.k],{n:m.n}):t('recap.yRowSport',{s:recapYKName(m.k),n:t('recap.times',{n:m.n})})).replace(' ','\u00a0');
  if(!R.range.part)return s;
  const from=t(RECAP_SINCE[R.range.since-1]);return s?t('recap.yRowBoth',{m:from,s}):t('recap.yRowFrom',{m:from});
}
function recapYRows(Y){
  return uiList(Y.map(y=>{const R=recapYear(y);return uiRow({raw:true,label:esc(recapTitle(y)),sub:[R.now?t('recap.nowSub',{d:recapYDate(y+'-'+RECAP_Y_OPEN)}):'',recapYRowSub(R)].filter(Boolean).map(esc).join('<br>'),end:R.days?'<span class="k-value">'+esc(t('recap.yDaysRow',{n:R.days.n}))+'</span>':'',onclick:"recapOpen('"+y+"')",chev:true})}),t('recap.yYears'));
}

/* ---------- a screen as a picture ----------
   What is on the screen is painted again on a canvas from its laid-out boxes: the tiles with their colours, the
   words where they stand, the drawings. So a picture says exactly what the screen says and there is one drawing of
   each. It is laid out for 360 × 640 (a 9:16 story) off the page, whatever the phone. */
const RECAP_SHOT_W=360, RECAP_SHOT_H=640;
async function recapYShot(R,i){
  try{await document.fonts.ready}catch(e){}
  const mark=await shareCpIcon(), host=document.createElement('div');
  host.className='rcs rc-host';host.setAttribute('data-a',recapArea(R,i));host.setAttribute('aria-hidden','true');host.inert=true;
  host.innerHTML='<div class="rc-main">'+tr(recapInner(R,i))+'</div>';document.body.appendChild(host);
  try{
    await recapYFigsIn(host);await recapYImgsIn(host);
    const cv=document.createElement('canvas');cv.width=RECAP_SHOT_W*SHARE_SCALE;cv.height=RECAP_SHOT_H*SHARE_SCALE;
    const c=cv.getContext('2d');c.scale(SHARE_SCALE,SHARE_SCALE);
    const col=shareColors(), L={left:0,right:RECAP_SHOT_W+1,top:0,bottom:RECAP_SHOT_H+1,over:[],cut:[],boxes:[]};
    c.fillStyle=col.bg;c.fillRect(0,0,RECAP_SHOT_W,RECAP_SHOT_H);
    await recapYPaint(c,host,L);
    shareCpHead(L,c,RECAP_SHOT_W,22,col.fg,true,recapTitle(R.ym),col.fg2,mark);
    shareCpFoot(L,c,RECAP_SHOT_W,RECAP_SHOT_H,col.fg2);
    cv.shareOver=L.over;return cv;
  }finally{host.remove()}
}
async function recapYPaint(c,host,L){
  const o=host.getBoundingClientRect(), svgs=[], figs=[];
  const walk=e=>{
    if(e.nodeType===3){recapYInk(c,e,o,L);return}
    if(e.nodeType!==1)return;
    const s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden'||+s.opacity===0||e.classList.contains('vh'))return;
    const r=e.getBoundingClientRect(), x=r.left-o.left, y=r.top-o.top;
    c.globalAlpha=+s.opacity||1;
    if(e.localName==='img'){const W=e.naturalWidth,H=e.naturalHeight;if(W&&r.width){const px=parseFloat(s.paddingTop)||0, k=Math.min((r.width-2*px)/W,(r.height-2*px)/H);c.imageSmoothingQuality='high';c.drawImage(e,x+(r.width-W*k)/2,y+(r.height-H*k)/2,W*k,H*k)}c.globalAlpha=1;return}
    if(e.localName==='svg'){(e.classList.contains('bplmap')?figs:svgs).push({e,x,y,w:r.width,h:r.height});return}
    if(e.classList.contains('bpl')){figs.push({e,x,y,w:r.width,h:r.height,q:parseFloat(getComputedStyle(e.parentNode).borderTopLeftRadius)||0});return}
    if(s.backgroundColor!=='rgba(0, 0, 0, 0)'&&r.width&&r.height){c.fillStyle=s.backgroundColor;const q=s.borderTopLeftRadius, rad=parseFloat(q)||0;shareRound(c,x,y,r.width,r.height,Math.min(q.indexOf('%')>0?rad/100*r.width:rad,r.width/2,r.height/2));c.fill()}
    if(parseFloat(s.borderTopWidth)>0&&s.borderTopStyle==='solid'&&e.classList.contains('rc-row')){c.fillStyle=s.borderTopColor;c.fillRect(x,y,r.width,parseFloat(s.borderTopWidth))}
    e.childNodes.forEach(walk);c.globalAlpha=1;
  };
  host.childNodes.forEach(walk);
  for(const g of svgs){const im=await recapYSvg(g.e,g.w,g.h);if(im)c.drawImage(im,g.x,g.y,g.w,g.h)}
  for(const g of figs)await(g.e.localName==='svg'?recapYMap:recapYTile)(c,g);
}
/* The figure's files are asked for when it is first drawn; a picture waits for them, as long as one is on its way. */
async function recapYFigsIn(host){
  for(let i=0;i<200&&host.querySelector('[data-bpl]')&&Object.keys(BPL_FILE).some(k=>BPL_FILE[k]===1);i++)await new Promise(r=>setTimeout(r,50));
}
/* … and for its pictures: an object, a sport's figure. */
const recapYImgsIn=host=>Promise.all([].map.call(host.querySelectorAll('img'),im=>im.decode?im.decode().catch(()=>{}):0));
const RECAP_YIMG={};
function recapYImg(url){return RECAP_YIMG[url]||(RECAP_YIMG[url]=new Promise(res=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>{delete RECAP_YIMG[url];res(null)};im.src=url}))}
/* The two bodies: every piece is a part of a sheet, laid straight on the canvas. A piece is a
   box filled with a pattern, or an svg of its own holding the sheet: both carry the crop as a viewBox. */
async function recapYMap(c,g){
  const V=g.e.viewBox.baseVal, k=Math.min(g.w/V.width,g.h/V.height), x0=g.x+(g.w-V.width*k)/2, y0=g.y+(g.h-V.height*k)/2, n=(e,a)=>+e.getAttribute(a);
  for(const r of g.e.querySelectorAll('rect[data-k],svg[data-k]')){
    const p=r.localName==='svg'?r:document.getElementById(r.getAttribute('fill').slice(5,-1)), im=p&&await recapYImg(p.firstChild.getAttribute('href'));if(!im)continue;
    const s=p.viewBox.baseVal;c.globalAlpha=r.hasAttribute('opacity')?n(r,'opacity'):1;
    c.drawImage(im,s.x,s.y,s.width,s.height,x0+(n(r,'x')-V.x)*k,y0+(n(r,'y')-V.y)*k,n(r,'width')*k,n(r,'height')*k);
  }
  c.globalAlpha=1;
}
/* An exercise's tile: background layers of one file, the first on top, each moved by its percentage (bplThumb). */
async function recapYTile(c,g){
  const s=getComputedStyle(g.e), u=(s.backgroundImage.match(/url\("?([^")]+)/)||[])[1], im=u&&await recapYImg(u), P=s.backgroundPosition.split(',').map(x=>x.trim().split(' ').map(parseFloat)), S=s.backgroundSize.split(',')[0].trim().split(' ').map(parseFloat);
  if(!im)return;
  const W=im.naturalWidth/(S[0]/100), H=im.naturalHeight/(S[1]/100);
  c.save();shareRound(c,g.x,g.y,g.w,g.h,Math.min(g.q,g.w/2));c.clip();
  P.reverse().forEach(p=>c.drawImage(im,(im.naturalWidth-W)*p[0]/100,(im.naturalHeight-H)*p[1]/100,W,H,g.x,g.y,g.w,g.h));
  c.restore();
}
/* The words of one text node, line by line, each where the browser put it. */
function recapYInk(c,node,o,L){
  const txt=node.nodeValue;if(!txt.trim())return;
  const s=getComputedStyle(node.parentNode), rg=document.createRange(), lines=[];
  for(let i=0;i<txt.length;i++){rg.setStart(node,i);rg.setEnd(node,i+1);const r=rg.getClientRects()[0];if(!r||!r.width&&txt[i]!==' ')continue;
    const l=lines[lines.length-1];if(l&&Math.abs(l.t-r.top)<2){l.s+=txt[i];l.r=r.right}else lines.push({s:txt[i],x:r.left,t:r.top,h:r.height,r:r.right})}
  c.fillStyle=s.color;c.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;shareTrack(c,parseFloat(s.letterSpacing)||0);c.textBaseline='alphabetic';c.textAlign='left';
  const box=s.textOverflow==='ellipsis'?node.parentNode.getBoundingClientRect():null;
  lines.forEach(l=>{let w=l.s.replace(/\s+$/,'');if(!w)return;if(box&&l.r>box.right){w=shareClip(c,w,box.right-l.x);l.r=box.right}const m=c.measureText(w), a=m.fontBoundingBoxAscent, d=m.fontBoundingBoxDescent;
    const up=s.textTransform==='lowercase'?w.toLowerCase():s.textTransform==='uppercase'?w.toUpperCase():w;
    c.fillText(up,l.x-o.left,l.t-o.top+(l.h-a-d)/2+a);if(l.r-o.left>RECAP_SHOT_W-6||l.x<o.left+6)L.over.push(w)});
  shareTrack(c,0);
}
/* A drawing with the page's colours written into it, since a picture of its own cannot read the page's styles. */
function recapYSvg(e,w,h){
  const k=e.cloneNode(true), a=[e].concat([].slice.call(e.querySelectorAll('*'))), b=[k].concat([].slice.call(k.querySelectorAll('*')));
  a.forEach((x,i)=>{const s=getComputedStyle(x);['fill','stroke','stroke-width','stroke-linejoin','stroke-linecap','opacity','fill-opacity','font-family','font-size','font-weight'].forEach(p=>b[i].style.setProperty(p,s.getPropertyValue(p)))});
  /* a thumbnail is drawn from the page's one sprite: its parts are put in where it points to them */
  k.querySelectorAll('use').forEach(u=>{const from=document.getElementById(String(u.getAttribute('href')).slice(1)), g=document.createElementNS('http://www.w3.org/2000/svg','g');
    g.style.cssText=u.style.cssText;if(from)g.innerHTML=from.innerHTML;u.replaceWith(g)});
  k.setAttribute('xmlns','http://www.w3.org/2000/svg');k.setAttribute('width',w*SHARE_SCALE);k.setAttribute('height',h*SHARE_SCALE);
  return new Promise(res=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>res(null);im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(k))});
}
const recapYBlob=cv=>new Promise(res=>cv.toBlob(res,'image/png'));
async function recapYFiles(R,list){
  const out=[];
  for(const i of list)out.push(new File([await recapYBlob(await recapYShot(R,i))],'overhuman-'+R.ym+'-'+(i+1)+'.png',{type:'image/png'}));
  return out;
}
/* Handed to the phone's own sheet; where it takes no files they are downloaded. Returns what happened. */
async function recapYGive(files,title){
  if(navigator.share&&navigator.canShare&&navigator.canShare({files})){
    try{await navigator.share({files,title});return'shared'}catch(e){if(e&&e.name==='AbortError')return'cancelled';if(shareAgain({files,title},e))return'ready'}
  }
  files.forEach(f=>{const u=URL.createObjectURL(f), a=document.createElement('a');a.href=u;a.download=f.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>{try{URL.revokeObjectURL(u)}catch(e){}},4000)});
  return'saved';
}
async function recapYSend(btn){
  const N=RECAP_NOW;if(!N||!recapYCanShare(N.R,N.i))return;
  clearTimeout(RECAP_YT);RECAP_YT=0;RECAP_YHOLD=0;
  await uiBusy(btn,async()=>{if(await recapYGive(await recapYFiles(N.R,[N.i]),recapTitle(N.ym))==='saved')toast(t('share.saved'),{kind:'ok'})});
  recapYClock();
}
async function recapYSaveAll(btn,y){
  const R=recapYear(y);if(!R)return;
  await uiBusy(btn,async()=>{if(await recapYGive(await recapYFiles(R,R.screens.map((k,i)=>i).filter(i=>recapYCanShare(R,i))),recapTitle(y))==='saved')toast(t('share.saved'),{kind:'ok'})});
}

/* ---------- the poster ---------- */
function recapYPoster(R,on,fmt){
  const X=R.num, S=R.sport, it=[], M=R.me||{};
  if(X&&X.workouts)it.push([recapN(X.workouts,0),recapLab('recap.gym',{n:X.workouts})]);
  if(X&&X.kg>=1000)it.push([recapYT(X.kg)+' '+t('recap.t'),t('recap.shLifted')]);
  if(R.lift)it.push([t('recap.gain',{n:recapN(R.lift.gain,2)}),tr(exTitle(R.lift.id))]);
  if(R.rec)it.push([recapN(R.rec.n,0),recapLab('recap.shRec',{n:R.rec.n})]);
  if(S&&S.unit==='km')it.push([t('recap.kmV',{v:recapN(S.km,0)}),t('recap.ySport')]);
  const priv=[];
  if(on.indexOf('wt')>=0&&M.wt)priv.push([t('recap.kgV',{v:recapSigned(M.wt.d)}),t('recap.yWt')]);
  if(on.indexOf('sleep')>=0&&M.sleep)priv.push([recapHm(M.sleep.avg),t('recap.shSl')]);
  if(on.indexOf('food')>=0&&M.food)priv.push([recapN(M.food.kcal,0),t('recap.shKc')]);
  const days=R.range.months.map(ym=>{const r=monthRange(ym), a=[];for(let i=0;i<r.days;i++){const d=addDays(r.from,i);a.push(d>R.range.to?null:R.days&&R.days.on[d]?1:0)}return a});
  return{kind:'year',fmt,title:'my-year-'+R.ym,num:R.ym,lab:!R.days?'':R.now&&!R.range.part?t('recap.yDaysNow',{n:R.days.n,d:recapYDate(R.range.to)}):t('recap.yDays',{n:R.days.n}),since:recapYSince(R),days,items:it.slice(0,Math.max(1,(fmt==='square'?3:5)-priv.length)).concat(priv),
    text:t('recap.shYText',{y:R.ym})+'\nhttps://'+SHARE_CP_LINK};
}
let RECAP_YPREV=null;                      // the poster last drawn: {y, url}
function recapYPreview(R){
  if(RECAP_YPREV&&RECAP_YPREV.y===R.ym&&RECAP_YPREV.of===R)return;
  setTimeout(async()=>{
    const url=URL.createObjectURL(await shareBlob(recapYPoster(R,[],'story'))), was=RECAP_YPREV;RECAP_YPREV={y:R.ym,of:R,url};
    if(was)setTimeout(()=>{try{URL.revokeObjectURL(was.url)}catch(e){}},500);
    const img=document.getElementById('rcyimg');if(img){img.src=url;img.parentNode.classList.remove('wait')}
    const N=RECAP_NOW;if(N&&N.R===R)N.html[R.screens.indexOf('yend')]=null;
  },0);
}
