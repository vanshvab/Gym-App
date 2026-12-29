/* OVERHUMAN — FIT files, the little that is needed
   FIT is the binary format every Garmin (and Coros, Wahoo, Suunto…) device
   writes. A Garmin export holds thousands of them; the JSON beside them
   already summarises each activity, except one thing: a strength session's
   sets. There the JSON says only "bench press, 2 sets, 32 reps, top 60 kg",
   and the set-by-set weights and reps exist in the FIT file alone.

   fitActivity (below) reads a picked file whole: totals, laps, trace.
   fitRead reads a FIT file far enough to answer three questions — what kind
   of file it is, which sport, when it started — and for a strength session
   returns its sets. Everything else in the file is skipped by size without
   being decoded. The field numbers are the FIT SDK profile's and were checked
   against a full decoder (fitparse) on a real export: every set of 129
   strength sessions agreed.

     msg 0   file_id   field 0 type (4 = activity), 4 time_created
     msg 12  sport     field 0 sport, 1 sub_sport
     msg 18  session   field 2 start_time, 5 sport, 6 sub_sport
     msg 225 set       field 0 duration (ms), 3 repetitions, 4 weight (1/16 kg),
                       5 set_type (0 rest, 1 active), 6 start_time,
                       7 category[], 8 category_subtype[]

   Times in FIT are seconds since 1989-12-31 00:00 UTC; returned as Unix
   seconds. Pure: bytes in, plain object out.
*/

const FIT_EPOCH=631065600;
const FIT_ACTIVITY=4, FIT_SPORT_TRAINING=10, FIT_SUB_STRENGTH=20;

/* element size and invalid value per base type (low five bits) */
const FIT_BT={0:[1,0xff],1:[1,0x7f],2:[1,0xff],3:[2,0x7fff],4:[2,0xffff],5:[4,0x7fffffff],6:[4,0xffffffff],
  7:[1,null],8:[4,null],9:[8,null],10:[1,0],11:[2,0],12:[4,0],13:[1,null],14:[8,null],15:[8,null],16:[8,null]};
const FIT_WANT={0:{0:1,4:1},12:{0:1,1:1},18:{2:1,5:1,6:1},225:{0:1,3:1,4:1,5:1,6:1,7:1,8:1}};

function fitVal(v,o,bt,little){
  switch(bt){
    case 0:case 2:case 10:case 13:return v.getUint8(o);
    case 1:return v.getInt8(o);
    case 3:return v.getInt16(o,little);
    case 4:case 11:return v.getUint16(o,little);
    case 5:return v.getInt32(o,little);
    case 6:case 12:return v.getUint32(o,little);
    case 8:return v.getFloat32(o,little);
    default:return null;                               // 64-bit and strings: never asked for
  }
}
/* One field: a number, an array of numbers, or null where the device wrote
   its "no value" marker. */
function fitField(v,o,size,btRaw,little){
  const bt=btRaw&0x1f, d=FIT_BT[bt]; if(!d||size<d[0])return null;   // narrower than its type (COROS writes some): no value
  const n=Math.max(1,Math.floor(size/d[0]));
  const one=i=>{const x=fitVal(v,o+i*d[0],bt,little);return x===d[1]?null:x};
  if(n===1)return one(0);
  const a=[]; for(let i=0;i<n;i++)a.push(one(i)); return a;
}

/* A name in the file, up to its closing zero byte. Asked for with {field: 's'}. */
const fitText=u8=>{const z=u8.indexOf(0);return new TextDecoder().decode(z<0?u8:u8.subarray(0,z))};
/* Walk a FIT file's messages in order: want = {message: {field: 1}}, each(g, m)
   gets the message number and the asked fields; it returns true to stop.
   m[253] is the message's own time (FIT seconds), also where the record
   carries it in a compressed header. A file may hold several FIT files one
   after another, and a watch that died leaves one cut short: what was read
   up to there stands. Returns null for a file that is not FIT, else
   {cut: true|false}. */
