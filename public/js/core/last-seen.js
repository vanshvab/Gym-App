/* OVERHUMAN — the server's last answers for the account signed in here, kept on this phone for the first frame.

   Ivan, 24 Dec, a video of More after a cold start: «Все поламано стрибає, миготить». The Admin row and the friends
   were drawn only once the server had answered, each in its own moment, and everything under them moved.
   So the last answer is drawn at once and then quietly checked against the server, which still decides everything.

     seenGet(k)      the kept answer, or null: none, or it is another account's
     seenSet(k,v)    keep it (null forgets it)
     seenWipe()      forget all of it: sign-out, another account, "Clear everything"

   k: 'owner' (whether the Admin row is drawn, never a right: worker/admin.js checks every request), 'friends',
   'feed', 'pulse', 'voice' (whether the server has speech on), 'voiceten' (the owner's marks, ui/screen-voice.js). Not in ST: these are the server's facts, not the person's decisions, so they are not synced and not in
   the backup file. That is why this file writes storage itself, past save(), like core/gym-place.js. One account at a
   time, under its id; the session token is never written here. */
const SEEN_KEY='overhuman.seen.v1';
const seenWho=()=>{const c=CL();return c.token&&c.user&&c.user.id!=null?String(c.user.id):''};
function seenAll(){
  const who=seenWho(); if(!who)return null;
  try{const o=JSON.parse(localStorage.getItem(SEEN_KEY)||'null');return o&&o.id===who&&o.v&&typeof o.v==='object'?o:{id:who,v:{}}}
  catch(e){return{id:who,v:{}}}
}
function seenGet(k){const o=seenAll();return o&&o.v[k]!=null?o.v[k]:null}
function seenSet(k,v){
  const o=seenAll(); if(!o)return;
  if(v==null){if(!(k in o.v))return;delete o.v[k]}else o.v[k]=v;
  try{localStorage.setItem(SEEN_KEY,JSON.stringify(o))}catch(e){seenWipe()}   // no room: an old answer is worse than none
}
function seenWipe(){try{localStorage.removeItem(SEEN_KEY)}catch(e){}}
