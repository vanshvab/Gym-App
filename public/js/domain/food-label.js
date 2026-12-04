/* OVERHUMAN — reading a nutrition label
   Text that came off a photo of the back of a packet, turned into the four
   numbers the food log stores: kcal, protein, carbohydrate and fat per 100 g.

   The text is whatever the reader made of it — Tesseract on the phone, or the
   vision model when that came back thin — so this expects the mess a real
   label makes: decimal commas ("4,4 g"), kJ printed above kcal, a "per 100 g"
   column next to a "per portion" one, the row name on a line of its own a
   pixel lower than its figures, "-hvorav mettede fettsyrer" right under
   "Fett", and languages: Norwegian, Swedish, Danish, English, German,
   Ukrainian, Russian.

   THE RULES
   - Per 100 g is the first figure on a row. Every EU label prints the 100 g
     column first, and that is the one the log stores.
   - A "of which" row (hvorav, of which, davon, у тому числі, в т.ч.) is never
     the fat or the carbohydrate row: saturates and sugars sit right under
     them and are smaller, which is the error that would go unnoticed.
   - kcal is read as printed. Only when there is no kcal at all is it worked
     out from kJ (÷ 4.184).
   - When a row name has no figure on its own line, the figure is taken from
     the nearest line beside it that has one and has not been used.
   - The result says how sure it is: `ok` is true when the kcal printed agrees
     with 4·P + 4·C + 9·F within 15 % (fibre and polyols make it drift, never
     by more). The screen always lets the person check the numbers before
     saving; `ok` decides whether it says "check these".

   Layer rule: files under domain/ and core/ never touch the DOM.
*/
const LABEL_ROWS={
  fat:/^(fett|fat|fedt|fett totalt|total fat|fat total|fett\b|жир|жири|жиры|fett,|lipid|rasva|fett i alt)/,
  carb:/^(karbohydrat|kolhydrat|carbohydrate|carbs|kohlenhydrat|вуглевод|углевод|hiilihydraat)/,
  prot:/^(protein|proteiner|eiweiß|eiweiss|білк|белк|білок|белок|valkuai)/,
  kcal:/^(energi|energy|energie|енергетичн|энергетическ|калорійн|калорийн|kcal)/
};
const LABEL_SUB=/hvorav|herav|varav|whereof|of which|davon|у тому числі|в т\.? ?ч|в том числе|mettede|saturat|sukker|sugar|zucker|fiber|fibre|ballast|salt|natrium|sodium|stivelse|starch|polyol|mono|flerumet|enumet|цукр|сахар|насичен|насыщен|клітковин|клетчатк/;

/* The figures on a line, decimal commas read as points: "4,4 g 18 g" → [4.4, 18].
   A figure glued to its unit by the reader ("153kcal", "4,4g") still counts. */
