/* OVERHUMAN — technique drills and the pool kit in a swim plan (Ivan, 29 Dec: «Роби все одночасно», of the gap list: «вправи
   на техніку плавання» with the kickboard, pull buoy, fins and paddles).

   How a coached pool session runs, and so how a plan's swim is laid out now (S595):
     warm-up → drill set → kick or pull set (one easy swim a week each) → the main swim → cool-down.
   Drills come right after the warm-up, while the swimmer is fresh; a long swim stays one continuous swim, because going the
   distance is what it is for. A drill piece is 50 m, the first half the drill and the second half swum normally, so that
   what the drill teaches goes straight into the stroke. In the swim from nothing every session starts with two to four
   lengths of one drill, a little more each few weeks, in the order coaches teach it: breathing out, balance on the side,
   rotation, timing, the catch.

   The kit is not written into the plan. A step says what it is (`dr`: a drill, 'kick' or 'pull'); what is used for it is
   read from the person's own kit when it is shown or sent (swdGear), so ticking "I have fins" changes every swim ahead at
   once, and two phones never write different plans.
     kick   with a kickboard when there is one; without it the same metres are kicked on the side
     pull   with a pull buoy; without one there is no pull set: those metres are an easy swim
     fins   only in the drills they help (kick on the side, 6-1-6, one arm), never in a main set
     paddles  only in the pull set, with the buoy, never in a first plan or after pain was marked (S595)

   Pure: no DOM. */
const SWD_KIT=['board','buoy','fins','paddles'];
/* The drills. fins: fins help it; first: a swimmer of the first plan does it (a front scull and the fist are for later),
   as S595 says. */
const SWD={
  bbb:{fins:0,first:1}, side:{fins:1,first:1}, s616:{fins:1,first:1}, catchup:{fins:0,first:1}, onearm:{fins:1,first:1},
  finger:{fins:0,first:1}, fist:{fins:0,first:0}, scull:{fins:0,first:0}, sight:{fins:0,first:0}, kick:{set:1}, pull:{set:1}};
/* The order a race plan takes them in, one a session. */
const SWD_TURN=['side','s616','catchup','finger','onearm','fist','scull'];
/* The swim from nothing, week by week: the two drills of the week, and how many lengths of 25 m. @source S595 */
const SWD_FIRST={DR:[['bbb','side'],['bbb','side'],['side','s616'],['side','s616'],['s616','catchup'],['catchup','onearm'],['catchup','onearm'],['onearm','finger'],['finger','catchup'],['finger','catchup']],
  N:[2,2,2,2,4,4,4,4,4,4],M:25,REST:20,WARM:5,WARM_M:100};
/* The sizes of each part of a session, in metres. A share of the session, in whole pieces, between the least and the most.
   SLOW: a drill or a kick takes about this many times as long as the easy swim of the same metres. SIGHT: the weeks before
   the start in which every second hard swim drills sighting. @source S595 */
const SWD_SET={DRILL:{share:.12,m:50,n:[2,8],rest:15},HARD:{share:.07,n:[2,4]},KICK:{share:.08,m:50,n:[2,6],rest:20},
  PULL:{share:.12,m:100,n:[1,4],rest:20},WARM:.2,COOL:[.1,100,200],MAIN:200,SLOW:1.4,SIGHT:6};

/* ---------- the kit ---------- */
/* What the person brings to the pool: the whole list is one answer (SYNC_PICKS ['profile','swim','eq']). */
const swdKit=()=>{const l=ST&&ST.profile&&ST.profile.swim&&ST.profile.swim.eq;return Array.isArray(l)?SWD_KIT.filter(k=>l.indexOf(k)>=0):[]};
const swdHas=k=>swdKit().indexOf(k)>=0;
/* The tick, on or off. The section is attached here, where it is written. */
function swdKitSet(k,on){
  if(SWD_KIT.indexOf(k)<0)return false;
  if(!ST.profile||typeof ST.profile!=='object')ST.profile={};
  if(!ST.profile.swim||typeof ST.profile.swim!=='object')ST.profile.swim={};
  const l=swdKit().filter(x=>x!==k); if(on)l.push(k);
  ST.profile.swim.eq=SWD_KIT.filter(x=>l.indexOf(x)>=0); return true;
}
/* May the pull set take paddles? Not in a plan of a new swimmer, not after pain: p is the plan (ST.prep), or null. */
const swdPaddlesOk=p=>!!p&&p.level!=='new'&&!p.pain;
/* What a step is done with, from the kit: [] when nothing, null when the step is not a drill at all. */
function swdGear(s,p){
  const d=s&&s.dr&&SWD[s.dr]; if(!d)return null;
  if(s.dr==='kick')return swdHas('board')?['board']:[];
  if(s.dr==='pull')return swdHas('buoy')?['buoy'].concat(swdHas('paddles')&&swdPaddlesOk(p)?['paddles']:[]):[];
  return d.fins&&swdHas('fins')?['fins']:[];
}
/* What the step is to the person: the drill, 'side' for a kick with no board, null for a pull with no buoy (an easy swim). */
function swdShown(s){
  if(!s||!s.dr||!SWD[s.dr])return null;
  if(s.dr==='kick')return swdHas('board')?'kick':'kickSide';
  if(s.dr==='pull')return swdHas('buoy')?'pull':null;
  return s.dr;
}
/* Does a workout hold a drill, a kick or a pull? */
const swdIn=steps=>{let n=0;stwEach(steps,1,s=>{if(s.dr&&SWD[s.dr])n++});return n>0};

