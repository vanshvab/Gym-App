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
function fmtD(s){return new Date(s+'T00:00:00').toLocaleDateString(LOC(),{day:'2-digit',month:'short'})}
/* Rest in m:ss. Coerced first: a draft written by an older version has no
   rest on its entries, and "NaN:NaN" on the screen is worse than "0:00". */
function fmtDur(sec){sec=Math.max(0,Math.round(+sec||0));const m=Math.floor(sec/60),s=sec%60;return m+':'+String(s).padStart(2,'0')}
