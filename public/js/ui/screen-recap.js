/* OVERHUMAN — the monthly recap: a story of up to six screens.

   Ivan, 22 Dec, of the picture (month, variant 1): «Дуже красиво. Прям дуже подобається… ну прям дуже охуєнно
   виглядає», and of the taps: «краще цей варіант, 6 варіантів, які як в інстаграмі клацаються».

   The month's days are 31 tiles that stay the same tiles from screen to screen: a calendar, a staircase of records,
   the body, the weight line, the nights, the next month. Each screen gives every tile its place in per cent of the
   stage (rcTiles…), so one layout serves every phone, and a step moves each tile from where it stood to where it
   goes by a transform (recapMorph) — the browser's compositor does that, the page does no work per frame.
   With reduce-motion the screens change without moving.

   What it says is domain/recap.js; nothing here counts anything. The place in the story is a view choice
   (recap.at = 'YYYY-MM:screen'), so an app stopped in the background comes back to the same screen.

     recapEntry()        Statistics: the card for the month just ended
     viewRecap(params)   the story             viewRecapNums(params)   every number of the month
     viewRecapList()     a year, its months     viewRecapShare(params)  the picture, before it is sent */

const recapP2=n=>String(n).padStart(2,'0');
const recapY=ym=>ym.slice(0,4), recapMi=ym=>+ym.slice(5,7);
/* A period's number in a row of them: months count on across the new year (December, then January, are one apart), years by the year. */
const recapTurn=ym=>ym.length>4?+recapY(ym)*12+recapMi(ym):+ym;
const RECAP_M=['recap.m.1','recap.m.2','recap.m.3','recap.m.4','recap.m.5','recap.m.6','recap.m.7','recap.m.8','recap.m.9','recap.m.10','recap.m.11','recap.m.12'];
const RECAP_IN=['recap.in.1','recap.in.2','recap.in.3','recap.in.4','recap.in.5','recap.in.6','recap.in.7','recap.in.8','recap.in.9','recap.in.10','recap.in.11','recap.in.12'];
/* The keys of the distance screens, written out so each one is found where it is used. */
const RECAP_FAR_DID={run:'recap.farDid.run',bike:'recap.farDid.bike',swim:'recap.farDid.swim'};
const RECAP_FAR_IN={run:'recap.farIn.run',bike:'recap.farIn.bike'}, RECAP_FAR_ALLIN={run:'recap.farAllIn.run',bike:'recap.farAllIn.bike'};
const RECAP_AT=['recap.at.1','recap.at.2','recap.at.3','recap.at.4','recap.at.5','recap.at.6','recap.at.7','recap.at.8','recap.at.9','recap.at.10','recap.at.11','recap.at.12'];
const RECAP_SP={run:'recap.run',swim:'recap.swim',bike:'recap.bike',other:'recap.other'};
const RECAP_SPN={run:'recap.nRun',swim:'recap.nSwim',bike:'recap.nBike',other:'recap.nOther'};
const recapOnKey=k=>'recap.on.'+k;
/* "16 gym workouts" without its number, which stands above it large */
const recapLab=(key,p)=>t(key,p).replace(fmtNum(p.n),'').trim();
const recapName=ym=>t(RECAP_M[recapMi(ym)-1]);
/* inside a sentence: English keeps its capital, Ukrainian does not */
const recapLow=ym=>LANGUAGE()==='uk'?recapName(ym).toLowerCase():recapName(ym);
const recapIn=ym=>t(RECAP_IN[recapMi(ym)-1]);
const recapTitle=ym=>recapYOk(ym)?t('recap.yTitle',{y:ym}):t('recap.title',{m:recapName(ym),y:recapY(ym)});
const recapN=(x,d)=>fmtNum(x,{maximumFractionDigits:d==null?1:d});
const recapSigned=x=>(x>0?'+':x<0?'−':'')+recapN(Math.abs(x),1);
const recapHm=m=>Math.floor(m/60)+':'+recapP2(m%60);
const recapList=a=>typeof Intl.ListFormat==='function'?new Intl.ListFormat(LOC(),{type:'conjunction'}).format(a):a.join(', ');
const recapDay=(ym,n)=>new Date(ym+'-'+recapP2(n)+'T12:00:00').toLocaleDateString(LOC(),{day:'numeric',month:'long'});
/* "2 more than in November", "It was 18 in November": never said when November was not recorded whole. */
function recapVs(n,prev,ym){
  if(prev==null)return'';
  const m=recapIn(ymPrev(ym));
  return n>prev?t('recap.more',{n:n-prev,m}):n<prev?t('recap.less',{n:prev,m}):t('recap.same',{m});
}
/* The other sports as counted names: runs, swims, rides, the rest together. */
function recapSports(acts){
  const c={run:0,swim:0,bike:0,other:0};
  acts.forEach(a=>{c[a.type==='run'||a.type==='treadmill'?'run':a.type==='swim'?'swim':a.type==='bike'||a.type==='spin'?'bike':'other']++});
  return Object.keys(c).filter(k=>c[k]).map(k=>({k,n:c[k]})).sort((a,b)=>(a.k==='other')-(b.k==='other')||b.n-a.n);
}
/* the number stays on the line of what it counts */
const recapSportsText=acts=>recapList(recapSports(acts).map(x=>t(RECAP_SP[x.k],{n:x.n}).replace(' ','\u00a0')));

/* ---------- the tiles ----------
   One tile: {x,y,w,h,c,b,u} — CSS lengths of the stage, its colour class, a number on it, a bar under it.
   A tile with nothing to show on a screen is a ghost: kept, unseen, so it can come from there and go back. */
const RC_GHOST='ghost';
function rcTile(o){
  return'<i class="rc-t '+(o.c||'')+'" style="left:'+o.x+';top:'+o.y+';width:'+o.w+';height:'+o.h+'">'+(o.b!=null?'<b>'+o.b+'</b>':'')+(o.u?'<u></u>':'')+'</i>';
}
/* A tile standing over the body and not seen: the days dissolve into it. */
const rcGhost=(i,n)=>({x:(18+(i%8)*8.5)+'%',y:(18+Math.floor(i/8)*16)+'%',w:'12px',h:'12px',c:RC_GHOST});
function rcCal(cells,first,rows,fn,gap){
  return cells.map((d,i)=>{const p=i+first,o=fn(d,i);
    return rcTile(Object.assign({x:'calc((100% + '+gap+'px)/7*'+(p%7)+')',y:'calc((100% + '+gap+'px)/'+rows+'*'+Math.floor(p/7)+')',
      w:'calc((100% + '+gap+'px)/7 - '+gap+'px)',h:'calc((100% + '+gap+'px)/'+rows+' - '+gap+'px)'},o))}).join('');
}
const rcColX=(i,n)=>'calc((100% + 2.6px)/'+n+'*'+i+')', rcColW=n=>'calc((100% + 2.6px)/'+n+' - 2.6px)';
/* Columns from the floor: share 0…1 of the stage, at least a tile's own height. */
function rcCols(list,fn){
  const n=list.length;
  return list.map((v,i)=>{const o=fn(v,i);if(!o)return rcTile(rcGhost(i,n));
    const h='calc(8px + (100% - 8px)*'+(+o.s).toFixed(4)+')';
    return rcTile({x:rcColX(i,n),y:'calc((100% - 8px)*'+(1-o.s).toFixed(4)+')',w:rcColW(n),h,c:o.c})}).join('');
}
function rcAxis(n){
  const m=15;
  return'<div class="rc-axis"><span class="s">1</span><span class="m" style="left:'+((m-.5)/n*100).toFixed(2)+'%">'+m+'</span><span class="e">'+n+'</span></div>';
}
const rcKey=rows=>'<div class="rc-key">'+rows.map(r=>'<span><i class="'+r[0]+'"></i>'+esc(r[1])+'</span>').join('')+'</div>';
/* The weekday heads, Monday first, short, in the language. */
function rcWeek(){
  let h='';for(let i=0;i<7;i++)h+='<span>'+esc(new Date(2024,0,1+i,12).toLocaleDateString(LOC(),{weekday:'short'}))+'</span>';
  return'<div class="rc-week">'+h+'</div>';
}

