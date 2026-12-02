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
  const hi=mx===mn?mx+1:mx, lo=mx===mn?mx-1:mn, pad=(hi-lo)*0.12;
  const y0=lo-pad,y1=hi+pad;
  const X=i=>L+i*(W-L-R)/(pts.length-1);
  const Y=v=>T+(1-(v-y0)/(y1-y0))*(H-T-B);
  const d=pts.map((p,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(p.v).toFixed(1)).join(' ');
  const area=d+' L '+X(pts.length-1).toFixed(1)+' '+(H-B)+' L '+L+' '+(H-B)+' Z';
  let g='';[0,.5,1].forEach(f=>{const v=y0+(y1-y0)*f,y=Y(v).toFixed(1);
    g+='<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" stroke="currentColor" stroke-width=".5" opacity=".18"/>'+
       '<text x="'+(L-5)+'" y="'+(+y+3.5)+'" font-size="8" text-anchor="end" fill="currentColor" opacity=".55">'+Math.round(v)+'</text>'});
  let lbl='';[0,pts.length-1].forEach(i=>{if(pts.length<2)return;
    lbl+='<text x="'+X(i).toFixed(1)+'" y="'+(H-6)+'" font-size="8" text-anchor="'+(i?'end':'start')+'" fill="currentColor" opacity=".55">'+esc(pts[i].l)+'</text>'});
  const dots=pts.map((p,i)=>'<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(p.v).toFixed(1)+'" r="'+(i===pts.length-1?3.4:2)+'" fill="var(--accent)"/>').join('');
  return'<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(opt.label||'Графік')+'" style="color:var(--fg-2)">'+
    g+'<path d="'+area+'" fill="var(--accent)" opacity=".10"/>'+
    '<path d="'+d+'" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'+dots+lbl+'</svg>';
}
function barChart(items,opt){
  opt=opt||{};
  if(!items.length)return'<p class="muted sm center">Немає даних</p>';
  const W=320,H=120,L=34,R=6,T=10,B=20,n=items.length;
  const mx=Math.max.apply(null,items.map(i=>i.v))||1;
  const bw=(W-L-R)/n*0.62, step=(W-L-R)/n;
  let g='';[0,.5,1].forEach(f=>{const y=(T+(1-f)*(H-T-B)).toFixed(1);
    g+='<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" stroke="currentColor" stroke-width=".5" opacity=".18"/>'+
       '<text x="'+(L-5)+'" y="'+(+y+3.5)+'" font-size="8" text-anchor="end" fill="currentColor" opacity=".55">'+Math.round(mx*f)+'</text>'});
  const bars=items.map((it,i)=>{
    const h=(it.v/mx)*(H-T-B), x=L+i*step+(step-bw)/2, y=H-B-h;
    return'<rect x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+Math.max(0,h).toFixed(1)+
      '" rx="2" fill="'+(it.c||'var(--accent)')+'"/>'+
      '<text x="'+(x+bw/2).toFixed(1)+'" y="'+(H-6)+'" font-size="8" text-anchor="middle" fill="currentColor" opacity=".55">'+esc(it.l)+'</text>';
  }).join('');
  return'<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(opt.label||'Графік')+'" style="color:var(--fg-2)">'+g+bars+'</svg>';
}

/* ---------- bento components ---------- */

/* Progress ring with the figure inside it. pct is 0..100. */
function ring(pct,label,col){
  const r=26, C=2*Math.PI*r, p=clamp(pct,0,100);
  return'<div class="ring"><svg viewBox="0 0 62 62" width="62" height="62" aria-hidden="true">'+
    '<circle cx="31" cy="31" r="'+r+'" fill="none" stroke="var(--tile-2)" stroke-width="4"/>'+
    '<circle cx="31" cy="31" r="'+r+'" fill="none" stroke="'+(col||'var(--accent)')+'" stroke-width="4"'+
    ' stroke-linecap="round" stroke-dasharray="'+C.toFixed(1)+'" stroke-dashoffset="'+(C*(1-p/100)).toFixed(1)+'"/>'+
    '</svg><b>'+esc(label)+'</b></div>';
}

/* Three months of activity as a dot grid: one dot per day, four rows. */
function dotMonths(n){
  const now=new Date(), out=[];
  for(let m=n-1;m>=0;m--){
    const d=new Date(now.getFullYear(),now.getMonth()-m,1);
    const days=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
    let cells='';
    for(let day=1;day<=days;day++){
      const ds=iso(new Date(d.getFullYear(),d.getMonth(),day));
      const lifted=ST.sessions.some(s=>s.date===ds);
      const moved=typeof acts==='function'&&acts().some(a=>a.date===ds);
      cells+='<i class="'+(lifted?'on':(moved?'acc':''))+'" title="'+ds+'"></i>';
    }
    out.push('<div class="dotmo"><div class="mo">'+
      d.toLocaleDateString(LOC(),{month:'short'})+'</div><div class="dotgrid">'+cells+'</div></div>');
  }
  return'<div class="dots">'+out.join('')+'</div>';
}

/* One bento tile: a number with its caption. */
function tile(opt){
  return'<div class="tile '+(opt.cls||'')+'"'+(opt.onclick?' onclick="'+opt.onclick+'" role="button" tabindex="0"':'')+'>'+
    '<div class="tilehead"><div class="grow"><div class="cap">'+esc(opt.cap)+'</div>'+
    (opt.sub?'<div class="sub">'+esc(opt.sub)+'</div>':'')+'</div>'+(opt.aside||'')+'</div>'+
    (opt.body||'')+
    (opt.value!==undefined?'<div style="margin-top:14px"><span class="big num'+(opt.small?' sm':'')+'">'+
      esc(opt.value)+'</span>'+(opt.unit?'<span class="unit">'+esc(opt.unit)+'</span>':'')+'</div>':'')+
    '</div>';
}
