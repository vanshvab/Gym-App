/* OVERHUMAN — the recap's three kinds of page a month and a year share: what the lifted weight compares to, how far
   the kilometres reach, and a page for each sport.

   Ivan, 22 Dec: «скільки слонів, скільки верблюдів… від найменшого грамажу за день, за тиждень,
   за місяць, за рік, за кілька років», «від Норвегії до Італії, там і назад… по екватору… справжні
   числа», «рекап про байк повинно бути окремо, про run, про swim… про всі активності».

   Lifted: the objects of domain/share-things.js that have a picture. A count here is whole, so that the picture can
   hold exactly that many (halves only when nothing whole is close), and it is within RECAP_TH_OFF of the truth. The
   pick is worked out from the period's own name, so a period always tells the same; the object of the period before and
   the ones already told in this recap are passed over. Nothing is stored.
   Distance: true lengths, each with its source, said as «about as far as» and never as a place anyone went to.
   Sports: recapActs, by the sport the Sport menu files it under (recapYKind). A figure nobody recorded is not a zero,
   it is left out.

     recapThings(R)   [{k:'day'|'week'|'month'|'year'|'ever', kg, at, id, n, exact}] , main: the period itself
     recapMoves(R)    far: [{k:'sum'|'up'|'ever', v, f:{id, d, g, n, how}}]
                      and sports: [{k, n, km, min, up, far, long, pace, fact}], most time first
   R is {id:'2026' | '2026-12', from, to}. Layer rule: files under domain/ never touch the DOM. */

/* At most twelve in the picture, six when there is a choice; within five per cent of the truth. @source S285 */
const RECAP_TH_MANY=12, RECAP_TH_FEW=6, RECAP_TH_OFF=.05;

/* Kilograms by day, the sum statsTotals makes (domain/stats.js), over the whole log once. */
function recapKgDays(){
  return stMemo('recapKgDays',[],()=>{
    const by={};
    (ST.sessions||[]).forEach(s=>{if(!s||!s.date)return;let v=0;
      (s.entries||[]).forEach(en=>workSets(en).forEach(x=>{const w=+x.w||0,r=+x.reps||0;if(w>0&&r>0)v+=w*r}));
      if(v>0)by[s.date]=(by[s.date]||0)+v});
    return by;
  });
}
function recapKgIn(from,to){const by=recapKgDays();let v=0;Object.keys(by).forEach(d=>{if(d>=from&&d<=to)v+=by[d]});return Math.round(v)}

/* The counts one total can be said in, the best kind first; null when nothing is near (under a barbell). */
function recapThingFits(kg){
  const all=SHARE_THINGS.filter(x=>shareHasArt(x.id)), of=(step,max)=>all.map(x=>{const n=Math.round(kg/x.kg/step)*step;
    return n>=1&&n<=max&&Math.abs(n*x.kg-kg)<=RECAP_TH_OFF*kg?{id:x.id,kg:x.kg,n,exact:n*x.kg===kg}:null}).filter(Boolean);
  const few=of(1,RECAP_TH_FEW), many=of(1,RECAP_TH_MANY).filter(x=>x.n>RECAP_TH_FEW), half=of(.5,RECAP_TH_FEW).filter(x=>x.n%1);
  const near=all.map(x=>{const n=Math.max(1,Math.round(kg/x.kg*2)/2);return{id:x.id,kg:x.kg,n,exact:false,off:Math.abs(n*x.kg-kg)/kg}})
    .filter(x=>x.n<=RECAP_TH_MANY&&x.off<=.25).sort((a,b)=>a.off-b.off).slice(0,3);
  return[few,many,half,near];
}
function recapThingPick(kg,seed,avoid){
  if(!(kg>0))return null;
  for(const l of recapThingFits(kg)){
    const f=l.filter(x=>avoid.indexOf(x.id)<0);
    if(f.length){const x=f[shareHash(seed)%f.length];return{id:x.id,each:x.kg,n:x.n,exact:x.exact}}
  }
  return null;
}
const recapPrevId=id=>recapYOk(id)?String(+id-1):ymPrev(id);
const recapSpanOf=id=>recapYOk(id)?{from:id+'-01-01',to:id+'-12-31'}:monthRange(id);
/* The period's own object. It steps past the one the period before told, which steps past the one before it. */
function recapThingMain(id){
  return stMemo('recapThingMain',[id],()=>{
    const first=Object.keys(recapKgDays()).sort()[0], s=recapSpanOf(id);if(!first||s.to<first)return null;
    const was=recapThingMain(recapPrevId(id));
    return recapThingPick(recapKgIn(s.from,s.to),'thing:'+id,was?[was.id]:[]);
  });
}
function recapThings(R){
  const by=recapKgDays(), ds=Object.keys(by).filter(d=>d>=R.from&&d<=R.to).sort(), yr=recapYOk(R.id), kg=recapKgIn(R.from,R.to), top=recapThingMain(R.id);
  if(!ds.length||!top)return null;
  const best=key=>{const o={};ds.forEach(d=>{const k=key(d);o[k]=(o[k]||0)+by[d]});const k=Object.keys(o).sort((a,b)=>o[b]-o[a]||(a<b?-1:1))[0];return{at:k,kg:Math.round(o[k])}};
  const out=[Object.assign({k:yr?'year':'month',kg,at:R.id},top)], used=[top.id];
  const add=(k,x)=>{const p=recapThingPick(x.kg,k+':'+R.id,used);if(p){used.push(p.id);out.push(Object.assign({k,kg:x.kg,at:x.at},p))}};
  /* a part no heavier than a smaller one, or as heavy as the whole period, says the same thing twice: left out */
  const d=best(x=>x), w=best(weekStart), m=yr?best(ymOf):null;
  if(m&&m.kg<kg&&m.kg>w.kg)add('month',m);
  if(w.kg<kg&&w.kg>d.kg)add('week',w);
  if(d.kg<kg)add('day',d);
  if(yr&&+R.id>=+today().slice(0,4)-1){const first=Object.keys(by).sort()[0], all=recapKgIn(first,today());if(first<R.from)add('ever',{kg:all,at:first})}
  const o=['day','week','month','year','ever'];
  return out.sort((a,b)=>o.indexOf(a.k)-o.indexOf(b.k));
}

