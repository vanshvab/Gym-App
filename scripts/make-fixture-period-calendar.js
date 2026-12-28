/* OVERHUMAN — the Period Calendar (.pc) test fixture, made up

   Writes test/fixtures/made/period-calendar.pc: a backup of a person who does
   not exist, in the format the iPhone app Period Calendar exports. Every date,
   length and note below comes from a seeded random generator and the few
   figures written in this file; nothing is read from any other file.

   The FORMAT, as the app writes it:
     a Java serialisation stream (AC ED 00 05) of block-data records, 0x7A
     with a 4-byte length, 1024-byte chunks; their payloads joined are a ZIP
     with seven small lists and cloud.db (SQLite) under the app's own schema;
     a length the person set is positive, the app's default standing in for it
     negative; old rows have create_date 0; a note's empty text is '' in old
     rows and NULL in new ones; symptoms are "id:level#id:level#".

   The STORY the tests need:
     eleven cycles, a pause of most of a year, 25 cycles, a pause of some
     months, then 18 cycles of an irregular person (30 to 60 days), one first
     day of them forgotten (one gap near twice her usual).

     node scripts/make-fixture-period-calendar.js [out.pc]                  */
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const SQLJS=path.join(__dirname,'..','public','js','vendor','sqljs-1.17.0');
const OUT=path.join(__dirname,'..','test','fixtures','made','period-calendar.pc');
const SEED=23;
const LAST='2026-04-21';                          // the newest first day: 19 days before the tests' clock, 10 May 2026

