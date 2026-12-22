/* OVERHUMAN — the pen the food pictures are drawn with (Ivan, 22 Dec: «Мені
   подобається цей стиль … його треба трошки покращити»).

   The style is Fluent Emoji Flat, kept: a 32×32 box, flat fills, no outlines,
   no gradients (a gradient needs an id, and the same picture stands on a page
   twice). What the pen adds is one light for the whole set: it comes from the
   upper left, so every body has ONE shade along its lower right edge and ONE
   highlight at its upper left. */
const r=n=>String(Math.round(n*100)/100).replace(/^(-?)0\./,'$1.');
const P=(d,c,o)=>'<path d="'+d+'" fill="'+c+'"'+(o?' '+o:'')+'/>';
const C=(x,y,R,c,o)=>'<circle cx="'+r(x)+'" cy="'+r(y)+'" r="'+r(R)+'" fill="'+c+'"'+(o?' '+o:'')+'/>';
const E=(x,y,a,b,c,rot,o)=>'<ellipse cx="'+r(x)+'" cy="'+r(y)+'" rx="'+r(a)+'" ry="'+r(b)+'" fill="'+c+'"'+(rot?' transform="rotate('+rot+' '+r(x)+' '+r(y)+')"':'')+(o?' '+o:'')+'/>';
const L=(d,c,w,o)=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" fill="none"'+(o?' '+o:'')+'/>';
const R=(x,y,w,h,q,c,o)=>'<rect x="'+r(x)+'" y="'+r(y)+'" width="'+r(w)+'" height="'+r(h)+'" rx="'+q+'" fill="'+c+'"'+(o?' '+o:'')+'/>';
const G=(x,y,rot,s,k)=>'<g transform="translate('+r(x)+' '+r(y)+')'+(rot?' rotate('+rot+')':'')+(s&&s!==1?' scale('+s+')':'')+'">'+k+'</g>';
/* the crescent of shade on the lower right of an ellipse; k: how thin */
const shade=(x,y,a,b,c,k)=>{k=k||1.03;const p=t=>{const q=t*Math.PI/180;return r(x+a*Math.cos(q))+' '+r(y+b*Math.sin(q))};
  return P('M'+p(-52)+'A'+r(a)+' '+r(b)+' 0 1 1 '+p(138)+'A'+r(a*k)+' '+r(b*k)+' 0 0 0 '+p(-52)+'z',c)};
const ball=(x,y,a,b,c,sh,hi,k)=>E(x,y,a,b,c)+shade(x,y,a,b,sh,k)+(hi?E(x-a*.42,y-b*.46,a*.27,b*.16,hi,-38):'');
/* a leaf from its stalk: length, angle, two halves in two greens */
const leaf=(x,y,ang,len,c1,c2)=>{const l=len;return G(x,y,ang,1,P('M0 0C'+r(l*.2)+'-'+r(l*.42)+' '+r(l*.72)+'-'+r(l*.42)+' '+r(l)+' 0C'+r(l*.72)+' '+r(l*.42)+' '+r(l*.2)+' '+r(l*.42)+' 0 0z',c1||'#00D26A')+P('M0 0H'+r(l)+'C'+r(l*.72)+' '+r(l*.42)+' '+r(l*.2)+' '+r(l*.42)+' 0 0z',c2||'#00A05A'))};
/* n citrus segments of radius q round a point, as one path; the stroke in the
   same colour rounds their corners; f flattens the circle seen at an angle */
const segs=(x,y,q,n,c,f,off)=>{f=f||1;let d='';const g=.17,s=2*Math.PI/n;for(let i=0;i<n;i++){const m=(off||0)+s*i,a=m-s/2+g*7/n,b=m+s/2-g*7/n,p=(t,R)=>r(x+R*Math.cos(t))+' '+r(y+f*R*Math.sin(t));
  d+='M'+p(m,q*.2)+'L'+p(a,q)+'A'+r(q)+' '+r(q*f)+' 0 0 1 '+p(b,q)+'z'}
  return'<path d="'+d+'" fill="'+c+'" stroke="'+c+'" stroke-width=".7" stroke-linejoin="round"/>'};
const dots=(pts,q,c)=>'<path d="'+pts.map(p=>'M'+r(p[0])+' '+r(p[1])+'h0').join('')+'" stroke="'+c+'" stroke-width="'+q+'" stroke-linecap="round"/>';
/* one drawing scattered over many places as ONE path: d is written with M, L
   and C in capitals; at is [x, y, turn] each. A heap of grain is then a few
   nodes, not a hundred, and a list of foods draws as fast as it did */
const many=(d,at,s)=>at.map(a=>{const t=a[2]*Math.PI/180,c=Math.cos(t)*(s||1),n=Math.sin(t)*(s||1);return d.replace(/(-?\d*\.?\d+)[ ,]*(-?\d*\.?\d+)/g,(m,x,y)=>(Math.round((a[0]+x*c-y*n)*10)/10+' '+Math.round((a[1]+x*n+y*c)*10)/10+' ')).replace(/ (?=[MLCz]|$)/g,'').replace(/ -/g,'-')}).join('');
const stalk=(d,w,c)=>L(d,c||'#8C5543',w||1.7);
const GLASS='#C9DDF0';
const saucer=(y,w)=>E(16,y+.9,w||14,3.1,'#BFB6C9')+E(16,y,w||14,2.9,'#EDE9F1')+E(16,y,(w||14)*.62,1.6,'#D5CEDD');
const steam=(x,y)=>L('M'+x+' '+y+'c-1.6-1.6 1.6-2.4 0-4.4M'+(x+4.6)+' '+y+'c-1.6-1.6 1.6-2.4 0-4.4','#A9A3B4',1.3);
/* a bowl in three quarter view: back rim, food, then front(); c body, s shade */
const bowlB=(y,c)=>E(16,y,14,4.3,c);
const bowlF=(y,c,s,hi)=>P('M2 '+y+'c0 '+r(26.6-y)+' 5 '+r(30-y)+' 14 '+r(30-y)+'s14-3.4 14-'+r(30-y)+'c0 2.3-6.3 4.3-14 4.3S2 '+r(y+2.3)+' 2 '+y+'z',c)+
  P('M30 '+y+'c0 '+r(26.6-y)+'-5 '+r(30-y)+'-14 '+r(30-y)+'c-3 0-5.6-.5-7.7-1.4c10.6 1.4 17.4-3.8 18.3-'+r(25.8-y)+'c2.2-.8 3.4-1.8 3.4-2.8z',s)+(hi?L('M4.7 '+r(y+6)+'c.5 1.7 1.2 3 2.2 4.2',hi,1.3):'');
module.exports={r,P,C,E,L,R,G,shade,ball,leaf,segs,dots,many,stalk,GLASS,saucer,steam,bowlB,bowlF};