/* ---------- how far ---------- */
/* Straight lines between cities, km. @source S280 */
const FAR_LINE={londonBrighton:76,osloLillehammer:134,osloBergen:304,londonParis:344,kyivLviv:468,osloCopenhagen:483,parisBerlin:878,osloLondon:1153,kyivBerlin:1204,osloKyiv:1627,lindesnesNordkapp:1701,osloRome:2008,londonIstanbul:2498,osloAthens:2605,newYorkLosAngeles:3936,osloNewYork:5914,londonTokyo:9559,osloCapeTown:10458,londonSydney:16994};
/* A lap of the stadium, half a marathon, a marathon, km. @source S281 */
const FAR_RACE={lap:.4,half:21.0975,marathon:42.195};
/* A length of a 50 m pool, the Strait of Gibraltar, the English Channel at its narrowest, km. @source S282 */
const FAR_SWIM={pool:.05,gibraltar:14.4,channel:33.8};
/* Round the equator, to the Moon, km. @source S283 */
const FAR_SPACE={equator:40075,moon:384400};
/* Heights to add up climbs with, m. @source S284 */
const FAR_UP={eiffel:330,hoverla:2061,galdhopiggen:2469,everest:8849};
/* A share of the equator is said from a tenth of it, of the Moon's distance from a hundredth; laps and pool lengths up
   to these counts, a little of anything else repeated up to twelve times. @source S285 */
const FAR_PCT={equator:.1,moon:.01}, FAR_LAPS=60, FAR_LENGTHS=280;

const farOf=(o,g,max)=>Object.keys(o).map(id=>({id,d:o[id],g,max:max||RECAP_TH_FEW}));
const FAR_LINES=farOf(FAR_LINE,'line'), FAR_LAND=[{id:'equator',d:FAR_SPACE.equator,g:'round',max:RECAP_TH_MANY}];
function farList(k){
  if(k==='up')return farOf(FAR_UP,'up',RECAP_TH_MANY);
  if(k==='swim')return[{id:'pool',d:FAR_SWIM.pool,g:'lap',max:FAR_LENGTHS}].concat(farOf({gibraltar:FAR_SWIM.gibraltar,channel:FAR_SWIM.channel},'line',RECAP_TH_MANY));
  const foot=k==='run'||k==='walk'||k==='hike';
  return(k==='run'||k==='walk'?[{id:'lap',d:FAR_RACE.lap,g:'lap',max:FAR_LAPS}]:[]).concat(foot?farOf({half:FAR_RACE.half,marathon:FAR_RACE.marathon},'race',RECAP_TH_MANY):[],FAR_LINES,FAR_LAND,k==='ever'?[{id:'moon',d:FAR_SPACE.moon,g:'line',max:RECAP_TH_MANY}]:[]);
}
/* One fact for an amount: {id, d, g, n, how}. how: 'times' n of them within five per cent; 'over' one of them and up to
   half as much again; 'pct' a share. The fewest times wins a place: once or there and back, then up to six. The pool and the laps give way to a real place once one fits. null when none does. */
