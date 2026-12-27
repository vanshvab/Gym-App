/* OVERHUMAN — what the display of a cardio machine says, read off a photo (Ivan, 27 Dec: «запропонувати зробити
   фотографію екрану з усією статистикою і все необхідне додати туди. Все, що воно дає», «переконайся що з фото
   зчитуватимуться всі можливі данні»).

   The model only READS the photo into this shape; this file checks every answer before the app looks at it. The same
   file runs in the Worker (worker/import-ai.js) and in the app, like domain/import-structure.js: plain functions, no DOM.

     {kind:"display", sec, dist, distUnit, kcal, hr, hrAvg, hrMax, speed, speedAvg, speedMax, speedUnit, pace, paceUnit,
      incline, level, cad, watts, wattsAvg, steps, floors, elev, elevUnit, mets, laps, other:[{label,value}]}

   Kept in kilometres, km/h, metres and seconds, whatever the machine shows. A figure that cannot be is dropped, never
   corrected. What the machine calls calories is kept to be seen and is never counted (Ivan: «Калорії не брати»). */
/* The figures, in the order they are shown, with the range a real machine stays in. */
const CD_FIGS={  // @source S422
  sec:[1,43200], dist:[.01,300], speed:[0,90], speedAvg:[.1,90], speedMax:[.1,90], pace:[60,3600], incline:[-15,45], level:[0,100],
  hr:[30,230], hrAvg:[30,230], hrMax:[30,230], watts:[0,2500], wattsAvg:[1,2500], cad:[1,250], steps:[1,100000], floors:[1,2000],
  elev:[1,9000], mets:[1,30], laps:[1,1000], kcal:[1,9000]};
const CD_OTHER=8;  // @source S422
const CD_UNIT={  // @source S422
  dist:{km:1,mi:1.609344,m:.001},speed:{kmh:1,mph:1.609344},elev:{m:1,ft:.3048},pace:{km:1,mi:1/1.609344,'500m':2}};
const cdRound=(v,n)=>{const k=Math.pow(10,n);return Math.round(v*k)/k};
function checkDisplay(input){
  let o=input;
  if(typeof o==='string'){const a=o.indexOf('{'),b=o.lastIndexOf('}');try{o=JSON.parse(o.slice(a,b+1))}catch(e){o=null}}
  if(!o||typeof o!=='object'||Array.isArray(o))return{ok:false,reason:'not-json'};
  if(o.kind!=='display')return{ok:false,reason:'kind'};
  const out={kind:'display'}, dropped=[], unit=(k,f)=>{const u=o[k+'Unit'];return u==null||u===''?1:CD_UNIT[f][u]||NaN};
  const by={dist:()=>unit('dist','dist'),speed:()=>unit('speed','speed'),speedAvg:()=>unit('speed','speed'),speedMax:()=>unit('speed','speed'),
    elev:()=>unit('elev','elev'),pace:()=>unit('pace','pace')};
  Object.keys(CD_FIGS).forEach(k=>{
    const x=o[k]; if(x==null||x==='')return;
    let v=typeof x==='number'?x:typeof x==='string'?+x.replace(',','.'):NaN; if(by[k])v*=by[k]();
    v=cdRound(v,k==='dist'?3:/^(speed|incline|level|mets)/.test(k)?1:0);
    if(isFinite(v)&&v>=CD_FIGS[k][0]&&v<=CD_FIGS[k][1])out[k]=v; else dropped.push(k);
  });
  const str=(x,n)=>typeof x==='string'||typeof x==='number'?String(x).replace(/[\u0000-\u001f\u007f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
  const more=(Array.isArray(o.other)?o.other:[]).map(x=>x&&typeof x==='object'?{label:str(x.label,30),value:str(x.value,20)}:{}).filter(x=>x.label&&x.value).slice(0,CD_OTHER);
  if(more.length)out.other=more;
  return Object.keys(out).length>1?{ok:true,value:out,flags:{},dropped:dropped}:{ok:false,reason:'empty',dropped:dropped};
}
if(typeof module!=='undefined'&&module.exports)module.exports={checkDisplay,CD_FIGS};
