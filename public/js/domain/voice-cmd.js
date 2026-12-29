/* OVERHUMAN — a spoken command, read: a set in the gym and a command while recording a sport.
   Ivan, 29 Dec 2026, of what people should be able to do with their voice: log a set in the gym and give commands while a
   ride or a run records, «Роби все одночасно». The words come back from the recogniser (worker/voice.js, the same one as
   food by voice); this file turns them into what to do, on the phone, with no second request. The words of each language
   are in data/voice-words.js; here there are none.

     vcmdGym(text, lang, ctx)   → {w, reps, rir, cmd} with only what was said, or null
                                  ctx {track:'wr'|'reps'|…, ref:{w, reps}}: the set as last time or as suggested, to tell
                                  «вісім по сто» from «сто по вісім» where the words alone do not
     vcmdSport(text, lang)      → {cmd:'finish'|'pause'|'go'|'lap'|'next'|'prev'|'status'} or null
     vcmdItems(text, lang)      the sentence as numbers and words: [{n} | {w}]

   Pure: no DOM, no state. */

const vcmdLang=l=>VCMD_W[l]?l:'en';
/* the sentence as words and numbers: «100кг», «100x8» and «82,5» come apart and together the way they are meant */
function vcmdToks(text){
  return String(text||'').toLowerCase().replace(/['’ʼ`]/g,'').replace(/(\d),(\d)/g,'$1.$2')
    .replace(/(\d)([^\d\s.])/g,'$1 $2').replace(/([^\d\s.])(\d)/g,'$1 $2')
    .replace(/[^\p{L}\p{N}.×]+/gu,' ').replace(/(^|\s)\.+|\.+(?=\s|$)/g,' ').trim().split(/\s+/).filter(Boolean);
}
/* hundreds, then tens, then units add up; «hundred» after a unit multiplies */
const vcmdAdds=(cur,v)=>v<100&&cur>=100&&cur%100===0||v<10&&cur%100>=20&&cur%10===0;
function vcmdItems(text,lang){
  const W=VCMD_W[vcmdLang(lang)], tk=vcmdToks(text), out=[];
  for(let i=0;i<tk.length;i++){
    const w=tk[i], last=out[out.length-1];
    let v=/^\d+(\.\d+)?$/.test(w)?parseFloat(w):Object.prototype.hasOwnProperty.call(W.num,w)?W.num[w]:null;
    if(W.oneHalf.test(w))v=1.5;
    if(v!=null){
      const word=!/^\d/.test(w);
      if(last&&last.n!=null&&last.word&&word&&!last.half){
        if(v===100&&last.n>0&&last.n<10){last.n*=100;continue}
        if(vcmdAdds(last.n,v)){last.n+=v;continue}
      }
      out.push({n:v,word:word});continue;
    }
    /* «з половиною», «і пів», «and a half»: half again on the number before */
    if(last&&last.n!=null&&!last.half){
      if(W.half.test(w)){last.n+=.5;last.half=true;continue}
      if(W.halfAnd.test(w)){const a=tk[i+1], b=tk[i+2];
        /* «a hundred and twenty»: the and joins the number, it does not end it */
        if(last.word&&a&&Object.prototype.hasOwnProperty.call(W.num,a)&&vcmdAdds(last.n,W.num[a]))continue;
        if(a&&W.half.test(a)){last.n+=.5;last.half=true;i++;continue}
        if(a==='a'&&b&&W.half.test(b)){last.n+=.5;last.half=true;i+=2;continue}}
    }
    out.push({w:w});
  }
  return out.map(x=>x.n!=null?{n:x.n}:x);
}
const vcmdIs=(W,k,x)=>!!x&&x.w!=null&&W[k].test(x.w);

/* ---------- the gym ---------- */
const vcmdInt=n=>Math.round(n)===n;
const vcmdRepsOk=n=>vcmdInt(n)&&n>=1&&n<=100;
const vcmdKgOk=n=>n>=0&&n<=1000;
/* how far a weight and reps are from the set they would be compared with: on a log scale, so 10 kg off at 20 kg weighs more than at 200 */
const vcmdOff=(w,r,ref)=>Math.abs(Math.log((w+1)/(ref.w+1)))+Math.abs(Math.log((r+1)/(ref.reps+1)));
function vcmdPair(a,b,how,ctx){
  const ref=ctx&&ctx.ref&&ctx.ref.w>0&&ctx.ref.reps>0?ctx.ref:null;
  if(how==='by')return{w:a,reps:b};
  const can1=vcmdRepsOk(b)&&vcmdKgOk(a), can2=vcmdRepsOk(a)&&vcmdKgOk(b);
  if(can1&&!can2)return{w:a,reps:b}; if(can2&&!can1)return{w:b,reps:a}; if(!can1)return null;
  if(how==='at'&&!ref&&ctx&&ctx.lang==='en')return{w:b,reps:a};   // "8 at 100"
  if(ref)return vcmdOff(a,b,ref)<=vcmdOff(b,a,ref)?{w:a,reps:b}:{w:b,reps:a};
  return a>=b?{w:a,reps:b}:{w:b,reps:a};
}
function vcmdOne(x,got,ctx){
  const ref=ctx&&ctx.ref&&ctx.ref.w>0&&ctx.ref.reps>0?ctx.ref:null, track=ctx&&ctx.track;
  if(got.w!=null)return vcmdRepsOk(x)?{reps:x}:{};
  if(got.reps!=null||track==='w')return vcmdKgOk(x)?{w:x}:{};
  if(track==='reps')return vcmdRepsOk(x)?{reps:x}:{};
  if(!vcmdRepsOk(x))return vcmdKgOk(x)?{w:x}:{};
  if(ref)return Math.abs(Math.log((x+1)/(ref.w+1)))<Math.abs(Math.log((x+1)/(ref.reps+1)))?{w:x}:{reps:x};
  return x>30?{w:x}:{reps:x};
}
function vcmdGym(text,lang,ctx){
  const L=vcmdLang(lang), W=VCMD_W[L], it=vcmdItems(text,L), got={}, bare=[];
  ctx=Object.assign({lang:L},ctx||{});
  for(let i=0;i<it.length;i++){
    const x=it[i]; if(x.n==null)continue;
    const nx=it[i+1], pv=it[i-1];
    /* a number said with its unit is that or nothing: «1500 повторів» is not 1500 kg */
    if(vcmdIs(W,'kg',nx)){if(got.w==null&&vcmdKgOk(x.n))got.w=x.n;continue}
    if(vcmdIs(W,'reps',nx)){if(got.reps==null&&vcmdRepsOk(x.n))got.reps=x.n;continue}
    /* a label between two numbers belongs to the one after it: «100 на 8 RIR 2» */
    const nn=it[i+2]&&it[i+2].n!=null, lab=k=>vcmdIs(W,k,pv)||vcmdIs(W,k,nx)&&!nn;
    if((lab('rir')||vcmdIs(W,'rirAfter',nx)&&vcmdIs(W,'rir',it[i+2]))&&got.rir==null&&vcmdInt(x.n)&&x.n<=10){got.rir=x.n;continue}
    if(lab('rpe')&&got.rir==null&&x.n>=1&&x.n<=10){got.rir=Math.max(0,Math.round(10-x.n));continue}   // RIR-based RPE: RPE 8 = 2 in reserve (Zourdos et al. 2016)
    bare.push({n:x.n,i:i});
  }
  if(it.some(x=>vcmdIs(W,'fail',x))&&got.rir==null)got.rir=0;
  if(bare.length>=2&&got.w==null&&got.reps==null){
    const a=bare[0], b=bare[1], mid=it.slice(a.i+1,b.i), how=mid.some(x=>vcmdIs(W,'by',x))?'by':mid.some(x=>vcmdIs(W,'at',x))?'at':'';
    const p=vcmdPair(a.n,b.n,how,ctx); if(p){got.w=p.w;got.reps=p.reps}
  }else if(bare.length){
    bare.slice(0,2).forEach(x=>Object.assign(got,vcmdOne(x.n,got,ctx)));
  }
  if(it.some(x=>vcmdIs(W,'undo',x)))got.cmd='undo';
  else if(it.some((x,i)=>vcmdIs(W,'addSet',x)&&it.slice(i+1,i+4).some(y=>vcmdIs(W,'addSetOf',y))))return{cmd:'addSet'};   // «додай ще один підхід»: the one is not a rep
  else if(it.some(x=>vcmdIs(W,'done',x)))got.cmd='done';
  return Object.keys(got).length?got:null;
}

/* ---------- a sport while it records ---------- */
/* the safest reading first: «стоп» pauses, it never finishes; Finish itself is asked again on the screen */
const VCMD_SPORT=['finish','pause','go','lap','next','prev','status'];
function vcmdSport(text,lang){
  const W=VCMD_W[vcmdLang(lang)], it=vcmdItems(text,lang).filter(x=>x.w!=null);
  const k=VCMD_SPORT.find(c=>it.some(x=>W[c].test(x.w)));
  return k?{cmd:k}:null;
}
