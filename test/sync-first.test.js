/* OVERHUMAN — a first sign-in only fills what is empty, for every answer the sync knows

   28 Dec 2026: the account was in a cut, the phone had been put in a bulk before signing in, and after the sign-in both
   phones were in a bulk. Ivan's rule of 24 Dec: «Якщо вже дані заповнені, і людина входить іншим методом, вони не мають
   змінюватись, лише доповнюватись».

   Every path of SYNC_DECISIONS, SYNC_FIELDS and SYNC_PICKS is walked from the app's own tables, so a new row is covered
   the day it is added. What is expected is the rule: what the account answered stands, however late the phone's own is;
   what it never answered is the phone's; what is changed after signing in goes by time. The sign-in screens themselves:
   test/signin-fills-only.test.js; the marks on the body: test/sync-marks.test.js.

     node test/sync-first.test.js                                                                                     */
let pass=0,fail=0;const T=[];
const t=(n,f)=>T.push([n,f]);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function is(a,b,m){if(!same(a,b))throw new Error((m||'')+': got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
const clone=x=>JSON.parse(JSON.stringify(x));

(async()=>{
  const {world,round,signIn}=await require('./sync-phones.js')({out:'syncNow,save,CL,blank,dropRec,syncBaseReset,SYNC_DECISIONS,SYNC_FIELDS,SYNC_PICKS'});
  const L=world().dev();

  /* Every answer there is: {name, path, kind}. A '*' is one key of a map. */
  const ALL=[], add=(kind,p)=>{if(!ALL.some(x=>same(x.path,p)))ALL.push({kind,path:p,name:p.join('.')})};
  L.SYNC_DECISIONS.forEach(p=>{if(p[1]!=='marks')add('decision',p.map(k=>k==='*'?'k1':k))});
  L.SYNC_PICKS.forEach(p=>add('pick',p.slice()));
  const B=L.blank();
  L.SYNC_FIELDS.forEach(p=>{p=[].concat(p);let o=B;p.forEach(k=>{o=(o||{})[k]});
    add('field',p.concat('k1'));
    /* the real fields of the section, from the state an app starts with */
    for(const k in o||{})if(o[k]===null||typeof o[k]!=='object')add('field',p.concat(k));
  });
  const get=(st,p)=>p.reduce((o,k)=>o==null?undefined:o[k],st);
  const set=(st,p,v)=>{let o=st;p.slice(0,-1).forEach(k=>{if(o[k]==null||typeof o[k]!=='object')o[k]={};o=o[k]});o[p[p.length-1]]=v};
  const KIND={a:'cut',b:'maintain',c:'bulk'};       // the goal follows the phase (syncApply)
  /* The cycle's two answers have a shape of their own, which arriving puts right (core/private.js). */
  const CYC={'cycle.has':w=>({has:w!=='b',asked:{a:'2026-12-01',b:'2026-12-02',c:'2026-12-03'}[w]}),'cycle.ask':w=>({on:w!=='b'})};
  /* A default somebody lives with is their answer (Ivan, 24 Dec); the goal goes with the phase. */
  const lives=x=>x.kind==='field'&&!!get(B,x.path)&&x.name!=='profile.goal';
  const val=(x,w,at)=>CYC[x.name]?Object.assign(CYC[x.name](w),{at:at}):x.kind==='decision'?{kind:KIND[w],v:w,at:at}:x.kind==='pick'?[w]:x.name==='profile.goal'?KIND[w]:typeof get(B,x.path)==='number'?w.charCodeAt(0):w;
  const told=(X,w,list)=>{const o={};(list||ALL).forEach(x=>{o[x.name]=val(x,w,X.W.now);set(X.ST,x.path,clone(o[x.name]))});X.save();return o};
  const wrong=(X,want)=>Object.keys(want).filter(n=>!same(get(X.ST,n.split('.')),want[n]))
    .map(n=>n+' is '+JSON.stringify(get(X.ST,n.split('.'))));
  const lived=X=>{X.ST.sessions=[{id:'s1',date:'2026-12-10',name:'Day',entries:[]}];X.save()};
  /* The account, and a phone told `b` a day later and only then signed in. */
  async function first(fill){
    const W=world(), A=W.dev();lived(A);const want=fill(A);await round(W,A);
    const N=W.dev({out:1});W.tick(1);const own=told(N,'b');signIn(N,W);await round(W,N);
    return{W,A,N,want,own};
  }

  t('the tables are all walked',()=>{is([ALL.length>80,ALL.filter(x=>x.kind==='decision').length>=L.SYNC_DECISIONS.length-1,ALL.filter(x=>x.kind==='pick').length===L.SYNC_PICKS.length],[true,true,true],''+ALL.length)});
  t('what the account answered stands at a first sign-in, however late the phone\'s own is',async()=>{
    const P=await first(A=>told(A,'a'));
    is(wrong(P.N,P.want),[],'on the phone');await round(P.W,P.A,P.N,P.A);
    is([wrong(P.A,P.want),wrong(P.N,P.want)],[[],[]],'in the account');
    const C=P.W.dev();await round(P.W,C);is(wrong(C,P.want),[],'on a third phone');
  });
  t('an answer the account keeps from before answers had a time stands too, whole',async()=>{
    const P=await first(A=>{const o=told(A,'a');A.ST.stamps={};A.CL().dec={};ALL.forEach(x=>{if(x.kind==='decision'){delete o[x.name].at;delete get(A.ST,x.path).at}});A.syncBaseReset();A.save();return o});
    is(wrong(P.N,P.want),[],'on the phone');await round(P.W,P.A,P.N,P.A);
    is([wrong(P.A,P.want),wrong(P.N,P.want)],[[],[]],'in the account');
  });
  t('what the account cleared on purpose stays cleared',async()=>{
    const P=await first(A=>{told(A,'a');A.W.tick();const o={};ALL.forEach(x=>{if(x.kind==='decision')return;
      const d=get(B,x.path);o[x.name]=x.kind==='pick'?[]:typeof d==='number'?0:typeof d==='boolean'?false:d===null?null:'';set(A.ST,x.path,clone(o[x.name]))});A.save();
      delete o['profile.goal'];return o});                  // follows the phase
    is(wrong(P.N,P.want),[],'on the phone');await round(P.W,P.A,P.N,P.A);is(wrong(P.A,P.want),[],'in the account');
  });
  t('what the account never answered is the phone\'s, all of it',async()=>{
    const P=await first(()=>({}));
    ALL.filter(lives).forEach(x=>{P.own[x.name]=get(B,x.path)});
    is(wrong(P.N,P.own),[],'on the phone');await round(P.W,P.A);is(wrong(P.A,P.own),[],'in the account');
  });
  t('one answer is all the phone was told: the account that never gave it takes it',async()=>{
    const bad=[];
    for(const x of ALL.filter(x=>!lives(x))){
      const W=world(), A=W.dev();lived(A);await round(W,A);
      const N=W.dev({out:1});W.tick(1);const own=told(N,'b',[x]);signIn(N,W);await round(W,N,A);
      bad.push(...wrong(N,own).map(s=>'phone: '+s),...wrong(A,own).map(s=>'account: '+s));
    }
    is(bad,[],'lost');
  });
  t('what is changed after signing in goes by time, on either phone',async()=>{
    const P=await first(A=>told(A,'a'));
    await round(P.W,P.A);P.W.tick();const c=told(P.N,'c');await round(P.W,P.N,P.A);
    is([wrong(P.N,c),wrong(P.A,c)],[[],[]],'changed on the phone that signed in');
    P.W.tick(1);const a=told(P.A,'a');await round(P.W,P.A,P.N);
    is([wrong(P.N,a),wrong(P.A,a)],[[],[]],'changed on the other');
    P.W.tick(1);told(P.N,'b');P.W.tick();const l=told(P.A,'c');await round(P.W,P.N,P.A,P.N);
    is([wrong(P.N,l),wrong(P.A,l)],[[],[]],'changed on both, the later stands');
  });
  t('a change not yet sent from another phone beats the sign-in, whenever the new phone was told its own',async()=>{
    const W=world(), A=W.dev();lived(A);told(A,'a');A.ST.stamps={};A.save();await round(W,A);      // answered before answers had a time
    const N=W.dev({out:1});
    W.tick(1);const c=told(A,'c');                          // offline on the account's own phone
    W.tick(1);told(N,'b');signIn(N,W);await round(W,N,A,N);
    is([wrong(A,c),wrong(N,c)],[[],[]],'the account\'s own phone');
  });
  t('the cut in the account stays a cut, and nothing recorded on the phone is lost',async()=>{
    const W=world(), A=W.dev();
    A.ST.sessions=[{id:'a1',date:'2026-12-01',name:'Push',entries:[]}];
    A.ST.food.phase={kind:'cut',preset:'rec',pct:0.625,start:'2026-12-01',weeks:8,at:W.now};A.ST.profile.goal='cut';
    A.ST.food.log=[{id:'f1',date:'2026-12-01',name:'Skyr',g:200}];A.ST.profile.bw=[{date:'2026-12-01',kg:84}];A.save();await round(W,A);
    const N=W.dev({out:1});W.tick(1);
    N.ST.sessions=[{id:'n1',date:'2026-12-15',name:'Pull',entries:[]}];
    N.ST.food.phase={kind:'bulk',preset:'slow',pct:0.25,start:'2026-12-15',weeks:12,at:W.now};N.ST.profile.goal='bulk';
    N.ST.food.log=[{id:'f2',date:'2026-12-15',name:'Oats',g:80}];N.ST.profile.bw=[{date:'2026-12-15',kg:83.5}];
    N.ST.water.ent=[{id:'w1',date:'2026-12-15',ml:250}];N.save();
    signIn(N,W);await round(W,N,A,N);
    for(const X of [N,A]){
      is([X.ST.food.phase.kind,X.ST.food.phase.preset,X.ST.food.phase.weeks,X.ST.profile.goal],['cut','rec',8,'cut']);
      is([X.ST.sessions.map(s=>s.id).sort(),X.ST.food.log.map(f=>f.id).sort(),X.ST.profile.bw.map(b=>b.kg).sort(),X.ST.water.ent.map(w=>w.id)],[['a1','n1'],['f1','f2'],[83.5,84],['w1']]);
    }
  });
  t('a phone that went back to an older copy of itself puts the later phase back with its goal, on the phone and in the account',async()=>{
    const W=world(), A=W.dev(), phase=(k,p)=>{A.ST.food.phase={kind:k,preset:p,start:'2026-12-01',weeks:8,at:W.now};A.ST.profile.goal=k;A.save()};
    lived(A);phase('cut','rec');await round(W,A);
    const old=clone({f:A.ST.food,p:A.ST.profile});
    W.tick(1);phase('bulk','slow');await round(W,A);
    A.ST.food=old.f;A.ST.profile=old.p;A.save();await round(W,A);
    is([A.ST.food.phase.kind,A.ST.food.phase.preset,A.ST.profile.goal],['bulk','slow','bulk'],'here');
    const n=A.count.push;await round(W,A);is(A.count.push,n,'nothing more to send');
    const C=W.dev();await round(W,C);is([C.ST.food.phase.kind,C.ST.profile.goal],['bulk','bulk'],'in the account');
  });

  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+(/got /.test(e.message)?e.message:e.stack));fail++}}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
