/* OVERHUMAN — a movement's own technique and name, read from keyed strings

   Why. The technique in domain/exercise-detail.js is built from FAMILIES: one
   shared set of steps for every press, every curl, every row, plus a line of the
   movement's own. The catalogue audit of 11 Dec found what that does to a card: a
   kneeling assisted pull-up told to hang from a bar, a dumbbell squat told to take
   a bar off the rack. A shared text on a card a person reads as fact is a bug.

   So an audited movement gets ALL of its text as keys, English first and the
   Ukrainian beside it (CLAUDE.md, rule 0), one strings file per audited range
   (data/strings/exd-<range>.js):
     exd.desc.<id>          what it is and what it trains
     exd.s1.<id> … s6       the steps, setup to the last rep (2 to 6)
     exd.m1.<id> … m4       the mistakes that matter (2 to 3; m4 is spare)
     exd.safe.<id>          the safety note, where the lift can hurt
     exn.name.<id>          the corrected name: en = the catalogue's English name,
                            uk = the Ukrainian name shown and searched
     exn.find.<id>          more words to find it by: en Latin words, uk Cyrillic ones
     exn.drop.<id>          words that must NOT find it any more — a wrong search word,
                            or an old name that described another movement
   Loaded right after exercise-detail.js, this file puts each keyed movement into
   EXD / EXF as a family of one, so exDetail() and every reader of a card stay as
   they are, safety note included; a corrected name replaces EXN's first field and
   the old one stays a search word. data/i18n.js reads EXN later, so a corrected
   name reads in both languages. Legacy EXD / EXN rows are left in place during the
   audit (four ranges edit the catalogue at once) and removed in one cleanup commit.

   With no strings loaded (a test that boots the domain alone) it does nothing.
   Layer rule: files under domain/ and core/ never touch the DOM.               */
const EXT_DESC=id=>'exd.desc.'+id;
const EXT_SAFE=id=>'exd.safe.'+id;
const EXT_STEPS=[id=>'exd.s1.'+id,id=>'exd.s2.'+id,id=>'exd.s3.'+id,id=>'exd.s4.'+id,id=>'exd.s5.'+id,id=>'exd.s6.'+id];
const EXT_MISTAKES=[id=>'exd.m1.'+id,id=>'exd.m2.'+id,id=>'exd.m3.'+id,id=>'exd.m4.'+id];
const EXT_NAME=id=>'exn.name.'+id;
const EXT_FIND=id=>'exn.find.'+id;
const EXT_DROP=id=>'exn.drop.'+id;

/* The keyed text of one movement as {en:{d,t,m,s}, uk:{…}}, or null when it has none. */
function exText(id){
  if(typeof STR==='undefined')return null;
  const d=STR[EXT_DESC(id)]; if(!d)return null;
  const list=(fns,l)=>fns.map(f=>STR[f(id)]).filter(Boolean).map(e=>e[l]);
  const s=STR[EXT_SAFE(id)];
  const side=l=>({d:d[l],t:list(EXT_STEPS,l),m:list(EXT_MISTAKES,l),s:s?s[l]:''});
  return{en:side('en'),uk:side('uk')};
}
/* Put every keyed movement onto its card and its name. Returns how many cards it set. */
function exTextApply(){
  if(typeof STR==='undefined'||typeof EXD==='undefined'||typeof CAT==='undefined')return 0;
  let n=0;
  CAT.forEach(function(e){
    const id=e.id, x=exText(id);
    if(x){
      const fam='own.'+id;
      EXF[fam]={en:{t:x.en.t,m:x.en.m,s:x.en.s},uk:{t:x.uk.t,m:x.uk.m,s:x.uk.s}};
      EXD[id]=[fam,x.en.d,x.uk.d,[],[]];
      n++;
    }
    if(typeof EXN==='undefined')return;
    const nm=STR[EXT_NAME(id)], fd=STR[EXT_FIND(id)], dr=STR[EXT_DROP(id)];
    if(!nm&&!fd&&!dr)return;
    const was=EXN[id]||['',''], words=[was[1]];
    if(nm&&nm.uk&&was[0]&&nm.uk!==was[0])words.push(was[0]);   // the old name stays findable
    if(fd)words.push(fd.en,fd.uk);
    const key=w=>String(w).toLowerCase().replace(/\s+/g,' ').trim();
    const drop=new Set(dr?[dr.en,dr.uk].join(',').split(',').map(key).filter(Boolean):[]);
    const list=[];
    words.filter(Boolean).join(',').split(',').map(w=>w.trim()).forEach(w=>{
      if(w&&!drop.has(key(w))&&list.every(x=>key(x)!==key(w)))list.push(w)});
    EXN[id]=[nm&&nm.uk?nm.uk:was[0],list.join(', ')];
  });
  return n;
}
exTextApply();
