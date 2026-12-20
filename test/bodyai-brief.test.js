/* OVERHUMAN — the photo body-fat brief, version 3 (worker/body-ai.js), and the
   two promises around it Ivan asked for on 15 Dec 2026:
     «якщо дуже великий живіт… заміри теж треба враховувати на оцей відсоток»
       — a large waist on the tape pushes the one body-fat number up, through
         the tape path of bfCombine (domain/bodyfat.js), whatever the photo says;
     «фото людина може видалити… але інформація, яка взята з цих фотографій…
       повинна зберегтись в історії»
       — deleting the photos never deletes the numbers read from them
         (profile.bfAi); only "Delete estimate" does, with a tombstone.

   Expected values are worked by hand from the published equations, never read
   off the code:
     US Navy, men (Hodgdon & Beckett 1984):
       D = 1.0324 − 0.19077·log10(abdomen − neck) + 0.15456·log10(height), %fat = 495/D − 450
     relative fat mass (Woolcott & Bergman 2018): 64 − 20·height/waist (+12 women)
     inverse-variance weighting: Σ(v/se²) / Σ(1/se²)

   The second half drives the running app (test/probe.js); if Playwright is
   missing it says so and that half is skipped as a failure would not be: the
   summary line names it.

     node test/bodyai-brief.test.js                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function near(a,b,tol,m){if(!(typeof a==='number'&&Math.abs(a-b)<=tol))throw new Error((m||'')+' got '+a+' want '+b+' ±'+tol)}

const src=fs.readFileSync(path.join(__dirname,'..','public','js','domain','bodyfat.js'),'utf8');
const ctx={Math,Number,isFinite};vm.createContext(ctx);
vm.runInContext(src+';globalThis.B={navyBf,bfCombine};',ctx);
const B=ctx.B;

(async function(){
  const M=await import('../worker/body-ai.js');

  /* ---------- the tape path: a big belly counts ---------- */
  /* 180 cm, neck 40, abdomen 110:
       log10(110−40)=log10(70)=1.845098 → ×0.19077 = 0.351990
       log10(180)=2.255273             → ×0.15456 = 0.348575
       D = 1.0324 − 0.351990 + 0.348575 = 1.028985;  495/1.028985 − 450 = 31.06 → 31.1 %
     The same man at abdomen 85:
       log10(45)=1.653213 → ×0.19077 = 0.315383
       D = 1.0324 − 0.315383 + 0.348575 = 1.065592;  495/1.065592 − 450 = 14.53 → 14.5 % */
  const man=(abd,photos)=>B.bfCombine({sex:'m',height:180,ms:[{date:'2026-12-10',neck:40,abdomen:abd}],photos:photos||[],entered:[],wt:()=>null,asOf:'2026-12-15'});
  t('a big belly on the tape (180 cm, neck 40, abdomen 110) shows 31.1 % body fat, not a lean number',function(){
    near(B.navyBf('m',180,110,40),31.1,0.05,'Navy by hand');
    const c=man(110); is(c.bf,31.1); is(c.parts.map(p=>p.kind),['tape']);
  });
  /* With a photo reading of 18–22 % (medium, se 4) from the same check-in and the tape (se 3.5):
       w_tape = 1/3.5² = 0.0816327, w_photo = 1/4² = 0.0625
       abdomen 110: (31.1·0.0816327 + 20·0.0625) / 0.1441327 = (2.538776 + 1.25)/0.1441327 = 26.29 → 26.3
       abdomen  85: (14.5·0.0816327 + 20·0.0625) / 0.1441327 = (1.183674 + 1.25)/0.1441327 = 16.88 → 16.9 */
  const photo=[{date:'2026-12-12',lo:18,hi:22,conf:'medium'}];
  t('the same photo with a big belly on the tape shows 26.3 %; with a flat one 16.9 %: the waist moves the card',function(){
    const big=man(110,photo), flat=man(85,photo);
    is(big.bf,26.3,'abdomen 110'); is(flat.bf,16.9,'abdomen 85');
    is(big.parts.map(p=>p.kind).sort(),['photo','tape']);
    ok(big.apart,'31.1 against 20 is more than 5 apart and must be said, not hidden in the average');
  });

  /* ---------- the anchors the model is shown ---------- */
  /* RFM, 180/110: 64 − 20·1.636364 = 31.27 → 31.3; WHtR 110/180 = 0.611 → 0.61.
     RFM, 180/85: 64 − 20·2.117647 = 21.65 → 21.6;  WHtR 85/180 = 0.472 → 0.47.
     A woman 165 cm, waist 80: RFM 64 + 12 − 20·2.0625 = 34.75 → 34.8 (no Navy: no hips sent). */
  t('the model is shown the tape as anchors worked out by code: 0.61, 31.3 % and 31.1 % for the big belly',function(){
    is(M.bodyAiAnchors('m',180,{neck:40,abdomen:110}),{whtr:0.61,rfm:31.3,navy:31.1});
    is(M.bodyAiAnchors('m',180,{neck:40,abdomen:85}),{whtr:0.47,rfm:21.6,navy:14.5});
    is(M.bodyAiAnchors('f',165,{waist:80,neck:32}),{whtr:0.48,rfm:34.8});
    is(M.bodyAiAnchors('m',180,{}),{},'no tape, no anchors'); is(M.bodyAiAnchors('m',null,{waist:90}),{},'no height, no anchors');
  });
  t('the worker\'s Navy anchor is the app\'s Navy number for every tape a man measures',function(){
    let n=0;
    for(let h=150;h<=210;h+=7)for(let neck=30;neck<=50;neck+=3)for(let a=60;a<=150;a+=4){
      const app=B.navyBf('m',h,a,neck), w=M.bodyAiAnchors('m',h,{neck,abdomen:a}).navy;
      is(w==null?null:w,app,h+'/'+neck+'/'+a); n++;
    }
    ok(n>500,n+' bodies');
  });
  const D={sex:'m',age:31,height:180,ctx:{kg:96,neck:40,abdomen:110},now:{front:'x',side:'y'},prev:null,poses:['front','side']};
  t('the request names the anchors, says they are not the answer, and asks for the belly in profile',function(){
    const x=M.bodyAiPrompt(D);
    ok(/waist-to-height ratio 0\.61/.test(x)&&/relative fat mass 31\.3 %/.test(x)&&/US Navy tape estimate 31\.1 %/.test(x),x);
    ok(/never copy/.test(x),'the anchors are not marked as not-the-answer');
    ok(/belly_profile/.test(x)&&/serratus/.test(x)&&/hips/.test(x),'the zone codes miss the side view, serratus or hips');
    ok(!/anchors/.test(M.bodyAiPrompt(Object.assign({},D,{ctx:{kg:96}}))),'anchors without a tape');
  });

  /* ---------- the brief: where, per sex and pose, how wide, when low ---------- */
  const S=M.BODYAI_SYSTEM;
  t('the brief says where to look for a man: abs, obliques, the lower-back pad, serratus, veins as a weak sign, chest, silhouette',function(){
    for(const x of [/are the abs separated/,/iliac "V"/,/lower back \(back view\).{0,80}fat pad/,/serratus/i,/Never decide on veins alone/,/pectorals/,/waist wider than the hips/])ok(x.test(S),'missing '+x);
  });
  t('the brief says where to look for a woman: lower abdomen, hips and thighs, the backs of the arms, the bra line; breasts are not fat',function(){
    for(const x of [/lower abdomen below the navel/,/hips and outer thighs/,/backs of the arms/,/bra line/,/do not read it as body fat/,/after menopause/])ok(x.test(S),'missing '+x);
  });
  t('the side view decides the belly: a projecting belly pushes the estimate up even with lean limbs',function(){
    ok(/SIDE VIEW/.test(S)&&/projects past the line of the chest/.test(S)&&/weigh the abdomen over the limbs/.test(S),'side view rule');
    ok(/HOW TO WEIGH THE POSES/.test(S)&&/side view is missing.{0,80}widen the range upward/.test(S),'pose weighting');
  });
  t('the tape is a check, not the answer: re-read the belly, keep the visual reading, lower confidence, widen toward the tape',function(){
    ok(/THE TAPE/.test(S)&&/never copied or computed from them/.test(S)&&/look again/.test(S)&&/widen the range on the side of the tape/.test(S),'tape rule');
    ok(/2\.5 points low/.test(S),'the Navy bias for men is not said');
  });
  t('how wide and when low are said in numbers',function(){
    ok(/at least 4 points wide/.test(S)&&/4-5 points/.test(S)&&/6-8/.test(S)&&/10-12/.test(S),'widths');
    for(const x of [/one angle only/,/no side view/,/flexed or pumped/,/more than 5 points from the tape/,/very lean or very high/])ok(x.test(S),'low when '+x);
  });
  t('kept from version 2: codes only, the four refusals, never about looks; version 3 in the worker and the app',function(){
    ok(/no sentences/.test(S)&&/with no other text/.test(S),'codes only');
    for(const r of ['no_body','several_people','not_photo','minor'])ok(S.indexOf('"'+r+'"')>=0,r);
    ok(/Never comment on looks or attractiveness/.test(S),'looks');
    is(M.BODYAI.promptV,3);
    is(+/PF_PROMPT=(\d+)/.exec(fs.readFileSync(path.join(__dirname,'..','public','js','domain','photofat.js'),'utf8'))[1],3);
    is(M.bodyAiBody({consent:true,sex:'m',born:new Date().getUTCFullYear()-17,now:{}},new Date().getUTCFullYear()).error,'bodyai.minor','the 18+ gate');
  });

  /* ---------- deleting photos keeps the numbers ---------- */
  for(const lang of ['en','uk']){
    const p=await boot({lang,seed:'none',clock:'2026-12-15T10:00:00',
      state:"ST.profile.sex='m';ST.profile.born=1994;ST.profile.height=180;ST.profile.ms=[{date:'2026-12-10',neck:40,abdomen:110}];ST.settings.bfAiOn=true;"});
    if(!p){console.log('FAIL playwright is not installed: the app half did not run');fail++;break}
    await p.page.evaluate(`(async function(){for(const pose of ['front','side','back']){
      const c=document.createElement('canvas');c.width=300;c.height=400;const g=c.getContext('2d');g.fillStyle='#806040';g.fillRect(0,0,300,400);
      await bpStore('2026-12-12',pose,await new Promise(r=>c.toBlob(r,'image/jpeg',.85)))}
      ST.profile.bfAi=[pfRecord({lo:18,hi:22,pt:20,confidence:'medium',notes:[]},{id:'bfa1',date:'2026-12-12',src:'2026-12-12',poses:['front','side','back'],key:'k1',at:Date.now()})];
      save()})()`);
    const before=await p.value("({n:ST.profile.bfAi.length,bp:(ST.profile.bp||[]).length,bf:bodyFatNow('2026-12-15').bf})");
    await p.page.evaluate("['front','side','back'].forEach(x=>bpDel('2026-12-12',x))");
    await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);
    const after=await p.value("({n:ST.profile.bfAi.length,lo:ST.profile.bfAi[0]&&ST.profile.bfAi[0].lo,hi:ST.profile.bfAi[0]&&ST.profile.bfAi[0].hi,bp:(ST.profile.bp||[]).length,"+
      "gone:Object.keys(ST.gone||{}).filter(k=>k.indexOf('bfai:')===0).length,bf:bodyFatNow('2026-12-15').bf,kinds:bodyFatNow('2026-12-15').parts.map(x=>x.kind).sort()})");
    await p.screen("NAV=[{screen:'body'}]",'.bfailink');
    const row=await p.textOf('.bfailink');
    await p.screen("NAV=[{screen:'body'},{screen:'bfAi'}]",'.k-screen');
    const hist=await p.textOf('.k-screen');
    t(lang+': deleting all three photos of a check-in leaves its 18–22 % estimate, after a reload, on Body and in the history',function(){
      is(before,{n:1,bp:1,bf:26.3}); is([after.n,after.lo,after.hi,after.bp,after.gone],[1,18,22,0,0]);
      ok(/18–22 %/.test(row),'Body row: '+row); ok(/18–22 %/.test(hist),'history: '+hist);
    });
    t(lang+': and the card still counts it with the tape: 26.3 %',function(){is([after.bf,after.kinds],[26.3,['photo','tape']])});
    await p.page.evaluate("bfaiDelAsk('bfa1');var f=window.__ok;closeSheet();f()");
    const del=await p.value("({n:ST.profile.bfAi.length,gone:Object.keys(ST.gone||{}).filter(k=>k.indexOf('bfai:')===0).length,bf:bodyFatNow('2026-12-15').bf})");
    t(lang+': only "Delete estimate" removes the numbers, with a tombstone; the card falls back to the tape, 31.1 %',function(){is(del,{n:0,gone:1,bf:31.1})});
    t(lang+': no page errors',function(){is(p.errors,[])});
    await p.close();
  }

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
