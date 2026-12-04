/* OVERHUMAN — charts
   Hand-drawn SVG. No chart library ships with the app.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- svg charts ---------- */
function lineChart(pts,opt){
  opt=opt||{};
  if(pts.length<2)return'<p class="muted sm center" style="padding:18px 0">Потрібно щонайменше 2 записи</p>';
  const W=320,H=130,L=38,R=8,T=12,B=22;
  const vals=pts.map(p=>p.v), mx=Math.max.apply(null,vals), mn=Math.min.apply(null,vals);
  /* The axis never spans less than 6% of the values it shows. Fitted tight
     to the data, a 1% rise in an e1RM filled the whole height and read as a
     breakthrough; the slope has to be honest about how big the change is. */
  const mid=(mx+mn)/2, minSpan=Math.max(Math.abs(mid)*0.06,1);
  const span=Math.max(mx-mn,minSpan), lo=mid-span/2, hi=mid+span/2, pad=span*0.12;
  const y0=lo-pad,y1=hi+pad;
  const X=i=>L+i*(W-L-R)/(pts.length-1);
  const Y=v=>T+(1-(v-y0)/(y1-y0))*(H-T-B);
  const d=pts.map((p,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(p.v).toFixed(1)).join(' ');
  const area=d+' L '+X(pts.length-1).toFixed(1)+' '+(H-B)+' L '+L+' '+(H-B)+' Z';
  /* Enough decimals to tell the three gridlines apart. Bodyweight over two
     weeks spans about a kilogram, and rounding to whole numbers printed
     "85 / 84 / 84" — two labels claiming the same value at two heights. */
  const dec=(y1-y0)>=6?0:((y1-y0)>=1.2?1:2);
  let g='';[0,.5,1].forEach(f=>{const v=y0+(y1-y0)*f,y=Y(v).toFixed(1);
    g+='<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" stroke="currentColor" stroke-width=".5" opacity=".18"/>'+
       '<text x="'+(L-5)+'" y="'+(+y+3.5)+'" font-size="10" text-anchor="end" fill="currentColor" opacity=".55">'+v.toFixed(dec)+'</text>'});
  let lbl='';[0,pts.length-1].forEach(i=>{if(pts.length<2)return;
    lbl+='<text x="'+X(i).toFixed(1)+'" y="'+(H-6)+'" font-size="10" text-anchor="'+(i?'end':'start')+'" fill="currentColor" opacity=".55">'+esc(pts[i].l)+'</text>'});
  const dots=pts.map((p,i)=>'<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(p.v).toFixed(1)+'" r="'+(i===pts.length-1?3.4:2)+'" fill="var(--hi)"/>').join('');
  /* Marks: a vertical line at the points named in opt.mark, by index. The
     cycle uses them to put the first day of a period on the weight chart,
     which is the only honest way to show the relation — the reader sees the
     bump land on the mark, or sees that it does not, rather than being told
     a number the evidence does not support. */
  let mk='';
  (opt.mark||[]).forEach(function(m){
    const i=typeof m==='number'?m:m.i;
    if(!(i>=0&&i<pts.length))return;
    const x=X(i).toFixed(1);
    mk+='<line x1="'+x+'" y1="'+T+'" x2="'+x+'" y2="'+(H-B)+'" stroke="'+(m.c||'var(--bad)')+
      '" stroke-width="1" stroke-dasharray="2 3" opacity=".75"/>';
  });
  return'<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(opt.label||'Графік')+'" style="color:var(--fg-2)">'+
    g+/* A flat slab under the line read as a bar; the line is the data. */
    '<path d="'+area+'" fill="var(--hi)" opacity=".06"/>'+
    mk+'<path d="'+d+'" fill="none" stroke="var(--hi)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'+dots+lbl+'</svg>';
}
/* A column chart that can be read at arm's length on a phone.
   What was wrong with the old one, all of it a matter of size: a 320x120
   viewBox stretched to 358px wide renders 8px type at about 9px, and ten
   x-labels on a 320-unit axis collide into a grey smear. The reader could
   see that something went up and could not tell by how much or when.

   So: taller, type at a size that survives the scaling, labels thinned to
   what fits rather than all of them, and the value written on the bar —
   because the question is almost always "how many" and reading it off an
   axis is work the chart can do instead. */
function barChart(items,opt){
  opt=opt||{};
  if(!items.length)return'<p class="muted sm center">Немає даних</p>';
  const n=items.length;
  /* No left gutter any more. The y-axis used to carry its own numbers, which
     said the same thing as the number written on top of each bar and cost 30
     units of a 320-unit width to say it. The bars got that width instead. */
  const W=320,H=opt.h||148,L=2,R=2,T=18,B=22;
  const mx=Math.max.apply(null,items.map(i=>i.v))||1;
  const step=(W-L-R)/n, bw=Math.min(step*0.64,22);
  const y0=H-B, span=y0-T;
  let g='<line x1="'+L+'" y1="'+y0+'" x2="'+(W-R)+'" y2="'+y0+'" stroke="currentColor" stroke-width=".7" opacity=".22"/>';
  [0.5,1].forEach(f=>{const y=(T+(1-f)*span).toFixed(1);
    g+='<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" stroke="currentColor" stroke-width=".5" opacity=".11"/>'});
  /* Labels are thinned from the RIGHT, not the left. Keeping the first and
     the last and then every Nth from the start put a label next to the last
     one whenever n-1 was not a multiple of N, and the two collided into a
     smear — "23 лис30 лист." is what that looks like. Anchoring the run at
     the last bar cannot produce a neighbour. */
  const everyN=Math.max(1,Math.ceil(n/(W/58)));
  const bars=items.map((it,i)=>{
    const h=Math.max(it.v>0?2:0,(it.v/mx)*span), x=L+i*step+(step-bw)/2, y=y0-h;
    const show=(n-1-i)%everyN===0;
    const lab=it.v>0&&(opt.values!==false)
      ? '<text x="'+(x+bw/2).toFixed(1)+'" y="'+(y-5).toFixed(1)+'" font-size="10.5" text-anchor="middle" fill="currentColor" opacity=".9">'+it.v+'</text>'
      : '';
    /* The end labels are pulled inside the box so they are not half cut off
       by it: the first hangs off the left edge and the last off the right. */
    const cx=x+bw/2, anch=i===0&&cx<22?'start':(i===n-1&&cx>W-22?'end':'middle');
    const lx=anch==='start'?L:(anch==='end'?W-R:cx);
    return'<rect x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+Math.max(0,h).toFixed(1)+
      '" rx="3" fill="'+(it.c||'var(--hi)')+'"/>'+lab+
      (show?'<text x="'+lx.toFixed(1)+'" y="'+(H-7)+'" font-size="10.5" text-anchor="'+anch+'" fill="currentColor" opacity=".6">'+esc(it.l)+'</text>':'');
  }).join('');
  return'<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(opt.label||'Графік')+'" style="color:var(--fg-2)">'+g+bars+'</svg>';
}

/* ---------- bento components ---------- */

/* Progress ring with the figure inside it. pct is 0..100. */
function ring(pct,label,col){
  const r=26, C=2*Math.PI*r, p=clamp(pct,0,100);
  return'<div class="ring"><svg viewBox="0 0 62 62" width="62" height="62" aria-hidden="true">'+
    '<circle cx="31" cy="31" r="'+r+'" fill="none" stroke="var(--tile-2)" stroke-width="4"/>'+
    '<circle cx="31" cy="31" r="'+r+'" fill="none" stroke="'+(col||'var(--hi)')+'" stroke-width="4"'+
    ' stroke-linecap="round" stroke-dasharray="'+C.toFixed(1)+'" stroke-dashoffset="'+(C*(1-p/100)).toFixed(1)+'"/>'+
    '</svg><b>'+esc(label)+'</b></div>';
}

/* Three months of activity as a dot grid: one dot per day, four rows. */
/* The last n months of days, a week to a column and a weekday to a row —
   the shape every calendar heat map has, because the eye reads the pattern
   off the rows: training on Mondays and Thursdays looks like two stripes.
   The old grid packed each month into four rows of its own, which put
   Tuesday under Friday and made the picture mean nothing. */
function dotMonths(n){
  const now=new Date(), end=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const first=new Date(now.getFullYear(),now.getMonth()-(n-1),1);
  const start=new Date(first); start.setDate(start.getDate()-((start.getDay()+6)%7)); // back to Monday
  const weeks=[]; let cur=[];
  for(const d=new Date(start); d<=end; d.setDate(d.getDate()+1)){
    cur.push(new Date(d));
    if(cur.length===7){weeks.push(cur);cur=[]}
  }
  if(cur.length)weeks.push(cur);
  const days={}, moved={};
  ST.sessions.forEach(s=>{days[s.date]=1});
  if(typeof acts==='function')acts().forEach(a=>{moved[a.date]=1});
  let cells='',labs='',seen=-1;
  weeks.forEach(function(w){
    /* One label per month, over the column where that month starts. */
    const m=w.find(d=>d.getDate()<=7);
    if(m&&m.getMonth()!==seen){seen=m.getMonth();
      labs+='<div class="mo">'+m.toLocaleDateString(LOC(),{month:'short'}).replace(/\.$/,'')+'</div>'}
    else labs+='<div class="mo"></div>';
    for(let i=0;i<7;i++){
      const d=w[i];
      if(!d){cells+='<i class="gap"></i>';continue}
      const ds=iso(d);
      cells+='<i class="'+(days[ds]?'on':(moved[ds]?'mv':''))+'" title="'+ds+'"></i>';
    }
  });
  /* The weekday column down the left, the way the reference cards carry it:
     without it the rows are seven anonymous stripes and the pattern — which
     days of the week this person actually trains — cannot be read off. */
  const WD=['Пн','','Ср','','Пт','','Нд'];
  const side=WD.map(x=>'<span>'+(x?esc(tr(x)):'')+'</span>').join('');
  const cols='repeat('+weeks.length+',1fr)';
  return'<div class="dots"><div class="dotwrap">'+
    '<div class="dotside">'+side+'</div>'+
    '<div><div class="molabels" style="grid-template-columns:'+cols+'">'+labs+'</div>'+
    '<div class="dotgrid">'+cells+'</div></div></div></div>';
}

/* One bento tile. The number comes first and large, the name under it, the
   aside under that in the dim colour — the order every one of the reference
   screens uses, and the opposite of what this was doing: a 13px white
   caption and a grey sub-line at the top with the figure pushed to the
   bottom of the box, which made the label the loudest thing on a tile whose
   whole point is the number. */
function tile(opt){
  const has=opt.value!==undefined;
  return'<div class="tile '+(opt.cls||'')+'"'+(opt.onclick?' onclick="'+opt.onclick+'" role="button" tabindex="0"':'')+'>'+
    (opt.aside?'<div class="gear">'+opt.aside+'</div>':'')+
    (has?'<div class="big num'+(opt.small?' sm':'')+'">'+esc(opt.value)+
      (opt.unit?'<span class="unit">'+esc(opt.unit)+'</span>':'')+'</div>':'')+
    (opt.body||'')+
    '<div class="cap">'+esc(opt.cap)+(opt.capInfo?abbrInfo(opt.capInfo):'')+'</div>'+
    (opt.sub?'<div class="sub">'+esc(opt.sub)+'</div>':'')+
    '</div>';
}
