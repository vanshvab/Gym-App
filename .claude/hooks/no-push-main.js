#!/usr/bin/env node
/* PreToolUse hook (Bash): refuse a direct push to main.
   Main takes only pull requests whose required check `ci` is green (ruleset
   main-gate, claude/decisions/2026-12-14-ci-gate.md). Ship with
   scripts/ship-pr.sh — it pushes a pr/… branch, never main.
   Refused: a git push whose destination is main (main, HEAD:main, +main,
   refs/heads/main), --all / --mirror, a push with no refspec while the checkout
   is on main, and a gh api call that writes refs/heads/main.
   Exit 2 = blocked; the reason goes to Claude on stderr. */
const {execSync}=require('child_process');

/* Simple commands of a shell line, quote-aware: a ; && || | or newline inside
   quotes is text (a commit message that says "git push to main" is not a push). */
function commands(s){
  const out=[]; let cur=[], tok=null, i=0;
  const end=()=>{ if(tok!==null){cur.push(tok);tok=null} };
  const cut=()=>{ end(); if(cur.length)out.push(cur); cur=[] };
  while(i<s.length){
    const c=s[i];
    if(c==='"'||c==="'"){ const j=s.indexOf(c,i+1)<0?s.length:s.indexOf(c,i+1); let k=i+1, t='';
      if(c==='"'){ for(;k<s.length&&s[k]!=='"';k++){ if(s[k]==='\\'&&k+1<s.length)k++; t+=s[k] } }
      else { t=s.slice(i+1,j); k=j }
      tok=(tok||'')+t; i=k+1; continue }
    if(c==='\\'&&i+1<s.length){ tok=(tok||'')+s[i+1]; i+=2; continue }
    if(/[;|&\n]/.test(c)){ cut(); i++; continue }
    if(/\s/.test(c)){ end(); i++; continue }
    tok=(tok||'')+c; i++;
  }
  cut(); return out;
}
const isMain=ref=>{ let d=ref.replace(/^\+/,''); if(d.includes(':'))d=d.split(':').pop(); d=d.replace(/^refs\/heads\//,''); return d==='main' };
function branchHere(cwd){ try{ return execSync('git branch --show-current',{cwd,stdio:['ignore','pipe','ignore']}).toString().trim() }catch(e){ return '' } }

function verdict(cmd,cwd){
  // each simple command of a && / ; / | chain
  for(const w of commands(cmd)){
    let g=0; while(g<w.length&&/^\w+=/.test(w[g]))g++;          // VAR=x git push …
    if(['sudo','command','exec','env','timeout','nohup'].includes(w[g]))g++;
    if(w[g-1]==='timeout'&&/^\d/.test(w[g]||''))g++;
    if(w[g]==='git'){
      let i=g+1;
      while(i<w.length&&/^-/.test(w[i])){ if(['-C','-c','--git-dir','--work-tree'].includes(w[i]))i++; i++ }
      if(w[i]==='push'){
        const opts=[], pos=[];
        for(let k=i+1;k<w.length;k++){
          if(/^-/.test(w[k])){ opts.push(w[k]); if(/^(-o|--push-option|--repo|--receive-pack|--exec)$/.test(w[k]))k++ }
          else pos.push(w[k]);
        }
        if(opts.some(o=>o==='--all'||o==='--mirror'||o==='--branches'))return 'git push --all / --mirror would push main';
        const refs=pos.slice(1);
        if(refs.some(isMain))return 'git push to main';
        if(!refs.length&&branchHere(cwd)==='main')return 'git push with no branch named while this checkout is on main';
      }
    }
    if(w[g]==='gh'&&w[g+1]==='api'&&w.some(x=>/git\/refs\/heads\/main\b|refs\/heads\/main\b/.test(x))&&w.some(x=>/^(PATCH|POST|PUT|DELETE)$/i.test(x)))
      return 'gh api writing refs/heads/main';
  }
  return '';
}

if(require.main===module){
  let raw=''; process.stdin.on('data',d=>raw+=d).on('end',()=>{
    let j={}; try{ j=JSON.parse(raw) }catch(e){ process.exit(0) }
    const cmd=(j.tool_input&&j.tool_input.command)||'';
    const why=verdict(cmd,j.cwd||process.cwd());
    if(why){
      process.stderr.write('BLOCKED: '+why+'. Main takes only pull requests with a green `ci` check. Ship with scripts/ship-pr.sh "English message" [paths…] (CLAUDE.md, Before pushing).\n');
      process.exit(2);
    }
    process.exit(0);
  });
}
module.exports={verdict};
