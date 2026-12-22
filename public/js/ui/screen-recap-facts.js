/* OVERHUMAN — the recap's pages a month and a year share: the weight lifted as things, how far it is, a sport each.

   Ivan, 22 Dec: «скільки слонів, скільки верблюдів, скільки авіаносців… покажи мені їх всі», «рекап про байк повинно
   бути окремо, про run, про swim… і вони повинні бути релевантними». What they say is domain/recap-facts.js.

     things   one count of one object, drawn exactly that many times; the strip under it goes from the day to all time
     far      a true distance and the place at its end; a part of a way has a thin line under it
     sp-…     a sport: its figure, its own number, what else it recorded; the sport in its menu colour
   A strip here is the days' strip (recapYDaySet): a tap changes the words and the picture, never the page. */

/* Width over height of the pictures that are far from square: how many stand in a row depends on it. */
const RECAP_TH_A={eiffel:.58,giraffe:.52,gorilla:.6,liberty:.36,libertybell:.74,pisa:.62,shuttle:.39,a380:1.72,b737:1.61,bluewhale:2.07,bus:1.52,car:1.8,carrier:1.56,cessna:2.38,curiosity:1.23,helicopter:1.24,humpback:1.34,iss:1.33,locomotive:1.5,orca:1.5,rhino:1.42,shark:1.79,trex:1.49};
/* The columns that let n pictures stand largest in a stage a little higher than wide. */
function recapThCols(n,a){
  let best=1,size=0;
  for(let c=1;c<=n;c++){const w=Math.min(1/c,1.05/Math.ceil(n/c)*a);if(w>size+1e-6){size=w;best=c}}
  return best;
}
/* Exactly n of the object's picture. */
function recapThStage(id,n){
  const c=recapThCols(n,RECAP_TH_A[id]||1);
  return'<div class="rc-things" style="--c:'+c+';--r:'+Math.ceil(n/c)+'">'+('<img src="/'+shareArtUrl(id)+'" alt="" decoding="async">').repeat(n)+'</div>';
}
const recapKg=kg=>kg<1000?t('recap.kgV',{v:recapN(kg,0)}):t('recap.tV',{v:recapYT(kg)});
const recapSince=d=>t(RECAP_SINCE[+d.slice(5,7)-1])+' '+d.slice(0,4);
const recapWhen=R=>R.year?R.ym:recapIn(R.ym);

