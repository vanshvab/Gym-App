/* Which tests can a change alter? — the selection behind `run-tests.js --changed`.

   A test that drives the app in a browser loads every script, so "it read the
   file" says nothing: two pushes touching two different screens both "touch"
   ~180 of the 254 tests, and a catch-up after a rebase re-ran them all (15-20
   minutes under the push lock, 11 Dec). What a test really depends on is the
   code it EXECUTED. So:

   - The trace (scripts/trace/coverage.cjs) records, for every page a test
     opens, which functions of each app script ran (V8 coverage), and
     scripts/trace/reads.cjs marks the files the test's web server only SERVED
     apart from those the test itself read.
   - A change is cut into UNITS (unitsOfChange): the top-level function a
     changed line sits in, by name; anything else at the top level — a table, a
     constant, a call made at load — is '*', the whole file.
   - A test is touched by a change of a served, covered script only when '*'
     is among the units or one of the changed functions ran in it. Every other
     file it depends on counts whole, as before (node reads, html, css, json,
     a test without complete coverage).

   Why it is enough after a rebase (both sides, see run-tests.js): a run of the
   merged tree differs from the run this session already had only from the
   first executed function the other side changed — and that function, run in
   our tree, is in our coverage. The one way round it: the other side's NEW
   code calling a function we changed, which our run never reached. So where
   the other side's added lines in function h name a function this commit
   changed, h counts as changed by this commit too (bridge): every test that
   ran h runs again. The nightly full run (--weekdays) still runs everything.

   Three kinds of change used to count as "every test that loads the app",
   because every page loads them — a text in data/strings/, a rule in the CSS
   of index.html, a table (a top-level const) in a script. Between them they
   were in four of five pull requests (27 Dec), so nearly every one ran the
   whole suite. Each is now followed to the code that uses it (finder, below):

   - a text: its key ('cardio.title') → the functions that name the key, or a
     literal the key starts with ('cardio.n.'+kind);
   - a CSS rule: its selector's classes and ids → the functions that write one
     of them (the one the fewest name: an element matching `.sheet .cd-go`
     needs both, so the tests that never draw .cd-go cannot see the rule);
   - a table: its name → the functions that name it, through other tables.

   A use is a mention in the source at the changed commit, so code added by
   the same change counts. A mention in code that runs at load, in the page's
   own markup, or none at all where one is needed (a name glued together at
   run time) is the old answer: everything. A test or a test helper that
   mentions the name is picked by its file. What has no class to go by — :root
   tokens, element selectors, @keyframes, the page's markup — stays everything.

   No parser (scripts/vendor/acorn.js missing) or a file that does not parse →
   '*': the old, whole-file answer. Never less safe than before. */
'use strict';
const fs=require('fs'),path=require('path');
let acorn=null;try{acorn=require('./vendor/acorn.js')}catch(e){}

/* [{from,to,a,b,name}] — line ranges (and character offsets a..b) of the top-level statements; name for a
   function declaration or a const/let/var bound to a function, '*' otherwise. */
