/* OVERHUMAN — what hurts, a limb out of action and an illness, marked on two phones

   Check of 28 Dec 2026: a painful knee marked on one phone and a painful lower back on another before they synced, and
   one of the two was gone (24 of 24). "Moved house" on the second phone wiped out an illness (4 of 8) or undid "I'm
   better" (4 of 12). These marks decide which movements are offered, so losing one is a health matter.

   Phones with storage and a clock of their own, the app's own functions making the marks, the real worker over an
   in-memory D1 with the real schema. An older version still open on another phone is this same file without its marks
   (`old`): everything else in it is the version before.

     node test/sync-marks.test.js                                                                                     */
const phones=require('./sync-phones.js'), read=phones.read;

const NEW=read('public/js/data/sync.js');
/* The version before: the marks' functions do nothing, and no table names them. */
const OLD=(function(){
  let s=NEW;
  const cut=(a,b)=>{if(s.split(a).length!==2)throw new Error('the older version cannot be made: '+a);s=s.replace(a,b)};
  cut("['profile','marks','*'],",'');cut('||!!Object.keys(p.marks||{}).length','');
  cut('function syncMarksShow(p){','function syncMarksShow(p){return;');
  cut('function syncMarksHeard(s){','function syncMarksHeard(s){return s;');
  cut('function syncSettleMarks(out,local,server){','function syncSettleMarks(out,local,server){return out;');
  cut('function syncNoteMarks(t){','function syncNoteMarks(t){return;');
  return s;
})();
const AFTER=read('public/js/domain/nutrition.js').match(/^const dayGap=.*$/m)[0]+'\n'+['public/js/domain/avoid.js','public/js/domain/ill.js'].map(read).join('\n;\n');
const OUT='syncNow,save,CL,blank,injMark,injUnmark,exHurts,injuries,limbsOut,backNote,load,'+
  'illStart,illNow,illEnd,addEvent,dropEvent,lifeEvents,syncBaseReset,syncLeave,syncMarksPrint';


let pass=0,fail=0;const T=[];
const t=(n,f)=>T.push([n,f]);
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+': got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
const areas=X=>X.injuries().filter(x=>x.how!=='move').map(x=>x.area).sort();
const moves=(X,a)=>[].concat(...X.injuries().filter(x=>x.area===a).map(x=>x.off||[])).sort();
const limbs=X=>X.limbsOut().map(x=>x.limb+' '+x.side).sort();
const kinds=X=>X.lifeEvents().map(e=>e.kind).sort();
/* Out of action, as the screen writes it (ui/screen-body-place.js limbAdd, limbDrop). */
const limbOn=(X,limb,side)=>{X.limbsOut().push({limb,side,since:day(X)});X.save()};
const limbOff=(X,limb)=>{const l=X.limbsOut(),x=l.find(y=>y.limb===limb);X.backNote(x);l.splice(l.indexOf(x),1);X.save()};
const day=X=>new Date(X.W.now).toISOString().slice(0,10);
const mark=(X,a)=>{X.injMark(a);X.save()}, unmark=(X,a)=>{X.injUnmark(a);X.save()};
const better=X=>X.illEnd(X.illNow(),'plan');

