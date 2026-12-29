/* OVERHUMAN — the turns on the way: the next one over the map, its arrow, a sound and a voice (Ivan, 29 Dec: «Немає якихось
   ні звуків, ні стрілочок, ні голосу»; picture 2 approved: the map heading-up and close, the turn on a dark card with
   its arrow in the sport's colour, the street, the metres).

   For the screen that follows a route (ui/screen-routes.js, trailGo) and for the ride's own pages (ui/play-tiles.js,
   the recording thread):
     rideTurnFor(row, st)      the next turn of a route followed, {dir, m, street} or null; st from routeWay()
     rideBanner(turn)          the card for it ('' for none)
     rideSayTurn(id, turn)     says it once at RN_SAY_FAR and once at RN_SAY_NEAR metres, with a short sound
     rideRouteFor / routeForRide / rideTurn / rideMap   what the ride's pages read (below)

   The position is never written: it is in memory while the screen is open, as everywhere (data/gps.js). The voice is the
   phone's own (speechSynthesis): nothing is sent. A web page cannot speak with the screen locked, so the screen is kept on. */
const RN_SAY_FAR=200, RN_SAY_NEAR=30;
const RN_DIRS=['left','right','slight-left','slight-right','sharp-left','sharp-right','straight','arrive'];
const RN_WORD={left:'rnav.d.left',right:'rnav.d.right','slight-left':'rnav.d.slight-left','slight-right':'rnav.d.slight-right',
  'sharp-left':'rnav.d.sharp-left','sharp-right':'rnav.d.sharp-right',straight:'rnav.d.straight',arrive:'rnav.d.arrive'};
const RN_ONTO={left:'rnav.on.left',right:'rnav.on.right','slight-left':'rnav.on.slight-left','slight-right':'rnav.on.slight-right',
  'sharp-left':'rnav.on.sharp-left','sharp-right':'rnav.on.sharp-right',straight:'rnav.on.straight'};
function rideTurnFor(row,st){
  const steps=row&&row.st; if(!steps||!steps.length||!st||st.km==null||!st.all)return null;
  const total=steps[steps.length-1].at, done=st.km/st.all*total;
  return routeTurnAt({steps:steps},done);
}
/* The arrow, drawn in the sport's colour; a turn back is the same arrow bent further. */
function rideArrow(dir,size){
  const rot={left:-90,right:90,'slight-left':-45,'slight-right':45,'sharp-left':-135,'sharp-right':135,straight:0}[dir];
  if(dir==='arrive')return'<svg class="rn-ar" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V4h11l-2 4 2 4H6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  return'<svg class="rn-ar" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21v-8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'+
    '<g transform="rotate('+(rot||0)+' 12 13)"><path d="M12 13V4M7 8.5 12 3.5l5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g></svg>';
}
const rideMetres=m=>m>=1000?t('trails.km',{n:fmtNum(Math.round(m/100)/10)}):t('trails.m',{n:fmtNum(m<100?Math.round(m/10)*10:Math.round(m/50)*50)});
const rideDir=turn=>RN_DIRS.indexOf(turn.dir)>=0?turn.dir:'straight';
const rideTurnWord=turn=>t(RN_WORD[rideDir(turn)]);
/* The whole instruction, as said: "Turn right onto Markveien". */
const rideTurnSay=turn=>turn.street&&turn.dir!=='arrive'?t(RN_ONTO[rideDir(turn)],{s:turn.street}):rideTurnWord(turn);
function rideBanner(turn){
  if(!turn)return'';
  return'<div class="rn-ban" role="status" aria-live="polite">'+rideArrow(turn.dir,40)+'<span class="rn-w"><b>'+esc(rideMetres(turn.m))+'</b>'+
    '<span translate="no">'+esc(rideTurnSay(turn))+'</span></span></div>';
}
/* Said once when the turn is RN_SAY_FAR away and once at RN_SAY_NEAR; switched off in the ride's settings ('ride.voice'). */
const rideVoiceOn=()=>viewOf('ride.voice','1')!=='0';
function rideSayTurn(id,turn){
  if(!turn)return;
  const S=rideSayTurn.s||(rideSayTurn.s={}), key=id+'|'+turn.dir+'|'+turn.street+'|';
  const near=turn.m<=RN_SAY_NEAR, far=!near&&turn.m<=RN_SAY_FAR;
  if(!near&&!far)return;
  if(S[key+(near?'n':'f')])return; S[key+(near?'n':'f')]=1; if(near)S[key+'f']=1;
  haptic(near?'warn':'tap');
  if(!rideVoiceOn())return;
  const what=rideTurnSay(turn), line=near||turn.dir==='arrive'?what:t('rnav.in',{m:rideMetres(turn.m),what:what.charAt(0).toLowerCase()+what.slice(1)});
  /* the app's one voice (ui/voice-say.js): a turn cuts off the coach, and the one at 30 m replaces the one at 200 m */
  if(typeof voiceSay==='function'){voiceSay(line,{prio:1,kind:'turn'});return}
  if(typeof speechSynthesis==='undefined')return;
  const u=new SpeechSynthesisUtterance(line); u.lang=LANGUAGE()==='uk'?'uk-UA':'en-GB'; try{speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}
}
/* Which way the person is going, from the last two places far enough apart; null while standing. */
function rideHeading(prev,p){
  if(!prev||!p||locKm(prev.lat,prev.lon,p.lat,p.lon)<.004)return null;
  return routeBearing([prev.lat,prev.lon],[p.lat,p.lon]);
}

