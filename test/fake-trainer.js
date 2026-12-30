/* A smart trainer that is not there: it stands where the phone's Bluetooth plugin stands (Capacitor.Plugins.BluetoothLe, hex
   strings, its event names and its refusals, read off @capacitor-community/bluetooth-le 9.0.0) and answers by the Fitness
   Machine Service: control has to be asked for, answers come as indications and only to who subscribed, a command without
   control is «not permitted», control is gone with the connection, and in ERG mode the watts come to the target in seconds.
   Its rider pedals at 90 a minute while __fake.legs is true.

   install(page): the shell of the iPhone app with this trainer, a strap with a battery at 80 %, a treadmill, a rower, a Concept2 PM5 and pedals that measure 210 W in reach. __fake, on the page:
     mode   'ok' | 'refuse' | 'silent' | 'never' (control yes, watts never) | 'sensor' (no control point)
     bt     'on' | 'off' | 'denied';  gone(id) the link breaks;  away {id: true} not in reach
     mute   {id: true} linked, and says nothing
     log    [[ms, op, watts]] every command it obeyed;  held the watts it holds, null: free
     pmK    0: the pedals say 210 W whatever happens; a number: they ride on the trainer and read its watts divided by it */
const fs=require('fs'),path=require('path');
const BLE=fs.readFileSync(path.join(__dirname,'..','native','phone-ble.js'),'utf8');
function fake(){
  const C2=n=>'ce06'+n+'-43e5-11e4-916c-0800200c9a66', U=n=>n.indexOf('-')>0?n:'0000'+n+'-0000-1000-8000-00805f9b34fb', L={}, F=window.__fake={mode:'ok',bt:'on',legs:true,away:{},mute:{},log:[],asked:[],held:null,w:0,ctl:false,on:{},subs:{},init:0,hold:null};
  const DEV={'TR-1':{name:'Test Trainer',sv:['1826','1818']},'HR-1':{name:'Test Strap',sv:['180d','180f']},'TM-1':{name:'Test Treadmill',sv:['1826']},'RW-1':{name:'Test Rower',sv:['1826']},'C2-1':{name:'PM5 430000000',sv:[C2('0000')],gs:[C2('0010'),C2('0020'),C2('0030')]},'PM-1':{name:'Test Pedals',sv:['1818']}};
  const emit=(k,v)=>(L[k]||[]).slice().forEach(f=>f(v)), hex=b=>b.map(x=>(x&255).toString(16).padStart(2,'0')).join(''), le=v=>[v&255,v>>8&255];
  const say=(id,s,c,b)=>{const k=id+'|'+U(s)+'|'+U(c);if(F.on[id]&&F.subs[k]&&!F.mute[id])emit('notification|'+k,{value:hex(b)})};
  const need=id=>{if(!F.on[id])throw new Error('Not connected to device.')};
  const free=()=>{F.held=null}, drop=id=>{if(!F.on[id])return;delete F.on[id];Object.keys(F.subs).forEach(k=>{if(k.indexOf(id+'|')===0)delete F.subs[k]});if(id==='TR-1'){F.ctl=false;free()}emit('disconnected|'+id,null)};
  F.gone=drop;
  setInterval(()=>{                                                       // once a second, as they do
    const rpm=F.legs?90:0, want=F.held==null?120:F.held; F.w=F.legs?F.w+(want-F.w)*.6:0;
    /* flags 0x0044: speed, cadence (half turns), power */
    say('TR-1','1826','2ad2',[0x44,0].concat(le(F.legs?3000:0),le(rpm*2),le(Math.round(F.w)))); say('HR-1','180d','2a37',[0,140]);
    /* a treadmill (Treadmill Data, flags 0x0408: speed, incline and ramp, elapsed): 10.5 km/h, 2.0 %, its own clock; a rower (Rower
       Data, flags 0x0020: rate in halves, strokes, power): 28 a minute, a stroke each 2 s, 230 W */
    F.tms=(F.tms||0)+1; say('TM-1','1826','2acd',[0x08,0x04].concat(le(1050),le(20),le(0),le(F.tms)));
    F.rws=(F.rws||0)+1; say('RW-1','1826','2ad1',[0x20,0x00,56].concat(le(F.rws>>1),le(230)));
    /* a Concept2 PM5 on its own profile: elapsed in hundredths, 4 m a second (2:05 a 500 m), 26 a minute, 212 W; c2k the machine type
       (0 a rower, 128 a ski machine, 192 a bike machine) */
    F.c2s=(F.c2s||0)+100; const el=[F.c2s&255,F.c2s>>8&255,F.c2s>>16&255], dm=F.c2s/100*40;
    say('C2-1',C2('0030'),C2('0031'),el.concat([dm&255,dm>>8&255,dm>>16&255,1,255,1,1,2,0,0,0,0,0,0,0,120]));
    say('C2-1',C2('0030'),C2('0032'),el.concat(le(4000),[26,255],le(12500),le(12500),[0,0,0,0,0,F.c2k||0]));
    say('C2-1',C2('0030'),C2('0036'),el.concat(le(212),le(900),le(F.c2s/200|0),[0,0,0,0,0,0,0,0,0])); say('PM-1','1818','2a63',[0,0].concat(le(F.legs?F.pmK?Math.round(F.w/F.pmK):210:0)));
  },1000);
  const point=b=>{
    const op=b[0], r=c=>setTimeout(()=>say('TR-1','1826','2ad9',[0x80,op,c]),30); F.asked.push([Date.now(),op]);
    if(F.mode==='silent')return; if(!F.subs['TR-1|'+U('1826')+'|'+U('2ad9')])throw new Error('Writing characteristic failed.');
    if(op===0){if(F.mode==='refuse')return r(5);F.ctl=true;return r(1)}
    if(!F.ctl||F.mode==='never')return r(5);
    if(op===5){const w=b[1]|b[2]<<8;if(w>800||w<25)return r(3);F.held=w;F.log.push([Date.now(),5,w]);return r(1)}
    if(op===0x11||op===1){free();if(op===1)F.ctl=false;F.log.push([Date.now(),op,null]);return r(1)}
    r(2);
  };
  const B={
    addListener:(e,f)=>{(L[e]=L[e]||[]).push(f);return{remove:async()=>{L[e]=L[e].filter(x=>x!==f)}}},
    initialize:async()=>{F.init++;if(F.bt==='denied')throw new Error('BLE permission denied')},
    isEnabled:async()=>{if(F.bt==='denied')throw new Error('Bluetooth LE not initialized.');return{value:F.bt==='on'}}, startEnabledNotifications:async()=>{},
    openAppSettings:async()=>{F.settings=1}, openBluetoothSettings:async()=>{F.settings=2}, getDevices:async o=>({devices:o.deviceIds.map(d=>({deviceId:d}))}),
    requestLEScan:async o=>{if(F.scan)throw new Error('Already scanning. Stopping now.');F.scan=true;Object.keys(DEV).forEach((id,i)=>setTimeout(()=>{if(F.scan&&!F.away[id]&&!F.on[id])
      emit('onScanResult',{device:{deviceId:id,name:DEV[id].name},uuids:DEV[id].sv.map(U),rssi:-60})},200*(i+1)))},
    stopLEScan:async()=>{F.scan=false},
    connect:o=>new Promise((ok,no)=>setTimeout(()=>{if(F.away[o.deviceId]||F.bt!=='on')no(new Error('Connection timeout'));else{F.on[o.deviceId]=true;ok()}},F.away[o.deviceId]?3000:300)),
    disconnect:async o=>drop(o.deviceId),
    getServices:async o=>{need(o.deviceId);return{services:(DEV[o.deviceId].gs||DEV[o.deviceId].sv).map(s=>({uuid:U(s),characteristics:[]}))}},
    read:async o=>{need(o.deviceId);const c=o.characteristic.slice(4,8);if(o.deviceId==='TR-1'&&c==='2acc')return{value:'83500000'+(F.mode==='sensor'?'00000000':'0c200000')};
      if(o.deviceId==='TR-1'&&c==='2ad8')return{value:hex(le(25).concat(le(800),le(1)))};if(o.deviceId==='HR-1'&&c==='2a19')return{value:'50'};throw new Error('Characteristic not found.')},
    write:async o=>{need(o.deviceId);if(typeof o.value!=='string')throw new Error('hex expected');if(o.characteristic!==U('2ad9'))throw new Error('Characteristic not found.');point(o.value.match(/../g).map(x=>parseInt(x,16)))},
    startNotifications:async o=>{need(o.deviceId);const c=o.characteristic.slice(4,8);
      if(o.deviceId==='C2-1'&&!(o.characteristic.slice(0,4)==='ce06'&&['0031','0032','0033','0036'].indexOf(c)>=0)||o.deviceId==='TM-1'&&c!=='2acd'||o.deviceId==='RW-1'&&c!=='2ad1'||o.deviceId==='TR-1'&&F.mode==='sensor'&&c==='2ad9')throw new Error('Characteristic not found.');F.subs[o.deviceId+'|'+o.service+'|'+o.characteristic]=true},
  };
  F.bluetooth=v=>{F.bt=v;if(v!=='on')Object.keys(F.on).forEach(drop);emit('onEnabledChanged',{value:v==='on'})};
  window.Capacitor={getPlatform:()=>window.__os||'ios',Plugins:{BluetoothLe:B,RideHold:{start:async w=>{F.hold=w},stop:async()=>{F.hold=null}}}};
}
async function install(page,os){await page.addInitScript(o=>{window.__os=o},os||'ios');await page.addInitScript(fake);await page.addInitScript(BLE)}
module.exports={install};
