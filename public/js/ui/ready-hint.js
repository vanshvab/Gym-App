/* OVERHUMAN — the load hint from sleep and HRV, as text for the logger
   The logger (🏋) decides where it goes; this turns dayReady() into the lines
   to show — the hint first, then why, every reason with its numbers.
   Text by key: data/strings/ready.js. */
const readyHM=min=>t('ready.hm',{h:Math.floor(min/60),m:String(Math.round(min%60)).padStart(2,'0')});
/* [] on a day that is not a bad one, so nothing is drawn. */
function readyLines(r){
  if(!r||!r.bad)return[];
  const out=[t('ready.hint')];
  if(r.hrv&&r.hrv.low)out.push(t('ready.hrvLow',{v:r.hrv.v,mean:r.hrv.mean,floor:r.hrv.floor}));
  if(r.sleep&&r.sleep.low)out.push(t('ready.sleepLow',{h:readyHM(r.sleep.v),mean:readyHM(r.sleep.mean)}));
  return out;
}
