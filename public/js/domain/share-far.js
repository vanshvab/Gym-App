/* OVERHUMAN — how far the kilometres of a week, a month or a year reach, said as a true distance people know
   (Ivan, 28 Dec: «якщо людина скількись проїхала… чи пробігла, чи пройшла, теж повинні бути якісь певні відповідні
   картинки»; of the lifted weight the day before: calm, a fact, with the drawn pictures).

   Ported from the unmerged recap branch of 22 Dec (pr/recap-all-sports-1222, domain/recap-facts.js), where Ivan asked
   for «від Норвегії до Італії, там і назад… по екватору… справжні числа». Every length has its row in
   docs/science/sources.md. A distance is said as «about as far as», never as a place anyone went to.

     farList(kind)                      what a sport is compared with: [{id, d, g, max}]
     farPick(kind, km, seed, avoid)     one comparison {id, d, g, n, how} or null
     farOfActs(list)                    [kind, km] the sports of a period are held against, or null
     farParts(list, kindOf)             [{k, km, inKm}] what those kilometres are made of, most first; inKm on a machine

   kind: 'run' | 'walk' | 'hike' | 'swim' | 'sum' (several sports together) | anything else (a ride, a row: the lines).
   Layer: domain. Numbers and ids; the words and pictures are the UI's.                                              */

/* At most twelve times over, six when there is a choice; within five per cent of the truth. @source S449 */
const FAR_MANY=12, FAR_FEW=6, FAR_OFF=.05;
/* Straight lines between cities, km. @source S445 */
const FAR_LINE={londonBrighton:76,osloLillehammer:134,osloBergen:304,londonParis:344,kyivLviv:468,osloCopenhagen:483,parisBerlin:878,osloLondon:1153,kyivBerlin:1204,osloKyiv:1627,lindesnesNordkapp:1701,osloRome:2008,londonIstanbul:2498,osloAthens:2605,newYorkLosAngeles:3936,osloNewYork:5914,londonTokyo:9559,osloCapeTown:10458,londonSydney:16994};
/* A lap of the stadium, half a marathon, a marathon, km. @source S446 */
const FAR_RACE={lap:.4,half:21.0975,marathon:42.195};
/* A length of a 50 m pool, the Strait of Gibraltar, the English Channel at its narrowest, km. @source S447 */
const FAR_SWIM={pool:.05,gibraltar:14.4,channel:33.8};
/* The Øresund Bridge from end to end, km. @source S730 */
const FAR_SPAN={oresund:7.845};
/* Round the equator, to the Moon, km. @source S448 */
const FAR_SPACE={equator:40075,moon:384400};
/* A share of the equator is said from a tenth of it; laps and pool lengths up to these counts. @source S449 */
const FAR_PCT={equator:.1}, FAR_LAPS=60, FAR_LENGTHS=280;

const farOf=(o,g,max)=>Object.keys(o).map(id=>({id,d:o[id],g,max:max||FAR_FEW}));
function farList(k){
  const lines=farOf(FAR_SPAN,'span').concat(farOf(FAR_LINE,'line')), land=[{id:'equator',d:FAR_SPACE.equator,g:'round',max:FAR_MANY}];
  if(k==='swim')return[{id:'pool',d:FAR_SWIM.pool,g:'lap',max:FAR_LENGTHS}].concat(farOf({gibraltar:FAR_SWIM.gibraltar,channel:FAR_SWIM.channel},'line',FAR_MANY));
  const foot=k==='run'||k==='walk'||k==='hike';
  return(k==='run'||k==='walk'?[{id:'lap',d:FAR_RACE.lap,g:'lap',max:FAR_LAPS}]:[]).concat(
    foot?farOf({half:FAR_RACE.half,marathon:FAR_RACE.marathon},'race',FAR_MANY):[],lines,land);
}
/* One comparison: a place first (the fewest times over), a lap only when no place is near; a share of the way round the
   Earth for several sports together; else the longest way it is further than. Picked by the seed among the near ones. */
function farPick(k,amount,seed,avoid){
  const no=avoid||[];
  if(!(amount>0))return null;
  const fits=farList(k).map(x=>({id:x.id,d:x.d,g:x.g,n:Math.round(amount/x.d),max:x.max,how:'times'}))
    .filter(x=>x.n>=1&&x.n<=x.max&&Math.abs(x.n*x.d-amount)<=FAR_OFF*amount&&no.indexOf(x.id)<0);
  const place=fits.filter(x=>x.g!=='lap'), l=[2,FAR_FEW,FAR_MANY].map(m=>place.filter(x=>x.n<=m)).find(x=>x.length)||fits;
  const c=l.map(x=>({id:x.id,d:x.d,g:x.g,n:x.n,how:x.how})), p=amount/FAR_SPACE.equator;
  if(k==='sum'&&p>=FAR_PCT.equator&&p<1&&no.indexOf('equator')<0)c.push({id:'equator',d:FAR_SPACE.equator,g:'pct',n:p,how:'pct'});
  if(c.length)return c[shareHash(seed)%c.length];
  const under=farList(k).filter(x=>x.g!=='lap'&&x.d<=amount&&x.d*1.5>=amount&&no.indexOf(x.id)<0).sort((a,b)=>b.d-a.d)[0];
  return under?{id:under.id,d:under.d,g:under.g,n:1,how:'over'}:null;
}
/* The kilometres of a period's activities, by the sport each is filed under (`kindOf`): one sport is held against its
   own list (a run against marathons), several together against the lines. A distance nobody recorded is no zero. */
function farOfActs(list,kindOf){
  const by={};
  (list||[]).forEach(a=>{const km=+(a&&a.dist)||0, k=kindOf(a);if(km>0&&k!=='gym'&&k!=='snow'&&k!=='other')by[k]=(by[k]||0)+km});
  const ks=Object.keys(by);
  if(!ks.length)return null;
  const km=ks.reduce((s,k)=>s+by[k],0);
  return[ks.length===1?ks[0]:'sum',Math.round(km*10)/10];
}
/* What the kilometres are made of (Ivan, 28 Dec: was it ridden, walked, run, or pedalled on an indoor bike?):
   each sport with its kilometres, most first, and how many of them a machine counted (a treadmill, an indoor bike),
   by the same rule as farOfActs, so the parts add up to its total. */
const FAR_INDOOR={treadmill:1,spin:1};
function farParts(list,kindOf){
  const by={};
  (list||[]).forEach(a=>{const km=+(a&&a.dist)||0, k=kindOf(a);if(!(km>0)||k==='gym'||k==='snow'||k==='other')return;
    const x=by[k]||(by[k]={k,km:0,inKm:0});x.km+=km;if(FAR_INDOOR[a.type])x.inKm+=km});
  const r=v=>Math.round(v*10)/10;
  return Object.keys(by).map(k=>({k,km:r(by[k].km),inKm:r(by[k].inKm)})).sort((a,b)=>b.km-a.km||(a.k<b.k?-1:1));
}