const fitIs=u8=>!!u8&&u8.length>=14&&(u8[0]===12||u8[0]===14)&&u8[8]===0x2e&&u8[9]===0x46&&u8[10]===0x49&&u8[11]===0x54;   // ".FIT"
function fitWalk(u8,want,each){
  if(!fitIs(u8))return null;
  const v=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);
  let at=0;
  while(at===0||fitIs(u8.subarray(at))){
    const hs=u8[at], full=at+hs+v.getUint32(at+4,true), end=Math.min(u8.length,full), defs=[];
    let p=at+hs, ts=null;
    while(p<end){
      const h=u8[p++];
      let def, off=-1;
      if(h&0x80){def=defs[(h>>5)&3];off=h&0x1f}
      else if(h&0x40){
        if(p+5>end)return{cut:true};
        const little=u8[p+1]===0, gnum=v.getUint16(p+2,little), nf=u8[p+4], fields=[];
        p+=5;
        for(let i=0;i<nf;i++){fields.push([u8[p],u8[p+1],u8[p+2]]);p+=3}
        let dev=0;
        if(h&0x20){const nd=u8[p++];for(let i=0;i<nd;i++){dev+=u8[p+1];p+=3}}
        let len=dev; fields.forEach(f=>len+=f[1]);
        defs[h&0x0f]={g:gnum,little:little,fields:fields,len:len};
        continue;
      }else def=defs[h&0x0f];
      if(!def||p+def.len>end)return{cut:true};         // data before its definition, or cut short
      const w=want[def.g], m={}; let q=p;
      def.fields.forEach(f=>{if(f[0]===253||(w&&w[f[0]]))m[f[0]]=w&&w[f[0]]==='s'?fitText(u8.subarray(q,q+f[1])):fitField(v,q,f[1],f[2],def.little);q+=f[1]});
      p+=def.len;
      if(off>=0&&ts!=null){ts+=(off-(ts&31))&31;m[253]=ts}
      else if(m[253]!=null)ts=m[253];
      if(w&&each(def.g,m)===true)return{cut:false};
    }
    if(full>u8.length)return{cut:true};
    at=full+2;                                          // the CRC, then perhaps another file
    if(at+14>u8.length)break;
  }
  return{cut:false};
}

/* opts.strengthOnly: stop as soon as the file is known not to be a strength
   session, which is most of them. Returns null for a file that is not FIT.
   cut: the file stops short (the battery died). Its session message, which stands at the end and holds the start,
   is then missing: the start is when the file was made, else its first set. */
function fitRead(u8,opts){
  opts=opts||{};
  const out={type:null,sport:null,sub:null,start:null,sets:[],cut:false};
  let made=null;
  const notStrength=()=>!!opts.strengthOnly&&out.sport!=null&&
    !(out.sport===FIT_SPORT_TRAINING&&(out.sub==null||out.sub===FIT_SUB_STRENGTH));
  const w=fitWalk(u8,FIT_WANT,(g,m)=>{
    if(g===0){
      if(out.type==null){out.type=m[0];if(m[4]>=FIT_SYSTEM_TIME)made=m[4]+FIT_EPOCH}
      return!!opts.strengthOnly&&out.type!==FIT_ACTIVITY;
    }
    if(g===12){
      if(out.sport==null){out.sport=m[0];out.sub=m[1]}
      return notStrength();
    }
    if(g===18){
      if(out.start==null&&m[2]!=null)out.start=m[2]+FIT_EPOCH;
      if(out.sport==null){out.sport=m[5];out.sub=m[6]}
      return notStrength();
    }
    const cat=Array.isArray(m[7])?m[7][0]:m[7], sub=Array.isArray(m[8])?m[8][0]:m[8];
    out.sets.push({active:m[5]===1,t:m[6]!=null?m[6]+FIT_EPOCH:null,
      dur:m[0]!=null?m[0]/1000:null,reps:m[3],kg:m[4]!=null?Math.round(m[4]/16*100)/100:null,
      cat:cat==null?null:cat,sub:sub==null?null:sub});
  });
  if(!w||(out.type==null&&w.cut))return null;
  out.cut=w.cut;
  if(out.start==null)out.start=made!=null?made:(out.sets.find(s=>s.t!=null)||{t:null}).t;
  return out;
}

/* ---------- a whole activity: totals, laps and the trace ----------
   Field numbers from the FIT SDK profile, checked against a full decoder
   (fitparse) on the files in test/fixtures/rides. Raw numbers in the units of
   domain/import-rides.js, which turns them into a record. @source S273 */
const FIT_RIDE={
  0:{0:1,1:1},                                          // file_id: type, manufacturer
  12:{0:1,1:1},                                         // sport
  34:{5:1},                                             // activity: local_timestamp
  18:{2:1,5:1,6:1,7:1,8:1,9:1,11:1,15:1,16:1,17:1,18:1,20:1,22:1,23:1,34:1,44:1,125:1},   // session
  19:{2:1,7:1,8:1,9:1,15:1,17:1,19:1,21:1},             // lap
  20:{0:1,1:1,2:1,3:1,4:1,5:1,6:1,7:1,73:1,78:1},       // record
  312:{0:1,1:1,2:1,9:1,14:1,25:1}                  // split: the runs and lifts a watch counted itself
};
/* FIT manufacturer number -> the name people know; another maker: no name. @source S273 */
const FIT_MAKER={1:'Garmin',23:'Suunto',32:'Wahoo',69:'Stages',70:'Sigma',89:'Tacx',107:'Magene',115:'iGPSPORT',123:'Polar',
  258:'Lezyne',260:'Zwift',265:'Strava',267:'Bryton',289:'Hammerhead',294:'COROS'};
