/* OVERHUMAN — words the app does not say
   The training-load metrics have names Ivan chose for people, not for coaches:
   Load · Fitness · Fatigue · Form (Навантаження · Фітнес · Втома · Форма).
   The names of the formulas behind them — TSS, CTL, ATL, IF, NP, "Training
   Stress Score", "Intensity Factor", "Normalized Power" — never reach a screen.

   Scanned: every string literal in public/js/data/strings/*.js,
   public/js/data/i18n.js, public/js/ui/*.js and public/js/domain/*.js (comments are not text a
   person reads, and a field called `np` in an activity record is an inner name,
   allowed: only the capitals, as a word on its own, count).

     node test/no-terms.test.js
*/
const fs=require('fs'),path=require('path');
const JS=path.join(__dirname,'..','public','js');
const FORBIDDEN=[
  [/\b(TSS|CTL|ATL)\b/,'TSS / CTL / ATL'],
  [/\b(IF|NP)\b/,'IF or NP as a metric name'],
  [/training stress score/i,'"Training Stress Score"'],
  [/intensity factor/i,'"Intensity Factor"'],
  [/normali[sz]ed power/i,'"Normalized Power"'],
];

/* The string literals of a JS source, comments skipped. A template literal's
   ${…} parts are left in: they are code, and code holding a word is not text,
   but the text between them is. Good enough to find a word; not a parser. */
function literals(src){
  const out=[]; let i=0, n=src.length;
  while(i<n){
    const c=src[i], d=src[i+1];
    if(c==='/'&&d==='/'){while(i<n&&src[i]!=='\n')i++;continue}
    if(c==='/'&&d==='*'){const e=src.indexOf('*/',i+2);i=e<0?n:e+2;continue}
    if(c==='\''||c==='"'||c==='`'){
      let j=i+1,s='';
      while(j<n&&src[j]!==c){if(src[j]==='\\'){s+=src[j+1];j+=2;continue}if(src[j]==='\n'&&c!=='`')break;s+=src[j++]}
      out.push({s,line:src.slice(0,i).split('\n').length});i=j+1;continue;
    }
    if(c==='/'&&/[(,=:[!&|?{};]\s*$/.test(src.slice(Math.max(0,i-3),i).replace(/\s+$/,'')+' ')&&d!==' '){
      /* a regex literal: step over it so a quote inside does not open a string */
      let j=i+1,cls=false;
      while(j<n&&src[j]!=='\n'){if(src[j]==='\\'){j+=2;continue}if(src[j]==='[')cls=true;else if(src[j]===']')cls=false;else if(src[j]==='/'&&!cls)break;j++}
      if(j<n&&src[j]==='/'){i=j+1;continue}
    }
    i++;
  }
  return out;
}

const files=[];
['data/strings','ui','domain'].forEach(d=>fs.readdirSync(path.join(JS,d)).filter(f=>f.endsWith('.js')).forEach(f=>files.push(d+'/'+f)));
files.push('data/i18n.js');

let pass=0,fail=0;
const hits=[];
files.forEach(f=>{
  literals(fs.readFileSync(path.join(JS,f),'utf8')).forEach(l=>{
    FORBIDDEN.forEach(([re,what])=>{if(re.test(l.s))hits.push(f+':'+l.line+'  '+what+'  in  '+l.s.slice(0,70).replace(/\n/g,' '))});
  });
});
if(!hits.length){pass++;console.log('PASS no forbidden term in '+files.length+' files')}
else{fail++;console.log('FAIL '+hits.length+' forbidden term(s) in text:');hits.slice(0,20).forEach(h=>console.log('     '+h))}

/* The scanner finds what it is for: a term in a literal is caught, one in a comment or an inner field is not. */
const probe=literals("// TSS in a comment\nconst a={np:1};\nconst t='Your TSS today';\nconst u=`Normalized Power: ${a.np}`;\nconst re=/'TSS'/;");
const caught=probe.map(l=>FORBIDDEN.some(([re])=>re.test(l.s)));
if(probe.length===2&&caught[0]&&caught[1]){pass++;console.log('PASS the scanner catches a term in a string and ignores a comment, an inner field and a regex')}
else{fail++;console.log('FAIL the scanner is off: '+JSON.stringify(probe))}

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
