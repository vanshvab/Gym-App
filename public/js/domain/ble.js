/* OVERHUMAN — Bluetooth sensors and trainers: what the bytes say
   Layer rule: files under domain/ and core/ never touch the DOM.

   Pure functions over the value of a GATT characteristic, as the Bluetooth
   SIG specifies it (all multi-byte fields little-endian):
     bleHr     Heart Rate Measurement 0x2A37         (Heart Rate Service 0x180D)
     bleCsc    CSC Measurement 0x2A5B                (Cycling Speed and Cadence 0x1816)
     blePower  Cycling Power Measurement 0x2A63      (Cycling Power 0x1818)
     bleBike   Indoor Bike Data 0x2AD2               (Fitness Machine 0x1826)
     blePm5    a Concept2 PM5's own rowing service (CE060030-…), read only
     bleMachine  Treadmill, Cross Trainer, Step and Stair Climber, Rower Data 0x2ACD-0x2AD1 (the same service), read only
     bleCmd    Fitness Machine Control Point 0x2AD9 commands, bleReply its answers
     bleFeat   Fitness Machine Feature 0x2ACC, blePowerRange 0x2AD8: what may be asked of it
     bleStatus Fitness Machine Status 0x2ADA: what the machine did by itself
   No transport here. Safari on iPhone has no Web Bluetooth, so the bytes
   arrive later through one interface (the native app's bridge, or Web
   Bluetooth on Android and desktop) and are handed to these functions.

   A packet shorter than its own flags promise, or a value no body or
   trainer produces, returns null: a sensor that crackles is dropped for
   one reading, never misread as a number.                                 */

const BLE_LIM={hr:[1,250],w:3000,rpm:250};
/* a reader that refuses to run past the end */
function bleRd(b){
  const u=b instanceof Uint8Array?b:null;
  let i=0, bad=!u;
  const need=n=>{if(bad||i+n>u.length){bad=true;return false}return true};
  return{
    u8(){if(!need(1))return 0;return u[i++]},
    u16(){if(!need(2))return 0;const v=u[i]|u[i+1]<<8;i+=2;return v},
    s16(){const v=this.u16();return v>=0x8000?v-0x10000:v},
    u24(){if(!need(3))return 0;const v=u[i]|u[i+1]<<8|u[i+2]<<16;i+=3;return v},
    u32(){if(!need(4))return 0;const v=(u[i]|u[i+1]<<8|u[i+2]<<16)+u[i+3]*0x1000000;i+=4;return v},
    skip(n){need(n)&&(i+=n)},
    get bad(){return bad}
  };
}
const bleHrOk=v=>v>=BLE_LIM.hr[0]&&v<=BLE_LIM.hr[1];

/* {hr, rr:[seconds], contact:true|false|null, kj} */
function bleHr(b){
  const r=bleRd(b), f=r.u8();
  const hr=f&0x01?r.u16():r.u8();
  const kj=f&0x08?r.u16():null;
  const rr=[];
  if(f&0x10){
    if(r.bad)return null;
    const left=b.length-(1+(f&0x01?2:1)+(f&0x08?2:0));
    if(left<2||left%2)return null;
    for(let k=0;k<left/2;k++){const v=r.u16();if(v>0)rr.push(v/1024)}
  }
  if(r.bad||!bleHrOk(hr))return null;
  return{hr:hr,rr:rr,contact:f&0x04?!!(f&0x02):null,kj:kj};
}

/* {wheel:{revs,t,unit}|null, crank:{revs,t}|null}; times in 1/unit s (CSC: 1024) */
function bleCsc(b){
  const r=bleRd(b), f=r.u8();
  const wheel=f&0x01?{revs:r.u32(),t:r.u16(),unit:1024}:null;
  const crank=f&0x02?{revs:r.u16(),t:r.u16()}:null;
  return r.bad?null:{wheel:wheel,crank:crank};
}
/* rpm from two crank samples; counters wrap at 16 bits. null: no new
   revolution, or more than a pedal can turn. */
function bleCadence(a,b){
  if(!a||!b)return null;
  const dr=(b.revs-a.revs+0x10000)%0x10000, dt=(b.t-a.t+0x10000)%0x10000;
  if(!dr||!dt)return null;
  const rpm=dr/(dt/1024)*60;
  return rpm>BLE_LIM.rpm?null:rpm;
}
/* m/s from two wheel samples and the wheel's circumference (m); wheel
   revolutions wrap at 32 bits, time at 16. */
