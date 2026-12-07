/* OVERHUMAN — sounds for three moments (Ivan, 7 Dec): the end of a rest,
   the start of a workout, the "time for the gym" reminder. Built-in ones
   made here (beep, bell, gong, the app's own "We go gym!"), his own file
   kept on the phone only, or none.

   Played into a stand-in for Web Audio with the real interface; its
   decodeAudioData is the browser's real decoder (OfflineAudioContext), so a
   file's length is measured, not assumed. Files are real WAVs written here
   byte by byte (44.1 kHz, 16-bit mono) and the real public/sounds/wego.m4a. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const FAKE_AUDIO=()=>{
  window.__played=[];
  class P{constructor(){this.v=0}setValueAtTime(v){this.v=v}exponentialRampToValueAtTime(){}}
  class O{constructor(){this.frequency=new P()}connect(){}start(){window.__played.push({osc:this.frequency.v})}stop(){}}
  class G{constructor(){this.gain=new P()}connect(){}}
  class B{connect(){}start(){window.__played.push({buf:Math.round(this.buffer.duration*10)/10})}}
  const real=new OfflineAudioContext(1,1,44100);
  window.AudioContext=class{constructor(){this.state='running';this.destination={}}get currentTime(){return 0}
    createOscillator(){return new O()}createGain(){return new G()}createBufferSource(){return new B()}resume(){}
    decodeAudioData(b,ok,no){real.decodeAudioData(b).then(ok,no)}};
  /* A real WAV file of sec seconds of a 440 Hz tone. */
  window.__wav=function(sec,name){const n=Math.round(44100*sec),buf=new ArrayBuffer(44+n*2),v=new DataView(buf);
    const s=(o,str)=>{for(let i=0;i<str.length;i++)v.setUint8(o+i,str.charCodeAt(i))};
    s(0,'RIFF');v.setUint32(4,36+n*2,true);s(8,'WAVE');s(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
    v.setUint32(24,44100,true);v.setUint32(28,88200,true);v.setUint16(32,2,true);v.setUint16(34,16,true);s(36,'data');v.setUint32(40,n*2,true);
    for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.round(8000*Math.sin(2*Math.PI*440*i/44100)),true);
    return new File([buf],name||'clip.wav',{type:'audio/wav'})};
};

(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'light'}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, wait=ms=>pg.waitForTimeout(ms||200);
  await pg.evaluate(FAKE_AUDIO);
  await pg.evaluate(()=>{ST.settings.sounds={};save()});

  await t('the sheet lists the three moments; the reminder is "We go gym!" unless changed',async()=>{
    await pg.evaluate(()=>soundsSheet());await wait();
    const txt=await pg.evaluate(()=>document.querySelector('#scrim .sheetc').innerText);
    ok(/Кінець відпочинку/.test(txt)&&/Старт тренування/.test(txt)&&/час у зал/.test(txt),txt);
    is(await pg.evaluate(()=>[sndChoice('rest'),sndChoice('start'),sndChoice('gym')]),['beep','none','wego']);
    ok(/системний/.test(txt),'the line on what iOS allows is missing');
  });
  await t('picking the bell for the rest keeps it and plays it',async()=>{
    await pg.evaluate(async()=>{window.__played=[];sndEvent('rest');sndPick('rest','bell');await new Promise(r=>setTimeout(r,50))});
    is(await pg.evaluate(()=>ST.settings.sounds.rest),'bell');
    is(await pg.evaluate(()=>window.__played.map(x=>x.osc)),[1318,1318*2.76,1318*5.4],'not the bell');
  });
  await t('"We go gym!" plays the app\'s own file, 2–4 s as asked',async()=>{
    const r=await pg.evaluate(async()=>{window.__played=[];const okk=await sndPlay('gym','wego');return{okk,p:window.__played}});
    ok(r.okk,'did not play');ok(r.p.length===1&&r.p[0].buf>=2&&r.p[0].buf<=4,JSON.stringify(r.p));
  });
  await t('his own file: kept on the phone, chosen, played — and still there after a reload',async()=>{
    await pg.evaluate(async()=>{await sndTake(__wav(6,'we-go-gym.wav'))});await wait(300);
    await pg.evaluate(()=>sndPick('gym','custom'));
    await pg.reload();await wait(900);await pg.evaluate(FAKE_AUDIO);
    const r=await pg.evaluate(async()=>{const own=await sndOwnLoad();window.__played=[];await sndPlay('gym');return{c:sndChoice('gym'),own,p:window.__played}});
    is([r.c,r.own&&r.own.name,r.p],['custom','we-go-gym.wav',[{buf:6}]]);
  });
  await t('a file over 10 s or over 1 MB is refused, the one kept stays',async()=>{
    const r=await pg.evaluate(async()=>{await sndTake(__wav(12,'long.wav'));const a=(await sndOwnLoad()).name;
      await sndTake(new File([new Uint8Array(1100*1024)],'big.mp3',{type:'audio/mpeg'}));return[a,(await sndOwnLoad()).name]});
    is(r,['we-go-gym.wav','we-go-gym.wav']);
  });
  await t('the end of a rest plays the sound chosen for it',async()=>{
    await pg.evaluate(()=>{ST.settings.sounds={rest:'gong'};ST.settings.restSound=true;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
      TAB='train';NAV=[{screen:'log',params:{}}];render();window.__played=[];startRest(2,0)});
    await wait(3200);
    const f=await pg.evaluate(()=>window.__played.map(x=>x.osc));
    ok(f.indexOf(196)>=0,'no gong at the end: '+JSON.stringify(f));
  });
  await t('no sound chosen: nothing plays',async()=>{
    is(await pg.evaluate(async()=>{window.__played=[];await sndPlay('start');return window.__played.length}),0);
  });
  await t('nothing threw',async()=>ok(P.clean(),P.errors.join(' ; ')));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
