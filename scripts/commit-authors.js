#!/usr/bin/env node
/* Whose name a commit carries, checked before it leaves (Ivan, 25 Dec 2026).

   GitHub ties every address on a commit to an account and lists it under
   Contributors. A commit signed with a test address (x@x, #360) put a
   stranger there, and main's history is not rewritten, so it stays. So the
   author, the committer and every Co-authored-by of each commit on the branch
   must be one of ALLOWED; scripts/ship-pr.sh stops on anything else.

     node scripts/commit-authors.js [RANGE]     default origin/main..HEAD; exit 1 and what to do
     node scripts/commit-authors.js --fix-head  puts HEAD right (the command the stop prints runs it) */
const {execFileSync}=require('child_process');
const ALLOWED=[
  'noreply@anthropic.com',                                        // Claude
  '96187803+vanshvab@users.noreply.github.com',                   // Ivan, GitHub's public no-reply address
  'noreply@github.com',                                           // GitHub's own merges
  '41898282+github-actions[bot]@users.noreply.github.com',        // GitHub Actions
  'github-actions[bot]@users.noreply.github.com',
];
const git=(a,o)=>execFileSync('git',a,Object.assign({encoding:'utf8',maxBuffer:64*1024*1024},o));
const ok=mail=>ALLOWED.includes(String(mail).trim().toLowerCase());
const CO=/^\s*co-authored-by\s*:\s*(.*)$/i;
const coMail=v=>{const m=/<([^<>]*)>\s*$/.exec(v);return m?m[1]:v};
const badCo=line=>{const m=CO.exec(line);return !!m&&!ok(coMail(m[1]))};

/* -> [{sha, subject, what, mail}] for every address that is not allowed */
function wrong(range){
  const out=[];
  git(['log','-z','--format=%h%n%ae%n%ce%n%B',...range]).split('\0').filter(Boolean).forEach(c=>{
    const [sha,ae,ce,...body]=c.split('\n'), add=(what,mail)=>out.push({sha,subject:body[0]||'',what,mail});
    if(!ok(ae))add('author',ae);
    if(!ok(ce))add('committer',ce);
    body.forEach(l=>{if(badCo(l))add('Co-authored-by',coMail(CO.exec(l)[1]))});
  });
  return out;
}

if(process.argv[2]==='--fix-head'){
  const bad=wrong(['-1','HEAD']);
  if(bad.length){
    const msg=git(['log','-1','--format=%B']).split('\n').filter(l=>!badCo(l)).join('\n');
    const env=Object.assign({},process.env);   // a test address in the environment would win over -c
    ['GIT_AUTHOR_NAME','GIT_AUTHOR_EMAIL','GIT_AUTHOR_DATE','GIT_COMMITTER_NAME','GIT_COMMITTER_EMAIL'].forEach(k=>delete env[k]);
    git(['-c','user.name=Claude','-c','user.email=noreply@anthropic.com','commit','-q','--amend','--allow-empty']
      .concat(bad.some(b=>b.what==='author')?['--reset-author']:[],['-F','-']),{input:msg,env});
  }
  process.exit(0);
}
const bad=wrong([process.argv[2]||'origin/main..HEAD']);
if(bad.length){
  console.log('Commits signed with an address that is not ours. GitHub would list its owner under Contributors for good:');
  bad.forEach(b=>console.log('  '+b.sha+'  '+b.what+' <'+b.mail+'>  '+b.subject.slice(0,70)));
  console.log(`
To put it right (the work itself does not change):
  1. sign the next ones properly:
       git config user.name Claude && git config user.email noreply@anthropic.com
       unset GIT_AUTHOR_NAME GIT_AUTHOR_EMAIL GIT_COMMITTER_NAME GIT_COMMITTER_EMAIL
  2. sign these again and drop the foreign Co-authored-by lines:
       git rebase --rebase-merges --exec 'node scripts/commit-authors.js --fix-head' origin/main
  3. run scripts/ship-pr.sh again
Allowed: ${ALLOWED.join(', ')}`);
  process.exit(1);
}
