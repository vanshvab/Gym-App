/* OVERHUMAN — Bluetooth sensors and trainers: parsers and commands (integrations §3)

   Pure functions over the bytes a sensor sends; no transport (Safari on
   iPhone has no Web Bluetooth — the native bridge or Web Bluetooth plugs in
   later behind one interface). Layouts are the Bluetooth SIG's:
     Heart Rate Measurement 0x2A37        (Heart Rate Service 0x180D)
     CSC Measurement 0x2A5B               (Cycling Speed and Cadence 0x1816)
     Cycling Power Measurement 0x2A63     (Cycling Power 0x1818)
     Indoor Bike Data 0x2AD2, Fitness Machine Control Point 0x2AD9 (FTMS 0x1826)
     Treadmill, Cross Trainer, Step and Stair Climber, Rower Data 0x2ACD-0x2AD1 (FTMS 1.0, read only)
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

/* ---------- the other machines, read only (FTMS 1.0: Treadmill 0x2ACD, Cross Trainer 0x2ACE, Step Climber 0x2ACF,
   Stair Climber 0x2AD0, Rower 0x2AD1). Each packet is built field by field from its table; bit 0 "more data" CLEAR means
   the first fields are there. What the person saw (Ivan, 29 Dec): «data/trainer.js відкидає доріжку й гребний». ---------- */
const NONE={kmh:null,dist:null,incl:null,up:null,spm:null,n:null,floors:null,pace:null,w:null,kcal:null,hr:null,sec:null};
const M=o=>Object.assign({},NONE,o);
t('treadmill: speed, distance, incline, climb, energy, pulse, time',()=>{
  /* flags 0x059C = distance (2) + incline and ramp (3) + elevation (4) + energy (7) + pulse (8) + elapsed (10), speed there (bit 0 clear)
     speed 1050 × 0.01 = 10.5 km/h · 2345 m · incline 45 × 0.1 = 4.5 % (ramp 2.6° stepped over) · up 123 × 0.1 = 12.3 m (down 0)
     · 150 kcal (600 an hour, 10 a minute stepped over) · 152 bpm · 805 s */
  is(A.bleMachine('tread',B([0x9C,0x05, 0x1A,0x04, 0x29,0x09,0x00, 0x2D,0x00, 0x1A,0x00, 0x7B,0x00, 0x00,0x00, 0x96,0x00, 0x58,0x02, 0x0A, 0x98, 0x25,0x03])),
    M({kmh:10.5,dist:2345,incl:4.5,up:12.3,kcal:150,hr:152,sec:805}));
});
t('treadmill: the pace is one byte, so the power after it lands right',()=>{
  /* flags 0x1020 = pace (5) + force on belt and power (12); 12.00 km/h; pace 0x72 (one byte, km/min × 0.1); force −5 N; 180 W */
  is(A.bleMachine('tread',B([0x20,0x10, 0xB0,0x04, 0x72, 0xFB,0xFF, 0xB4,0x00])),M({kmh:12,w:180}));
});
t('treadmill: a descent is a negative incline; no pulse is no pulse',()=>{
  /* flags 0x0109 = more data (no speed) + incline (3) + pulse (8): incline −30 × 0.1 = −3 %, ramp −1.7°, pulse 0 */
  is(A.bleMachine('tread',B([0x09,0x01, 0xE2,0xFF, 0xEF,0xFF, 0x00])),M({incl:-3}));
});
t('treadmill: a packet shorter than its flags is no reading',()=>{
  is(A.bleMachine('tread',B([0x9C,0x05, 0x1A,0x04])),null);
  is(A.bleMachine('tread',B([0x9C])),null);
});
t('rower: stroke rate in halves, strokes, distance, pace a 500 m, watts',()=>{
  /* flags 0x0B2C = distance (2) + pace (3) + power (5) + energy (8) + pulse (9) + elapsed (11), stroke rate and count there
     rate 56 × 0.5 = 28 a minute · 312 strokes · 1500 m · 115 s a 500 m (1:55) · 230 W · 98 kcal · 161 bpm · 360 s */
  is(A.bleMachine('row',B([0x2C,0x0B, 0x38, 0x38,0x01, 0xDC,0x05,0x00, 0x73,0x00, 0xE6,0x00, 0x62,0x00, 0x00,0x00, 0x00, 0xA1, 0x68,0x01])),
    M({spm:28,n:312,dist:1500,pace:115,w:230,kcal:98,hr:161,sec:360}));
});
t('rower at rest: no pace (0xFFFF), no watts',()=>{
  /* flags 0x0028 = pace (3) + power (5), rate 0, strokes 0 */
  is(A.bleMachine('row',B([0x28,0x00, 0x00, 0x00,0x00, 0xFF,0xFF, 0x00,0x00])),M({spm:0,n:0,w:0}));
});
t('cross trainer: three bytes of flags, steps a minute, incline, watts; going backwards adds no field',()=>{
  /* flags 0x00A94C = distance (2) + steps (3) + incline (6) + power (8) + pulse (11) + elapsed (13) + backwards (15)
     7.25 km/h · 812 m · 130 steps a minute (average 125 stepped over) · incline 10.0 % (ramp 0) · 145 W · 133 bpm · 600 s */
  is(A.bleMachine('cross',B([0x4C,0xA9,0x00, 0xD5,0x02, 0x2C,0x03,0x00, 0x82,0x00, 0x7D,0x00, 0x64,0x00, 0x00,0x00, 0x91,0x00, 0x85, 0x58,0x02])),
    M({kmh:7.25,dist:812,spm:130,incl:10,w:145,hr:133,sec:600}));
});
t('step climber: floors and steps, steps a minute, climb, pulse, time',()=>{
  /* flags 0x00AA = steps a minute (1) + climb (3) + pulse (5) + elapsed (7); floors 12, steps 480, 60 a minute, 36 m, 120 bpm, 420 s */
  is(A.bleMachine('step',B([0xAA,0x00, 0x0C,0x00, 0xE0,0x01, 0x3C,0x00, 0x24,0x00, 0x78, 0xA4,0x01])),M({floors:12,n:480,spm:60,up:36,hr:120,sec:420}));
});
t('stair climber: floors, steps a minute, climb, strides, pulse, time',()=>{
  /* flags 0x015A = steps a minute (1) + climb (3) + strides (4) + pulse (6) + elapsed (8); floors 25, 72 a minute, 75 m, 900, 140 bpm, 1200 s */
  is(A.bleMachine('stair',B([0x5A,0x01, 0x19,0x00, 0x48,0x00, 0x4B,0x00, 0x84,0x03, 0x8C, 0xB0,0x04])),M({floors:25,spm:72,up:75,n:900,hr:140,sec:1200}));
});
t('a machine that is not on the list reads as nothing',()=>{
  is(A.bleMachine('bike',B([0x00,0x00,0x00,0x00])),null); is(A.bleMachine('tread',null),null);
});

