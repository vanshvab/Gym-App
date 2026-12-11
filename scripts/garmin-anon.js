/* OVERHUMAN — build the de-identified real Garmin fixture

     node scripts/garmin-anon.js <garmin-export.zip> [out.json]

   Reads the owner's real Garmin Connect export with the app's own reader
   (garminReadZip, the same code an import runs) and writes what the state
   holds after that import — activities and days — with the person taken out:

     - every date (and the sleep start/end epochs) moved back by the same
       210 days: 30 whole weeks, so weekdays, order and gaps stay true;
     - activity names dropped (they carry places: "Voss Road Cycling"); the
       Garmin type stays;
     - Garmin activity ids replaced by a running number (garmin:a1 …), a
       multisport leg's parent id mapped the same way;
     - every measured number is exactly as recorded.

   The archive itself is personal data and never enters the repository. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const SHIFT=210, DAY=86400;
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/fit.js','domain/garmin.js','data/zip.js','data/garmin.js'];

function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,isFinite,RegExp,Blob,Response,
    DecompressionStream,TextDecoder,DataView,Uint8Array,Map,Set,Promise,Intl,navigator:{languages:['en-GB']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+';globalThis.__a={garminReadZip,zipOpen};',ctx);
  return ctx.__a;
}
const shiftDate=d=>{const t=new Date(d+'T12:00:00Z');t.setUTCDate(t.getUTCDate()-SHIFT);return t.toISOString().slice(0,10)};

async function main(zip,out){
  if(!zip){console.error('usage: node scripts/garmin-anon.js <export.zip> [out.json]');process.exit(2)}
  const A=boot(), p=await A.garminReadZip(await A.zipOpen(new Blob([fs.readFileSync(zip)])));
  const acts=p.acts.slice().sort((x,y)=>(x.date+x.t)<(y.date+y.t)?-1:1);
  const ids={}; let n=0;
  const idOf=ext=>ext?(ids[ext]||(ids[ext]='garmin:a'+(++n))):undefined;
  acts.forEach(a=>idOf(a.ext));
  const outActs=acts.map(a=>{
    const c=Object.assign({},a); delete c.name;
    c.date=shiftDate(a.date); c.ext=idOf(a.ext); if(a.multi)c.multi=idOf(a.multi);
    return c;
  });
  const days={};
  Object.keys(p.days).sort().forEach(d=>{
    const v=JSON.parse(JSON.stringify(p.days[d]));
    if(v.sleep){if(v.sleep.s)v.sleep.s-=SHIFT*DAY; if(v.sleep.e)v.sleep.e-=SHIFT*DAY}
    days[shiftDate(d)]=v;
  });
  const res={about:'Owner\'s real Garmin history after import, de-identified (scripts/garmin-anon.js): dates -'+SHIFT+' days, names and ids removed, numbers exact.',
    from:shiftDate(p.from),to:shiftDate(p.to),acts:outActs,days:days};
  const file=out||path.join(__dirname,'..','test','fixtures','real','garmin-ivan-anon.json');
  fs.writeFileSync(file,JSON.stringify(res));
  console.log(outActs.length+' activities, '+Object.keys(days).length+' days, '+res.from+' … '+res.to+' → '+file);
}
main(process.argv[2],process.argv[3]).catch(e=>{console.error(e);process.exit(1)});