/* ---------- the screens: {area, num, unit, mid, h, p, stage, bot, a} ---------- */
const RECAP_SCREENS={
gym(R){
  const n=R.gym.n, acts=R.acts, both=n>0&&acts.length>0, on={};acts.forEach(a=>on[a.date]=1);
  const first=R.days[0].wd, rows=Math.ceil((first+R.days.length)/7), trained=R.days.filter(d=>d.trained||on[d.date]).length;
  const vs=n?recapVs(n,R.gym.prev,R.ym):'', more=acts.length?t(n?'recap.also':'recap.only',{list:recapSportsText(acts)}):'';
  return{area:'train',num:recapN(n||acts.length,0),h:n?recapLab('recap.gym',{n}):recapLab('recap.sport',{n:acts.length}),p:[vs,more].filter(Boolean).join(' '),
    a:t('recap.aGym',{n:trained}),kind:'cal',
    stage:rcWeek()+'<div class="rc-plot">'+rcCal(R.days,first,rows,d=>({b:d.n,c:d.trained?'on':on[d.date]?(n?'mix':'on'):'off',u:d.trained&&on[d.date]}),6)+'</div>',
    bot:both?rcKey([['on',t('recap.keyGym')],['mix',t('recap.keySport')]]):''};
},
/* One figure at a time as columns, a week each; a tap on a week tells the rest of it under them. */
weeks(R){
  const W=R.weeks, M=recapWkMets(W), k=recapWkMet(M), m=M.find(x=>x.k===k), v=W.map(m.v), n=W.length;
  const own=v.map(x=>x==null?0:x), top=Math.max.apply(null,own), cur=recapWkCur(W,v,k), x=W[cur], val=v[cur];
  /* the weight stands as a mark at its height: a column from zero would show nothing, a cut one would lie */
  const line=k==='kg', kg=v.filter(z=>z!=null), lo=line?Math.min.apply(null,kg):0, span=line?Math.max(2,top-lo):top||1;
  const share=z=>line?.12+.88*(z-lo)/span:z/span, X=i=>'calc((100% + 10px)/'+n+'*'+i+')', cw='calc((100% + 10px)/'+n+' - 10px)', H=z=>'(100% - 58px)*'+share(z).toFixed(4);
  const bars=W.map((w,i)=>v[i]==null?rcTile(rcGhost(i)):rcTile({x:X(i),w:cw,c:(i===cur?'on':'dim')+(line?' sm':''),
    y:'calc(100% - 28px - max(8px,'+H(v[i])+'))',h:line?'8px':'max(8px,'+H(v[i])+')'})).join('')+R.days.slice(n).map((d,i)=>rcTile(rcGhost(i+n))).join('');
  const cols=W.map((w,i)=>'<button type="button" class="rc-wk rc-in'+(i===cur?' on':'')+'" aria-pressed="'+(i===cur)+'" aria-label="'+uiAttr(esc(recapSpan(w)+', '+(v[i]==null?t('recap.wkNone'):m.say(v[i]))))+'" style="left:'+X(i)+';width:'+cw+'" onclick="recapWkSet(\'recap.wk\',\''+w.from+'\')">'+
    '<b style="bottom:calc(30px + '+(v[i]==null?'0px':'max(8px,'+H(v[i])+')')+')">'+(v[i]==null?'–':esc(m.f(v[i])))+'</b><span>'+(+w.from.slice(8))+'–'+(+w.to.slice(8))+'</span></button>').join('');
  const rest=M.filter(z=>z.k!==k).map(z=>{const y=z.v(x);
    return'<div><span>'+esc(t(z.l))+'</span><b>'+(y==null?'<i aria-hidden="true">–</i><em class="vh">'+esc(t('recap.wkNone'))+'</em>':esc(z.f(y))+(z.u?' <small>'+esc(z.u)+'</small>':''))+'</b></div>'}).join('');
  const segs=M.filter(z=>z.k!=='n'||!M.some(y=>y.k==='sets'));
  return{area:m.a,num:val==null?'–':m.f(val),unit:val==null?'':m.u||'',mid:true,h:val==null?t('recap.wkNoneH'):m.h(val),
    p:[recapSpan(x),k==='sets'&&val===top&&own.filter(z=>z===top).length===1?t('recap.wkTop'):'',W.some(z=>z.n)&&x.acts?t('recap.wkPlus',{n:x.acts}):''].filter(Boolean).join(' · '),a:'',kind:'weeks',
    top:segs.length>1?uiSeg({id:'recap-wkm',cur:k,act:"recapWkSet('recap.wkm',{v})",label:t('recap.wkWhat'),items:segs.map(z=>[z.k,t(z.l)])}):'',
    stage:'<div class="rc-plot">'+bars+cols+'</div>',
    bot:(rest?'<div class="rc-wr">'+rest+'</div>':'')+uiBtn(t('recap.wkOpen'),"recapWeekOpen('"+x.from+"')",'')};
},
/* The month's (or the year's) weight as one of the drawn things, with its true fact: the share card's pick (Ivan, 28 Dec:
   «на всіх тваринах… і місячні… і річні звіти»), and since 30 Dec beside several at once: four together, then any one
   whole, chosen from the strip («кілька прикладів … а не один з лінивцем»). */
fact(R){
  const L=recapThings(R), cur=recapThCur(L), kg=R.fact.total, v=kg>=10000?recapYT(kg):shareKgText(kg), u=t(kg>=10000?'recap.t':'share.kg');
  const at=R.year?'':t(RECAP_AT[recapMi(R.ym)-1]), strip=L.length>1?recapThStrip(L,cur?cur.id:'all','recapThSet'):'';
  if(!cur)return{area:'train',num:v,unit:u,mid:true,h:R.year?t('recap.thLiftY',{y:R.ym}):t('recap.thLift',{at}),a:'',kind:'things',
    stage:L.slice(0,SHARE_TOGETHER).map(p=>'<button type="button" class="rc-thg" data-k="'+p.id+'" onclick="recapThSet(\''+p.id+'\')"><img class="rc-in" src="'+uiAttr(recapThSrc(p))+'" alt="" decoding="async"><b>'+esc(recapThNum(p))+'</b> <span>'+esc(shareThingName(p.id,p.shown))+'</span></button>').join(''),
    bot:'<div class="rc-ths"></div>'+strip};
  const p=cur, fk=SHARE_FACT_KEY[p.scene]||SHARE_FACT_KEY[p.id], src=recapThSrc(p);
  return{area:'train',num:recapThNum(p),mid:true,h:shareThingName(p.id,p.shown),
    p:R.year?t('recap.factPY',{v:v+' '+u,y:R.ym}):t('recap.factP',{v:v+' '+u,at}),a:t('recap.factA',{what:t(SHARE_WHAT_KEY[p.id])}),kind:'art',
    stage:src?'<img class="rc-art rc-in" src="'+uiAttr(src)+'" alt="" decoding="async">':'',
    bot:'<div class="rc-ths">'+(fk?'<p class="rc-fact">'+esc(t(fk))+'</p>':'')+'<p class="rc-calc">'+esc(t('share.calc',{total:shareKgText(kg),kg:shareKgText(p.kg),what:t(SHARE_WHAT_KEY[p.id])}))+'</p></div>'+strip};
},
/* One sport's kilometres as a real distance, with the place at the end of it (the share card's), said in plain words
   (Ivan, 28 Dec: «пиши конкретно, що ти маєш на увазі, чому дорівнює ця відстань»; «окремо велосипед, окремо біг,
   окремо плавання»): what was done and when, then what it is about as far as, and what a machine counted of it. */
far(R,i){
  const F=R.fars[i||0], n=x=>fmtNum(x<100?Math.round(x*10)/10:Math.round(x)), say=shspFarSay(F.f), len=shspFarLen(F.f);
  const when=R.year?t('recap.farY',{y:R.ym}):t(RECAP_AT[recapMi(R.ym)-1]), what=t(RECAP_FAR_DID[F.kind]||RECAP_FAR_DID.run,{when});
  return{area:'train',num:n(F.km),unit:t('recap.km'),mid:true,h:what,p:len?t('recap.farIs',{say,len}):t('recap.farIsLap',{say}),a:say,kind:'art',
    stage:'<img class="rc-art rc-in" src="'+uiAttr(shspFarSrc(F.f,F.kind,F.prev,recapTurn(R.ym)))+'" alt="" decoding="async">',
    bot:F.inKm>0?'<p class="rc-calc">'+esc(t((F.inKm>=F.km?RECAP_FAR_ALLIN:RECAP_FAR_IN)[F.kind]||'recap.farIn.run',{km:n(F.inKm)}))+'</p>':''};
},
far1(R){return RECAP_SCREENS.far(R,1)},
far2(R){return RECAP_SCREENS.far(R,2)},
rec(R){
  const x=R.rec, N=R.range.days, unit=Math.min(1,x.n*30/200)/x.n;
  const at=R.days.map(d=>({c:x.dates.filter(z=>z<=d.date).length,on:x.dates.indexOf(d.date)>=0}));
  return{area:'train',num:recapN(x.n,0),h:recapLab('recap.rec',{n:x.n}),p:recapVs(x.n,x.prev,R.ym),a:t('recap.aRec',{n:x.n}),kind:'cols',
    stage:'<div class="rc-plot">'+rcCols(at,d=>({s:d.c*unit,c:d.on?'on':'dim'}))+
      at.map((d,i)=>d.on?'<span class="rc-lab" style="left:'+((i+.5)/N*100).toFixed(2)+'%;bottom:calc(8px + (100% - 8px)*'+(d.c*unit).toFixed(4)+' + 4px)">'+d.c+'</span>':'').join('')+'</div>'+rcAxis(N),
    bot:x.rows.slice(0,3).map(recapRecRow).join('')};
},
mus(R){
  const M=R.mus, w={}, look=recapLook();
  if(look!=='body')return recapRadar(R,look);
  M.all.forEach(x=>{w[x.m]='sec'});M.ok.forEach(x=>{w[x.m]=1});
  return{area:'train',num:recapN(M.ok.length,0),unit:t('recap.ofN',{n:M.all.length}),h:recapLab('recap.mus',{n:M.ok.length}),p:'',a:t('recap.aMus'),kind:'body',top:recapLookSeg(look),
    stage:'<div class="rc-plot">'+R.days.map((d,i)=>rcTile(rcGhost(i))).join('')+'<div class="rc-body rc-in">'+recapFig('f',w)+recapFig('b',w)+'</div></div>',
    bot:M.low.length?'<div class="rc-l">'+esc(t('recap.low'))+'</div>'+M.low.slice(0,3).map(recapMusRow).join(''):''};
},
wt(R){
  const w=R.wt, f=R.food, N=R.range.days;
  const tiles=f?'<div class="rc-two">'+recapTwo(t('recap.kcalDay'),recapN(f.kcal,0),f.goalKcal)+recapTwo(t('recap.protDay'),t('recap.gV',{v:recapN(f.p,0)}),f.goalP&&t('recap.gV',{v:recapN(f.goalP,0)}))+'</div>'+
    '<div class="rc-l">'+esc(t('recap.foodDays',{n:f.days}))+'</div>':'';
  if(!w){
    const top=Math.max.apply(null,f.list.concat(f.goalKcal||0));
    return{area:'food',num:recapN(f.kcal,0),mid:true,h:t('recap.kcal'),p:f.goalKcal?t('recap.kcalGoal',{v:recapN(f.goalKcal,0)}):'',a:t('recap.aFood'),kind:'cols',
      stage:'<div class="rc-plot">'+rcCols(f.list,k=>k==null?null:{s:k/top,c:'part'})+(f.goalKcal?'<span class="rc-line" style="bottom:calc(8px + (100% - 8px)*'+(f.goalKcal/top).toFixed(4)+')"></span>':'')+'</div>'+rcAxis(N),
      bot:'<div class="rc-two">'+recapTwo(t('recap.protDay'),t('recap.gV',{v:recapN(f.p,0)}),f.goalP&&t('recap.gV',{v:recapN(f.goalP,0)}))+recapTwo(t('recap.logged'),recapN(f.days,0),null)+'</div>'};
  }
  const v=w.days.filter(k=>k!=null).concat(w.start,w.end), lo=Math.min.apply(null,v)-.5, hi=Math.max.apply(null,v)+.5, Y=k=>(1-(k-lo)/(hi-lo))*100, X=i=>(i+.5)/N*100;
  /* the figure at each end stands on the free side of the line; a weigh-in under it is not drawn */
  const down=w.start>=w.end, hid=b=>{const i=+b.date.slice(8)-1,k=w.days[i];return k==null||(i<6?(b.kg>k)===down:i>N-7&&(b.kg<k)===down)};
  const raw=w.raw.filter(b=>b.kg>lo&&b.kg<hi&&!hid(b)).map(b=>'<span class="rc-dot" style="left:'+X(+b.date.slice(8)-1).toFixed(2)+'%;top:'+Y(b.kg).toFixed(2)+'%"></span>').join('');
  const i0=w.days.findIndex(k=>k!=null), last=w.days[N-1];
  return{area:'food',num:recapSigned(w.d),unit:t('recap.kg'),mid:true,h:t('recap.wt'),p:t('recap.wtSub'),a:t('recap.aWt',{a:recapN(w.start),b:recapN(w.end)}),kind:'line',
    stage:'<div class="rc-plot line">'+raw+w.days.map((k,i)=>k==null?rcTile(rcGhost(i)):rcTile({x:'calc('+X(i).toFixed(2)+'% - 4.7px)',y:'calc('+Y(k).toFixed(2)+'% - 4.7px)',w:'9.4px',h:'9.4px',c:'on sm'})).join('')+
      '<span class="rc-end s '+(down?'over':'under')+'" style="top:'+Y(w.days[i0]).toFixed(2)+'%">'+esc(t('recap.kgV',{v:recapN(w.start)}))+'</span>'+
      '<span class="rc-end e '+(down?'under':'over')+'" style="top:'+Y(last).toFixed(2)+'%">'+esc(t('recap.kgV',{v:recapN(w.end)}))+'</span></div>'+
      '<div class="rc-axis"><span class="s">'+esc(recapDay(R.ym,1))+'</span><span class="e">'+esc(recapDay(R.ym,N))+'</span></div>',
    bot:tiles};
},
sleep(R){
  const s=R.sleep, N=R.range.days, by={};s.nights.forEach(x=>{by[x.date]=x.v});
  const top=Math.max.apply(null,s.nights.map(x=>x.v)), h=READ_SLEEP_SHORT/60;
  return{area:'health',num:recapHm(s.avg),mid:true,h:t('recap.sleep'),p:s.prev==null?'':t('recap.was',{v:recapHm(s.prev),m:recapIn(ymPrev(R.ym))}),a:t('recap.aSleep',{h}),kind:'cols',
    stage:'<div class="rc-plot">'+rcCols(R.days.map(d=>by[d.date]),v=>v==null?null:{s:v/top,c:v<READ_SLEEP_SHORT?'warn':'part'})+
      (READ_SLEEP_SHORT<top?'<span class="rc-line" style="bottom:calc(8px + (100% - 8px)*'+(READ_SLEEP_SHORT/top).toFixed(4)+')"></span>':'')+'</div>'+rcAxis(N),
    bot:s.short?rcKey([['warn',t('recap.short',{n:s.short,h})]]).replace('rc-key','rc-key big'):''};
},
end(R){
  const T=R.tip, nx=ymNext(R.ym);
  const acts='<div class="rc-acts">'+uiBtn(t('recap.share'),"recapShare('"+R.ym+"')",'')+uiBtn(t('recap.nums'),"go('recapNums',{ym:'"+R.ym+"'})",'')+'</div>';
  const days=monthDays(nx), first=days[0].wd, rows=Math.ceil((first+days.length)/7);
  const cal='<div class="rc-l strong">'+esc(recapName(nx))+'</div><div class="rc-plot next">'+rcCal(days,first,rows,d=>({c:'open',u:!!T&&T.wds.indexOf(d.wd)>=0}),6)+'</div>';
  if(!T)return{area:'train',num:recapName(R.ym),word:true,h:t('recap.end'),p:'',a:'',kind:'nums',stage:'<div class="rc-plot rc-fig">'+R.days.map((d,i)=>rcTile(rcGhost(i))).join('')+recapFigs(R).map(x=>'<div class="rc-in"><b>'+esc(x[0])+'</b><span>'+esc(x[1])+'</span></div>').join('')+'</div>',bot:acts};
  const why=[t('recap.tipWhy',{m:recapIn(R.ym),v:recapN(T.low.v),mev:T.low.mev}),T.names.length?t('recap.tipDays',{list:recapList(T.names)}):''].filter(Boolean).join(' ');
  return{area:'train',num:'+'+recapN(T.n,0),h:recapLab('recap.tip',{n:T.n,m:t(recapOnKey(T.m)),at:t(RECAP_AT[recapMi(nx)-1])}),p:why,a:T.wds.length?t('recap.aNext',{m:recapName(nx)}):'',kind:'next',
    stage:cal,bot:(T.done?'<div class="rc-done"><span>'+icon('check',18)+esc(t('recap.added'))+'</span>'+uiBtn(t('recap.undo'),"recapUndoTap('"+R.ym+"')",'')+'</div>'
      :uiBtn(t('recap.add'),"recapAddTap('"+R.ym+"')",'primary grow'))+acts};
}};
/* "7 – 13 December", or "30 November – 6 December". */
function recapSpan(x){
  const f=fmtDateOf(LOC(),{day:'numeric',month:'long'}), D=d=>new Date(d+'T12:00:00');
  return x.from===x.to?f.format(D(x.from)):f.formatRange(D(x.from),D(x.to));
}
/* What a week can be read by: only what some week of the month has. {k, l label, v value, f as text, u unit, h under it} */
function recapWkMets(W){
  const n0=x=>recapN(x,0), gym=W.some(x=>x.n);
  return[{k:'n',l:gym?'recap.wkGym':'recap.wkSport',a:'train',v:x=>gym?x.n:x.acts,f:n0,h:n=>recapLab('recap.wkN',{n}),say:n=>t('recap.wkN',{n})},
    {k:'sets',l:'recap.wkSets',a:'train',v:x=>x.sets,f:n0,h:n=>recapLab('recap.wkNSets',{n}),say:n=>t('recap.wkNSets',{n})},
    {k:'kcal',l:'recap.wkKcal',a:'food',v:x=>x.kcal,f:n0,h:()=>t('recap.kcal'),say:x=>n0(x)+' '+t('recap.kcal')},
    {k:'kg',l:'recap.wkKg',a:'food',v:x=>x.kg,f:x=>fmtNum(x,{minimumFractionDigits:1,maximumFractionDigits:1}),u:t('recap.kg'),h:()=>t('recap.wkEnd'),say:x=>t('recap.kgV',{v:recapN(x)})},
    {k:'sleep',l:'recap.wkSleep',a:'health',v:x=>x.sleep,f:x=>recapHm(Math.round(x)),h:()=>t('recap.sleep'),say:x=>recapHm(Math.round(x))+' '+t('recap.sleep')}]
    .filter(m=>W.some(x=>m.v(x)));
}
/* The figure chosen, while the month has it; else sets, else the first there is. */
function recapWkMet(M){const v=viewOf('recap.wkm','sets');return M.some(m=>m.k===v&&(v!=='n'||!M.some(z=>z.k==='sets')))?v:(M.find(m=>m.k==='sets')||M[0]).k}
/* The week tapped, while it is one of this month's; else the one with most sets, for the other figures the last with one. */
function recapWkCur(W,v,k){
  const i=W.findIndex(x=>x.from===viewOf('recap.wk',''));if(i>=0)return i;
  if(k==='sets'||k==='n')return v.indexOf(Math.max.apply(null,v));
  for(let j=v.length-1;j>=0;j--)if(v[j]!=null)return j;
  return 0;
}
function recapWkSet(key,v){
  if(recapSwiped())return;
  viewSet(key,v);
  const N=RECAP_NOW, root=document.querySelector('#view .rcs');if(!N||!root)return;
  N.html=[];recapShow(root,N.i,1);recapAhead(N);
  const b=root.querySelector(key==='recap.wk'?'.rc-wk.on':'.k-seg [aria-selected="true"]');if(b)b.focus({preventScroll:true});
}
/* What the weight stands beside: 'all' of them together, or one by its id. One that this period's weight does not fit
   is not shown, and the choice stays for the period it fits. */