function bleSpeed(a,b,circ){
  if(!a||!b||!(circ>0))return null;
  const dr=(b.revs-a.revs+0x100000000)%0x100000000, dt=(b.t-a.t+0x10000)%0x10000;
  if(!dt)return null;
  return dr*circ/(dt/(b.unit||1024));
}

/* {w, bal:%|null, wheel:{revs,t,unit:2048}|null, crank:{revs,t}|null}.
   A negative power (coasting, on some meters) is 0. */
function blePower(b){
  const r=bleRd(b), f=r.u16(), w=r.s16();
  const bal=f&0x0001?r.u8()/2:null;
  if(f&0x0004)r.skip(2);                          // accumulated torque
  const wheel=f&0x0010?{revs:r.u32(),t:r.u16(),unit:2048}:null;
  const crank=f&0x0020?{revs:r.u16(),t:r.u16()}:null;
  if(r.bad||w>BLE_LIM.w)return null;
  return{w:Math.max(0,w),bal:bal,wheel:wheel,crank:crank};
}

/* {kmh, rpm, w, hr, dist (m), sec}. Bit 0 ("more data") set means the
   instantaneous speed is NOT in this packet. Fields not used are stepped
   over by their sizes, in the order of the flags. */
function bleBike(b){
  const r=bleRd(b), f=r.u16(), o={kmh:null,rpm:null,w:null,hr:null,dist:null,sec:null};
  if(!(f&0x0001))o.kmh=r.u16()/100;
  if(f&0x0002)r.skip(2);                          // average speed
  if(f&0x0004)o.rpm=r.u16()/2;
  if(f&0x0008)r.skip(2);                          // average cadence
  if(f&0x0010)o.dist=r.u24();
  if(f&0x0020)r.skip(2);                          // resistance level
  if(f&0x0040)o.w=r.s16();
  if(f&0x0080)r.skip(2);                          // average power
  if(f&0x0100)r.skip(5);                          // expended energy: total, per hour, per minute
  if(f&0x0200)o.hr=r.u8();
  if(f&0x0400)r.skip(1);                          // metabolic equivalent
  if(f&0x0800)o.sec=r.u16();
  if(f&0x1000)r.skip(2);                          // remaining time
  if(r.bad)return null;
  if(o.w!=null){if(o.w>BLE_LIM.w)return null;o.w=Math.max(0,o.w)}
  if(o.hr!=null&&!bleHrOk(o.hr))o.hr=null;        // a trainer with no strap sends 0
  if(o.rpm!=null&&o.rpm>BLE_LIM.rpm)return null;
  return o;
}

/* ---------- the other machines of the Fitness Machine Service: read only ----------
   Treadmill Data 0x2ACD, Cross Trainer Data 0x2ACE, Step Climber Data 0x2ACF, Stair Climber Data 0x2AD0, Rower Data 0x2AD1
   (FTMS 1.0, the field tables of the adopted characteristics). Each machine is a list of fields in the order of its flags:
   [flag bit, then for each field in it: [name, reader, scale] — a field named '' is stepped over]. Bit 0 is "more data":
   its fields are present when it is CLEAR. Everything is read; nothing is ever written to these machines (Ivan, 29 Dec: a
   treadmill is not driven by the app, it is a question of safety).
   What comes out, null where the machine did not send it:
     kmh speed · dist metres · incl % · up metres climbed · spm strokes or steps a minute · n strokes or steps so far ·
     floors · pace seconds per 500 m (a rower's own) · w watts · kcal so far · hr · sec elapsed                          */