/* mulberry32: a small published generator, the same numbers on every machine */
function rng(a){return function(){a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
const ymd=d=>+d.toISOString().slice(0,10).replace(/-/g,'');
const minus=(d,n)=>new Date(d.getTime()-n*864e5);

/* The person: newest first, so the last first day is the one the tests' clock needs. */
function story(){
  const r=rng(SEED), norm=()=>Math.sqrt(-2*Math.log(1-r()))*Math.cos(2*Math.PI*r());
  const len=(mean,sd,lo,hi)=>Math.max(lo,Math.min(hi,Math.round(mean+sd*norm())));
  const gaps=[];                                  // gaps[i]: from first day i+1 back to first day i, newest first
  for(let i=0;i<18;i++)gaps.push(i===14?len(40,3,36,44)+len(43,3,40,46):len(42,7.5,30,60));
  gaps.push(110+Math.floor(r()*50));              // the second pause
  for(let i=0;i<25;i++)gaps.push(len(36,5,27,50));
  gaps.push(280+Math.floor(r()*70));              // the first pause
  for(let i=0;i<11;i++)gaps.push(len(32,4,26,42));
  let d=new Date(LAST+'T00:00:00Z');
  const periods=[{date:d,gap:gaps[0]}];
  gaps.forEach((g,i)=>{d=minus(d,g);periods.push({date:d,gap:gaps[i+1]||gaps[i]})});
  const n=periods.length;
  periods.forEach((p,i)=>{
    const set=i>1&&r()<0.34;
    p.set=set?len(5,1.4,3,8):-(i<26?6:5);
    p.old=i>=n-14;
    p.stamp=p.old?0:p.date.getTime()+Math.floor((8+r()*70)*36e5);
  });
  /* note rows: days inside or near a period, most of them empty the way the app leaves them */
  const at=(i,k)=>minus(periods[i].date,-k), notes=[];
  [[n-1,0],[n-3,1],[n-4,2],[n-4,3],[n-6,0],[n-7,4],[n-12,1],[n-12,2],[n-13,0],[n-15,3]].forEach(([i,k],j)=>
    notes.push({date:at(i,k),old:true,symptom:j===2?'12:3#33:1#7:2#':j===5?'45:2#':'',mood:j===2?'14,':''}));
  [[38,1],[33,0],[27,2],[21,1],[14,0],[14,1],[9,3],[6,0],[3,2]].forEach(([i,k],j)=>
    notes.push({date:at(i,k),old:false,symptom:j===1?'33:2#51:4#12:1':j===4||j===5?'45:3':j===7?'7:1':null,mood:null,
      workout:j===3?'[{"id":4,"count":1}]':null}));
  return{periods,notes};
}

const SCHEMA=[
 'CREATE TABLE note(neck double,masturbate integer,weight double,breast text,more_weight text,cervical_fluid text,symptom text,waist double,temperature double,cervical_position integer,cervix integer,fertility_test integer,_id integer primary key autoincrement,create_date integer,ovulation_test integer,workout text,condom integer,intimate integer,cervical_texture integer,date integer,sextimes integer,uid integer,mood text,organsm integer,height double,note text,sleep text,update_time integer,pill text,water text,pregnancy_test integer,hip double)',
 'CREATE TABLE period(_id integer primary key autoincrement,uid integer,period integer,create_date integer,update_time integer,pregnancy integer,date integer,due_date_select integer,pregnancy_date integer,cycle integer)',
 'CREATE TABLE user(_id integer primary key autoincrement,uid integer,name text,setting text,update_time integer)',
 'CREATE TABLE pill(start_date integer,uid integer,classify integer,pill_type_json text,end_date integer,_id integer primary key autoincrement,pill_extension_json text,pill_type integer,pid integer,notification_switch integer,update_time integer,name text)'];
const T0=Date.UTC(2021,2,1);                      // when the made-up person moved phones: the update_time of every old row
const SETTINGS=JSON.stringify({
  1:[{key:'weight_unit',value:1},{key:'menses_length',value:5},{key:'temperature_unit',value:0},{key:'period_length',value:28},{key:'uid',value:0},{update_time:T0+.5,compare_type:0,key:'language',value:1}],
  2:[{key:'recent_mood_list',value:'14,'},{key:'recent_symp_list',value:'12,33,7,45,'},{key:'mood_usage_list',value:'[{"index":14,"value":1}]'},
     {compare_type:0,value:'{"email":"","password":"","answer":"","pwd_type":0,"question":""}',key:'security_json',update_time:T0}],
  3:[{key:'need_auto_backup',value:false},{update_time:T0,key:'is_pregnant',value:false}],
  4:[{key:'last_period_modify_time',value:0}],5:[],6:[]});

async function makeDb(){
  const SQL=await require(path.join(SQLJS,'sql-wasm.js'))({locateFile:f=>path.join(SQLJS,f)});
  const db=new SQL.Database(), s=story();
  SCHEMA.forEach(q=>db.run(q));
  s.periods.forEach(p=>db.run('INSERT INTO period(uid,period,create_date,update_time,pregnancy,date,due_date_select,pregnancy_date,cycle) VALUES (1,?,?,?,0,?,0,0,?)',
    [p.set,p.stamp,p.stamp||T0,ymd(p.date),p.gap]));
  s.notes.forEach((n,i)=>{const e=n.old?'':null;
    db.run('INSERT INTO note(neck,masturbate,weight,breast,more_weight,cervical_fluid,symptom,waist,temperature,cervical_position,cervix,fertility_test,create_date,ovulation_test,workout,condom,intimate,cervical_texture,date,sextimes,uid,mood,organsm,height,note,sleep,update_time,pill,water,pregnancy_test,hip) '+
      "VALUES (0,0,0,?,NULL,'0,0,0,0,0,0,',?,0,0,0,0,0,0,0,?,0,0,0,?,0,1,?,0,0,'',?,?,NULL,?,0,0)",
      [e,n.symptom,n.workout||e,ymd(n.date),n.mood,e,n.old?T0+i:n.date.getTime()+72e6,e])});
  db.run('INSERT INTO user(uid,name,setting,update_time) VALUES (1,?,?,?)',['',SETTINGS,T0]);
  const bytes=Buffer.from(db.export());db.close();
  return bytes;
}

/* a plain ZIP, one fixed time on every entry */
const CRC=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;CRC[n]=c>>>0}
const crc=b=>{let c=0xFFFFFFFF;for(const x of b)c=CRC[(c^x)&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
function zip(files){
  const DATE=((2026-1980)<<9)|(5<<5)|1, TIME=12<<11, parts=[], dir=[];let at=0;
  files.forEach(([name,data])=>{
    const z=zlib.deflateRawSync(data,{level:9}), nm=Buffer.from(name), h=Buffer.alloc(30), c=Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt16LE(8,8);h.writeUInt16LE(TIME,10);h.writeUInt16LE(DATE,12);
    h.writeUInt32LE(crc(data),14);h.writeUInt32LE(z.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(nm.length,26);
    c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);h.copy(c,6,4,30);c.writeUInt32LE(at,42);
    parts.push(h,nm,z);dir.push(c,nm);at+=30+nm.length+z.length;
  });
  const d=Buffer.concat(dir), e=Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(files.length,8);e.writeUInt16LE(files.length,10);e.writeUInt32LE(d.length,12);e.writeUInt32LE(at,16);
  return Buffer.concat([...parts,d,e]);
}
/* the Java block-data stream around it */
function javaBlocks(b){
  const out=[Buffer.from([0xAC,0xED,0,5])];
  for(let i=0;i<b.length;i+=1024){const p=b.subarray(i,i+1024),h=Buffer.alloc(5);h[0]=0x7A;h.writeUInt32BE(p.length,1);out.push(h,p)}
  return Buffer.concat(out);
}
async function make(){
  const list=Buffer.from([0x0B,0x5D]);             // what the app's obfuscation makes of "[]"
  return javaBlocks(zip([['1.pill_record',list],['1.pillRecord',list],['1.pill',list],['1.user',list],['1.generation',Buffer.from('3')],
    ['1.period',list],['1.note',list],['cloud.db',await makeDb()]]));
}
module.exports={make,makeDb,story};
if(require.main===module)(async()=>{
  const out=process.argv[2]||OUT, b=await make();
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,b);
  console.log(path.relative(process.cwd(),out)+': '+b.length+' bytes, sha256 '+require('crypto').createHash('sha256').update(b).digest('hex'));
})();