const recapThCur=L=>L.length<2?L[0]||null:L.find(p=>p.id===viewOf('recap.thing','all'))||null;
const recapThNum=p=>(p.exact?'':'≈ ')+fmtNum(p.shown);
const recapThSrc=p=>shareArtUrl(p.scene)||shareArtUrl(p.id);
function recapThStrip(L,cur,fn){
  const btn=(k,label,html)=>'<button type="button" class="rc-th'+(k===cur?' on':'')+'" data-k="'+k+'" aria-pressed="'+(k===cur)+'"'+(label?' aria-label="'+uiAttr(esc(label))+'"':'')+' onclick="'+fn+'(\''+k+'\')">'+html+'</button>';
  return'<div class="rc-pick rc-thp" role="group" aria-label="'+uiAttr(esc(t('recap.thPick')))+'">'+btn('all','',esc(t('recap.yAll')))+
    L.map(p=>btn(p.id,recapThNum(p)+' '+shareThingName(p.id,p.shown),'<img src="'+uiAttr(recapThSrc(p))+'" alt="" decoding="async">')).join('')+'</div>';
}
/* The words and the picture are drawn anew; the strip stays under the finger where it was slid to. */
function recapThSet(k){
  if(recapSwiped())return;
  viewSet('recap.thing',k);
  const N=RECAP_NOW, main=document.querySelector('#view .rc-main');if(!N||!main||!main.querySelector('.rc-thp'))return;
  const tile=document.activeElement&&document.activeElement.classList.contains('rc-thg');
  N.html[N.i]=null;const box=document.createElement('div');box.innerHTML=recapHtml(N,N.i);
  ['.rc-text','.rc-stage','.rc-ths'].forEach(q=>main.querySelector(q).replaceWith(box.querySelector(q)));
  recapThMark(main,k);if(tile)main.querySelector('.rc-th.on').focus({preventScroll:true});
  if(!ntCalm()&&main.animate)main.querySelectorAll('.rc-text,.rc-stage,.rc-ths').forEach(e=>e.animate([{opacity:0},{opacity:1}],{duration:220,easing:'ease-out'}));
}
function recapThMark(root,k){
  root.querySelectorAll('.rc-th').forEach(b=>{const on=b.dataset.k===k;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  recapYStripTo(root);
}
/* The picture to share: the screen of the story as it is sent, with the same choice under it. */
let RECAP_THD=0, RECAP_THPREV=null;   // the draw last asked for; the picture last drawn: {k, url}
function viewRecapThing(p){
  const ym=p&&(ymOk(p.ym)||recapYOk(p.ym))?p.ym:ymPrev(ymOf(today())), R=recapOf(ym), L=recapThings(R), cur=recapThCur(L), title=t('recap.thShare');
  if(!L.length)return uiScreen({title,compact:true,body:'<p class="k-sub">'+esc(t('recap.empty'))+'</p>'});
  recapThDraw(R);
  return uiScreen({title,compact:true,body:uiStack('<div class="cps-prev story'+(RECAP_THPREV?'':' wait')+'"><img id="rcthimg" alt="'+uiAttr(t('share.alt'))+'"'+(RECAP_THPREV?' src="'+RECAP_THPREV+'"':'')+'>'+uiWaitIn(t('share.drawing'))+'</div>',
      L.length>1?'<div class="k-group"><div class="k-sec">'+esc(t('recap.thWith'))+'</div>'+recapThStrip(L,cur?cur.id:'all','recapThPick')+'</div>':''),
    bar:uiBtn(t(navigator.share&&typeof File==='function'?'share.send':'share.save'),"recapThGo(this,'"+ym+"')",'primary grow cps-go')});
}
function recapThDraw(R){
  const n=++RECAP_THD;
  setTimeout(async()=>{
    const blob=await recapYBlob(await recapYShot(R,R.screens.indexOf('fact')));if(n!==RECAP_THD)return;
    const img=document.getElementById('rcthimg');if(!img)return;
    const was=RECAP_THPREV;RECAP_THPREV=URL.createObjectURL(blob);img.src=RECAP_THPREV;img.closest('.cps-prev').classList.remove('wait');
    if(was)setTimeout(()=>{try{URL.revokeObjectURL(was)}catch(e){}},500);
  },0);
}
function recapThPick(k){
  viewSet('recap.thing',k);
  const p=NAV.length?NAV[NAV.length-1].params||{}:{}, R=recapOf(p.ym), root=document.querySelector('#view .rc-thp');
  if(!R||!root)return;
  recapThMark(root.parentNode,k);recapThDraw(R);
}
async function recapThGo(btn,ym){
  const R=recapOf(ym);if(!R)return;
  await uiBusy(btn,async()=>{if(await recapYGive(await recapYFiles(R,[R.screens.indexOf('fact')]),recapTitle(ym))==='saved')toast(t('share.saved'),{kind:'ok'})});
}
/* A week opens its weekly report, on the same seven days; Back returns to this screen of the story. */
function recapWeekOpen(from){if(recapSwiped())return;recapKeep();go('weekly',{from})}
/* The figures of the closing screen when there is no tip: what the month holds, never a weight. */
function recapFigs(R){
  const out=[], S=R.sum.cur;
  if(R.gym&&R.gym.n){out.push([recapN(S.workouts,0),recapLab('recap.gym',{n:S.workouts})]);out.push([recapN(S.sets,0),t('recap.nSets')])}
  if(R.acts.length)out.push([recapN(R.acts.length,0),recapLab('recap.shSport',{n:R.acts.length})]);
  if(R.rec)out.push([recapN(R.rec.n,0),recapLab('recap.rec',{n:R.rec.n})]);
  if(R.food)out.push([recapN(R.food.kcal,0),t('recap.kcalDay')]);
  if(R.sleep)out.push([recapHm(R.sleep.avg),t('recap.nAvg')]);
  return out.slice(0,4);
}
/* The muscles screen has three looks (Ivan, 22 Dec: «Радар класно»): the body, and the radar of Statistics by
   groups or in detail, drawn by ui/radar.js from the same distSets, with the month before under it. */
const RECAP_LOOKS=['body','group','muscle'];
const recapLook=()=>{const v=viewOf('recap.look','body');return RECAP_LOOKS.indexOf(v)>=0?v:'body'};
const recapLookSeg=v=>uiSeg({id:'recap-look',cur:v,act:'recapLookSet({v})',label:t('recap.look'),items:[['body',t('recap.lookBody')],['group',t('dist.modeGroup')],['muscle',t('dist.modeMuscle')]]});
function recapLookSet(v){
  viewSet('recap.look',v);
  const N=RECAP_NOW, main=document.querySelector('#view .rc-main');if(!N||!main)return;
  N.html=[];main.innerHTML=recapHtml(N,N.i);recapAhead(N);
  const b=main.querySelector('.k-seg [aria-selected="true"]');if(b)b.focus({preventScroll:true});
}
function recapRadar(R,mode){
  const yr=!!R.year, D=R.mus.dist, cur=distShape(D.dir,D.ind,mode,D.hip), was=R.mus.before&&Object.keys(R.mus.before).length?distShape(R.mus.before,null,mode):[];
  const top=cur.filter(a=>a.n>0).sort((a,b)=>b.n-a.n).slice(0,3), nm=yr?[R.ym,String(+R.ym-1)]:[recapName(R.ym),recapName(ymPrev(R.ym))];
  return{area:'train',num:top.length?radarName(top[0].k,mode):'',word:true,h:t('recap.focus',{m:yr?R.ym:recapIn(R.ym)}),p:'',a:'',kind:'radar',top:recapLookSeg(mode),
    stage:'<div class="rc-plot">'+(yr?'':R.days.map((d,i)=>rcTile(rcGhost(i))).join(''))+'<div class="rc-radar rdrcard rc-in">'+radarSvg(cur,was,mode,nm)+'</div></div>',
    bot:(was.length?rcKey([['on',nm[0]],['was',nm[1]]]):'')+'<div class="rc-l">'+esc(t('dist.perWeek'))+'</div><div class="rc-top3">'+
      top.map((a,i)=>'<div class="t'+(i+1)+'"><b>'+recapN(a.n)+'</b><span>'+esc(radarName(a.k,mode))+'</span></div>').join('')+'</div>'};
}
/* The sculpted figure: what grew in the target's violet, the rest in the assisting tone. */
function recapFig(side,w){
  const v={};
  Object.keys(w).forEach(m=>{const x=w[m]; v[m]=x==='sec'?.2:1});
  return bplBody(side,v);
}
function recapRecRow(x){
  return'<div class="rc-row">'+exPic(exById(x.id),40,{fig:1,place:'recap'})+'<div class="g">'+esc(exTitle(x.id))+'<small>'+esc(t(x.asst?'recap.jumpAsst':'recap.jump',{a:recapN(x.was,2),b:recapN(x.now,2),r:x.reps}))+'</small></div>'+
    '<div class="v">'+esc(t(x.asst?'recap.gainAsst':'recap.gain',{n:recapN(x.gain,2)}))+'</div></div>';
}
function recapMusRow(x){
  return'<div class="rc-row mus"><div class="g">'+esc(mnIn(x.m))+'</div><div class="k">'+dzTrack(distPos(x.v,x),'warn',null)+'</div><div class="v">'+recapN(x.v)+' <span>'+esc(t('recap.ofN',{n:x.mev}))+'</span></div></div>';
}
const recapTwo=(l,v,goal)=>'<div><span>'+esc(l)+'</span><b>'+esc(v)+'</b>'+(goal?'<em>'+esc(t('recap.goal',{v:typeof goal==='number'?recapN(goal,0):goal}))+'</em>':'')+'</div>';

/* ---------- the story ---------- */
let RECAP_NOW=null;          // what is drawn now: {ym, R, i}
function recapAt(R){
  const s=String(viewOf('recap.at','')).split(':'), i=s[0]===R.ym?R.screens.indexOf(s[1]):0;
  return i<0?0:i;
}
/* Opened from its card or a row it starts at the first screen; coming back to it, it is where it was left. */
function recapOpen(ym){RECAP_YSTAY='';viewSet('recap.at',ym+':');go('recap',{ym})}
function recapInner(R,i){
  const n=R.screens.length, S=RECAP_SCREENS[R.screens[i]](R);
  return'<div class="rc-in rc-text" aria-live="polite"><p class="vh">'+esc(t('recap.step',{n:i+1,of:n}))+'</p>'+
      (S.bare?'<h2 class="vh">'+esc(S.h)+'</h2>':'<b class="rc-num'+(S.mid?' mid':'')+(S.word?' word':'')+'">'+esc(S.num)+(S.unit?'<small>'+esc(S.unit)+'</small>':'')+'</b><h2>'+esc(S.h)+'</h2>'+(S.p?'<p>'+esc(S.p)+'</p>':''))+'</div>'+(S.top?'<div class="rc-sw">'+S.top+'</div>':'')+
    '<div class="rc-stage '+S.kind+'"'+(S.a?' role="img" aria-label="'+uiAttr(esc(S.a))+'"':'')+'>'+S.stage+'</div>'+
    '<div class="rc-in rc-bot">'+(S.bot||'')+'</div>';
}
const recapArea=(R,i)=>R.screens[i]==='weeks'?(M=>M.find(m=>m.k===recapWkMet(M)).a)(recapWkMets(R.weeks)):({wt:'food',sleep:'health',yme:'food'})[R.screens[i]]||'train';
const recapSegs=(R,i)=>R.screens.map((x,k)=>'<i class="'+(k<=i?'on':'')+(k===i?' cur':'')+'"></i>').join('');
/* A story is a month ('2026-12') or a year ('2026', ui/screen-recap-year.js); the shell is one. */
const recapOf=id=>recapYOk(id)?recapYear(id):recapMonth(id);
function viewRecap(p){
  const ym=p&&(ymOk(p.ym)||recapYOk(p.ym))?p.ym:ymPrev(ymOf(today())), R=recapOf(ym);
  if(!R||!R.screens.length){RECAP_NOW=null;return uiScreen({title:recapTitle(ym),body:'<p class="k-sub">'+esc(t('recap.empty'))+'</p>'})}
  const i=recapAt(R);RECAP_NOW={ym,R,i,html:[]};recapAhead(RECAP_NOW);if(R.year)recapYStarted();
  return'<div class="rcs" data-a="'+recapArea(R,i)+'" role="group" aria-label="'+uiAttr(esc(recapTitle(ym)))+'">'+
    '<button type="button" class="rc-tap l" aria-label="'+uiAttr(esc(t('recap.back')))+'" onclick="recapStep(-1)"'+(i?'':' disabled')+'></button>'+
    '<button type="button" class="rc-tap r" aria-label="'+uiAttr(esc(t('recap.next')))+'" onclick="recapStep(1)"'+(i<R.screens.length-1?'':' disabled')+'></button>'+
    '<div class="rc-top"><div class="rc-seg" aria-hidden="true">'+recapSegs(R,i)+'</div><div class="rc-hd"><span>'+esc(recapTitle(ym))+'</span>'+(R.year?recapYTools(R,i):recapMTools(R,i))+
      '<button type="button" class="rc-x" data-back="1" aria-label="'+uiAttr(esc(t('recap.close')))+'" onclick="navBack()">'+icon('close',22)+'</button></div></div>'+
    '<div class="rc-main">'+recapInner(R,i)+'</div></div>';
}
/* A month's own Share is on its last screen; the screen of things has one of its own, for the thing chosen. */
function recapMTools(R,i){return'<button type="button" class="rc-x rc-shot" aria-label="'+uiAttr(esc(t('recap.yShot')))+'" onclick="recapThOpen()"'+(R.screens[i]==='fact'?'':' hidden')+'>'+icon('share',21)+'</button>'}
function recapThOpen(){const N=RECAP_NOW;if(N){recapKeep();go('recapThing',{ym:N.ym})}}
function recapStep(d){
  const N=RECAP_NOW, root=document.querySelector('#view .rcs'); if(!N||!root||recapSwiped())return;
  const i=N.i+d; if(i<0||i>=N.R.screens.length)return;
  recapShow(root,i,d);
  /* Kept after the step is on screen: writing the whole state first would hold the tiles on a slow phone. */
  clearTimeout(RECAP_KEEP);RECAP_KEEP=setTimeout(recapKeep,RECAP_MS+40);
}
let RECAP_KEEP=0;
function recapKeep(){
  clearTimeout(RECAP_KEEP);RECAP_KEEP=0;
  const N=RECAP_NOW;if(!N)return;
  const v=N.ym+':'+N.R.screens[N.i];if(viewOf('recap.at','')!==v)viewSet('recap.at',v);
}
if(typeof document!=='undefined'&&document.addEventListener){
  const put=()=>{if(RECAP_KEEP)recapKeep()};
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')put()});
  if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('pagehide',put);
}
const RECAP_TILES=60, RECAP_MS=520, RECAP_EASE='cubic-bezier(.3,.75,.25,1)';
const recapBox=e=>{const r=e.getBoundingClientRect();return{x:r.left,y:r.top,w:r.width,h:r.height,o:e.classList.contains(RC_GHOST)?0:1}};
/* Every screen's markup is made ahead, one at a time while nothing moves, so a tap only puts it in. */
/* One made before the figure's file had come holds the drawing that stood in for it: it is made again. */
function recapHtml(N,i){const h=N.html[i];return h&&h.indexOf('data-bpl')<0?h:(N.html[i]=tr(recapInner(N.R,i)))}
function recapAhead(N){
  const i=N.R.screens.findIndex((x,k)=>!N.html[k]);
  if(i>=0&&N===RECAP_NOW)setTimeout(()=>{if(N===RECAP_NOW){recapHtml(N,i);recapAhead(N)}},60);
}
/* The next screen in the place of this one, the tiles carried over. Only the story's own layer is touched. */
function recapShow(root,i,d){
  const N=RECAP_NOW, main=root.querySelector('.rc-main'), calm=ntCalm()||typeof main.animate!=='function';
  const was=calm?null:[].map.call(main.querySelectorAll('.rc-t'),recapBox);
  N.i=i;
  main.innerHTML=recapHtml(N,i);
  root.setAttribute('data-a',recapArea(N.R,i));
  root.querySelector('.rc-seg').innerHTML=recapSegs(N.R,i);
  if(N.R.year)recapYMoved(root,N.R,i);
  else{const b=root.querySelector('.rc-shot');if(b)b.hidden=N.R.screens[i]!=='fact'}
  root.querySelector('.rc-tap.l').disabled=i===0;
  root.querySelector('.rc-tap.r').disabled=i===N.R.screens.length-1;
  try{hydratePhotos()}catch(e){}
  if(was)recapMorph(main,was,d);
}
function recapMorph(main,was,d){
  const el=[].slice.call(main.querySelectorAll('.rc-t'));
  /* a year's 365 tiles come in as one picture: each on its own would hold a slow phone */
  if(el.length>RECAP_TILES||was.length>RECAP_TILES){main.querySelectorAll('.rc-plot').forEach(e=>e.animate([{opacity:0,transform:'scale(.96)'},{opacity:1,transform:'none'}],{duration:RECAP_MS,easing:RECAP_EASE}));el.length=0}
  /* every place is read before anything is set in motion: one layout, not one per tile */
  const now=el.map(recapBox);
  el.forEach((e,i)=>{
    const a=was[i], b=now[i], o={duration:RECAP_MS,easing:RECAP_EASE,delay:(d>0?i:el.length-1-i)*5,fill:'backwards'};
    if(!a||!b.w||!b.h){e.animate([{opacity:0},{opacity:b.o}],o);return}
    if(!a.o&&!b.o)return;
    e.animate([{transform:'translate('+(a.x-b.x)+'px,'+(a.y-b.y)+'px) scale('+(a.w/b.w)+','+(a.h/b.h)+')',opacity:a.o},
      {transform:'none',opacity:b.o}],o);
    [].forEach.call(e.children,c=>c.animate([{opacity:0},{opacity:0,offset:.6},{opacity:1}],{duration:RECAP_MS+160,fill:'backwards'}));
  });
  main.querySelectorAll('.rc-in,.rc-lab,.rc-end,.rc-axis,.rc-line,.rc-dot,.rc-week,.rc-l.strong').forEach(e=>{
    e.animate([{opacity:0},{opacity:e.classList.contains('rc-dot')?.55:1}],{duration:320,delay:e.classList.contains('rc-text')?0:200,easing:'ease-out',fill:'backwards'})});
}
/* Swipe down closes, sideways steps. The layer follows the finger only downwards; with reduce-motion it stays. */
let RECAP_SW=null, RECAP_SWT=0;
const RECAP_PULL=90, RECAP_SIDE=50;       // px of travel for a close, for a step
function recapSwiped(){return Date.now()-RECAP_SWT<350}
function recapGestures(){
  const of=e=>e.target&&e.target.closest&&e.target.closest('.rcs');
  document.addEventListener('touchstart',e=>{const r=of(e);RECAP_SW=r&&e.touches.length===1&&!$('#scrim')&&!e.target.closest('.rc-pick')?   // a finger on the strip of sports slides the strip
      {r,x:e.touches[0].clientX,y:e.touches[0].clientY,dx:0,dy:0}:null},{passive:true});
  document.addEventListener('touchmove',e=>{const s=RECAP_SW;if(!s)return;
    s.dx=e.touches[0].clientX-s.x;s.dy=e.touches[0].clientY-s.y;
    if(!ntCalm())s.r.style.transform=s.dy>10&&s.dy>Math.abs(s.dx)?'translateY('+Math.round(s.dy-10)+'px)':''},{passive:true});
  const end=()=>{const s=RECAP_SW;RECAP_SW=null;if(!s)return;
    const down=s.dy>RECAP_PULL&&s.dy>Math.abs(s.dx)*1.2;
    if(!down)s.r.style.transform='';
    if(down){RECAP_SWT=Date.now();navBack()}
    else if(Math.abs(s.dx)>RECAP_SIDE&&Math.abs(s.dx)>Math.abs(s.dy)*1.5){const d=s.dx<0?1:-1;if(!recapYPhSwipe(s.y,d))recapStep(d);RECAP_SWT=Date.now()}};
  document.addEventListener('touchend',end,{passive:true});
  document.addEventListener('touchcancel',()=>{if(RECAP_SW){RECAP_SW.r.style.transform='';RECAP_SW=null}},{passive:true});
  document.addEventListener('keydown',e=>{if(!document.querySelector('#view .rcs')||$('#scrim'))return;
    if(e.key==='ArrowRight')recapStep(1);else if(e.key==='ArrowLeft')recapStep(-1);else if(e.key==='Escape')navBack()});
}
if(typeof document!=='undefined'&&document.addEventListener)recapGestures();

function recapAddTap(ym){
  if(!recapTipApply(ym)){toast(t('recap.addFail'),{kind:'warn'});render();return}
  haptic('ok');render();
  toast(t('recap.addedT'),{kind:'ok',action:{label:t('recap.undo'),fn:()=>recapUndoTap(ym)}});
}
function recapUndoTap(ym){
  toast(t(recapTipUndo(ym)?'recap.undone':'recap.undoFail'),{kind:recapRec(ym).undone?'ok':'warn'});render();
}

/* ---------- Statistics: the card (the tile is in ui/progress-strip.js) ---------- */
function recapEntry(){
  const ym=recapDue();
  return recapYCard()+(ym?'<div class="card wkopen rcrow rcopen"><button type="button" class="rcgo" onclick="recapOpen(\''+ym+'\')">'+icon('calendar',20)+
      '<span class="grow"><b>'+esc(t('recap.card',{m:recapLow(ym)}))+'</b><small>'+esc(t('recap.cardSub'))+'</small></span></button>'+
      '<button type="button" class="rchide" aria-label="'+uiAttr(esc(t('recap.cardClose')))+'" onclick="recapHide(\''+ym+'\')">'+icon('close',18)+'</button></div>':'');
}
function recapHide(ym){recapClose(ym);render()}

/* ---------- the list: a year and its finished months ----------
   Ivan, 27 Dec, of variant A: «Подобається варіант А по підсумкам, але також повинні бути інші роки. Щоб можна було і
   переключатись між 24-м, 25-м, 26-м та іншими». The switch stands on top, under it only the chosen year: its card with
   every day of it, then a tile for each finished month. Gym days carry the area's hue, other sports a quieter one.
   The days are the story's own (recapYDays, domain/recap-year.js). */
const recapListDays=y=>stMemo('recapListDays',[y,today()],()=>recapYDays(recapYRange(y))||{n:0,on:{}});
/* Every year with a story or a finished month, newest first: {y, has: it has a story, months: newest first}. The year
   just begun joins them from its first workout: in January it has neither yet, and would be missing. */
function recapListYears(){
  const by={}, Y=recapYears();recapMonths().forEach(ym=>{(by[recapY(ym)]=by[recapY(ym)]||[]).push(ym)});
  const all=Y.concat(Object.keys(by)), cur=today().slice(0,4);if(all.length&&recapListDays(cur).n)all.push(cur);
  return Array.from(new Set(all)).sort().reverse().map(y=>({y,months:by[y]||[],has:Y.indexOf(y)>=0}));
}
/* The year on screen: the one chosen while it is still there, else the newest. */
function recapListPick(Y){const v=viewOf('recap.year','');return Y.find(o=>o.y===v)||Y[0]}
/* The newest year is kept as "no choice", so after New Year the page opens on the new one, not on the one tapped before. */
function recapListSet(y){viewSet('recap.year',y===recapListYears()[0].y?'':y);render()}
/* Rounded squares as one drawing with a path for each colour: a year of days is three nodes, not 365. c: {x,y,k}. */
const recapDayK=x=>!x?'off':x.gym?'on':'oth';
function recapDaysSvg(w,h,size,r,cells){
  const by={}, s=size-2*r, a='a'+r+' '+r+' 0 0 1 ', box='h'+s+a+r+' '+r+'v'+s+a+-r+' '+r+'h'+-s+a+-r+' '+-r+'v'+-s+a+r+' '+-r+'z';
  cells.forEach(c=>{by[c.k]=(by[c.k]||'')+'M'+(c.x+r)+' '+c.y+box});
  return'<svg class="rl-map" viewBox="0 0 '+w+' '+h+'" aria-hidden="true">'+Object.keys(by).map(k=>'<path class="'+k+'" d="'+by[k]+'"/>').join('')+'</svg>';
}
const recapMonIdx=d=>(new Date(d+'T12:00:00').getDay()+6)%7;
/* A month as its calendar, always six weeks tall, so what stands under it is level along a row. */
function recapMonthMap(ym){
  const on=recapListDays(recapY(ym)).on, r=monthRange(ym), f=recapMonIdx(r.from), c=[];
  for(let i=0;i<r.days;i++)c.push({x:(i+f)%7*13,y:Math.floor((i+f)/7)*13,k:recapDayK(on[addDays(r.from,i)])});
  return recapDaysSvg(89,76,11,3,c);
}
/* The year as its weeks, Monday on top. */
function recapYearMap(y){
  const on=recapListDays(y).on, a=y+'-01-01', f=recapMonIdx(a), n=dayGap(a,y+'-12-31')+1, c=[];
  for(let i=0;i<n;i++)c.push({x:Math.floor((i+f)/7)*12,y:(i+f)%7*12,k:recapDayK(on[addDays(a,i)])});
  return recapDaysSvg(Math.ceil((n+f)/7)*12-3,81,9,2,c);
}
/* The first letter of each month under the week it begins in. */
function recapYearAxis(y){
  const a=y+'-01-01', f=recapMonIdx(a), w=Math.ceil((dayGap(a,y+'-12-31')+1+f)/7);
  let h='';for(let m=1;m<=12;m++){const d=y+'-'+recapP2(m)+'-01';
    h+='<span style="left:'+(Math.floor((dayGap(a,d)+f)/7)/w*100).toFixed(2)+'%">'+esc(new Date(d+'T12:00:00').toLocaleDateString(LOC(),{month:'narrow'}))+'</span>'}
  return'<span class="rl-ax" aria-hidden="true">'+h+'</span>';
}
/* A year without a story of its own (one month, say) shows the same card, but there is nothing to open. */
function recapListYear(o){
  const n=recapListDays(o.y).n, days=n?t('recap.yDaysRow',{n}):'', going=recapYGoing(o.y)?t('recap.yGoing'):'';
  const body='<span class="rl-yh"><b class="rl-big">'+esc(o.y)+'</b>'+(going?'<small>'+esc(going)+'</small>':'')+'<span class="rl-end">'+esc(days)+'</span>'+(o.has?icon('fwd',14):'')+'</span>'+recapYearMap(o.y)+recapYearAxis(o.y)+recapListKey(o.y);
  return o.has?'<button type="button" class="card rl-yc" aria-label="'+uiAttr(esc([recapTitle(o.y),days,going].filter(Boolean).join(', ')))+'" onclick="recapOpen(\''+o.y+'\')">'+body+'</button>':'<div class="card rl-yc">'+body+'</div>';
}
/* What the two tones are, only where both are on the page. */
function recapListKey(y){
  const on=recapListDays(y).on, v=Object.keys(on).map(d=>recapDayK(on[d]));
  return v.indexOf('on')<0||v.indexOf('oth')<0?'':'<span class="rl-key"><span><i></i>'+esc(t('recap.keyGym'))+'</span><span><i class="oth"></i>'+esc(t('recap.keySport'))+'</span></span>';
}
/* What a month held, as the Sport menu's icons with a number; in words for VoiceOver. */
function recapListMonth(ym){
  const going=!recapDone(ym), r=monthRange(ym), n=statsTotals(r.from,r.to).workouts, acts=recapActs(r.from,r.to);
  const say=[recapTitle(ym),n?t('recap.rowGym',{n}):'',acts.length?recapSportsText(acts):''].filter(Boolean).join(', ');
  /* the month that is still running has no story yet: its days are here, there is nothing to open */
  const wrap=h=>going?'<div class="card rl-m going" role="img" aria-label="'+uiAttr(esc(say+', '+t('recap.yGoing')))+'">'+h+'</div>':'<button type="button" class="card rl-m" aria-label="'+uiAttr(esc(say))+'" onclick="recapOpen(\''+ym+'\')">'+h+'</button>';
  return wrap('<b>'+esc(recapName(ym))+'</b>'+recapMonthMap(ym)+
    '<span class="rl-ns">'+(going?'<span class="rl-go">'+esc(t('recap.yGoing'))+'</span>':'')+(n?[{k:'gym',n}]:[]).concat(recapSports(acts)).map(x=>'<span>'+icon(smoIc(x.k),14)+recapN(x.n,0)+'</span>').join('')+'</span>');
}
function viewRecapList(){
  const Y=recapListYears();if(!Y.length)return uiScreen({title:t('recap.all'),body:'<p class="k-sub">'+esc(t('recap.none'))+'</p>'});
  const o=recapListPick(Y), now=ymOf(today()), days=recapListDays(o.y).on;
  const months=recapY(now)===o.y&&Object.keys(days).some(d=>days[d]&&ymOf(d)===now)?[now].concat(o.months):o.months;
  return uiScreen({title:t('recap.all'),body:uiStack(Y.length>1?uiSeg({id:'recap-year',cur:o.y,act:'recapListSet({v})',label:t('recap.yYears'),items:Y.map(x=>[x.y,x.y])}):'',
    '<section class="rl-y">'+recapListYear(o)+(months.length?'<div class="rl-g">'+months.map(recapListMonth).join('')+'</div>':'')+'</section>')});
}

/* ---------- every number ---------- */
function viewRecapNums(p){
  const ym=ymOk(p&&p.ym)?p.ym:ymPrev(ymOf(today())), R=recapMonth(ym);
  if(!R||!R.screens.length)return uiScreen({title:recapTitle(ym),body:'<p class="k-sub">'+esc(t('recap.empty'))+'</p>'});
  const row=(l,v,sub)=>uiRow({raw:true,label:esc(l),sub:sub?esc(sub):'',end:'<span class="k-value">'+esc(v)+'</span>'});
  const S=R.sum.cur, P=R.gym&&R.gym.prev!=null?R.sum.prev:null, out=[], bef=v=>P?t('recap.nBefore',{m:recapName(ymPrev(ym)),v}):'';
  const hm=m=>t('recap.nHm',{h:Math.floor(m/60),m:Math.round(m%60)});
  if(R.gym){
    const g=[];
    if(R.gym.n){g.push(row(t('recap.nGym'),recapN(S.workouts,0),P&&bef(recapN(P.workouts,0))));
      if(S.minutes)g.push(row(t('recap.nTime'),hm(S.minutes),P&&P.minutes?bef(hm(P.minutes)):''));
      g.push(row(t('recap.nSets'),recapN(S.sets,0),P&&bef(recapN(P.sets,0))));
      if(S.volume)g.push(row(t('recap.nVol'),t('recap.kgV',{v:recapN(S.volume,0)}),P&&bef(t('recap.kgV',{v:recapN(P.volume,0)}))));
      const w=monthStreak(ym);if(w>1)g.push(row(t('recap.nStreak'),recapN(w,0)))}
    recapSports(R.acts).forEach(x=>g.push(row(t(RECAP_SPN[x.k]),recapN(x.n,0))));
    out.push(uiList(g,t('recap.sGym')));
  }
  if(R.rec)out.push(uiList(R.rec.rows.map(x=>uiRow({raw:true,pic:exPic(exById(x.id),40,{fig:1,place:'recap'}),label:esc(exTitle(x.id)),
    sub:esc(t(x.asst?'recap.jumpAsst':'recap.jump',{a:recapN(x.was,2),b:recapN(x.now,2),r:x.reps})),
    end:'<span class="k-value">'+esc(t(x.asst?'recap.gainAsst':'recap.gain',{n:recapN(x.gain,2)}))+'</span>',onclick:"openEx('"+safeId(x.id)+"')",chev:true})),t('recap.sRec')));
  if(R.mus)out.push(uiList([row(t('recap.nGrow'),t('recap.nOf',{a:R.mus.ok.length,b:R.mus.all.length}))].concat(
    R.mus.all.map(x=>row(mnIn(x.m),recapN(x.v),t('recap.nRange',{a:x.mev,b:x.mrv})))),t('recap.sMus')));
  if(R.wt)out.push(uiList([row(t('recap.nStart'),t('recap.kgV',{v:recapN(R.wt.start)})),row(t('recap.nEnd'),t('recap.kgV',{v:recapN(R.wt.end)})),
    row(t('recap.nChange'),t('recap.kgV',{v:recapSigned(R.wt.d)}))],t('recap.sWt')));
  if(R.food)out.push(uiList([row(t('recap.kcalDay'),recapN(R.food.kcal,0),R.food.goalKcal?t('recap.goal',{v:recapN(R.food.goalKcal,0)}):''),
    row(t('recap.protDay'),t('recap.gV',{v:recapN(R.food.p,0)}),R.food.goalP?t('recap.goal',{v:t('recap.gV',{v:recapN(R.food.goalP,0)})}):''),
    row(t('recap.logged'),recapN(R.food.days,0))],t('recap.sFood')));
  if(R.sleep)out.push(uiList([row(t('recap.nAvg'),recapHm(R.sleep.avg),R.sleep.prev!=null?t('recap.nBefore',{m:recapName(ymPrev(ym)),v:recapHm(R.sleep.prev)}):''),
    row(t('recap.nShort',{h:READ_SLEEP_SHORT/60}),recapN(R.sleep.short,0)),row(t('recap.nNights'),recapN(R.sleep.nights.length,0))],t('recap.sSleep')));
  return uiScreen({title:recapTitle(ym),body:uiStack.apply(null,out)});
}

/* ---------- the picture ----------
   Training only. Weight, sleep and food are off until the person turns each on, and what is on belongs to this
   month's picture alone (the value names the month), so nobody sends next month's weight without looking. */
const RECAP_PRIV=['wt','sleep','food'];
const RECAP_PRIV_L={wt:'recap.shWeight',sleep:'recap.shSleep',food:'recap.shFood'};
const RECAP_PRIV_T={wt:'recapTogWt',sleep:'recapTogSleep',food:'recapTogFood'};
function recapShare(ym){go('recapShare',{ym})}
function recapShOn(ym){const s=String(viewOf('share.mo.on','')).split(':');return s[0]===ym?String(s[1]||'').split(',').filter(k=>RECAP_PRIV.indexOf(k)>=0):[]}
function recapShYm(){const p=NAV.length?NAV[NAV.length-1].params||{}:{};return ymOk(p.ym)||recapYOk(p.ym)?p.ym:ymPrev(ymOf(today()))}
function recapTog(k,on){const ym=recapShYm(), a=recapShOn(ym).filter(x=>x!==k);if(on==='1')a.push(k);viewSet('share.mo.on',ym+':'+a.join(','));render()}
function recapTogWt(v){recapTog('wt',v)}
function recapTogSleep(v){recapTog('sleep',v)}
function recapTogFood(v){recapTog('food',v)}
function recapShFmt(){const v=viewOf('share.mo.fmt','post');return SHARE_FMT[v]?v:'post'}
function recapSetFmt(v){viewSet('share.mo.fmt',SHARE_FMT[v]?v:'post');render()}
/* Only what may be in the picture goes into the spec: what is not turned on is not handed over at all. */
function recapShareSpec(R,on,fmt){
  const S=R.sum.cur, n=R.gym?R.gym.n:0, d={}, items=[];
  R.acts.forEach(a=>{d[a.date]=1});
  if(R.rec)items.push([recapN(R.rec.n,0),recapLab('recap.shRec',{n:R.rec.n})]);
  if(n)items.push([recapN(S.sets,0),recapLab('recap.shSets',{n:S.sets})]);
  if(n&&S.volume>=1000)items.push([recapN(S.volume/1000,S.volume<10000?1:0),t('recap.shVol')]);
  if(R.mus&&R.mus.ok.length)items.push([recapN(R.mus.ok.length,0),recapLab('recap.shMus',{n:R.mus.ok.length})]);
  if(n&&R.acts.length)items.push([recapN(R.acts.length,0),recapLab('recap.shSport',{n:R.acts.length})]);
  const priv=[];
  if(on.indexOf('wt')>=0&&R.wt)priv.push([recapSigned(R.wt.d),t('recap.shWt')]);
  if(on.indexOf('sleep')>=0&&R.sleep)priv.push([recapHm(R.sleep.avg),t('recap.shSl')]);
  if(on.indexOf('food')>=0&&R.food)priv.push([recapN(R.food.kcal,0),t('recap.shKc')]);
  return{kind:'month',fmt,title:'my-month',head:recapTitle(R.ym),num:recapN(n||R.acts.length,0),lab:n?recapLab('recap.gym',{n}):recapLab('recap.sport',{n:R.acts.length}),
    first:R.days[0].wd,days:R.days.map(x=>x.trained?2:d[x.date]?(n?1:2):0),items:items.slice(0,Math.max(1,4-priv.length)).concat(priv),
    text:t('recap.shText',{m:recapLow(R.ym)})+'\nhttps://'+SHARE_CP_LINK};
}
let RECAP_SHN=0, RECAP_PREV='';
function recapShDraw(spec){
  const n=++RECAP_SHN;
  setTimeout(async()=>{
    const blob=await shareBlob(spec);if(n!==RECAP_SHN)return;
    const img=document.getElementById('rcimg');if(!img)return;
    const was=RECAP_PREV;RECAP_PREV=URL.createObjectURL(blob);img.src=RECAP_PREV;img.closest('.cps-prev').classList.remove('wait');
    if(was)setTimeout(()=>{try{URL.revokeObjectURL(was)}catch(e){}},500);
  },0);
}
/* What the picture may carry of the person's own: the month keeps each beside its screen, the year on one. */
const recapOwn=R=>R.year?R.me||{}:R;
const recapSpecOf=(R,on,fmt)=>R.year?recapYPoster(R,on,fmt):recapShareSpec(R,on,fmt);
function viewRecapShare(p){
  const ym=p&&(ymOk(p.ym)||recapYOk(p.ym))?p.ym:ymPrev(ymOf(today())), R=recapOf(ym), title=t(recapYOk(ym)?'recap.shYear':'recap.shTitle');
  if(!R||!R.screens.length||(R.year?!R.days:!R.gym&&!R.wt&&!R.food&&!R.sleep))return uiScreen({title,compact:true,body:'<p class="k-sub">'+esc(t('recap.empty'))+'</p>'});
  const on=recapShOn(ym), fmt=recapShFmt(), has=RECAP_PRIV.filter(k=>recapOwn(R)[k]);
  recapShDraw(recapSpecOf(R,on,fmt));
  const body=uiStack('<div class="cps-prev '+fmt+(RECAP_PREV?'':' wait')+'"><img id="rcimg" alt="'+uiAttr(t('share.alt'))+'"'+(RECAP_PREV?' src="'+RECAP_PREV+'"':'')+'>'+uiWaitIn(t('share.drawing'))+'</div>',
    '<div class="k-group"><div class="k-sec">'+esc(t('share.format'))+'</div>'+uiChips(Object.keys(SHARE_FMT).map(k=>[k,t(SHARE_FMT_KEY[k])]),fmt,'recapSetFmt')+'</div>',
    has.length?'<div class="k-group"><div class="k-sec">'+esc(t('recap.shAdd'))+'</div><div class="cps-sw">'+has.map(k=>switchRow(t(RECAP_PRIV_L[k]),on.indexOf(k)>=0,RECAP_PRIV_T[k])).join('')+'</div></div>':'',
    has.length?'<p class="k-sub sharenote rc-note">'+esc(t('recap.shPriv'))+'</p>':'');
  return uiScreen({title,compact:true,body,bar:uiBtn(t(navigator.share&&typeof File==='function'?'share.send':'share.save'),"recapShGo(this,'"+ym+"')",'primary grow cps-go')});
}
async function recapShGo(btn,ym){
  const R=recapOf(ym);if(!R)return;
  await uiBusy(btn,async()=>{if(await shareSend(recapSpecOf(R,recapShOn(ym),recapShFmt()))==='saved')toast(t('share.saved'),{kind:'ok'})});
}