function farPick(k,amount,seed,avoid){
  if(!(amount>0))return null;
  if(k==='ever'){const p=amount/FAR_SPACE.moon;if(p>=FAR_PCT.moon&&p<1)return{id:'moon',d:FAR_SPACE.moon,g:'pct',n:p,how:'pct'}}
  const fits=farList(k).map(x=>({id:x.id,d:x.d,g:x.g,n:Math.round(amount/x.d),max:x.max,how:'times'})).filter(x=>x.n>=1&&x.n<=x.max&&Math.abs(x.n*x.d-amount)<=RECAP_TH_OFF*amount&&avoid.indexOf(x.id)<0);
  const place=fits.filter(x=>x.g!=='lap'), l=[2,RECAP_TH_FEW,RECAP_TH_MANY].map(m=>place.filter(x=>x.n<=m)).find(x=>x.length)||fits;
  const give=x=>({id:x.id,d:x.d,g:x.g,n:x.n,how:x.how});
  const p=amount/FAR_SPACE.equator, c=l.map(give);
  if((k==='sum'||k==='ever')&&p>=FAR_PCT.equator&&p<1&&avoid.indexOf('equator')<0)c.push({id:'equator',d:FAR_SPACE.equator,g:'pct',n:p,how:'pct'});
  if(c.length)return c[shareHash(seed)%c.length];
  const under=farList(k).filter(x=>x.g!=='lap'&&x.d<=amount&&x.d*1.5>=amount&&avoid.indexOf(x.id)<0).sort((a,b)=>b.d-a.d)[0];
  return under?{id:under.id,d:under.d,g:under.g,n:1,how:'over'}:null;
}

/* ---------- the sports ---------- */
/* A run's average pace is said over a run of five kilometres or more, and never one faster than the world record over
   five: that is a watch that lost its place. @source S286 */
const RECAP_PACE_KM=5, RECAP_PACE_MIN=151;
function recapSportRows(from,to){
  return stMemo('recapSportRows',[from,to],()=>{
    const by={};
    recapActs(from,to).forEach(a=>{const k=recapYKind(a), x=by[k]||(by[k]={k,n:0,km:0,min:0,up:0,far:0,long:0,pace:null});
      const km=+a.dist>0?+a.dist:0, min=+a.dur>0?+a.dur:0;
      x.n++;x.km+=km;x.min+=min;x.far=Math.max(x.far,km);x.long=Math.max(x.long,min);
      if(k!=='snow'&&k!=='other')x.up+=+a.elev>0?+a.elev:0;          // on a slope the lift does the climbing
      if(k==='run'&&km>=RECAP_PACE_KM&&min>0){const s=Math.round(min*60/km);if(s>=RECAP_PACE_MIN&&(x.pace==null||s<x.pace))x.pace=s}});
    return Object.keys(by).map(k=>by[k]).sort((a,b)=>b.min-a.min||b.n-a.n||(a.k<b.k?-1:1));
  });
}
/* What a sport's page is held against: a hike by its climb, the rest by their distance. */
const farBy=x=>x.k==='hike'&&x.up?['up',x.up]:farRows([x]).length?[x.k,x.km]:null;
/* A sport's own object steps past what it told the period before, by the same rule read there. The mountains are few:
   a hike may name one again. */
function farFor(k,own,R,used){
  if(!own)return null;
  const list=own[0], amount=own[1], id=recapPrevId(R.id), s=recapSpanOf(id), then=farOwn(k,recapSportRows(s.from,s.to)), was=then&&farPick(then[0],then[1],'far:'+k+':'+id,[]);
  const f=farPick(list,amount,'far:'+k+':'+R.id,used.concat(was&&was.g!=='lap'?[was.id]:[]))||farPick(list,amount,'far:'+k+':'+R.id,used)||(k==='hike'?farPick(list,amount,'far:'+k+':'+R.id,[]):null);
  if(f&&f.g!=='lap')used.push(f.id);
  return f;
}
/* Kilometres; for climbs metres. A slope's distance is the lifts' too, and an unnamed activity's is nobody's. */
const farRows=rows=>rows.filter(x=>x.km>0&&x.k!=='snow'&&x.k!=='other');
const farOwn=(k,rows)=>k==='sum'?['sum',sum(farRows(rows).map(x=>x.km))]:k==='up'?['up',sum(rows.map(x=>x.up))]:(x=>x?farBy(x):null)(rows.find(x=>x.k===k));

function recapMoves(R){
  const rows=recapSportRows(R.from,R.to), used=[], far=[], yr=recapYOk(R.id);
  if(!rows.length)return{sports:[],far:null};
  const dist=farRows(rows);
  const add=(k,v,f)=>{if(f)far.push(Object.assign({k,v},{f}))};
  if(dist.length>1){const v=farOwn('sum',rows);add('sum',v[1],farFor('sum',v,R,used))}
  const up=farOwn('up',rows), hills=rows.filter(x=>x.up>0);
  if(hills.length>1||hills.length&&hills[0].k!=='hike')add('up',up[1],farFor('up',up,R,used));
  if(yr&&+R.id>=+today().slice(0,4)-1){
    const first=recapActs('2000-01-01',today()).map(a=>a.date).sort()[0];
    if(first&&first<R.from){const v=farOwn('sum',recapSportRows(first,today()))[1];const f=farPick('ever',v,'far:ever',used);if(f)far.push({k:'ever',v,f,at:first})}
  }
  const sports=rows.filter(x=>x.k!=='other').map(x=>Object.assign({},x,{fact:farFor(x.k,farBy(x),R,used)}));
  return{sports,far:far.length?far:null};
}
