/* OVERHUMAN — "When to see a doctor" (ui/screen-doctor.js, domain/doctor.js; Ivan, 28 Dec, by the picture)

   What could go wrong for a person: the button calls a number of another country, or a number nobody checked; the row is
   missing where a joint hurts, or it stands beside ordinary soreness and a day of illness, where these signs say nothing.
   The numbers below are typed from the official pages (docs/science/sources.md S530), not read from the code. */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+(e&&e.message||e))}}
const eq=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', expected '+y)};
const DAY="NAV=[];ST.draft=null;ST.profile.inj=[];const m=ST.mesos.find(x=>x.active);m.weeks=Math.max(m.weeks,mesoWeek(m)+1);beginDay(m,0,mesoWeek(m));";

(async()=>{
  const P=await boot({strictCsp:true,lang:'en',seed:'lifter',clock:'2026-12-28T10:00:00Z',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, ev=(f,x)=>pg.evaluate(f,x), wait=()=>pg.waitForTimeout(450);
  const draw=async js=>{await ev(js=>{if(SHEET)closeSheet();(0,eval)('{'+js+'}');render()},js);await wait()};
  const rows=()=>ev(()=>document.querySelectorAll((SHEET?'#scrim':'#view')+' .doc-row').length);
  const calls=()=>ev(()=>[...document.querySelectorAll('#view .k-bar a')].map(a=>[a.getAttribute('href'),a.textContent.replace(/\u00a0/g,' '),a.getAttribute('aria-label')]));
  /* where the phone is (its real time zone, changed as travelling changes it) and the place in the profile, or none */
  const cdp=await pg.context().newCDPSession(pg);
  const zone=async z=>{await cdp.send('Emulation.setTimezoneOverride',{timezoneId:z});
    const got=await ev(()=>Intl.DateTimeFormat().resolvedOptions().timeZone);must(got===z||z==='Etc/UTC'&&got==='UTC','the time zone is '+got+', not '+z)};
  const at=async(z,home)=>{await zone(z);await draw((home?"ST.profile.loc={country:'"+home+"',city:'',source:'list',confirmed:1,at:1,checkedAt:Date.now()}"
    :"ST.profile.loc={country:'',city:'',source:'none',confirmed:1,at:1,checkedAt:1}")+";NAV=[{screen:'doctor',params:{}}]");return calls()};
  /* the row leads to the screen, and Back returns to the same place, a sheet included */
  const through=async()=>{
    const was=await ev(()=>[NAV.map(x=>x.screen),SHEET?document.querySelector('#scrim h3').textContent:null]);
    await ev(()=>document.querySelector((SHEET?'#scrim':'#view')+' .doc-row').click());await wait();
    eq(await ev(()=>[gyTop().screen,!!SHEET,document.querySelectorAll('#view .dct-c').length]),['doctor',false,3],'opened');
    await ev(()=>document.querySelector(':is(#view,#pinhost) .k-back').click());await wait();
    eq(await ev(()=>[NAV.map(x=>x.screen),SHEET?document.querySelector('#scrim h3').textContent:null]),was,'Back');
  };
  const NO=[['tel:116117','Doctor 116 117','Call: Doctor 116 117'],['tel:113','Ambulance 113','Call: Ambulance 113']];
  const GB=[['tel:111','Doctor 111','Call: Doctor 111'],['tel:999','Ambulance 999','Call: Ambulance 999']];
  try{
    const local=()=>ev(()=>[document.querySelectorAll('#view .k-bar').length,/local emergency number/.test(document.querySelector('.dct-c.now').textContent)]);
    await t('Norway calls 116 117 and 113, the United Kingdom 111 and 999',async()=>{eq(await at('Europe/Oslo'),NO);eq(await at('Europe/London'),GB)});
    await t('only the United Kingdom is told that 111 is not for Northern Ireland',async()=>{
      const ni=()=>ev(()=>/Northern Ireland/.test(document.querySelector('.dct-src').textContent));
      await at('Europe/London');eq(await ni(),true);await at('Europe/Oslo');eq(await ni(),false)});
    const one=n=>[['tel:'+n,'Ambulance '+n,'Call: Ambulance '+n]];
    await t('a person from Norway whose phone is in Spain calls 112, not 113',async()=>{eq(await at('Europe/Madrid','NO'),one(112))});
    await t('Ukraine calls 103, and no line for a doctor is made up',async()=>{eq(await at('Europe/Kiev','NO'),one(103));
      eq(await ev(()=>['Europe/Kyiv','Europe/Uzhgorod','Europe/Zaporozhye'].map(z=>docCall(docCountry(z)))),Array(3).fill({doc:'',sos:'103'}),'its other names')});
    await t('all 27 countries of the EU call 112, and nobody else does',async()=>{
      const EU='Austria AT,Belgium BE,Bulgaria BG,Croatia HR,Cyprus CY,Czechia CZ,Denmark DK,Estonia EE,Finland FI,France FR,Germany DE,Greece GR,Hungary HU,Ireland IE,Italy IT,Latvia LV,Lithuania LT,Luxembourg LU,Malta MT,Netherlands NL,Poland PL,Portugal PT,Romania RO,Slovakia SK,Slovenia SI,Spain ES,Sweden SE'.split(',').map(x=>x.slice(-2)).sort();
      eq(EU.length,27);
      eq(await ev(()=>[...new Set(Object.values(LOC_TZ))].filter(c=>(docCall(c)||{}).sos==='112').sort()),EU);
      eq(await ev(()=>[...new Set(Object.values(LOC_TZ))].filter(c=>docCall(c)&&docCall(c).sos!=='112').sort()),['GB','NO','UA'],'the others with a number');
      for(const z of ['Europe/Berlin','Europe/Stockholm'])eq(await at(z),one(112),z)});
    await t('a person from Norway whose phone is in the United Kingdom calls 111 and 999',async()=>{eq(await at('Europe/London','NO'),GB)});
    await t('a time zone of no country: the place in the profile, and without one no button',async()=>{
      eq(await at('Etc/UTC','NO'),NO);eq(await at('Etc/UTC'),[]);eq(await local(),[0,true]);
      eq(await ev(()=>['','constructor'].map(z=>docCall(docCountry(z)))),[null,null])});
    await t('a country whose numbers are not known has no button and is told to call the local number',async()=>{
      for(const z of ['America/New_York','Europe/Istanbul','Europe/Zurich','Europe/Belgrade']){eq(await at(z),[],z);eq(await local(),[0,true],z)}
    });
    await t('a country with an ambulance and no line for a doctor has one button, as wide as the page',async()=>{
      eq(await at('Europe/Kiev'),one(103));
      const r=await ev(()=>{const a=document.querySelector('#view .k-bar a').getBoundingClientRect(),c=document.querySelector('.dct-c').getBoundingClientRect();return[Math.abs(a.left-c.left)<2,Math.abs(a.right-c.right)<2,/Call a doctor/.test(document.querySelectorAll('.dct-c')[1].textContent)]});
      await zone('Europe/Oslo');eq(r,[true,true,true]);
    });
    await t('chest, breath and dizziness stand under Now (ground-rules 2.4)',async()=>{
      await at('Europe/Oslo');eq(await ev(()=>/chest.*breathe.*light-headed/.test(document.querySelector('.dct-c.now').textContent)),true)});

    await t('My body always has the row, with nothing marked and with a mark',async()=>{
      for(const inj of ['[]',"[{area:'knee',since:'2026-12-20',off:[]}]"]){await draw('ST.profile.inj='+inj+";TAB='me';NAV=[{screen:'myBody',params:{}}]");eq(await rows(),1,inj)}
      await through();
    });
    await t('a place being marked has the row, before and after the answer',async()=>{
      await draw("ST.profile.inj=[];NAV=[{screen:'myBody',params:{}},{screen:'bodyPlace',params:{area:'knee'}}]");eq(await rows(),1);
      await ev(()=>bpChoose('tweak'));await wait();eq(await rows(),1);await through();
    });
    await t('"It hurts" in a workout has the row, and the workout is still there after Back',async()=>{
      await draw(DAY+"NAV=[{screen:'log',params:{}},{screen:'hurt',params:{ei:0}}]");eq(await rows(),1);
      const d=await ev(()=>JSON.stringify(ST.draft));await through();eq(await ev(()=>JSON.stringify(ST.draft)),d,'the workout');
    });
    await t('the logger itself has no row',async()=>{await draw("NAV=[{screen:'log',params:{}}]");eq(await rows(),0)});
    await t('Joints after Save: the row comes with "It hurt" only, and Back returns to the answers',async()=>{
      await draw(DAY+"ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=8;s.rir=2;s.done=true})});NAV=[{screen:'finish',params:{}}]");
      await ev(()=>jpSheet(false));await wait();eq(await rows(),0,'not answered');
      const tap=async v=>{await ev(v=>document.querySelector('.jp-ex button[data-v="'+v+'"]').click(),v);await wait()};
      await tap(1);eq(await rows(),0,'a bit');await tap(2);eq(await rows(),1,'it hurt');
      await through();eq(await ev(()=>Object.values(ST.draft.jp)),[2],'the answer');
      await tap(0);eq(await rows(),0,'no');
    });
    await t('What changes next week: the row stands under the line about a doctor of a movement that hurt',async()=>{
      await ev(()=>{const m=ST.mesos.find(x=>x.active),o=l=>({exId:ST.draft.entries[0].exId,lvl:l,n:2,to:'s_leg_press',why:[],pick:null});
        window.__o=o;closeSheet();NAV=[];render();FBRES={mesoId:m.id,rows:[],routine:false,offers:[o(2)]};fbkResSheet()});await wait();
      eq(await ev(()=>{const r=document.querySelector('.fbk-offer .doc-row').closest('.k-list');return[document.querySelectorAll('.fbk-offer .doc-row').length,/see a doctor/.test(r.previousElementSibling.textContent)]}),[1,true]);
      await through();
      await ev(()=>{FBRES.offers=[__o(1)];fbkResSheet()});await wait();eq(await rows(),0,'a bit');
    });
    await t('Where does it hurt: the row comes once a place is marked',async()=>{
      await ev(()=>{closeSheet();ST.draft=null;ST.profile.inj=[];NAV=[];TAB='train';render();painSheet()});await wait();eq(await rows(),0);
      await ev(()=>painAdd('knee'));await wait();eq(await rows(),1);await through();
    });
    await t('ordinary soreness and a day of illness have no row',async()=>{
      await ev(()=>{closeSheet();ST.profile.inj=[];soreSheet(true)});await wait();
      eq(await ev(()=>!!document.getElementById('sorelist')),true,'the soreness sheet is open');eq(await rows(),0,'soreness');
      await ev(()=>{closeSheet();ST.profile.events=[{kind:'ill',date:today(),end:null}];TAB='train';NAV=[];render()});await wait();
      must(await ev(()=>!!illNow()),'the day of illness is not on');
      eq(await ev(()=>document.body.textContent.includes(tr(window.t('ill.doctor')))),true,'the line of an illness is on screen');eq(await rows(),0,'illness');
      await draw("NAV=[{screen:'finish',params:{}}]");eq(await rows(),0,'finish');
    });
    await t('it never opens by itself: the row is the only way in the whole app',async()=>{
      const fs=require('fs'),path=require('path'),out=[];
      (function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);
        if(e.isDirectory()){if(e.name!=='vendor')walk(p)}
        else if(/\.js$/.test(e.name))fs.readFileSync(p,'utf8').split('\n').forEach(l=>{if(/go\(\\?['"]doctor|screen:\s*['"]doctor/.test(l))out.push(e.name+' '+/onclick:/.test(l))})}
      })(path.join(__dirname,'..','public','js'));
      eq(out,['screen-doctor.js true'])});
    await t('both calls are at least 44 px high and inside the screen, on a small phone too',async()=>{
      for(const w of [320,375,390]){await pg.setViewportSize({width:w,height:667});await at('Europe/Oslo');
        const b=await ev(()=>[...document.querySelectorAll('#view .k-bar a')].map(a=>{const r=a.getBoundingClientRect();return[r.height>=44,r.left>=0&&r.right<=innerWidth,a.scrollWidth<=a.clientWidth,r.bottom<=innerHeight]}));
        eq(b,[[true,true,true,true],[true,true,true,true]],w+' px');}
    });
    await t('no error on the page',async()=>{eq((P.errors||[]).map(String),[])});
  }catch(e){fail++;console.log('FAIL '+(e&&e.stack||e))}
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close?.();process.exit(fail?1:0);
})();
