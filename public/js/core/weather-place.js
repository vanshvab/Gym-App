/* OVERHUMAN — the place of the forecast and the last forecast, on this phone only (ui/weather.js, domain/weather.js).

   Ivan, 28 Dec: «погода клас». The place is rounded to a hundredth of a degree (about 1 km north to south) before it is
   kept (Ivan, 28 Dec: «якщо у людини вмикнена локація, можна показувати точно»): as fine as the forecast itself is. It is not in ST, so neither the sync, the account nor the backup
   file ever holds it, and nothing of it reaches the AI. This file writes storage itself, past save(), for the same reason
   as core/gym-place.js, and follows the phone's owner by the same rule.

     {on, lat, lon, name, fc:{rows, upd, exp, at}, wet:{date:{p, h, b}}}   on:false: switched off, with no place, no forecast
     and no rain log left. wet: the rain of the days gone, for the wear of a chain (wxWetLog). */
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
  return wxpWrite(Object.assign({},wxpRead(),{[POWN]:{on:true,lat:wxCoarse(lat),lon:wxCoarse(lon),name:String(name||''),fc:null,wet:(wxMine()||{}).wet||{}}}));
}
/* No place any more and no answer either: the line invites again. */
function wxForget(){const all=Object.assign({},wxpRead());delete all[POWN];return wxpWrite(all)}
const wxSwitchOff=()=>wxpWrite(Object.assign({},wxpRead(),{[POWN]:{on:false}}));
/* A forecast that arrives after the place was changed or switched off belongs to nobody. */
function wxKeep(lat,lon,fc){
  const m=wxMine(); if(!wxOn()||m.lat!==lat||m.lon!==lon)return false;
  return wxpWrite(Object.assign({},wxpRead(),{[POWN]:Object.assign({},m,{fc:fc,wet:wxWetLog(m.wet,m.fc,fc)})}));
}
/* The rain of the days that have gone, for the wear of a chain, read by domain/gear.js: {date:{p mm, h hours}}. When a new forecast
   comes, the hours of the one before that have passed by now are kept, a day after it was issued at most (further ahead a
   forecast is a guess); an hour is counted once (b: the hours of the day as bits), the newer forecast first. Only here, never sent, gone with the place.
   Ivan, 29 Dec: the chain's wear follows the weather where the person rides. */
const WXP_WET={AHEAD_H:24,DAYS:400};
function wxWetLog(log,old,fc){
  const now=Date.now(), out={};
  Object.keys(log||{}).sort().slice(-WXP_WET.DAYS).forEach(k=>{out[k]=Object.assign({},log[k])});
  const fold=(f,upto)=>(f&&Array.isArray(f.rows)?f.rows:[]).forEach(r=>{
    if(!(r.t<now)||r.t>=upto||!(r.n>0))return;
    const d=new Date(r.t), k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    let bits=0; for(let i=0;i<r.n&&d.getHours()+i<24;i++)bits|=1<<(d.getHours()+i);
    const o=out[k]||{p:0,h:0,b:0}; if(o.b&bits)return;            // an hour already counted
    out[k]={p:Math.round((o.p+(+r.p||0))*10)/10,h:o.h+r.n,b:o.b|bits};
  });
  const upto=f=>(f.upd||f.at||0)+WXP_WET.AHEAD_H*36e5;
  if(fc)fold(fc,upto(fc)); if(old)fold(old,upto(old));
  return out;
}
function wxOwner(prev,next,how){
  if(!(how==='give'||(!prev&&next)))return;
  const all=Object.assign({},wxpRead()); if(!all[prev])return;
  if(!all[next])all[next]=all[prev];
  delete all[prev];
  wxpWrite(all);
}
function wxWipe(){WXP=null;try{localStorage.removeItem(WXP_KEY)}catch(e){}}