function topUnits(src){
  if(!acorn)return null;
  let ast;try{ast=acorn.parse(src,{ecmaVersion:'latest',sourceType:'script',locations:true,allowHashBang:true})}
  catch(e){try{ast=acorn.parse(src,{ecmaVersion:'latest',sourceType:'module',locations:true})}catch(e2){return null}}
  /* One unit per statement — and per name where one const/let/var declares
     several (`const a=()=>…, b=()=>…`), each with its own lines: a change to
     b is not a change to a. */
  return ast.body.flatMap(s=>{
    if(s.type==='FunctionDeclaration'&&s.id)return[{from:s.loc.start.line,to:s.loc.end.line,a:s.start,b:s.end,name:s.id.name,decl:null}];
    if(s.type!=='VariableDeclaration'||!s.declarations.every(d=>d.id.type==='Identifier'))return[{from:s.loc.start.line,to:s.loc.end.line,a:s.start,b:s.end,name:'*',decl:null}];
    const one=s.declarations.length===1;
    return s.declarations.map(d=>{
      const w=one?s:d, from=w.loc.start.line, to=w.loc.end.line, a=w.start, b=w.end;
      if(d.init&&/^(Arrow)?FunctionExpression$/.test(d.init.type))return{from,to,a,b,name:d.id.name,decl:null};
      /* A const/let/var whose value is built without running anything (no call,
         no new, no assignment, no function run at load): it changes no test by
         itself — only the functions that read it, and those are units of their own. */
      return{from,to,a,b,name:'*',decl:!d.init||inert(d.init)?[d.id.name]:null};
    });
  });
}
function inert(n){
  if(!n||typeof n!=='object')return true;
  if(Array.isArray(n))return n.every(inert);
  if(/^(CallExpression|NewExpression|TaggedTemplateExpression|AssignmentExpression|UpdateExpression|AwaitExpression|YieldExpression|ImportExpression)$/.test(n.type))return false;
  if(/^(ArrowFunctionExpression|FunctionExpression)$/.test(n.type))return true;   // defined, not run
  return Object.keys(n).every(k=>k==='loc'||k==='start'||k==='end'||k==='type'||inert(n[k]));
}
/* The units the given lines of src fall in. Lines between statements (blank,
   comments) change nothing that runs; a file that does not parse is '*'. */
function unitsAt(src,lines,before,tables){
  if(!lines.length)return[];
  const u=topUnits(src);if(!u)return['*'];
  /* A NEW inert declaration counts by its name; a changed one is '*'
     (functions that ran read the old value) — unless the caller follows it
     to its readers: then its names go into `tables` and nothing else is said
     here. `before`: names in the old file. */
  const old=before===undefined?null:new Set((topUnits(before)||[]).flatMap(x=>x.decl||[x.name]));
  const out=new Set();
  for(const n of lines)for(const s of u){if(n<s.from||n>s.to)continue;
    if(s.decl&&old&&s.decl.every(d=>!old.has(d)))s.decl.forEach(d=>out.add(d));
    else if(s.decl&&tables)s.decl.forEach(d=>tables.add(d));
    else out.add(s.name)}
  return[...out];
}
/* Where a name is used, in the app as it stands at `rev`.
     finder.of(kind,token) → {found, all, units:{file:[function]}, tests:[file]}
   kind 'id'  a top-level name (a table)        a whole word
        'css' a class or an id of a selector     a whole word, hyphens included
        'key' a text's key ('area.name')         a quoted literal equal to it, or
                                                 one it starts with that is glued
                                                 to something ('area.n.'+kind)
   A mention inside a function is that function; inside a table, the table's
   own readers (followed the same way); in code that runs at load, or in the
   markup of index.html, `all`: every test that loads the app. In a file under
   test/ it is that file: the test itself, or every test that reads the helper. */
