/* OVERHUMAN — Bluetooth sensors and trainers: parsers and commands (integrations §3)

   Pure functions over the bytes a sensor sends; no transport (Safari on
   iPhone has no Web Bluetooth — the native bridge or Web Bluetooth plugs in
   later behind one interface). Layouts are the Bluetooth SIG's:
     Heart Rate Measurement 0x2A37        (Heart Rate Service 0x180D)
     CSC Measurement 0x2A5B               (Cycling Speed and Cadence 0x1816)
     Cycling Power Measurement 0x2A63     (Cycling Power 0x1818)
     Indoor Bike Data 0x2AD2, Fitness Machine Control Point 0x2AD9 (FTMS 0x1826)
   Every vector below is assembled by hand from those layouts (little-endian),
   and its expected value is worked out beside it.

     node test/ble.test.js                                                 */
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'..','public','js','domain','ble.js'),'utf8');
const ctx={console,Math,JSON,Object,Array,Number,Uint8Array,DataView,ArrayBuffer};
vm.createContext(ctx);
const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+'};',ctx);
const A=ctx.__api;

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
const B=a=>Uint8Array.from(a);

/* ---------- heart rate 0x2A37 ---------- */
t('heart rate: 8-bit value, no extras',()=>{
  /* flags 0x00: uint8 HR → 72 */
  is(A.bleHr(B([0x00,72])),{hr:72,rr:[],contact:null,kj:null});
});
t('heart rate: 16-bit value, contact detected, energy and two RR intervals',()=>{
  /* flags 0x1F = uint16 HR (b0) + contact supported & detected (b1,b2) + energy (b3) + RR (b4)
     HR 0x00A5 = 165; energy 0x0102 = 258 kJ;
     RR 0x0333 = 819/1024 s = 0.7998 s, 0x0300 = 768/1024 = 0.75 s */
  is(A.bleHr(B([0x1F,0xA5,0x00,0x02,0x01,0x33,0x03,0x00,0x03])),{hr:165,rr:[819/1024,768/1024],contact:true,kj:258});
});
t('heart rate: contact supported but not detected',()=>{
  is(A.bleHr(B([0x04,60])).contact,false);
});
t('heart rate: a packet too short for its own flags is refused, not misread',()=>{
  is(A.bleHr(B([0x01,0xA5])),null,'16-bit flag, one byte');
  is(A.bleHr(B([0x10,72,0x33])),null,'half an RR interval');
  is(A.bleHr(B([])),null); is(A.bleHr(null),null);
});
t('heart rate: 0 or above 250 is not a heart rate',()=>{
  is(A.bleHr(B([0x00,0])),null); is(A.bleHr(B([0x01,0xFB,0x00])),null,'251');
});

/* ---------- speed and cadence 0x2A5B ---------- */
t('CSC: wheel and crank data',()=>{
  /* flags 0x03; wheel revs uint32 0x00001234 = 4660, wheel time 0x0400 = 1024 (1/1024 s);
     crank revs 0x0010 = 16, crank time 0x0800 = 2048 */
  is(A.bleCsc(B([0x03,0x34,0x12,0x00,0x00,0x00,0x04,0x10,0x00,0x00,0x08])),
    {wheel:{revs:4660,t:1024,unit:1024},crank:{revs:16,t:2048}});
});
t('CSC: crank only',()=>{
  is(A.bleCsc(B([0x02,0x05,0x00,0xFF,0xFF])),{wheel:null,crank:{revs:5,t:65535}});
  is(A.bleCsc(B([0x02,0x05,0x00])),null,'cut short');
});
t('cadence from two crank samples, across the 16-bit wrap',()=>{
  /* 2 revolutions in 1024/1024 s = 120 rpm */
  is(A.bleCadence({revs:10,t:1000},{revs:12,t:2024}),120);
  /* revs 65535 → 1 (2 revs), time 65000 → 512 (1048 ticks): 2 / (1048/1024) × 60 = 117.25 */
  ok(Math.abs(A.bleCadence({revs:65535,t:65000},{revs:1,t:512})-117.25)<0.01,'wrap');
  is(A.bleCadence({revs:10,t:1000},{revs:10,t:1000}),null,'no new event: nothing to say');
  is(A.bleCadence({revs:10,t:1000},{revs:30,t:1100}),null,'1200 rpm is a broken packet');
});
t('speed from two wheel samples',()=>{
  /* 3 revolutions of a 2.105 m wheel in 1 s (1024 ticks) = 6.315 m/s */
  ok(Math.abs(A.bleSpeed({revs:100,t:0,unit:1024},{revs:103,t:1024,unit:1024},2.105)-6.315)<1e-9);
  /* the power profile counts wheel time in 1/2048 s: the same 3 revs in 2048 ticks */
  ok(Math.abs(A.bleSpeed({revs:100,t:0,unit:2048},{revs:103,t:2048,unit:2048},2.105)-6.315)<1e-9);
  /* uint32 wrap of wheel revolutions */
  ok(Math.abs(A.bleSpeed({revs:4294967295,t:0,unit:1024},{revs:2,t:1024,unit:1024},2)-6)<1e-9,'wrap');
});