/* ---------- the strip ---------- */
function recapStrip(id,cur,items,label){
  return items.length<2?'':'<div class="rc-pick" role="group" aria-label="'+uiAttr(esc(label))+'">'+items.map(x=>
    '<button type="button" class="rc-chip'+(x[0]===cur?' on':'')+'" data-k="'+x[0]+'" aria-pressed="'+(x[0]===cur)+'" onclick="recapStripSet(\''+id+'\',\''+x[0]+'\')">'+esc(x[1])+'</button>').join('')+'</div>';
}
function recapStripSet(id,v){
  const N=RECAP_NOW, main=document.querySelector('#view .rc-main');if(!N||!main||N.R.screens[N.i]!==id)return;
  viewSet('recap.'+id,v);N.html[N.i]=null;
  const box=document.createElement('div');box.innerHTML=recapHtml(N,N.i);
  ['.rc-text','.rc-stage','.rc-say'].forEach(q=>{const a=main.querySelector(q),b=box.querySelector(q);if(a&&b)a.replaceWith(b)});
  main.querySelectorAll('.rc-chip').forEach(b=>{const on=b.dataset.k===v;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  recapYStripTo(main);
}
const recapPicked=(id,list,first)=>{const v=viewOf('recap.'+id,'');return list.find(x=>x.k===v)||list.find(x=>x.k===first)||list[0]};

/* ---------- how far, in words ---------- */
/* The names, each key written out so that a missing one is seen (test/strings.test.js). */
const FAR_WAY={osloLondon:'recap.way.osloLondon',moon:'recap.way.moon',londonBrighton:'recap.way.londonBrighton',osloLillehammer:'recap.way.osloLillehammer',osloBergen:'recap.way.osloBergen',londonParis:'recap.way.londonParis',kyivLviv:'recap.way.kyivLviv',osloCopenhagen:'recap.way.osloCopenhagen',parisBerlin:'recap.way.parisBerlin',kyivBerlin:'recap.way.kyivBerlin',osloKyiv:'recap.way.osloKyiv',lindesnesNordkapp:'recap.way.lindesnesNordkapp',osloRome:'recap.way.osloRome',londonIstanbul:'recap.way.londonIstanbul',osloAthens:'recap.way.osloAthens',newYorkLosAngeles:'recap.way.newYorkLosAngeles',osloNewYork:'recap.way.osloNewYork',londonTokyo:'recap.way.londonTokyo',osloCapeTown:'recap.way.osloCapeTown',londonSydney:'recap.way.londonSydney',gibraltar:'recap.way.gibraltar',channel:'recap.way.channel',equator:'recap.way.equator',half:'recap.way.half',marathon:'recap.way.marathon',eiffel:'recap.way.eiffel',hoverla:'recap.way.hoverla',galdhopiggen:'recap.way.galdhopiggen',everest:'recap.way.everest'};
const FAR_COUNT={half:'recap.race.half',marathon:'recap.race.marathon',eiffel:'recap.up.eiffel',hoverla:'recap.up.hoverla',galdhopiggen:'recap.up.galdhopiggen',everest:'recap.up.everest'};
const recapPct=p=>recapN(p*100,p<.1?1:0);
function recapFarSay(f){
  if(f.how==='pct')return t(f.id==='moon'?'recap.farMoon':'recap.farEquator',{p:recapPct(f.n)});
  if(f.g==='lap')return t(f.id==='pool'?'recap.farPool':'recap.farLap',{n:f.n});
  if(f.g==='round')return t('recap.farRound',{n:f.n});
  if(f.how==='over')return t(f.g==='up'?'recap.farHigher':'recap.farOver',{way:t(FAR_WAY[f.id])});
  if(f.g==='up'||f.g==='race')return t(f.g==='up'?'recap.farUp':'recap.farRace',{x:f.n===1?t(FAR_WAY[f.id]):t(FAR_COUNT[f.id],{n:f.n})});
  return f.n===1?t('recap.farOnce',{way:t(FAR_WAY[f.id])}):f.n===2?t('recap.farBack',{way:t(FAR_WAY[f.id])}):t('recap.farTimes',{way:t(FAR_WAY[f.id]),n:f.n});
}
/* The true length it is counted by. */
function recapFarLen(f){
  if(f.g==='lap')return'';
  if(f.g==='up')return t('recap.farHigh',{v:recapN(f.d,0)});
  return t(f.id==='moon'?'recap.lenMoon':f.id==='equator'?'recap.lenEquator':f.g==='race'?'recap.lenRace':'recap.lenLine',{v:recapN(f.d,3)});
}

/* ---------- how far, in a picture ---------- */
/* The place at the end of the way, one picture (22 Dec: rows of tiles said nothing): from
   img/places/, or one of the things where it is that already. The start and how many times are in the words. */
const FAR_ART={londonBrighton:'pier',osloLillehammer:'lillehammer',osloBergen:'bergen',londonParis:'eiffel',kyivLviv:'lviv',osloCopenhagen:'copenhagen',parisBerlin:'berlin',osloLondon:'london',kyivBerlin:'berlin',osloKyiv:'kyiv',lindesnesNordkapp:'lighthouse',osloRome:'rome',londonIstanbul:'istanbul',osloAthens:'athens',newYorkLosAngeles:'la',osloNewYork:'liberty',londonTokyo:'tokyo',osloCapeTown:'capetown',londonSydney:'sydney',
  lap:'stadium',half:'marathon',marathon:'marathon',pool:'pool',gibraltar:'channel',channel:'channel',equator:'earth',moon:'moon',eiffel:'eiffel',hoverla:'hoverla',galdhopiggen:'galdhopiggen',everest:'everest'};
function recapFarStage(f){
  const part=f.how==='pct', a=part&&f.id==='moon'?'earthmoon':FAR_ART[f.id];
  return'<div class="rc-place"><img src="/'+(shareArtUrl(a)||'img/places/'+a+'.webp')+'" alt="" decoding="async"></div>'+(part?'<div class="rc-way"><i style="width:'+Math.max(1,f.n*100).toFixed(1)+'%"></i></div>':'');
}

/* ---------- the pages ---------- */
Object.assign(RECAP_SCREENS,{
things(R){
  const L=R.things, x=recapPicked('things',L,R.year?'year':'month'), whole=x.n%1===0, n=whole?x.n:1, v=recapKg(x.kg);
  const p={day:()=>t('recap.thDay',{d:recapYDate(x.at),v}),week:()=>t('recap.thWeek',{d:recapYDate(x.at<R.range.from?R.range.from:x.at),v}),
    month:()=>R.year?t('recap.thBest',{at:recapYAt(x.at),v}):t(R.now?'recap.thMonthNow':'recap.thMonth',{m:recapIn(R.ym),v}),
    year:()=>t(R.now?'recap.thYearNow':'recap.thYear',{y:R.ym,v}),ever:()=>t('recap.thEver',{d:recapSince(x.at),v})}[x.k]();
  const name={day:()=>t('recap.thsDay'),week:()=>t('recap.thsWeek'),month:()=>R.year?t('recap.thsMonth'):recapName(R.ym),year:()=>R.ym,ever:()=>t('recap.thsEver')};
  return{area:'train',num:(x.exact?'':'≈ ')+recapN(x.n),h:shareThingName(x.id,x.n),p,a:t(SHARE_THING_KEY[x.id],{n:x.n}),kind:'things',
    stage:recapThStage(x.id,n),
    bot:'<div class="rc-l rc-say">'+esc(t('recap.thEach',{kg:t('recap.kgV',{v:recapN(x.each,0)}),what:t(SHARE_WHAT_KEY[x.id])}))+'</div>'+recapStrip('things',x.k,L.map(z=>[z.k,name[z.k]()]),t('recap.thPick'))};
},
far(R){
  const L=R.far, x=recapPicked('far',L,'sum'), f=x.f, up=x.k==='up';
  const p=x.k==='ever'?t('recap.farEver',{d:recapSince(x.at)}):t(up?(R.year?'recap.farUpY':'recap.farUpM'):R.year?'recap.farSumY':'recap.farSumM',{y:recapWhen(R)});
  return{area:'train',num:recapN(x.v,!up&&x.v<100?1:0),unit:t(up?'recap.m':'recap.km'),mid:true,h:recapFarSay(f),p,a:recapFarSay(f),kind:'far',
    stage:recapFarStage(f),bot:'<div class="rc-l rc-say">'+esc(recapFarLen(f))+'</div>'+recapStrip('far',x.k,L.map(z=>[z.k,t({sum:'recap.farsSum',up:'recap.farsUp',ever:'recap.thsEver'}[z.k])]),t('recap.farPick'))};
}});
/* From ten kilometres on, swimming is read in kilometres too: five digits do not fit beside their unit. */
const RECAP_SWIM_KM=10;
/* A sport's own number: metres in the water, the climb on a hike, kilometres where it has them, hours where not. */
function recapSpMain(x){
  if(x.k==='swim'&&x.km&&x.km<RECAP_SWIM_KM)return['km',recapN(x.km*1000,0),t('recap.m')];
  if(x.k==='hike'&&x.up)return['up',recapN(x.up,0),t('recap.m')];
  if(x.km&&x.k!=='snow')return['km',recapN(x.km,x.km<100?1:0),t('recap.km')];
  if(x.min>=60)return['min',recapN(x.min/60,x.min<6000?1:0),t('recap.h')];
  if(x.min)return['min',recapN(x.min,0),t('recap.min')];
  return['n',recapN(x.n,0),''];
}
function recapSpStats(x,main){
  const out=[], km=v=>x.k==='swim'?t('recap.mV',{v:recapN(v*1000,0)}):t('recap.kmV',{v:recapN(v)}), hm=m=>m>=60?(Math.round(m)%60?t('recap.nHm',{h:Math.floor(Math.round(m)/60),m:Math.round(m)%60}):t('recap.hV',{v:recapN(m/60,0)})):t('recap.minV',{v:recapN(m,0)});
  const slope=x.k==='snow';
  if(main!=='n')out.push([t('recap.spN'),recapN(x.n,0)]);
  if(main!=='km'&&x.km&&!slope)out.push([t('recap.spKm'),km(x.km)]);
  if(main!=='min'&&x.min)out.push([t('recap.spMin'),hm(x.min)]);
  if(x.n>1&&(x.far&&!slope))out.push([t('recap.spFar'),km(x.far)]);
  else if(x.n>1&&x.long)out.push([t('recap.spLong'),hm(x.long)]);
  if(x.pace)out.push([t('recap.spPace',{km:RECAP_PACE_KM}),t('recap.paceV',{v:Math.floor(x.pace/60)+':'+recapP2(x.pace%60)})]);
  else if(main!=='up'&&x.up)out.push([t('recap.spUp'),t('recap.mV',{v:recapN(x.up,0)})]);
  return out.slice(0,4);
}
SMO_CAT.forEach(m=>{RECAP_SCREENS['sp-'+m.k]=R=>{
  const x=R.sports.find(z=>z.k===m.k), M=recapSpMain(x), S=recapSpStats(x,M[0]), src=sportBigSrc(x.k);
  return{area:'train',num:M[1],unit:M[2],mid:true,h:recapYKName(x.k),hue:recapYHue(x.k),p:[M[0]==='up'?t('recap.spUpAll'):'',x.fact?recapFarSay(x.fact)+'.':M[0]==='n'?t('recap.spTimes',{n:x.n}):''].filter(Boolean).join(' '),a:recapYKName(x.k)+(x.fact?'. '+recapFarSay(x.fact):''),kind:'sport',
    stage:'<div class="rc-spfig'+(SPORT_TILED.indexOf(x.k)>=0?' tiled':'')+'">'+(src?'<img src="'+src+'" alt="" decoding="async">':'')+'</div>',
    bot:'<div class="rc-two sp">'+S.map(z=>recapTwo(z[0],z[1],null)).join('')+'</div>'};
}});
