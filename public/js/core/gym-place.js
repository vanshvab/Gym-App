/* OVERHUMAN — where my gyms are, on this phone only (domain/gym-spot.js, ui/screen-gyms.js).

   Ivan, 22 Dec: «Що могла прив'язувати локацію до залів». A place is {lat, lon} to about 10 m, one per gym, kept only
   when the person links a gym to it. It must not travel: ST is what the sync sends, what the account keeps and what the
   backup file holds, so the places are NOT in ST. That is why this file writes storage itself, past save() — like the
   private store beside it (core/private.js) and for the same reason. Nothing here is sent anywhere.

   One owner's places are never another's (Ivan, 20 Dec: «Дані акаунта ніколи не переходять в інший акаунт»): they are kept
   under the owner's id, '' for a phone nobody is signed in on, and follow the owner the way the private store does. */
const GYMSPOT_KEY='overhuman.gymplaces.v1';
function gymSpotRead(){
  try{const o=JSON.parse(localStorage.getItem(GYMSPOT_KEY)||'{}');return o&&typeof o==='object'&&!Array.isArray(o)?o:{}}catch(e){return{}}
}
function gymSpotWrite(all){
  try{
    if(Object.keys(all).some(k=>Object.keys(all[k]||{}).length))localStorage.setItem(GYMSPOT_KEY,JSON.stringify(all));
    else localStorage.removeItem(GYMSPOT_KEY);
    return true;
  }catch(e){return false}
}
const gymSpots=()=>{const m=gymSpotRead()[POWN]||{}, o={};Object.keys(m).forEach(k=>{if(k[0]!=='@'&&k[0]!=='$')o[k]=m[k]});return o};
/* The place in the person's own words (an address, a district), beside the spot and under the same promise: '@<gym>'. */
const gymAddr=id=>{const v=(gymSpotRead()[POWN]||{})['@'+id];return typeof v==='string'?v:''};
function gymAddrSet(id,text){
  const all=gymSpotRead(), mine=Object.assign({},all[POWN]||{});
  if(text)mine['@'+id]=text;else delete mine['@'+id];
  all[POWN]=mine;
  return gymSpotWrite(all);
}
/* The rest of what the person says about a gym that is not about training, under the same promise: '$<gym>'.
   Vanshvab, 28 Dec: «що я плачу щомісяця, де вони знаходяться, загальні витрати»; kept on the phone only by their choice
   of the same day (the policy and the store forms name no money). Every field is optional:
     hours   the opening hours as the person or the map wrote them ('Mo-Fr 06:00-23:00', 'Пн–Пт 6–23')
     osm     where the map entry came from ('node/123'), so the map's credit can be shown beside it
     price   what one month costs, a number; cur its currency (ISO 4217)
     until   the day the membership is paid until, 'YYYY-MM-DD'
     remind  true: say so in the app in the week before `until` */
const GYMINFO_KEYS=['hours','osm','price','cur','until','remind'];
function gymInfo(id){
  const v=(gymSpotRead()[POWN]||{})['$'+id], o={};
  if(v&&typeof v==='object'&&!Array.isArray(v))GYMINFO_KEYS.forEach(k=>{if(v[k]!=null&&v[k]!=='')o[k]=v[k]});
  return o;
}
/* patch: the fields to change; '', null or false clears one (nothing here travels, so a missing field is an answer). An empty record leaves nothing behind. */
function gymInfoSet(id,patch){
  const all=gymSpotRead(), mine=Object.assign({},all[POWN]||{}), v=Object.assign({},gymInfo(id));
  Object.keys(patch||{}).forEach(k=>{if(GYMINFO_KEYS.indexOf(k)<0)return;const x=patch[k];if(x==null||x===''||x===false)delete v[k];else v[k]=x});
  if(Object.keys(v).length)mine['$'+id]=v;else delete mine['$'+id];
  all[POWN]=mine;
  return gymSpotWrite(all);
}
/* spot null: the gym is no longer tied to a place. Returns whether it was kept. */
function gymSpotSet(id,spot){
  const all=gymSpotRead(), mine=Object.assign({},all[POWN]||{});
  if(spot)mine[id]={lat:spot.lat,lon:spot.lon};else delete mine[id];
  all[POWN]=mine;
  return gymSpotWrite(all);
}
/* The phone's owner changed (privOwner): the rule of the private store, word for word. */
function gymSpotOwner(prev,next,how){
  if(!(how==='give'||(!prev&&next)))return;
  const all=gymSpotRead(); if(!all[prev])return;
  all[next]=Object.assign({},all[prev],all[next]||{});
  delete all[prev];
  gymSpotWrite(all);
}
/* "Clear everything": every owner's, like the private store. */
function gymSpotWipe(){try{localStorage.removeItem(GYMSPOT_KEY)}catch(e){}}
