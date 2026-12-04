/* OVERHUMAN — FIT files, the little that is needed
   FIT is the binary format every Garmin (and Coros, Wahoo, Suunto…) device
   writes. A Garmin export holds thousands of them; the JSON beside them
   already summarises each activity, except one thing: a strength session's
   sets. There the JSON says only "bench press, 2 sets, 32 reps, top 60 kg",
   and the set-by-set weights and reps exist in the FIT file alone.

   So this reads a FIT file far enough to answer three questions — what kind
   of file it is, which sport, when it started — and for a strength session
   returns its sets. Everything else in the file is skipped by size without
   being decoded. The field numbers are the FIT SDK profile's and were checked
   against a full decoder (fitparse) on a real export: every set of 129
   strength sessions agreed.

     msg 0   file_id   field 0 type (4 = activity)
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
const FIT_WANT={0:{0:1},12:{0:1,1:1},18:{2:1,5:1,6:1},225:{0:1,3:1,4:1,5:1,6:1,7:1,8:1}};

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
  const bt=btRaw&0x1f, d=FIT_BT[bt]; if(!d)return null;
  const n=Math.max(1,Math.floor(size/d[0]));
  const one=i=>{const x=fitVal(v,o+i*d[0],bt,little);return x===d[1]?null:x};
  if(n===1)return one(0);
  const a=[]; for(let i=0;i<n;i++)a.push(one(i)); return a;
}

/* opts.strengthOnly: stop as soon as the file is known not to be a strength
   session, which is most of them. Returns null for a file that is not FIT. */
function fitRead(u8,opts){
  opts=opts||{};
  if(!u8||u8.length<14)return null;
  const v=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);
  const hs=u8[0];
  if((hs!==12&&hs!==14)||u8[8]!==0x2e||u8[9]!==0x46||u8[10]!==0x49||u8[11]!==0x54)return null;   // ".FIT"
  const end=Math.min(u8.length,hs+v.getUint32(4,true));
  const out={type:null,sport:null,sub:null,start:null,sets:[]};
  const defs=[];
  let p=hs;
  const notStrength=()=>opts.strengthOnly&&out.sport!=null&&
    !(out.sport===FIT_SPORT_TRAINING&&(out.sub==null||out.sub===FIT_SUB_STRENGTH));
  while(p<end){
    const h=u8[p++];
    let local, def;
    if(h&0x80){local=(h>>5)&3;def=defs[local]}
    else if(h&0x40){
      local=h&0x0f;
      const little=u8[p+1]===0, gnum=little?v.getUint16(p+2,true):v.getUint16(p+2,false), nf=u8[p+4];
      p+=5;
      const fields=[];
      for(let i=0;i<nf;i++){fields.push([u8[p],u8[p+1],u8[p+2]]);p+=3}
      let dev=0;
      if(h&0x20){const nd=u8[p++];for(let i=0;i<nd;i++){dev+=u8[p+1];p+=3}}
      let len=dev; fields.forEach(f=>len+=f[1]);
      defs[local]={g:gnum,little:little,fields:fields,len:len};
      continue;
    }else{local=h&0x0f;def=defs[local]}
    if(!def)return out.type!=null?out:null;            // a data record before its definition: broken file
    const want=FIT_WANT[def.g];
    if(!want){p+=def.len;continue}
    const m={}; let q=p;
    def.fields.forEach(f=>{if(want[f[0]])m[f[0]]=fitField(v,q,f[1],f[2],def.little);q+=f[1]});
    p+=def.len;
    if(def.g===0){
      out.type=m[0];
      if(opts.strengthOnly&&out.type!==FIT_ACTIVITY)return out;
    }else if(def.g===12){
      if(out.sport==null){out.sport=m[0];out.sub=m[1]}
      if(notStrength())return out;
    }else if(def.g===18){
      if(out.start==null&&m[2]!=null)out.start=m[2]+FIT_EPOCH;
      if(out.sport==null){out.sport=m[5];out.sub=m[6]}
      if(notStrength())return out;
    }else if(def.g===225){
      const cat=Array.isArray(m[7])?m[7][0]:m[7], sub=Array.isArray(m[8])?m[8][0]:m[8];
      out.sets.push({active:m[5]===1,t:m[6]!=null?m[6]+FIT_EPOCH:null,
        dur:m[0]!=null?m[0]/1000:null,reps:m[3],kg:m[4]!=null?Math.round(m[4]/16*100)/100:null,
        cat:cat==null?null:cat,sub:sub==null?null:sub});
    }
  }
  return out;
}
const fitIsStrength=f=>!!f&&f.type===FIT_ACTIVITY&&f.sport===FIT_SPORT_TRAINING&&(f.sub==null||f.sub===FIT_SUB_STRENGTH);