/* ---------- the parts of a session, as a plan's slot writes them (domain/prep.js prepSteps) ---------- */
const swd50=x=>Math.round(x/50)*50;
/* n pieces of m metres, each with its rest at the wall. half: the first half drill, the second swum. */
const swdPieces=(dr,n,m,rest,half)=>[n,[['work',m,null,null,'m',Object.assign({dr:dr},half?{half:1}:{})],['rest',rest]]];
/* Is it one easy swim, as stpSlot writes it: none, or one step? */
const swdOne=s=>!s.st?true:s.st.length===1&&!Array.isArray(s.st[0][1]);
/* An easy swim with its parts: warm-up, drills, the kick or the pull, the swim, the cool-down. It keeps its metres; the
   minutes grow by what the slower drills take. extra: 'kick', 'pull' or null. Too short for it: as it was. */
function swdEasy(s,dr,extra){
  if(s.k!=='easy'||!swdOne(s))return s;
  const S=SWD_SET, M=Math.round(s.km*1000), one=s.st&&s.st[0], v=M/(s.min*60); if(!(M>0&&v>0))return s;
  const time=!!one&&one[4]!=='m', a=one?[one[2],one[3]]:[null,null];
  const warm=Math.max(100,swd50(M*S.WARM)), cool=clamp(swd50(M*S.COOL[0]),S.COOL[1],S.COOL[2]), D=S.DRILL, dn=clamp(Math.round(M*D.share/D.m),D.n[0],D.n[1]);
  const E=extra==='kick'?S.KICK:extra==='pull'?S.PULL:null; let en=E?clamp(Math.round(M*E.share/E.m),E.n[0],E.n[1]):0;
  let main=M-warm-cool-dn*D.m-en*(E?E.m:0);
  if(main<S.MAIN&&en){main+=en*E.m;en=0}
  if(main<S.MAIN)return s;
  const leg=(k,m)=>time?[k,Math.round(m/v),a[0],a[1]]:[k,m,a[0],a[1],'m'];
  s.st=[leg('warm',warm),swdPieces(dr,dn,D.m,D.rest,1)].concat(en?[swdPieces(extra,en,E.m,E.rest,0)]:[],[leg('work',main),leg('cool',cool)]);
  /* a kick is slow; a pull with the buoy is swum at about the easy pace, its rest counted all the same */
  const slow=dn*D.m+(extra==='kick'?en*E.m:0);
  s.min=Math.round(s.min+(slow/v*(S.SLOW-1)+dn*D.rest+en*(E?E.rest:0))/60);
  return s;
}
/* A hard swim (stpSwimSlot): a short drill set out of its warm-up, so that the main set stays the point. */
function swdHard(s,dr){
  const st=s.st, w=st&&st[0]; if(!w||Array.isArray(w[1])||w[0]!=='warm'||w[4]!=='m')return s;
  const H=SWD_SET.HARD, D=SWD_SET.DRILL, n=clamp(Math.round(s.km*1000*H.share/D.m),H.n[0],H.n[1]), m=n*D.m; if(w[1]-m<100)return s;
  const v=s.km*1000/(s.min*60);
  s.st=[[w[0],w[1]-m].concat(w.slice(2)),swdPieces(dr,n,D.m,D.rest,1)].concat(st.slice(1));
  s.min=Math.round(s.min+(m/v*(SWD_SET.SLOW-1)+n*D.rest)/60);
  return s;
}
/* The weeks of a race plan, drills put in: every easy and hard swim gets one drill, one easy swim a week a kick set and
   another a pull set (a single easy swim takes them in turn, week by week); sighting in the hard swims of the last weeks.
   o: {level}. The weeks are changed in place and given back. */
function swdWeeks(weeks,o){
  const turn=(o&&o.level)==='new'?SWD_TURN.filter(k=>SWD[k].first):SWD_TURN, last=weeks.length;
  weeks.forEach(function(w,wi){
    let e=0,h=0;
    (w.slots||[]).forEach(function(s,i){
      if(s.sp!=='swim')return;
      const dr=turn[(w.w*3+i)%turn.length];
      if(s.k==='easy'){swdEasy(s,dr,e<2?['kick','pull'][(w.w+e)%2]:null);e++}
      else if(s.k==='tempo'||s.k==='int'){swdHard(s,last-wi<=SWD_SET.SIGHT&&h%2===0?'sight':dr);h++}
    });
  });
  return weeks;
}
/* A session of the swim from nothing: its lengths of drill first, and from the week the pieces reach 100 m an easy
   warm-up. week: 1…10, i: the session of the week. */
function swdFirst(x,week,i){
  const F=SWD_FIRST, k=clamp(week,1,F.N.length)-1, dr=F.DR[k][i%2], n=F.N[k], warm=week>=F.WARM?[['warm',F.WARM_M,null,null,'m']]:[];
  return{st:warm.concat([swdPieces(dr,n,F.M,F.REST,0)],x.st),km:stpR(x.km+(n*F.M+(warm.length?F.WARM_M:0))/1000),top:x.top,drill:n*F.M};
}