/* ---------- power 0x2A63 ---------- */
t('power: instantaneous only',()=>{
  /* flags 0x0000, power 0x00FA = 250 W */
  is(A.blePower(B([0x00,0x00,0xFA,0x00])),{w:250,bal:null,wheel:null,crank:null});
});
t('power: balance, accumulated torque skipped, wheel and crank data',()=>{
  /* flags 0x0035 = balance (b0) + accumulated torque (b2) + wheel (b4) + crank (b5) = 0x01|0x04|0x10|0x20
     power 0x012C = 300; balance 0x64 = 100 → 50 %; torque 0x0040 (skipped);
     wheel revs 0x000003E8 = 1000, wheel time 0x0800 = 2048 (1/2048 s);
     crank revs 0x0064 = 100, crank time 0x0400 = 1024 */
  is(A.blePower(B([0x35,0x00,0x2C,0x01,0x64,0x40,0x00,0xE8,0x03,0x00,0x00,0x00,0x08,0x64,0x00,0x00,0x04])),
    {w:300,bal:50,wheel:{revs:1000,t:2048,unit:2048},crank:{revs:100,t:1024}});
});
t('power: a negative reading is clamped to 0, an absurd one refused',()=>{
  /* 0xFFF6 as sint16 = −10 (coasting on some meters) */
  is(A.blePower(B([0x00,0x00,0xF6,0xFF])).w,0);
  /* 0x1388 = 5000 W */
  is(A.blePower(B([0x00,0x00,0x88,0x13])),null);
  is(A.blePower(B([0x20,0x00,0xFA,0x00,0x01])),null,'crank flag, no crank bytes');
});

/* ---------- FTMS indoor bike data 0x2AD2 ---------- */
t('indoor bike data: speed (present when "more data" is 0), cadence, power, heart rate',()=>{
  /* flags 0x0244 = cadence (b2) + power (b6) + heart rate (b9); b0 = 0 → speed present
     speed 0x0898 = 2200 → 22.00 km/h; cadence 0x00B4 = 180 → 90.0 rpm; power 0x00C8 = 200 W; HR 0x8C = 140 */
  is(A.bleBike(B([0x44,0x02,0x98,0x08,0xB4,0x00,0xC8,0x00,0x8C])),{kmh:22,rpm:90,w:200,hr:140,dist:null,sec:null});
});
t('indoor bike data: "more data" set, then distance and elapsed time',()=>{
  /* flags 0x0811 = more data (b0, no speed) + total distance (b4, uint24) + elapsed time (b11)
     distance 0x002710 = 10000 m; elapsed 0x0E10 = 3600 s */
  is(A.bleBike(B([0x11,0x08,0x10,0x27,0x00,0x10,0x0E])),{kmh:null,rpm:null,w:null,hr:null,dist:10000,sec:3600});
});
t('indoor bike data: fields in between are stepped over by their sizes',()=>{
  /* flags 0x00FE: avg speed (b1, 2), cadence (b2, 2), avg cadence (b3, 2), distance (b4, 3), resistance (b5, 2), power (b6, 2), avg power (b7, 2); b0 = 0 → speed
     speed 1000 → 10 km/h; avg speed skip; cadence 160 → 80 rpm; avg cad skip; dist 500 m; resistance skip; power 150; avg power skip */
  const b=[0xFE,0x00, 0xE8,0x03, 0x00,0x00, 0xA0,0x00, 0x00,0x00, 0xF4,0x01,0x00, 0x05,0x00, 0x96,0x00, 0x00,0x00];
  is(A.bleBike(B(b)),{kmh:10,rpm:80,w:150,hr:null,dist:500,sec:null});
  is(A.bleBike(B(b.slice(0,-1))),null,'one byte short');
});