/* ---------- a Concept2 PM5, its own profile (Concept2 PM CSAFE Communication Definition rev 0.34, "Smart Bluetooth") ----------
   Every notification starts with the elapsed time, 3 bytes in 0.01 s: 12550 = 0x003106 → 125.5 s (06 31 00). */
const EL=[0x06,0x31,0x00];
t('PM5 general status 0x0031: distance in tenths of a metre, the workout and rowing state, the drag factor',()=>{
  /* 5123 × 0.1 = 512.3 m · workout type 1, interval type 255 · workout state 1 (rowing) · rowing state 1 (active) · stroke state 2 ·
     work distance and duration 0 · duration type 0 · drag 120 */
  is(A.blePm5(0x31,B(EL.concat([0x03,0x14,0x00, 0x01,0xFF, 0x01, 0x01, 0x02, 0,0,0, 0,0,0, 0x00, 0x78]))),{sec:125.5,dist:512.3,state:1,active:true,drag:120});
});
t('PM5 additional status 0x0032: speed in mm/s, stroke rate, no strap (255), pace a 500 m in hundredths, which machine',()=>{
  /* 4000 mm/s × 3.6 = 14.4 km/h · 26 a minute · pulse 255 = none · 12500 × 0.01 = 125 s a 500 m (2:05) · average pace,
     rest distance and rest time stepped over · machine type 0 (a Model D rower) */
  const b=k=>B(EL.concat([0xA0,0x0F, 0x1A, 0xFF, 0xD4,0x30, 0xD4,0x30, 0,0, 0,0,0, k]));
  is(A.blePm5(0x32,b(0)),{sec:125.5,kmh:14.4,spm:26,hr:null,pace:125,kind:'row'});
  is([A.blePm5(0x32,b(128)).kind,A.blePm5(0x32,b(192)).kind,A.blePm5(0x32,b(225)).kind,A.blePm5(0x32,b(99)).kind],['ski','bikeerg','ski',''],'128 ski, 192 bike, 225 the ski part of a MultiErg, 99 none of them');
  const h=B(EL.concat([0xA0,0x0F, 0x1A, 0x9B, 0xD4,0x30, 0xD4,0x30, 0,0, 0,0,0, 0])); is(A.blePm5(0x32,h).hr,155,'a strap paired with the monitor');
});
t('PM5 additional status 2 0x0033: calories so far',()=>{
  /* interval count 0 · average power 180 (stepped over) · 37 calories · the split figures after it stepped over */
  is(A.blePm5(0x33,B(EL.concat([0x00, 0xB4,0x00, 0x25,0x00, 0,0, 0,0, 0,0, 0,0,0, 0,0,0]))),{sec:125.5,kcal:37});
});
t('PM5 stroke data 0x0036: the watts of the stroke and the strokes so far',()=>{
  /* 212 W · 900 cal an hour (stepped over) · 54 strokes · projected work 9 bytes */
  is(A.blePm5(0x36,B(EL.concat([0xD4,0x00, 0x84,0x03, 0x36,0x00, 0,0,0, 0,0,0, 0,0,0]))),{sec:125.5,w:212,n:54});
});
t('PM5: short packets and characteristics it does not read are nothing',()=>{
  is(A.blePm5(0x36,B(EL.concat([0xD4]))),null); is(A.blePm5(0x31,B(EL)),null); is(A.blePm5(0x35,B(EL.concat([0,0,0]))),null); is(A.blePm5(0x31,null),null);
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