(async()=>{
  const {world,pair,round,signIn}=await phones({sync:NEW,old:OLD,after:AFTER,out:OUT});
  /* Whoever marks last, whoever syncs first. */
  async function every(fn){for(const last of ['A','B'])for(const first of ['A','B'])await fn(last,first)}
  const both=async(P,last,first,doA,doB)=>{
    const seq=last==='B'?[doA,doB]:[doB,doA];
    seq[0]();P.W.tick();seq[1]();
    await round(P.W,...(first==='A'?[P.A,P.B,P.A,P.B]:[P.B,P.A,P.B,P.A]));
  };

  t('a knee marked on one phone and a lower back on the other are both still there',()=>every(async(last,first)=>{
    const P=await pair(), say=last+' marked last, '+first+' synced first';
    await both(P,last,first,()=>mark(P.A,'knee'),()=>mark(P.B,'back'));
    is([areas(P.A),areas(P.B)],[['back','knee'],['back','knee']],say);
  }));
  t('two limbs out of action, one marked on each phone, are both still out',()=>every(async(last,first)=>{
    const P=await pair();
    await both(P,last,first,()=>limbOn(P.A,'arm','left'),()=>limbOn(P.B,'leg','right'));
    is([limbs(P.A),limbs(P.B)],[['arm left','leg right'],['arm left','leg right']],last+first);
  }));
  t('"it hurts" on two movements of one place, one on each phone, holds both back',()=>every(async(last,first)=>{
    const P=await pair();
    await both(P,last,first,()=>P.A.exHurts('squat','knee'),()=>P.B.exHurts('legpress','knee'));
    for(const X of [P.A,P.B]){is(moves(X,'knee'),['legpress','squat'],last+first);is([X.injuries().length,X.injuries()[0].how],[1,'move'],'one record of the place')}
  }));
  t('the whole knee marked on one phone is not narrowed by one movement marked on the other',()=>every(async(last,first)=>{
    const P=await pair();
    await both(P,last,first,()=>mark(P.A,'knee'),()=>P.B.exHurts('squat','knee'));
    for(const X of [P.A,P.B])is([areas(X),moves(X,'knee')],[['knee'],['squat']],last+first);
  }));
  t('"moved house" or a trip noted on the other phone does not wipe out an illness',async()=>{
    for(const k of ['move','trip','other','work'])await every(async(last,first)=>{
      const P=await pair();
      await both(P,last,first,()=>P.A.illStart(),()=>P.B.addEvent(k));
      for(const X of [P.A,P.B]){is(!!X.illNow(),true,k+' '+last+first+': still ill');is(kinds(X),['ill',k].sort(),last+first)}
    });
  });
  t('"I\'m better" is not undone by something noted on the other phone',()=>every(async(last,first)=>{
    const P=await pair();
    P.A.illStart();await round(P.W,P.A,P.B);is(!!P.B.illNow(),true,'both know of the illness');P.W.tick(3);
    await both(P,last,first,()=>better(P.A),()=>P.B.addEvent('move'));
    for(const X of [P.A,P.B]){is(!!X.illNow(),false,last+first+': better');is(X.lifeEvents().find(e=>e.kind==='ill').end,'2026-12-17','the day it ended')}
  }));
  t('one illness marked on two phones is one illness, and "I\'m better" ends it',()=>every(async(last,first)=>{
    const P=await pair();
    P.A.illStart();P.W.tick(1);P.B.illStart();
    await round(P.W,...(first==='A'?[P.A,P.B,P.A]:[P.B,P.A,P.B]));
    for(const X of [P.A,P.B])is(X.lifeEvents().map(e=>[e.date,e.end]),[['2026-12-14',null]],'from the earlier day');
    P.W.tick(2);better(last==='A'?P.A:P.B);await round(P.W,P.A,P.B,P.A);
    is([!!P.A.illNow(),!!P.B.illNow()],[false,false],'better on both');
  }));
  t('"I\'m better" said after both phones marked the illness ends the other one too',async()=>{
    const P=await pair();
    P.A.illStart();P.W.tick(1);P.B.illStart();P.W.tick(2);better(P.A);
    await round(P.W,P.A,P.B,P.A);
    is([!!P.A.illNow(),!!P.B.illNow()],[false,false],'neither says ill');
    P.W.tick(3);P.B.illStart();await round(P.W,P.B,P.A);
    is([!!P.A.illNow(),!!P.B.illNow()],[true,true],'ill again later is a new illness');
  });
  t('a mark taken off stays off when the other phone marks something else, and is on again once marked again',()=>every(async(last,first)=>{
    const P=await pair();
    mark(P.A,'knee');limbOn(P.A,'arm','left');await round(P.W,P.A,P.B);is(areas(P.B),['knee']);P.W.tick(2);
    await both(P,last,first,()=>{unmark(P.A,'knee');limbOff(P.A,'arm')},()=>mark(P.B,'back'));
    is([areas(P.A),areas(P.B),limbs(P.A),limbs(P.B)],[['back'],['back'],[],[]],last+first);
    await round(P.W,P.B,P.A);is(areas(P.A),['back'],'and later');
    mark(P.B,'knee');await round(P.W,P.B,P.A);
    is(areas(P.A),['back','knee'],'marked again');
  }));
  t('the same place answered on both phones: the later answer stands',()=>every(async(last,first)=>{
    const P=await pair();
    mark(P.A,'knee');await round(P.W,P.A,P.B);P.W.tick(1);
    await both(P,last,first,()=>{P.A.injuries()[0].how='tear';P.A.save()},()=>unmark(P.B,'knee'));
    const want=last==='A'?['tear']:[];
    is([P.A.injuries().map(x=>x.how),P.B.injuries().map(x=>x.how)],[want,want],last+first);
  }));
  t('a mark from a phone whose clock is an hour fast can be taken off on the other',async()=>{
    const P=await pair({fast:36e5});
    mark(P.A,'knee');await round(P.W,P.A,P.B);
    unmark(P.B,'knee');mark(P.A,'back');
    await round(P.W,P.B,P.A,P.B);
    is([areas(P.A),areas(P.B)],[['back'],['back']],'the knee');
  });
  t('marks made before the update are kept, and their list still answers as one',async()=>{
    const P=await pair({old:1},{old:1});
    mark(P.A,'knee');P.A.exHurts('squat','hip');P.A.illStart();limbOn(P.A,'leg','left');await round(P.W,P.A,P.B);
    /* both phones take the new version: the same storage, another file */
    const A=P.W.dev({mem:P.A.mem}), B=P.W.dev({mem:P.B.mem}), was=JSON.stringify([A.injuries(),A.limbsOut(),A.lifeEvents()]);
    await round(P.W,A,B);
    is(JSON.stringify([A.injuries(),A.limbsOut(),A.lifeEvents()]),was,'nothing moved');is(A.ST.profile.marks,undefined,'nothing decided, nothing written');
    mark(A,'back');P.W.tick();mark(B,'elbow');await round(P.W,A,B,A);
    for(const X of [A,B]){is(areas(X),['back','elbow','knee']);is(moves(X,'hip'),['squat']);is([!!X.illNow(),limbs(X)],[true,['leg left']])}
    P.W.tick(1);unmark(A,'knee');P.W.tick();mark(B,'wrist');await round(P.W,A,B,A);
    is([areas(A),areas(B)],[['back','elbow','wrist'],['back','elbow','wrist']],'an old mark is taken off for good');
  });
  t('an older version open on the other phone loses no mark and brings none back',()=>every(async(last,first)=>{
    const P=await pair({},{old:1});
    mark(P.A,'knee');mark(P.A,'hip');P.A.illStart();await round(P.W,P.A,P.B);is(areas(P.B),['hip','knee'],'it reads the same list');P.W.tick(3);
    await both(P,last,first,()=>{mark(P.A,'back');unmark(P.A,'hip');better(P.A)},()=>{P.B.injMark('elbow');P.B.addEvent('move');P.B.save()});
    await round(P.W,P.A,P.B);
    for(const X of [P.A,P.B]){
      is(areas(X).filter(a=>a!=='elbow'),['back','knee'],last+first);is(!!X.illNow(),false,'better');
      if(last==='B')is(areas(X).indexOf('elbow')>=0,true,'its own mark');
    }
  }));
  t('what is done on an older version is heard: a mark off, on again later, changed, better, a trip removed',async()=>{
    const P=await pair({},{old:1});
    mark(P.A,'knee');mark(P.A,'hip');limbOn(P.A,'arm','left');P.A.illStart();P.A.addEvent('trip');await round(P.W,P.A,P.B);P.W.tick(2);
    unmark(P.B,'knee');P.B.dropEvent(P.B.lifeEvents().findIndex(e=>e.kind==='trip'));limbOff(P.B,'arm');better(P.B);P.B.injuries()[0].how='tear';P.B.save();
    await round(P.W,P.B,P.A);
    is([areas(P.A),limbs(P.A),!!P.A.illNow(),P.A.injuries()[0].how],[['hip'],[],false,'tear'],'heard here');
    is(kinds(P.A),['ill'],'the trip is gone');
    P.W.tick(1);mark(P.B,'knee');await round(P.W,P.B,P.A,P.B);
    is([areas(P.A),areas(P.B)],[['hip','knee'],['hip','knee']],'on again a day later');
  });
  t('a stale copy written over the account does not take a mark away, and the account gets it back',async()=>{
    const P=await pair();
    const stale=JSON.parse(JSON.stringify(P.B.ST.profile));
    mark(P.A,'knee');await round(P.W,P.A,P.B);
    /* the other phone goes back to what it was, lists and map alike, and sends that */
    P.B.ST.profile=stale;P.B.ST.sessions.unshift({id:'s2',date:'2026-12-14',name:'Day',entries:[]});
    const C=P.W.dev({mem:{overhuman_none:''}});signIn(C,P.W);C.ST=Object.assign(C.blank(),JSON.parse(JSON.stringify(P.B.ST)),{cloud:C.CL()});C.CL().rev=P.B.CL().rev;C.syncBaseline();C.save();
    await round(P.W,C,P.A);is(areas(P.A),['knee'],'still marked here');
    const N=P.W.dev();await round(P.W,N);is(areas(N),['knee'],'and a new phone is given it');
  });
  t('a phone that was marked before signing in adds its mark; what the account holds stays',async()=>{
    const P=await pair();
    mark(P.A,'knee');P.A.injuries()[0].how='tear';P.A.save();mark(P.A,'hip');P.W.tick(1);unmark(P.A,'hip');await round(P.W,P.A);
    const N=P.W.dev({out:1});P.W.tick(1);mark(N,'back');mark(N,'knee');mark(N,'hip');signIn(N,P.W);
    await round(P.W,N,P.A);
    for(const X of [N,P.A]){is(areas(X),['back','knee']);is(X.injuries().find(x=>x.area==='knee').how,'tear','the account\'s answer')}
  });
  t('a phone that went back to an older copy of itself does not send the knee away',async()=>{
    const P=await pair();
    mark(P.A,'hip');await round(P.W,P.A);
    const old=JSON.parse(JSON.stringify(P.A.ST.profile));
    mark(P.A,'knee');await round(P.W,P.A);
    P.A.ST.profile=old;P.A.syncBaseReset();P.A.addEvent('trip');await round(P.W,P.A);
    is(areas(P.A),['hip','knee'],'here');
    const N=P.W.dev();await round(P.W,N);is(areas(N),['hip','knee'],'in the account');
  });
  t('the only thing on the phone is a mark: it is in the account before signing out',async()=>{
    const W=world(), A=W.dev();
    mark(A,'knee');W.tick();is(await A.syncLeave(),'','safe to leave');
    const N=W.dev();await round(W,N);is(areas(N),['knee']);
  });
  t('phones that agree have nothing more to send each other',async()=>{
    const P=await pair();
    mark(P.A,'knee');P.A.illStart();mark(P.B,'back');P.B.illStart();limbOn(P.B,'leg','left');
    await round(P.W,P.A,P.B,P.A,P.B);
    is(P.A.syncMarksPrint(P.A.ST),P.B.syncMarksPrint(P.B.ST),'the same marks');
    const n=[P.A.count.push,P.B.count.push];await round(P.W,P.A,P.B,P.A,P.B);
    is([P.A.count.push,P.B.count.push],n,'sent again');
  });

  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+(e&&e.stack&&!/got /.test(e.message)?e.stack:e.message));fail++}}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