function labelNums(line){
  const out=[], re=/(\d+(?:[.,]\d+)?)\s*(kj|kcal|ккал|кдж|mg|мг|g|г)?(?![a-zа-яіїє])/gi;
  const U={'ккал':'kcal','кдж':'kj','мг':'mg','г':'g'};
  let m;
  while((m=re.exec(line))){
    const v=parseFloat(m[1].replace(',','.'));
    const u=(m[2]||'').toLowerCase();
    if(isFinite(v))out.push({v:v,u:U[u]||u});
  }
  return out;
}
function labelNorm(line){
  return String(line||'').toLowerCase()
    .replace(/[|_—–]+/g,' ').replace(/^[\s\-•·*.,"'“”‘’`~]+/,'').replace(/\s+/g,' ').trim();
}

/* The decimal comma is the smallest mark on the label and the one the reader
   drops most: "4,4 g" comes back as "44g". Two things on the label say where
   it went. The per-portion column is the 100 g column times one number —
   kcal 610 / 153 = 4.0 — so a fat of 44 next to a portion of 18 is out by
   ten. And the kcal must roughly equal 4·P + 4·C + 9·F. A figure is divided
   by 10 or 100 only when that brings it into line with one of them, never
   on a guess. */
function labelDecimals(got,side,ratio,kcal){
  ['fat','carb','prot'].forEach(function(k){
    const v=got[k]; if(v==null||v<10||String(v).indexOf('.')>=0)return;
    if(ratio&&side[k]!=null&&side[k]>0){
      let best=v, err=Math.abs(side[k]/v-ratio)/ratio;
      [v/10,v/100].forEach(function(c){const e=Math.abs(side[k]/c-ratio)/ratio;if(e<err){err=e;best=c}});
      if(best!==v&&err<0.15){got[k]=Math.round(best*100)/100;return}
    }
  });
  /* No portion column to go by: fall back to the energy sum, one figure at a time. */
  if(kcal&&got.fat!=null&&got.carb!=null&&got.prot!=null){
    const sum=function(){return 4*got.prot+4*got.carb+9*got.fat};
    const W={fat:9,carb:4,prot:4};
    for(let pass=0;pass<3&&Math.abs(sum()-kcal)>kcal*0.15;pass++){
      let bestK=null, bestE=Math.abs(sum()-kcal);
      ['fat','carb','prot'].forEach(function(k){
        const v=got[k]; if(v<10)return;
        const e=Math.abs(sum()-W[k]*v+W[k]*v/10-kcal);
        if(e<bestE){bestE=e;bestK=k}
      });
      if(!bestK)break;
      got[bestK]=Math.round(got[bestK]/10*100)/100;
    }
  }
}

function parseLabel(text){
  const lines=String(text||'').split(/\r?\n/).map(function(l){return{raw:l,s:labelNorm(l),n:labelNums(l)}})
    .filter(function(l){return l.s});
  const used={};
  /* The figures that belong to the row on line i: its own, or the nearest
     unused neighbour's (one line up or down, the side with the figures). */
  function figs(i){
    if(lines[i].n.length)return{i:i,n:lines[i].n};
    for(let d=1;d<=1;d++){
      const a=lines[i-d], b=lines[i+d];
      if(a&&a.n.length&&!used[i-d]&&!rowName(a.s))return{i:i-d,n:a.n};
      if(b&&b.n.length&&!used[i+d]&&!rowName(b.s))return{i:i+d,n:b.n};
    }
    return null;
  }
  function rowName(s){
    if(LABEL_SUB.test(s))return'sub';
    for(const k in LABEL_ROWS)if(LABEL_ROWS[k].test(s))return k;
    return'';
  }
  const got={}, side={};
  let ratio=null;
  /* kcal first: it can sit on the energy line, on the line under it, or be
     the only thing on a line ("153 kcal 610 kcal"). Whichever line has the
     unit, its first figure is per 100 g. */
  let kcal=null, kj=null;
  for(let i=0;i<lines.length;i++){
    const n=lines[i].n;
    const kc=n.filter(function(x){return x.u==='kcal'}), kjs=n.filter(function(x){return x.u==='kj'});
    if(kcal==null&&kc.length){kcal=kc[0].v;used[i]=true;if(kc[1]&&kc[0].v>0)ratio=kc[1].v/kc[0].v}
    if(ratio==null&&kjs.length>1&&kjs[0].v>0)ratio=kjs[1].v/kjs[0].v;
    if(kj==null&&kjs.length){kj=kjs[0].v;used[i]=true}
    /* "642 kJ / 153 kcal" with the kcal unit lost by the reader: the figure
       after the kJ figure on the same line is the kcal. */
    if(kcal==null&&kjs.length&&n.length>1){
      const at=n.indexOf(kjs[0]), nx=n[at+1];
      if(nx&&!nx.u&&Math.abs(nx.v-kjs[0].v/4.184)<kjs[0].v*0.05)kcal=nx.v;
    }
  }
  if(kcal==null&&kj!=null)kcal=Math.round(kj/4.184);

  for(let i=0;i<lines.length;i++){
    const k=rowName(lines[i].s);
    if(!k||k==='sub'||k==='kcal'||got[k]!=null)continue;
    const f=figs(i);
    if(!f)continue;
    const g=f.n.find(function(x){return x.u!=='kj'&&x.u!=='kcal'&&x.u!=='mg'});
    if(!g)continue;
    got[k]=g.v;used[f.i]=true;
    /* the per-portion figure beside it, kept for the decimal check below */
    const rest=f.n.slice(f.n.indexOf(g)+1).find(function(x){return x.u!=='kj'&&x.u!=='kcal'&&x.u!=='mg'});
    if(rest)side[k]=rest.v;
  }
  labelDecimals(got,side,ratio,kcal);
  const r={kcal:kcal,p:got.prot==null?null:got.prot,c:got.carb==null?null:got.carb,f:got.fat==null?null:got.fat};
  const full=r.kcal!=null&&r.p!=null&&r.c!=null&&r.f!=null;
  const calc=full?4*r.p+4*r.c+9*r.f:null;
  r.found=['kcal','p','c','f'].filter(function(k){return r[k]!=null}).length;
  r.ok=full&&r.kcal>0&&Math.abs(calc-r.kcal)<=Math.max(15,r.kcal*0.15);
  /* No kcal printed but all three macros read: work it out, and say so. */
  if(r.kcal==null&&r.p!=null&&r.c!=null&&r.f!=null){r.kcal=Math.round(4*r.p+4*r.c+9*r.f);r.derived=true;r.found=4}
  return r;
}