const BLE_FM_BITS={                                                                                     // @source S602
  tread:[[0,['kmh','u16',0.01]],[1,['','u16']],[2,['dist','u24',1]],[3,['incl','s16',0.1],['','s16']],[4,['up','u16',0.1],['','u16']],
    [5,['','u8']],[6,['','u8']],[7,['kcal','u16',1],['','u16'],['','u8']],[8,['hr','u8',1]],[9,['','u8']],[10,['sec','u16',1]],[11,['','u16']],
    [12,['','s16'],['w','s16',1]]],
  cross:[[0,['kmh','u16',0.01]],[1,['','u16']],[2,['dist','u24',1]],[3,['spm','u16',1],['','u16']],[4,['n','u16',0.1]],[5,['up','u16',1],['','u16']],
    [6,['incl','s16',0.1],['','s16']],[7,['','s16']],[8,['w','s16',1]],[9,['','s16']],[10,['kcal','u16',1],['','u16'],['','u8']],[11,['hr','u8',1]],
    [12,['','u8']],[13,['sec','u16',1]],[14,['','u16']]],
  step:[[0,['floors','u16',1],['n','u16',1]],[1,['spm','u16',1]],[2,['','u16']],[3,['up','u16',1]],[4,['kcal','u16',1],['','u16'],['','u8']],
    [5,['hr','u8',1]],[6,['','u8']],[7,['sec','u16',1]],[8,['','u16']]],
  stair:[[0,['floors','u16',1]],[1,['spm','u16',1]],[2,['','u16']],[3,['up','u16',1]],[4,['n','u16',1]],[5,['kcal','u16',1],['','u16'],['','u8']],
    [6,['hr','u8',1]],[7,['','u8']],[8,['sec','u16',1]],[9,['','u16']]],
  row:[[0,['spm','u8',0.5],['n','u16',1]],[1,['','u8']],[2,['dist','u24',1]],[3,['pace','u16',1]],[4,['','u16']],[5,['w','s16',1]],[6,['','s16']],
    [7,['','s16']],[8,['kcal','u16',1],['','u16'],['','u8']],[9,['hr','u8',1]],[10,['','u8']],[11,['sec','u16',1]],[12,['','u16']]],
};
/* the flags are 24 bits on a cross trainer, 16 on the rest */
const BLE_FM_FLAGS={cross:3};                                                                  // @source S602
/* m: 'tread' | 'cross' | 'step' | 'stair' | 'row'; b: the value. null: a packet shorter than its flags, or a machine not listed. */
function bleMachine(m,b){
  const L=BLE_FM_BITS[m]; if(!L)return null;
  const r=bleRd(b), f=BLE_FM_FLAGS[m]===3?r.u24():r.u16();
  const o={kmh:null,dist:null,incl:null,up:null,spm:null,n:null,floors:null,pace:null,w:null,kcal:null,hr:null,sec:null};
  L.forEach(function(x){
    const on=x[0]===0?!(f&1):!!(f&1<<x[0]); if(!on)return;
    for(let i=1;i<x.length;i++){const v=r[x[i][1]]();if(x[i][0])o[x[i][0]]=Math.round(v*x[i][2]*100)/100}
  });
  if(r.bad)return null;
  if(o.w!=null){if(o.w>BLE_LIM.w)return null;o.w=Math.max(0,o.w)}
  if(o.hr!=null&&!bleHrOk(o.hr))o.hr=null;        // a machine with no hand grips or strap sends 0
  if(o.pace!=null&&!(o.pace>0&&o.pace<0xFFFF))o.pace=null;   // a rower at rest says 0 or "none" (0xFFFF)
  if(o.spm!=null&&o.spm>BLE_LIM.rpm)return null;
  return o;
}

/* ---------- a Concept2 PM5 (rower, ski and bike machines): its own open profile, read only ----------
   Concept2 PM CSAFE Communication Definition rev 0.34 (17 Jul 2025), "Smart Bluetooth": base UUID CE06xxxx-43E5-11E4-916C-0800200C9A66,
   rowing service 0x0030, notifications little-endian. Four of them carry what a session needs:
     0x0031 general status (19 bytes): elapsed 0.01 s (3) · distance 0.1 m (3) · workout type · interval type · workout state ·
            rowing state (1 active) · stroke state · work distance (3) · workout duration (3) · duration type · drag factor
     0x0032 additional status 1 (17): elapsed (3) · speed 0.001 m/s (2) · stroke rate a minute · pulse (255 none) · pace a 500 m
            0.01 s (2) · average pace (2) · rest distance (2) · rest time (3) · machine type
     0x0033 additional status 2 (20): elapsed (3) · interval count · average power (2) · calories so far (2) · …
     0x0036 additional stroke data (18): elapsed (3) · stroke power W (2) · calories an hour (2) · strokes so far (2) · …
   Nothing is written: the CSAFE commands that set a workout are not used (Ivan, 29 Dec: read the machines). */