/* A position in FIT is a share of half a turn in 2^31 steps. @source S273 */
const fitDeg=x=>x==null?null:x*180/2147483648;
/* split_type of the profile that is a run down or a lift; the rest (a climb, a walk, standing) is neither. @source S581 */
const FIT_SPLIT={28:'lift',29:'run'};
/* Below this a FIT time counts from when the device was switched on, not from a date. @source S273 */
const FIT_SYSTEM_TIME=0x10000000;
/* -> null (not FIT) | {fmt, kind, dev, off, legs:[{key, start, timer, ...}], cut}
   off: the device's own offset from UTC in minutes, null when it does not say.
   A file cut short before its totals gives one leg with no totals: the trace alone. */
function fitActivity(u8){
  const o={fmt:'fit',kind:null,dev:'',off:null,legs:[],cut:false}, ses=[],laps=[],recs=[];
  let sport=null,act=null;
  const div=(x,k)=>x==null?null:x/k, kmh=(a,b)=>{const x=a!=null?a:b;return x==null||Array.isArray(x)?null:x/1000*3.6}, splits=[];
  const w=fitWalk(u8,FIT_RIDE,(g,m)=>{
    if(g===20){
      if(m[253]!=null)recs.push({t:m[253],lat:fitDeg(m[0]),lon:fitDeg(m[1]),hr:m[3],cad:m[4],km:div(m[5],100000),pw:m[7],alt:m[78]!=null?m[78]/5-500:(m[2]!=null?m[2]/5-500:null),v:kmh(m[73],m[6])});
    }else if(g===19)laps.push({at:m[2],s:div(m[8]!=null?m[8]:m[7],1000),km:div(m[9],100000),hr:m[15],cad:m[17],pw:m[19],up:m[21]});
    else if(g===18)ses.push(m);
    else if(g===312){const k=FIT_SPLIT[m[0]];if(k)splits.push({k:k,at:m[9],s:div(m[1]!=null?m[1]:m[2],1000),down:m[14],v:kmh(m[25])})}
    else if(g===12){if(!sport)sport=m}
    else if(g===34){if(!act)act=m}
    else if(o.kind==null){o.kind=m[0];o.dev=FIT_MAKER[m[1]]||''}
  });
  if(!w)return null;
  o.cut=w.cut;
  let shift=FIT_EPOCH;
  if(act&&act[253]!=null&&act[5]!=null){
    if(act[253]<FIT_SYSTEM_TIME){
      if(act[5]>=FIT_SYSTEM_TIME){shift+=act[5]-act[253];o.off=0}      // only the wall clock is known: it is the time as lived
    }else{
      const q=Math.round((act[5]-act[253])/900)*15;                    // whole quarters of an hour
      if(q&&Math.abs(q)<=14*60)o.off=q;                                // COROS writes UTC as local: zero says nothing
    }
  }
  const real=t=>t==null||(t<FIT_SYSTEM_TIME&&shift===FIT_EPOCH)?null:t+shift;
  recs.forEach(r=>{r.t=real(r.t)});
  laps.forEach(l=>{l.at=real(l.at)}); splits.forEach(x=>{x.at=real(x.at)});
  const s0=sport||{};
  ses.map(m=>({key:fitSportKey(m[5]!=null?m[5]:s0[0],m[6]!=null?m[6]:(ses.length===1?s0[1]:null)),
      start:real(m[2]),timer:div(m[8]!=null?m[8]:m[7],1000),km:div(m[9],100000),kcal:m[11],hr:m[16],hrMax:m[17],cad:m[18],pw:m[20],up:m[22],down:m[23],vmax:kmh(m[125],m[15]),np:m[34],
      pool:div(m[44],100)}))
    .sort((a,b)=>(a.start||0)-(b.start||0)).forEach(l=>o.legs.push(l));
  if(!o.legs.length&&recs.length)o.legs.push({key:fitSportKey(s0[0],s0[1]),start:recs[0].t});
  o.legs.forEach((l,i)=>{
    const next=o.legs[i+1], mine=t=>o.legs.length===1||(t!=null&&(i===0||t>=l.start)&&(!next||t<next.start));
    if(l.start==null&&o.legs.length===1){const r=recs.find(x=>x.t!=null);if(r)l.start=r.t}      // totals with no time: the trace knows it
    l.recs=recs.filter(r=>r.t!=null&&mine(r.t)); l.laps=laps.filter(x=>mine(x.at)); l.splits=splits.filter(x=>x.at!=null&&mine(x.at));
  });
  return o;
}
const fitIsStrength=f=>!!f&&f.type===FIT_ACTIVITY&&f.sport===FIT_SPORT_TRAINING&&(f.sub==null||f.sub===FIT_SUB_STRENGTH);
