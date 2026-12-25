/* "My API" for the screens' tests: the answers as worker/own-api.js gives them (ownApiList), and each screen as the
   lint, the map and the pictures open it. The key is made up and opens nothing. */
const KEY='ohk_'+'7c1f40b2e96d85a3'.repeat(4), URL='https://overhuman.app/api/v1/', AT=Date.UTC(2026,11,20);
const keys=n=>[{id:'k1',name:'Моя таблиця',health:true,since:AT,used:'2026-12-24'},{id:'k2',name:'Budget script',health:false,since:AT,used:null},{id:'k3',name:'Home server',health:false,since:AT,used:'2026-12-25'}].slice(0,n);
const stat=n=>'OASTAT='+JSON.stringify({url:URL,max:3,keys:keys(n)})+';';
const at=s=>"TAB='me';NAV=[{screen:'dataio',params:{}},{screen:'ownapi',params:{}}"+(s?",{screen:'"+s+"',params:{}}":'')+'];';
const SCREENS=[
  {id:'ownapi keys',go:stat(2)+at()},
  {id:'ownapi full',go:stat(3)+at()},
  {id:'ownapi first',go:stat(0)+at()},
  {id:'ownapi new',go:stat(1)+at('ownapiNew')},
  {id:'ownapi key',go:"OAKEY={name:'Моя таблиця',key:'"+KEY+"'};"+at('ownapiKey')},
];
module.exports={KEY,URL,keys,stat,at,SCREENS};