/* ---------- FTMS control point 0x2AD9 ---------- */
t('commands: request control, start, pause, stop, reset',()=>{
  is([...A.bleCmd('control')],[0x00]); is([...A.bleCmd('reset')],[0x01]); is([...A.bleCmd('start')],[0x07]);
  is([...A.bleCmd('stop')],[0x08,0x01]); is([...A.bleCmd('pause')],[0x08,0x02]);
});
t('commands: target power (ERG) as sint16 watts',()=>{
  /* 250 W = 0x00FA; 1000 W = 0x03E8 */
  is([...A.bleCmd('power',250)],[0x05,0xFA,0x00]); is([...A.bleCmd('power',1000)],[0x05,0xE8,0x03]);
  is([...A.bleCmd('power',249.6)],[0x05,0xFA,0x00],'rounded');
  is(A.bleCmd('power',-5),null); is(A.bleCmd('power',2500),null,'beyond a trainer');
});
t('commands: resistance level 0.1 resolution, simulation with grade 0.01 %',()=>{
  /* resistance 12.5 → 125 = 0x7D */
  is([...A.bleCmd('resistance',12.5)],[0x04,0x7D]);
  /* simulation: wind 0 m/s, grade −3.5 % → −350 = 0xFEA2, Crr 0.004 → 40 = 0x28, Cw 0.51 kg/m → 51 = 0x33 */
  is([...A.bleCmd('sim',{grade:-3.5})],[0x11,0x00,0x00,0xA2,0xFE,0x28,0x33]);
  is([...A.bleCmd('sim',{grade:4,wind:1.5,crr:0.005,cw:0.6})],[0x11,0xDC,0x05,0x90,0x01,0x32,0x3C]);
  is(A.bleCmd('sim',{grade:45}),null,'no road is 45 %'); is(A.bleCmd('nonsense'),null);
});
t('control point responses',()=>{
  is(A.bleReply(B([0x80,0x05,0x01])),{op:'power',ok:true,code:'success'});
  is(A.bleReply(B([0x80,0x11,0x02])),{op:'sim',ok:false,code:'unsupported'});
  is(A.bleReply(B([0x80,0x00,0x05])),{op:'control',ok:false,code:'not-permitted'});
  is(A.bleReply(B([0x80,0x04,0x03])),{op:'resistance',ok:false,code:'invalid'});
  is(A.bleReply(B([0x81,0x05,0x01])),null,'not a response'); is(A.bleReply(B([0x80,0x05])),null);
});

/* ---------- property: random bytes never throw, and what comes out is in range ---------- */
let seed=4242; const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
t('property: 5 000 random packets never throw and never give out-of-range values',()=>{
  for(let i=0;i<5000;i++){
    const n=Math.floor(rnd()*24), b=new Uint8Array(n); for(let j=0;j<n;j++)b[j]=Math.floor(rnd()*256);
    const h=A.bleHr(b); if(h){ok(h.hr>0&&h.hr<=250,'hr '+h.hr);h.rr.forEach(r=>ok(r>0&&r<64,'rr '+r))}
    const p=A.blePower(b); if(p)ok(p.w>=0&&p.w<=3000,'w '+p.w);
    const k=A.bleBike(b); if(k){if(k.w!=null)ok(k.w>=0&&k.w<=3000,'bike w');if(k.hr!=null)ok(k.hr>0&&k.hr<=250,'bike hr')}
    A.bleCsc(b); A.bleReply(b);
  }
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
