/* OVERHUMAN — the profile others see, sent to the server when it has changed (domain/profile-vis.js, worker/profile.js).

   Asked for at every start, with every workout sent and on the screens of friends (pvPush). What went last is kept
   beside the session as one short number, so an unchanged profile sends nothing. Until the person has answered the
   screen there is nothing to send. */
let PVBUSY=false;
function pvSig(b){const s=JSON.stringify(b);let h=5381;for(let i=0;i<s.length;i++)h=((h*33)^s.charCodeAt(i))>>>0;return s.length+'.'+h}
async function pvPush(){
  if(PVBUSY||!signedIn())return;
  const b=pvBody(); if(!b)return;
  const u=CL().user||{}, sig=(u.handle||'')+':'+pvSig(b); if(CL().pvSent===sig)return;
  PVBUSY=true;let left=null;
  try{const r=await api('profile/me',{method:'POST',body:b});left=(r&&r.out)||[];CL().pvSent=sig;save()}catch(e){/* no connection: with the next one */}
  PVBUSY=false;
  if(left&&left.length)return left;
  if(CL().pvSent===sig&&pvSig(pvBody())!==pvSig(b))return pvPush();       // changed while it was on its way
  return left;
}