/* ---------- for the ride's own pages (ui/play-tiles.js: a page of the map, or the map with tiles) ----------
   The route chosen for the next ride is held in memory, not in the state: it is a place, and places are not kept. */
let RIDE_ROUTE=null;      // {id, row, pts:[{lat,lon,alt}], st, turn, at, dir}
function rideRouteSet(row,pts){RIDE_ROUTE=row&&pts&&pts.length>1?{id:row.id,row:row,pts:pts,st:null,turn:null,at:null,dir:null}:null}
/* {pts:[[lat, lon, ele]], km, up} of the route ridden, or null */
function routeForRide(){
  const R=RIDE_ROUTE; if(!R)return null;
  return{pts:R.pts.map(p=>[p.lat,p.lon,p.alt==null?null:p.alt]),km:R.row.km,up:R.row.up==null?null:R.row.up};
}
/* A new place on the ride (the live fix of data/gps.js): where on the route, the next turn, said when due. {dir, m, street} or null. */
function rideTurn(p){
  const R=RIDE_ROUTE; if(!R||!p||p.lat==null)return null;
  const dir=rideHeading(R.at,p); if(dir!=null)R.dir=dir;
  if(!R.at||dir!=null)R.at={lat:p.lat,lon:p.lon,acc:p.acc};
  R.st=routeWay(R.pts,R.at,R.st);
  R.turn=R.st&&!R.st.lost&&!R.st.weak?rideTurnFor(R.row,R.st):null; rideSayTurn(R.id,R.turn);
  return R.turn;
}
/* The map, any height: compact beside tiles, or a page of its own. Drawn into the one map after the page is drawn (rideMapDraw). */
function rideMap(o){
  const R=RIDE_ROUTE; if(!R)return'';
  mapWant({key:'ride/'+R.id,sport:'bike',routes:[{id:'ride',pts:R.pts}],on:'ride',ends:true,me:true,went:R.st?R.st.went:[],box:mapBoxOf(R.pts)});
  return mapSlot({cls:'rn-map'+(o&&o.compact?' compact':''),label:t('rnav.map')});
}
function rideMapDraw(){const R=RIDE_ROUTE;if(R&&R.at)mapNav(Object.assign({dir:R.dir},R.at),R.dir,16.5)}
