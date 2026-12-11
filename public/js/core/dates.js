/* OVERHUMAN — dates
   Local-time date maths. toISOString would shift the day east of Greenwich.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

const uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-3);
const pad2=n=>String(n).padStart(2,'0');
/* Local date, never UTC: toISOString shifts the day for every zone east of
   Greenwich, which made addDays return the same date and hang any loop. */
const iso=d=>{const x=new Date(d);return x.getFullYear()+'-'+pad2(x.getMonth()+1)+'-'+pad2(x.getDate())};
const today=()=>iso(new Date());
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const r25=n=>Math.round(n/2.5)*2.5;
const sum=a=>a.reduce((x,y)=>x+y,0);
const avg=a=>a.length?sum(a)/a.length:0;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function addDays(s,n){const d=new Date(s+'T00:00:00');d.setDate(d.getDate()+n);return iso(d)}
function weekStart(s){const d=new Date(s+'T00:00:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return iso(d)}
function fmtD(s){return fmtDateOf(LOC(),{day:'2-digit',month:'short'}).format(new Date(s+'T00:00:00'))}   // one formatter kept (core/lang.js)
/* Rest in m:ss. Coerced first: a draft written by an older version has no
   rest on its entries, and "NaN:NaN" on the screen is worse than "0:00". */
function fmtDur(sec){sec=Math.max(0,Math.round(+sec||0));const m=Math.floor(sec/60),s=sec%60;return m+':'+String(s).padStart(2,'0')}

/* ---------- a number somebody typed ----------
   The decimal separator on a Ukrainian or Norwegian keypad is a comma. iOS
   shows that comma on the numeric keypad it draws for inputmode="decimal",
   and <input type="number"> then refuses it: the element reports its value
   as the empty string, so the digits are gone before any code can look at
   them. One screen already tried to fix this with .replace(',','.') on the
   way out and could never have worked — by then there was nothing to
   replace.

   So a field that takes a fraction is text, with inputmode="decimal" for the
   keypad, and it is read through decNum(). Whole numbers keep type="number":
   no separator, no problem.                                                */
function decNum(v){
  /* A fraction as the app's own number pad writes it (kit.js): "1/2",
     "1 1/2", "0,5/2" — a portion is often half a packet. */
  const fr=/^\s*(?:(\d+)\s+)?(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)\s*$/.exec(String(v==null?'':v));
  if(fr){const a=fr[1]?+fr[1]:0, b=parseFloat(fr[2].replace(',','.')), c=parseFloat(fr[3].replace(',','.'));
    return c>0&&isFinite(b)?Math.round((a+b/c)*1000)/1000:null}
  const s=String(v==null?'':v).trim().replace(/\s+/g,'').replace(',','.');
  if(!s||!/^-?\d*\.?\d*$/.test(s))return null;
  const n=parseFloat(s);
  return isFinite(n)?n:null;
}
/* The markup, so the nine places that need it cannot drift apart. `a` is any
   extra attributes; id and placeholder are the usual ones. */
function decField(a){
  return'<input type="text" inputmode="decimal" autocomplete="off" '+
    'pattern="[0-9]*[.,]?[0-9]*" '+(a||'')+'>';
}
