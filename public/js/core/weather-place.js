/* OVERHUMAN — the place of the forecast and the last forecast, on this phone only (ui/weather.js, domain/weather.js).

   Ivan, 28 Dec: «погода клас». The place is rounded to a hundredth of a degree (about 1 km north to south) before it is
   kept (Ivan, 28 Dec: «якщо у людини вмикнена локація, можна показувати точно»): as fine as the forecast itself is. It is not in ST, so neither the sync, the account nor the backup
   file ever holds it, and nothing of it reaches the AI. This file writes storage itself, past save(), for the same reason
   as core/gym-place.js, and follows the phone's owner by the same rule.

     {on, lat, lon, name, fc:{rows, upd, exp, at}}   on:false: switched off, with no place and no forecast left */
const WXP_KEY='overhuman.weather.v1';
let WXP=null;                                        // what storage holds, read once: the card asks on every draw
const wxCoarse=v=>{const x=Math.round(v*100)/100;return x===0?0:x};
function wxpRead(){
  if(WXP)return WXP;
  try{const o=JSON.parse(localStorage.getItem(WXP_KEY)||'{}');WXP=o&&typeof o==='object'&&!Array.isArray(o)?o:{}}catch(e){WXP={}}
  return WXP;
}
function wxpWrite(all){
  WXP=all;
  try{if(Object.keys(all).length)localStorage.setItem(WXP_KEY,JSON.stringify(all));else localStorage.removeItem(WXP_KEY);return true}catch(e){return false}
}
const wxMine=()=>wxpRead()[POWN]||null;
const wxOn=()=>{const m=wxMine();return!!(m&&m.on&&typeof m.lat==='number'&&typeof m.lon==='number')};
const wxOff=()=>{const m=wxMine();return!!(m&&m.on===false)};
/* The phone's own location, not a chosen town. */
const wxHere=()=>wxOn()&&!wxMine().name;
/* name: the town as the person reads it, '' for "my location". A new place has no forecast yet. */
function wxSetPlace(lat,lon,name){
  if(!(Math.abs(lat)<=90)||!(Math.abs(lon)<=180))return false;
  return wxpWrite(Object.assign({},wxpRead(),{[POWN]:{on:true,lat:wxCoarse(lat),lon:wxCoarse(lon),name:String(name||''),fc:null}}));
}
/* No place any more and no answer either: the line invites again. */
function wxForget(){const all=Object.assign({},wxpRead());delete all[POWN];return wxpWrite(all)}
const wxSwitchOff=()=>wxpWrite(Object.assign({},wxpRead(),{[POWN]:{on:false}}));
/* A forecast that arrives after the place was changed or switched off belongs to nobody. */
function wxKeep(lat,lon,fc){
  const m=wxMine(); if(!wxOn()||m.lat!==lat||m.lon!==lon)return false;
  return wxpWrite(Object.assign({},wxpRead(),{[POWN]:Object.assign({},m,{fc:fc})}));
}
function wxOwner(prev,next,how){
  if(!(how==='give'||(!prev&&next)))return;
  const all=Object.assign({},wxpRead()); if(!all[prev])return;
  if(!all[next])all[next]=all[prev];
  delete all[prev];
  wxpWrite(all);
}
function wxWipe(){WXP=null;try{localStorage.removeItem(WXP_KEY)}catch(e){}}
