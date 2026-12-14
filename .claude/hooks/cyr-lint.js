#!/usr/bin/env node
/* PostToolUse hook (Edit / MultiEdit / Write): Cyrillic in public/js/ui and
   public/js/domain. English is the source language (CLAUDE.md, rule 0): a text
   a person reads is a t('area.key') key with its English and Ukrainian in
   public/js/data/strings/. Uses the same scanner and baseline as
   test/cyrillic-literals.test.js, so only a literal the baseline does not hold
   (a new line of Ukrainian, or an old one reworded) is reported — the edit
   stays, Claude is told at once instead of at the red test.
   Exit 2 = report to Claude on stderr. */
const fs=require('fs'),path=require('path');

function check(file,root){
  const rel=path.relative(path.join(root,'public','js'),path.resolve(root,file)).split(path.sep).join('/');
  if(!/^(ui|domain)\/.+\.m?js$/.test(rel)||!fs.existsSync(path.resolve(root,file)))return [];
  const S=require(path.join(root,'scripts','cyr-scan.js'));
  const list=S.scan(fs.readFileSync(path.resolve(root,file),'utf8'));
  if(!list.length)return [];
  const base=S.readJson(S.LIT_BASE);
  return S.newLiterals({[rel]:{list}},base);
}

if(require.main===module){
  let raw=''; process.stdin.on('data',d=>raw+=d).on('end',()=>{
    let j={}; try{ j=JSON.parse(raw) }catch(e){ process.exit(0) }
    const file=j.tool_input&&(j.tool_input.file_path||j.tool_input.path); if(!file)process.exit(0);
    const root=process.env.CLAUDE_PROJECT_DIR||j.cwd||process.cwd();
    let bad=[]; try{ bad=check(file,root) }catch(e){ process.exit(0) }
    if(bad.length){
      process.stderr.write('Cyrillic in screen/domain code (rule 0, English first) — not in test/cyrillic-literals.baseline.json:\n  '+
        bad.slice(0,10).join('\n  ')+(bad.length>10?'\n  … and '+(bad.length-10)+' more':'')+
        '\nMake each a t(\'area.key\') key: English first, Ukrainian beside it, in public/js/data/strings/<area>.js. '+
        'Ukrainian that must stay in code (a letter range, a language detector) takes a `cyr-ok <why>` comment on its line.\n');
      process.exit(2);
    }
    process.exit(0);
  });
}
module.exports={check};