const BLE_C2={svc:0x0030,chr:[0x0031,0x0032,0x0033,0x0036]}, BLE_C2_BASE='-43e5-11e4-916c-0800200c9a66';
/* the machine type (OBJ_ERGMACHINETYPE_T): 0–20 rowers, 128–143 ski, 192–207 bike, 224–226 the multi-machine of a MultiErg workout */
const blePm5Kind=v=>v==null?'':v<=20||v===224?'row':v>=128&&v<=143||v===225?'ski':v>=192&&v<=207||v===226?'bikeerg':'';
/* c: the characteristic (0x0031 …), b: its value → the fields it holds (the same names as bleMachine, plus kind), or null */
function blePm5(c,b){
  const r=bleRd(b), sec=r.u24()/100, o={sec:Math.round(sec*10)/10};
  if(c===0x0031){
    o.dist=Math.round(r.u24())/10; r.skip(2); o.state=r.u8(); o.active=r.u8()===1; r.skip(8); o.drag=r.u8();
  }else if(c===0x0032){
    const v=r.u16(), spm=r.u8(), hr=r.u8(), pace=r.u16(); r.skip(7); const k=r.u8();
    o.kmh=Math.round(v*0.36)/100; o.spm=spm; o.hr=hr!==255&&bleHrOk(hr)?hr:null; o.pace=pace>0?pace/100:null; o.kind=blePm5Kind(k);
  }else if(c===0x0033){
    r.skip(3); o.kcal=r.u16();
  }else if(c===0x0036){
    o.w=r.u16(); r.skip(2); o.n=r.u16();
    if(o.w>BLE_LIM.w)return null;
  }else return null;
  if(r.bad)return null;
  if(o.spm!=null&&o.spm>BLE_LIM.rpm)return null;
  return o;
}

/* ---------- Fitness Machine Control Point ---------- */
const BLE_OP={control:0x00,reset:0x01,resistance:0x04,power:0x05,start:0x07,stop:0x08,sim:0x11};
const BLE_RES={1:'success',2:'unsupported',3:'invalid',4:'failed',5:'not-permitted'};
const bleLe16=v=>{v=Math.round(v);if(v<0)v+=0x10000;return[v&0xFF,v>>8&0xFF]};
/* The bytes to write, or null for a command or value a trainer must not get.
     power       target watts (ERG), sint16
     resistance  level, uint8 in steps of 0.1
     sim         {grade %, wind m/s, crr, cw kg/m}: sint16 0.001 m/s, sint16 0.01 %,
                 uint8 0.0001, uint8 0.01 — rolling and wind defaults of a road bike */
function bleCmd(op,v){
  switch(op){
    case 'control':case 'reset':case 'start':return Uint8Array.from([BLE_OP[op]]);
    case 'stop':return Uint8Array.from([0x08,0x01]);
    case 'pause':return Uint8Array.from([0x08,0x02]);
    case 'power':
      if(!(v>=0&&v<=2000))return null;
      return Uint8Array.from([0x05].concat(bleLe16(v)));
    case 'resistance':{
      const n=Math.round(v*10); if(!(n>=0&&n<=255))return null;
      return Uint8Array.from([0x04,n]);
    }
    case 'sim':{
      const s=v||{}, g=+s.grade, w=s.wind==null?0:+s.wind, crr=s.crr==null?0.004:+s.crr, cw=s.cw==null?0.51:+s.cw;
      if(!(g>=-30&&g<=30)||!(Math.abs(w)<=30)||!(crr>=0&&crr<=0.0255)||!(cw>=0&&cw<=2.55))return null;
      return Uint8Array.from([0x11].concat(bleLe16(w*1000),bleLe16(g*100),[Math.round(crr*10000),Math.round(cw*100)]));
    }
  }
  return null;
}
/* {op, ok, code} from a control point indication (0x80, request, result) */
function bleReply(b){
  if(!(b instanceof Uint8Array)||b.length<3||b[0]!==0x80)return null;
  const op=Object.keys(BLE_OP).find(k=>BLE_OP[k]===b[1])||null, code=BLE_RES[b[2]]||'unknown';
  return{op:op,ok:code==='success',code:code};
}

/* What the machine lets an app set, the second four bytes of the Feature: {res, power, sim} */
function bleFeat(b){
  const r=bleRd(b); r.u32(); const f=r.u32(); if(r.bad)return null;
  return{res:!!(f&0x0004),power:!!(f&0x0008),sim:!!(f&0x2000)};
}
/* {lo, hi} watts it can hold, null for a range that is none */
function blePowerRange(b){
  const r=bleRd(b), lo=r.s16(), hi=r.s16();
  return r.bad||!(hi>0)||lo>hi?null:{lo:Math.max(0,lo),hi:hi};
}
/* 'reset' (the machine forgot what it was told) · 'key' (its safety key) · 'lost' (another app or the machine took the control); '' for the rest */
function bleStatus(b){
  if(!(b instanceof Uint8Array)||!b.length)return'';
  return{0x01:'reset',0x03:'key',0xFF:'lost'}[b[0]]||'';
}