const APP_JS=['public/*.js'], TEST_JS=['test/*.js','test/*.cjs','test/*.mjs'], PAGE='public/index.html', STRINGS=/^public\/js\/data\/strings\/[^/]+\.js$/, VENDOR=/^public\/js\/vendor\//;
const esc=x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function finder(git,rev){
  const src={},units={},memo={},grepd={};
  const show=f=>f in src?src[f]:(src[f]=(()=>{const t=load();if(t[f])return t[f].text;try{return git('show',rev+':'+f)}catch(e){return null}})());
  const stmts=f=>f in units?units[f]:(units[f]=(()=>{const t=show(f);return t==null?null:topUnits(t)})());
  /* Every line of the app and the tests at `rev`, read once (one git call):
     {file:{text,lines}}. grep(needle) → [{file,line,text,at}] holding the fixed string; at: where the line starts in the file. */
  let tree=null;
  const load=()=>{
    if(tree)return tree;tree={};
    let out='';try{out=git('grep','-n','-I','-e','',rev,'--',...APP_JS,...TEST_JS,PAGE)}catch(e){}
    const skip=rev.length+1;let i=0;
    while(i<out.length){
      let e=out.indexOf('\n',i);if(e<0)e=out.length;
      const c1=out.indexOf(':',i+skip), c2=out.indexOf(':',c1+1);
      if(c1>0&&c2>0&&c2<=e){const f=out.slice(i+skip,c1);(tree[f]=tree[f]||{lines:[]}).lines[+out.slice(c1+1,c2)-1]=out.slice(c2+1,e)}
      i=e+1;
    }
    for(const f in tree){const l=tree[f].lines,at=tree[f].at=[];let o=0;for(let j=0;j<l.length;j++){if(l[j]===undefined)l[j]='';at.push(o);o+=l[j].length+1}tree[f].text=l.join('\n')}
    return tree;
  };
  const grep=needle=>grepd[needle]||(grepd[needle]=(()=>{
    const hits=[],t=load();
    for(const f in t){if(!t[f].text.includes(needle))continue;
      t[f].lines.forEach((text,j)=>{if(text.includes(needle))hits.push({file:f,line:j+1,text,at:t[f].at[j]})})}
    return hits;
  })());
  /* Names put together at run time: 'spw-g'+n writes spw-g2 and spw-g3, kind+'-row'
     writes food-row. Every word a literal ends with before a `+` or a `${`
     (heads), and every word one starts with after them (tails), with the lines
     they stand on — read once. A class that begins or ends with one of them
     may be written there. */
  let glue=null;
  const glued=()=>{
    if(glue)return glue;glue={heads:new Map(),tails:new Map()};
    const put=(m,k,h)=>{let a=m.get(k);if(!a)m.set(k,a=[]);a.push(h)};
    const head=/(?<![\w-])([A-Za-z_][\w-]*)(?=['"`]\s*\+|\$\{)/g, tail=/(?:\+\s*['"`]|\$\{[^}]*\})([\w-]*[A-Za-z0-9_])(?![\w-])/g;
    const t=load();
    for(const f in t){if(/^test\//.test(f)||f===PAGE||STRINGS.test(f))continue;
      t[f].lines.forEach((text,j)=>{
        if(text.length>20000)return;                                       // a minified library
        for(const m of text.matchAll(head))put(glue.heads,m[1],{file:f,line:j+1,text,pos:[t[f].at[j]+m.index]});
        for(const m of text.matchAll(tail))put(glue.tails,m[1],{file:f,line:j+1,text,pos:[t[f].at[j]+m.index+m[0].length-1]});
      })}
    return glue;
  };
  const gluedHits=token=>{
    const g=glued(),out=[];
    /* a piece counts when it ends at a joint ('k-'+kind, kind+'-row') or leaves
       one or two characters to add ('spw-g'+n): 'ad' is not a way to write kpad */
    for(let n=1;n<token.length;n++){
      const h=token.slice(0,n), t=token.slice(token.length-n), near=n>=2&&n>=token.length-2;
      const a=(near||/[-_]$/.test(h))&&g.heads.get(h);if(a)out.push(...a);
      const b=(near||/^[-_]/.test(t))&&g.tails.get(t);if(b)out.push(...b);
    }
    return out;
  };
  let pg;const page=()=>pg!==undefined?pg:(pg=(()=>{const t=show(PAGE);return t==null?null:pageParts(t)})());
  function of(kind,token,seen){
    const k=kind+' '+token, top=!seen;
    if(memo[k])return memo[k];
    seen=seen||new Set();
    if(seen.has(k))return{found:true,app:true,all:false,units:{},tests:[]};   // a table naming itself, or two naming each other
    seen.add(k);
    const r={found:false,app:false,all:false,units:{},tests:new Set()};
    const add=(f,n)=>{(r.units[f]=r.units[f]||new Set()).add(n)};
    const take=o=>{if(o.all)r.all=true;for(const f in o.units)o.units[f].forEach(n=>add(f,n));o.tests.forEach(x=>r.tests.add(x))};
    /* each hit with pos: where in the file the name stands (a line can hold several statements) */
    let hits;const where=(h,ms)=>Object.assign({},h,{pos:ms.map(m=>h.at+m.index)});
    if(kind==='key'){
      const area=token.slice(0,token.indexOf('.')+1);
      const lit=new RegExp('([\'"`])('+esc(area)+'[^\'"`$]*)(\\1|\\$\\{)(\\s*\\+)?','g');
      hits=grep(area).map(h=>where(h,[...h.text.matchAll(lit)].filter(m=>
        m[2]===token||(token.startsWith(m[2])&&(m[2].endsWith('.')||m[3]==='${'||!!m[4]))))).filter(h=>h.pos.length);
    }else{
      const re=kind==='css'?new RegExp('(?<![\\w-])'+esc(token)+'(?![\\w-])','g'):new RegExp('(?<![\\w$])'+esc(token)+'(?![\\w$])','g');
      /* '.rc-main button' and getElementById('kpad') in the app look for the
         name, they do not put it on an element, and only a writer can make a
         rule show. In a test the same words say the test looks at it: kept. */
      const sel=(h,m)=>kind==='css'&&!/^test\//.test(h.file)&&(/[.#]/.test(h.text[m.index-1]||'')||/getElementById\(\s*['"`]$/.test(h.text.slice(0,m.index)));
      hits=grep(token).map(h=>where(h,[...h.text.matchAll(re)].filter(m=>!sel(h,m)))).filter(h=>h.pos.length);
      if(kind==='css')hits=hits.concat(gluedHits(token));
    }
    /* a library we only carry: its words count when nothing of ours has the name */
    const ours=hits.filter(h=>!VENDOR.test(h.file)&&!STRINGS.test(h.file)&&!/^test\//.test(h.file)&&!(h.file===PAGE&&page()&&page().kind[h.line]==='style'));
    if(ours.length)hits=hits.filter(h=>!VENDOR.test(h.file));
    for(const h of hits){
      if(STRINGS.test(h.file))continue;                                    // a text is not a use of a name
      if(h.file===PAGE){
        const p=page();if(p&&p.kind[h.line]==='style')continue;            // the rule itself, not a use of it
        r.found=r.app=r.all=true;continue;
      }
      if(/^test\//.test(h.file)){r.found=true;r.tests.add(h.file);continue}
      const u=stmts(h.file);
      if(!u){r.found=r.app=r.all=true;continue}                            // does not parse: everything
      for(const s of u){
        if(!h.pos.some(p=>p>=s.a&&p<s.b))continue;                         // (no statement: a comment between them)
        r.found=true;
        if(kind==='id'&&s.decl&&s.decl.includes(token))continue;           // the table's own declaration
        r.app=true;
        if(s.name!=='*')add(h.file,s.name);
        else if(s.decl)s.decl.forEach(d=>take(of('id',d,seen)));
        else r.all=true;
      }
    }
    const out={found:r.found,app:r.app,all:r.all,units:{},tests:[...r.tests].sort()};
    for(const f in r.units)out.units[f]=[...r.units[f]].sort();
    if(top)memo[k]=out;                                                    // an inner answer may be cut short by `seen`
    return out;
  }
  return{of,show};
}

/* index.html by line: kind[n] is 'style' inside a <style> block, 'script' for
   a line that only loads a script, 'other' for the rest; css is every style
   block's text at its own line numbers (the rest blanked). Lines count from 1. */
function pageParts(html){
  const kind=[null],css=[];let inStyle=false;
  for(const l of html.split('\n')){
    if(inStyle){
      if(/<\/style>/i.test(l)){inStyle=false;kind.push('other');css.push('')}
      else{kind.push('style');css.push(l)}
      continue;
    }
    css.push('');
    if(/^\s*<style[^>]*>\s*$/i.test(l)){inStyle=true;kind.push('other')}
    else kind.push(/^\s*<script src="[^"]+"><\/script>\s*$/.test(l)?'script':/^\s*$/.test(l)?'blank':'other');
  }
  return{kind,css:css.join('\n')};
}
/* The rules of a stylesheet: {from,to,sel,inside} — a style rule, its selector
   and the rule around it; {from,to,at,inside} — an at-rule, a group (@media,
   @supports, @container, @layer, @scope: it holds rules) or `opaque`
   (@keyframes, @font-face …: nothing in it can be followed). Lines from the
   first of the selector to the closing brace. null: braces that do not pair. */
function cssRules(css){
  /* comments and quoted strings blanked, line for line: no brace or semicolon of theirs is read */
  css=css.replace(/\/\*[\s\S]*?\*\/|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g,m=>m.replace(/[^\n]/g,' '));
  const rules=[],stack=[];let line=1,start=0,startLine=1;
  for(let i=0;i<css.length;i++){
    const c=css[i];
    if(c==='\n'){line++;continue}
    if(c===';'||c==='}'||c==='{'){
      if(c==='{'){
        const pre=css.slice(start,i), from=startLine+(pre.match(/^\s*/)[0].match(/\n/g)||[]).length, text=pre.trim().replace(/\s+/g,' ');
        const inside=stack.length?stack[stack.length-1]:null, r={from,to:from,inside};
        if(inside&&inside.opaque){r.opaque=true;r.at=inside.at}
        else if(text[0]==='@'){r.at=text;if(!/^@(media|supports|container|layer|scope|starting-style)\b/.test(text))r.opaque=true}
        else r.sel=text;
        rules.push(r);stack.push(r);
      }else if(c==='}'){const r=stack.pop();if(!r)return null;r.to=line}
      start=i+1;startLine=line;
    }
  }
  return stack.length?null:rules;
}
/* The classes and ids that must be on the page for a selector to match
   anything: one set per alternative (a comma, or a choice inside :is() or
   :where()). What :has() looks for must be there too; what is inside :not()
   need not be. An alternative left with none ([] — `button`, `:root`, `*`)
   reaches anything. */
function selectorNeeds(sel){
  const split=str=>{const out=[];let depth=0,cur='';
    for(const c of str){if(c==='('||c==='[')depth++;else if(c===')'||c===']')depth--;
      if(c===','&&depth===0){out.push(cur);cur=''}else cur+=c}
    out.push(cur);return out};
  /* the first :is()/:where() opened into one selector per choice (":is(.a,.b) i" is ".a i, .b i");
     :has() is a need like any other (what it looks for must be there), so only its wrapper goes */
  const open=str=>{
    const m=/:(is|where|has)\(/.exec(str);if(!m)return[str];
    let depth=1,i=m.index+m[0].length;const from=i;
    for(;i<str.length&&depth;i++){if(str[i]==='(')depth++;else if(str[i]===')')depth--}
    const inner=str.slice(from,i-1), head=str.slice(0,m.index), tail=str.slice(i);
    return(m[1]==='has'?[' '+inner+' ']:split(inner)).map(x=>head+(m[1]==='has'?x:x.trim())+tail);
  };
  let alts=split(sel.replace(/"[^"]*"|'[^']*'/g,''));
  for(let guard=0;guard<6&&alts.some(a=>/:(is|where|has)\(/.test(a));guard++){
    alts=alts.flatMap(a=>open(a).flatMap(split));
    if(alts.length>64)return[[]];                                          // too many to follow: anything
  }
  return alts.map(a=>{
    let s=a,prev;
    do{prev=s;s=s.replace(/\[[^\[\]]*\]/g,'').replace(/:[\w-]+\([^()]*\)/g,'')}while(s!==prev);
    return[...new Set([...s.matchAll(/[.#](-?[_a-zA-Z][\w-]*)/g)].map(m=>m[1]))];
  });
}
/* A change to index.html → {all} or {tokens:[[class,…] per alternative]}: the
   lines it touched, each by what it is. A script line added is the new file's
   own business; one taken out, a line of markup, a rule with no class to go
   by, an at-rule nothing can follow: all. */
function pageChange(before,after,oldL,newL){
  const needs=[], within=(x,r)=>{for(let y=x;y;y=y.inside)if(y===r)return true;return false};
  for(const [html,lines,added] of [[before,oldL,false],[after,newL,true]]){
    if(!lines.length)continue;
    const p=pageParts(html);let rules;
    for(const n of lines){
      const k=p.kind[n];
      if(k==='blank'||(k==='script'&&added))continue;
      if(k!=='style')return{all:'line '+n+' of the page is not a style rule'};
      if(rules===undefined)rules=cssRules(p.css);
      if(!rules)return{all:'the stylesheet does not parse'};
      const hit=new Set();
      for(const r of rules){
        if(n<r.from||n>r.to)continue;
        if(r.opaque)return{all:(r.at||'an at-rule')+' has no selector to follow'};
        if(r.sel)hit.add(r);
        /* a group's own first line (its condition): every rule in it */
        else if(n===r.from)for(const x of rules)if(within(x,r)){if(x.opaque)return{all:r.at+' holds an at-rule nothing can follow'};if(x.sel)hit.add(x)}
      }
      for(const x of hit){
        /* a nested rule: its element also needs what the rules around it need */
        let need0=[];for(let y=x.inside;y;y=y.inside)if(y.sel){const o=selectorNeeds(y.sel);if(o.length===1)need0=need0.concat(o[0])}
        for(const alt of selectorNeeds(x.sel)){
          const need=[...new Set(alt.concat(need0))];
          if(!need.length)return{all:'the rule "'+x.sel.slice(0,60)+'" has no class or id'};
          needs.push(need);
        }
      }
    }
  }
  return{tokens:needs};
}
/* The keys of the texts on these lines of a data/strings/ file: ['area.name'],
   '*' for a line of a strings() call that is no entry, and the lines that are
   outside any strings() call (left to unitsAt). */
function stringKeys(src,lines){
  const keys=new Set(),rest=[];
  if(!acorn)return{keys:['*'],rest:[]};
  let ast;try{ast=acorn.parse(src,{ecmaVersion:'latest',sourceType:'script',locations:true})}catch(e){return{keys:['*'],rest:[]}}
  const calls=ast.body.filter(s=>s.type==='ExpressionStatement'&&s.expression.type==='CallExpression'&&s.expression.callee.type==='Identifier'&&s.expression.callee.name==='strings');
  for(const n of lines){
    const c=calls.find(s=>n>=s.loc.start.line&&n<=s.loc.end.line);
    if(!c){rest.push(n);continue}
    const [area,table]=c.expression.arguments;
    const props=area&&area.type==='Literal'&&table&&table.type==='ObjectExpression'?table.properties:null;
    const p=props&&props.filter(q=>n>=q.loc.start.line&&n<=q.loc.end.line);
    if(!props){keys.add('*');continue}                                    // not strings('area',{…}) as written everywhere
    const key=q=>q.type!=='Property'||q.computed||!(q.key.type==='Identifier'||q.key.type==='Literal')?'*':area.value+'.'+(q.key.type==='Identifier'?q.key.name:q.key.value);
    if(!p.length){
      /* The call's first line names the area: every text of it. Between the
         entries (a comment, a blank line) and after the last one: nothing. */
      if(n<=c.expression.arguments[1].loc.start.line)props.forEach(q=>keys.add(key(q)));
      continue;
    }
    for(const q of p)keys.add(key(q));
  }
  return{keys:[...keys],rest};
}

/* For one side of a change (commits a..b): {file: [units]} for every .js file,
   null for other files (they count whole). `git` is a function(...args)→stdout.
   A text, a CSS rule and a table are followed to the functions that use them
   (above): those functions are added under their own files, a test file that
   mentions the name is added whole (null), and the changed file itself is left
   with [] — nothing for a test whose page only loaded it, everything still for
   a test that read it itself (test/strings.test.js reads every strings file).
   opt.follow===false: the old answer, file by file. */
function unitsOfChange(git,a,b,files,opt){
  const out={},follow=!(opt&&opt.follow===false)&&!!acorn;
  /* opt.why: an array that is told, in words, each thing that could not be followed */
  const why=m=>{if(opt&&opt.why)opt.why.push(m)};
  const lost=(kind,t)=>kind+' '+t+' is used by code that runs at load';
  let fnd=null;const find=()=>fnd||(fnd=finder(git,b));
  const extra={},whole=new Set();
  const use=r=>{for(const f in r.units)(extra[f]=extra[f]||new Set()),r.units[f].forEach(n=>extra[f].add(n));r.tests.forEach(t=>whole.add(t))};
  const linesOf=f=>{
    const diff=git('diff','-U0','--no-color',a,b,'--',f),oldL=[],newL=[];
    for(const m of diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)){
      const os=+m[1],oc=m[2]==null?1:+m[2],ns=+m[3],nc=m[4]==null?1:+m[4];
      for(let i=0;i<oc;i++)oldL.push(os+i);
      for(let i=0;i<nc;i++)newL.push(ns+i);
    }
    return{oldL,newL};
  };
  const show=(rev,f)=>{try{return git('show',rev+':'+f)}catch(e){return null}};
  /* a changed table → its readers; false when it reaches everything */
  const tablesOk=(f,names)=>{for(const d of names){const r=find().of('id',d);if(r.all){why(f+': '+lost('the table',d));return false}use(r)}return true};
  for(const f of files){
    if(follow&&f===PAGE){
      const before=show(a,f),after=show(b,f);
      if(before==null||after==null){out[f]=null;continue}
      const {oldL,newL}=linesOf(f), ch=pageChange(before,after,oldL,newL);
      if(ch.all){why(f+': '+ch.all);out[f]=null;continue}
      let all=false;
      for(const need of ch.tokens){
        /* Of the classes the element needs, the one the fewest functions write.
           One that nothing writes — not in the app, not glued together, not in
           the page — is on no element: its rule cannot be seen. One only tests
           name picks those tests. */
        const got=need.map(t=>find().of('css',t)), dead=got.some(r=>!r.found);
        if(dead)continue;
        const app=got.filter(r=>r.app), rs=app.filter(r=>!r.all);
        if(app.length&&!rs.length){why(f+': '+need.map(t=>lost('the class',t)).join('; '));all=true;break}
        /* "Fewest" is by the tests that ran the writers when the caller can
           say (opt.reach, from the impact map): uiScreen writes k-headc and
           is one function that 350 tests ran; the ten that write pp were run
           by 100. Without a map, by the number of functions. */
        const size=r=>opt&&opt.reach?opt.reach(r.units):Object.values(r.units).reduce((s,x)=>s+x.length,0);
        /* The tests come with the class that was chosen, not with all of
           them: of `.pp-m .a` a test that looks at the rule names pp-m, and
           the word "a" stands in 850 test files. Where only tests name the
           classes, the one the fewest of them name. */
        if(rs.length)use(rs.sort((x,y)=>size(x)-size(y)||x.tests.length-y.tests.length)[0]);
        else got.slice().sort((x,y)=>x.tests.length-y.tests.length)[0].tests.forEach(t=>whole.add(t));
      }
      out[f]=all?null:[];continue;
    }
    if(!/\.(c|m)?js$/.test(f)){out[f]=null;continue}
    const {oldL,newL}=linesOf(f);
    const before=show(a,f), after=show(b,f);
    if(before==null||after==null){out[f]=['*'];continue}    // added or removed whole: count it whole
    if(follow&&STRINGS.test(f)){
      const ko=stringKeys(before,oldL),kn=stringKeys(after,newL),keys=[...new Set(ko.keys.concat(kn.keys))];
      const tables=new Set();
      let u=[...new Set(unitsAt(before,ko.rest,undefined,tables).concat(unitsAt(after,kn.rest,before,tables)))];
      let all=keys.includes('*')||u.includes('*');
      if(all)why(f+': a line that is not one text');
      else all=!tablesOk(f,tables);
      for(const k of keys){if(all)break;const r=find().of('key',k);if(r.all){why(f+': '+lost('the text',k));all=true}else use(r)}
      out[f]=all?['*']:u;continue;
    }
    if(follow&&/^public\//.test(f)){
      const tables=new Set();
      const u=[...new Set(unitsAt(before,oldL,undefined,tables).concat(unitsAt(after,newL,before,tables)))];
      if(u.includes('*'))why(f+': code that runs at load');
      out[f]=tablesOk(f,tables)?u:[...new Set(u.concat('*'))];continue;
    }
    out[f]=[...new Set(unitsAt(before,oldL).concat(unitsAt(after,newL,before)))];
  }
  for(const f in extra){if(out[f]===null)continue;out[f]=[...new Set((out[f]||[]).concat([...extra[f]]))]}
  for(const t of whole)out[t]=null;
  return out;
}
/* Their new code calling what we changed: for each unit of theirs (a..b)
   whose added lines name a function in `ours` ({file:[units]}), that unit is
   added to a copy of ours — so the tests that ran it count as touched by us. */
function bridge(git,a,b,files,ours){
  const mine=new Set(Object.values(ours).filter(Boolean).flat().filter(n=>n!=='*'));
  const out={};for(const k in ours)out[k]=ours[k]&&ours[k].slice();
  if(!mine.size)return out;
  for(const f of files){
    if(!/\.(c|m)?js$/.test(f))continue;
    const diff=git('diff','-U0','--no-color',a,b,'--',f);let after=null,n=0;
    for(const l of diff.split('\n')){
      const h=l.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);if(h){n=+h[1];continue}
      if(!/^\+(?!\+\+)/.test(l))continue;
      const line=n++;
      if(!(l.match(/[A-Za-z_$][\w$]*/g)||[]).some(w=>mine.has(w)))continue;
      if(after==null){try{after=git('show',b+':'+f)}catch(e){after=''}}
      out[f]=[...new Set((out[f]||[]).concat(unitsAt(after,[line])))];
    }
  }
  return out;
}
/* Could this change alter what this test sees?
   changed: [file] (whole files) or {file:[units]|null}; fns: the test's
   coverage {complete, served:[file], fn:{file:[names]}} or undefined. */
function affected(test,changed,deps,fns){
  const d=deps[test];
  if(!d)return true;                                   // never traced: run it
  const set=new Set(d), dirs=d.filter(x=>x.endsWith('/'));
  const units=Array.isArray(changed)?null:changed;
  const files=units?Object.keys(units):changed;
  const fn=fns&&fns.complete?fns:null, served=new Set(fn?fn.served:[]);
  return files.some(c=>{
    if(c===test)return true;
    if(!(set.has(c)||dirs.some(dir=>c.startsWith(dir)&&!c.slice(dir.length).includes('/'))))return false;
    const u=units&&units[c];
    if(!u||!fn||!served.has(c))return true;              // read whole, or nothing finer known
    if(!u.length)return false;                           // only loaded by the page, and nothing in it that runs changed
    if(!fn.fn[c])return true;                            // served, but not where page coverage watches (a worker's script; a trace older than the "(loaded)" mark)
    return u.includes('*')||u.some(n=>fn.fn[c].includes(n));
  });
}
module.exports={topUnits,unitsAt,unitsOfChange,bridge,affected,finder,pageParts,cssRules,selectorNeeds,pageChange,stringKeys};
