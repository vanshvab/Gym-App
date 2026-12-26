/* The domain files the plan to a start runs on, in one box, in the order of public/index.html. Not a test. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public'), HTML=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
const FILES=[...HTML.matchAll(/<script src="(js\/(?:core|domain|data)\/[^"]+)"/g)].map(m=>m[1]).filter(f=>!/data\/(strings|sync|api|i18n)/.test(f));
const SRC=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8'));
module.exports=function(names,edit){
  const mem={}, own={now:0};
  class FakeDate extends Date{constructor(...a){if(a.length)super(...a);else super(own.now)}static now(){return own.now}}
  const ctx={console,Math,Date:FakeDate,JSON,Object,Array,String,Number,Intl,navigator:{languages:['en-US']},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},style:{}}},window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=edit?SRC.map((s,i)=>edit(FILES[i],s)):SRC;
  vm.runInContext(src.join('\n;\n')+';globalThis.__x={get ST(){return ST},set ST(v){ST=v},zero(){STAMP_LAST=0},get PRIV(){return PRIV},'+names+'}',ctx);
  const X=ctx.__x;
  X.at=d=>{own.now=new Date(d+'T09:00:00').getTime()};
  X.fresh=d=>{X.at(d);X.zero();X.ST=X.blank();X.ST.activities=[];X.ST.sessions=[];X.ST.profile=Object.assign(X.ST.profile||{},{born:1990,bday:'1990-05-01'});return X};
  return X;
};
