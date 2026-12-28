/* Signing in with Google, run as real code.

   worker/oauth.js is a module, so it is loaded and executed here rather
   than lifted out with a regular expression: the thing under test is the
   thing that ships. D1 and the network are stood in for, because the point
   is the decisions this file makes, not Google's uptime.

   The negative cases are the reason the file exists. A sign-in that works
   is easy; what matters is that an unverified address cannot take over an
   account, that a replayed callback cannot sign anybody in twice, and that
   a token never has to travel in a URL.                                   */
const fs=require('fs'),path=require('path');

/* ---------- a small D1 ----------
   Tables as maps, and only the statements this file issues. It reports
   meta.changes honestly, because the single-use guarantee is built on
   UPDATE ... WHERE used_at IS NULL returning how many rows it touched. */
function makeDB(){
  const t={identities:new Map(),oauth_flow:new Map(),oauth_exchange:new Map(),users:new Map()};
  const db={t,
    batch:async()=>{},
    prepare(sql){
      const st={sql,args:[],bind(...a){st.args=a;return st}};
      st.run=async()=>{
        const a=st.args;
        if(/INSERT INTO oauth_flow/.test(sql)){
          t.oauth_flow.set(a[0],{state:a[0],provider:a[1],verifier:a[2],origin:a[3],
            created_at:a[4],expires_at:a[5],used_at:null});
          return{meta:{changes:1}};
        }
        if(/UPDATE oauth_flow SET used_at/.test(sql)){
          const r=t.oauth_flow.get(a[1]);
          if(!r||r.provider!==a[2]||!(r.expires_at>a[0]))return{meta:{changes:0}};
          /* The conditions are read off the statement, not assumed. Written
             the other way round this stub enforced single use itself, and
             the test that proves a replayed callback is refused passed with
             the guarantee deleted from the code — a test that cannot fail
             is worse than no test. */
          if(/used_at IS NULL/.test(sql)&&r.used_at!==null)return{meta:{changes:0}};
          r.used_at=a[0];return{meta:{changes:1}};
        }
        if(/INSERT INTO oauth_exchange/.test(sql)){
          t.oauth_exchange.set(a[0],{code_hash:a[0],user_id:a[1],expires_at:a[2],used_at:null});
          return{meta:{changes:1}};
        }
        if(/UPDATE oauth_exchange SET used_at/.test(sql)){
          const r=t.oauth_exchange.get(a[1]);
          if(!r||!(r.expires_at>a[0]))return{meta:{changes:0}};
          if(/used_at IS NULL/.test(sql)&&r.used_at!==null)return{meta:{changes:0}};
          r.used_at=a[0];return{meta:{changes:1}};
        }
        if(/INSERT OR IGNORE INTO identities/.test(sql)){
          const k=a[0]+'|'+a[1];
          if(!t.identities.has(k))t.identities.set(k,{provider:a[0],subject:a[1],user_id:a[2],email:a[3]});
          return{meta:{changes:1}};
        }
        if(/DELETE FROM identities/.test(sql)){t.identities.delete(a[0]+'|'+a[1]);return{meta:{changes:1}}}
        if(/UPDATE users SET name/.test(sql)){
          const u=t.users.get(a[1]);if(u)u.name=a[0];return{meta:{changes:1}};
        }
        if(/DELETE FROM oauth_/.test(sql))return{meta:{changes:0}};
        return{meta:{changes:0}};
      };
      st.first=async()=>{
        const a=st.args;
        if(/FROM oauth_flow WHERE state/.test(sql))return t.oauth_flow.get(a[0])||null;
        if(/FROM identities WHERE provider/.test(sql))return t.identities.get(a[0]+'|'+a[1])||null;
        if(/FROM oauth_exchange WHERE code_hash/.test(sql))return t.oauth_exchange.get(a[0])||null;
        if(/FROM users WHERE id/.test(sql))return t.users.get(a[0])||null;
        return null;
      };
      return st;
    }};
  return db;
}

/* Google, scripted. */
let TOKEN_REPLY=null, TOKEN_CALLS=[];
async function fakeFetch(url,opt){
  TOKEN_CALLS.push({url,body:opt&&opt.body});
  if(TOKEN_REPLY==='down')return{ok:false,status:500,json:async()=>({})};
  if(TOKEN_REPLY==='unreachable')throw new TypeError('fetch failed');
  return{ok:true,status:200,json:async()=>TOKEN_REPLY};
}
/* An unsigned JWT with the claims a test wants: the module checks the
   claims and not the signature, which is allowed because the token came
   straight back from the token endpoint over TLS. */
function b64url(s){return Buffer.from(s,'utf8').toString('base64')
  .replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function idToken(claims){
  return b64url('{"alg":"RS256"}')+'.'+b64url(JSON.stringify(claims))+'.sig';
}
const CLIENT='client-123.apps.googleusercontent.com';
function claims(over){
  return Object.assign({iss:'https://accounts.google.com',aud:CLIENT,
    exp:Math.floor(Date.now()/1000)+600,sub:'g-sub-1',
    email:'Ivan@Example.com',email_verified:true,name:'Ivan'},over||{});
}

/* ---------- load the module for real ----------
   As an ES module, the way the Worker loads it (it imports worker/lib/ since
   D2), with fetch pointed at the fake providers above. */
let O=null;
const SRC=fs.readFileSync(path.join(__dirname,'..','worker','oauth.js'),'utf8');


let pass=0,fail=0;
const T=[];
function t(n,f){T.push([n,f])}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);
  if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

function makeEnv(){
  const db=makeDB();
  return {DB:db,GOOGLE_CLIENT_ID:CLIENT,GOOGLE_CLIENT_SECRET:'shh'};
}
/* make: the date of birth was given already (POST auth/new), so an account may be made; without it none is (test/adults-only.test.js). */
const DEPS={make:true,
  async userForEmail(env,email){
    for(const u of env.DB.t.users.values())if(u.email===email)return u;
    const u={id:'u'+(env.DB.t.users.size+1),email,handle:'h'+(env.DB.t.users.size+1),name:null};
    env.DB.t.users.set(u.id,u);return u;
  },
  async userById(env,id){return env.DB.t.users.get(id)||null}
};
const URLof=s=>new URL(s);

/* ---------- leaving ---------- */

t('the trip out carries state and a PKCE challenge, and no secret',async()=>{
  const env=makeEnv();
  const r=await O.oauthStart(env,URLof('https://overhuman.app/api/auth/google/start'),'google');
  ok(!r.error,'started: '+r.error);
  const u=new URL(r.redirect);
  is(u.origin+u.pathname,'https://accounts.google.com/o/oauth2/v2/auth');
  is(u.searchParams.get('client_id'),CLIENT);
  is(u.searchParams.get('redirect_uri'),'https://overhuman.app/api/auth/google/callback',
     'the address must match what is registered, character for character: ');
  is(u.searchParams.get('code_challenge_method'),'S256');
  ok(u.searchParams.get('code_challenge'),'a challenge is sent');
  ok(u.searchParams.get('state'),'and a state');
  ok(r.redirect.indexOf('shh')<0,'the client secret never leaves the server');
  /* the verifier is kept here and not sent */
  const row=[...env.DB.t.oauth_flow.values()][0];
  ok(row&&row.verifier,'the verifier is written down');
  ok(u.searchParams.get('code_challenge')!==row.verifier,'and it is the hash that travels, not the verifier');
});

t('the address to come back to is built from the request, never from the caller',()=>{
  /* A redirect a caller can choose is an open redirect. There is no input
     for one, which is the point; this reads the source to keep it that way. */
  ok(!/searchParams\.get\(['"](return|next|redirect|continue)/.test(SRC),
     'something now reads a redirect target from the query string');
});

t('with no client configured it says so instead of half working',async()=>{
  const env=makeEnv();delete env.GOOGLE_CLIENT_SECRET;
  const r=await O.oauthStart(env,URLof('https://overhuman.app/api/auth/google/start'),'google');
  is(r.status,503);ok(/Google/.test(r.error));
});

/* ---------- the ID token ---------- */

t('a token for another application is refused',()=>{
  const r=O.oaReadIdToken(idToken(claims({aud:'someone-else'})),CLIENT,
    {iss:['https://accounts.google.com']},Date.now());
  ok(r.error,'accepted a token minted for another app');
});
t('a token from another issuer is refused',()=>{
  const r=O.oaReadIdToken(idToken(claims({iss:'https://evil.example'})),CLIENT,
    {iss:['https://accounts.google.com']},Date.now());
  ok(r.error,'accepted a token from another issuer');
});
t('an expired token is refused',()=>{
  const r=O.oaReadIdToken(idToken(claims({exp:Math.floor(Date.now()/1000)-10})),CLIENT,
    {iss:['https://accounts.google.com']},Date.now());
  ok(r.error,'accepted an expired token');
});
t('an address Google has not verified is refused',()=>{
  /* The rule the whole design rests on: let this through and anyone who can
     register the address at a careless provider walks into the account. */
  const r=O.oaReadIdToken(idToken(claims({email_verified:false})),CLIENT,
    {iss:['https://accounts.google.com']},Date.now());
  ok(r.error,'an unverified address was accepted');
  ok(/підтвердив/.test(r.error),'and the reason says so: '+r.error);
});
t('a good token gives the address in lower case',()=>{
  const r=O.oaReadIdToken(idToken(claims()),CLIENT,{iss:['https://accounts.google.com']},Date.now());
  is(r.email,'ivan@example.com','addresses differing only in case are one account: ');
  is(r.sub,'g-sub-1');
});

/* ---------- coming back ---------- */

async function roundTrip(env,over,sub){
  const s=await O.oauthStart(env,URLof('https://overhuman.app/api/auth/google/start'),'google');
  const state=new URL(s.redirect).searchParams.get('state');
  TOKEN_REPLY={id_token:idToken(claims(Object.assign(sub?{sub:sub}:{},over||{})))};
  const back=URLof('https://overhuman.app/api/auth/google/callback?code=abc&state='+state);
  return {state,r:await O.oauthCallback(env,back,'google',DEPS,state)};
}

t('a whole sign-in, and the token is not in the address',async()=>{
  const env=makeEnv();
  TOKEN_CALLS=[];
  const {r}=await roundTrip(env);
  ok(!r.error,'signed in: '+r.error);
  const u=new URL(r.redirect);
  is(u.origin,'https://overhuman.app','home, to the origin it left from: ');
  const once=u.searchParams.get('signin');
  ok(once,'carries a one-time code');
  /* Nothing that is worth stealing is in that address or in the table. */
  const row=[...env.DB.t.oauth_exchange.values()][0];
  ok(row&&!row.token,'no session token is written down');
  ok([...env.DB.t.oauth_exchange.keys()][0]!==once,'and the code is stored hashed, not as it travels');
  /* the verifier went to Google, the secret with it, over a POST */
  const sent=TOKEN_CALLS[0];
  ok(/code_verifier=/.test(sent.body),'PKCE verifier sent on the exchange');
  ok(/client_secret=shh/.test(sent.body),'and the secret, server to server');
});

t('the same callback cannot be used twice',async()=>{
  const env=makeEnv();
  const s=await O.oauthStart(env,URLof('https://overhuman.app/api/auth/google/start'),'google');
  const state=new URL(s.redirect).searchParams.get('state');
  TOKEN_REPLY={id_token:idToken(claims())};
  const back=URLof('https://overhuman.app/api/auth/google/callback?code=abc&state='+state);
  const a=await O.oauthCallback(env,back,'google',DEPS,state);
  ok(!a.error,'first time works');
  const b=await O.oauthCallback(env,back,'google',DEPS,state);
  ok(b.error,'a replayed callback signed somebody in again');
});

t('a callback with a state nobody issued is refused',async()=>{
  const env=makeEnv();
  TOKEN_REPLY={id_token:idToken(claims())};
  const r=await O.oauthCallback(env,
    URLof('https://overhuman.app/api/auth/google/callback?code=abc&state=invented'),'google',DEPS,'invented');
  ok(r.error,'an invented state was accepted');
  is(TOKEN_CALLS.length>=0,true);
});

t('Google refusing is not a sign-in',async()=>{
  const env=makeEnv();
  const r=await O.oauthCallback(env,
    URLof('https://overhuman.app/api/auth/google/callback?error=access_denied&state=x'),'google',DEPS);
  ok(r.error,'a refusal was treated as a sign-in');
});

t('the token endpoint being down is not a sign-in',async()=>{
  const env=makeEnv();
  const s=await O.oauthStart(env,URLof('https://overhuman.app/api/auth/google/start'),'google');
  const state=new URL(s.redirect).searchParams.get('state');
  TOKEN_REPLY='down';
  const r=await O.oauthCallback(env,
    URLof('https://overhuman.app/api/auth/google/callback?code=abc&state='+state),'google',DEPS,state);
  ok(r.error,'a failed exchange signed somebody in');
  is(r.status,502);
});


/* ---------- B5: a callback opened in a browser that did not start it ----------
   The state proved the server issued it, not to whom. Someone could start a
   sign-in with their own Google account, stop at the callback URL, and get
   another person to open it: that person would be signed in to the
   attacker's account and log their training into it (login CSRF). The start
   now pins the state to the browser in an HttpOnly cookie, and the callback
   refuses a state its own browser does not hold — before spending it. */
t('a callback without the starting browser\'s cookie signs nobody in',async()=>{
  const env=makeEnv();
  const s=await O.oauthStart(env,URLof('https://overhuman.app/api/auth/google/start'),'google');
  const state=new URL(s.redirect).searchParams.get('state');
  is(s.state,state,'the start hands back the state to pin');
  TOKEN_REPLY={id_token:idToken(claims())};
  TOKEN_CALLS=[];
  const back=URLof('https://overhuman.app/api/auth/google/callback?code=abc&state='+state);
  const none=await O.oauthCallback(env,back,'google',DEPS,'');
  ok(none.error,'no cookie: refused'); is(none.status,400);
  const other=await O.oauthCallback(env,back,'google',DEPS,'f'.repeat(64));
  ok(other.error,'another flow\'s cookie: refused');
  is(TOKEN_CALLS.length,0,'Google was never asked to trade the code');
  const mine=await O.oauthCallback(env,back,'google',DEPS,state);
  ok(!mine.error,'the browser that started it can still finish: '+mine.error);
});
t('the cookie is read only in its own shape',()=>{
  const st='a'.repeat(64);
  is(O.oaStateFromCookie('x=1; '+O.OA_STATE_COOKIE+'='+st+'; y=2'),st);
  is(O.oaStateFromCookie('x'+O.OA_STATE_COOKIE+'='+st),'','a cookie whose name only ends the same is not it');
  is(O.oaStateFromCookie(O.OA_STATE_COOKIE+'=<script>'),'');
  is(O.oaStateFromCookie(undefined),'');
});

t('Google unreachable is a reason on the sign-in screen, not a 500',async()=>{
  /* fetch() throwing (no network, DNS, the 10 s timeout) used to escape the
     callback, and the Worker's catch turned it into a 500 page. */
  const env=makeEnv();
  const s=await O.oauthStart(env,URLof('https://overhuman.app/api/auth/google/start'),'google');
  TOKEN_REPLY='unreachable';
  const r=await O.oauthCallback(env,
    URLof('https://overhuman.app/api/auth/google/callback?code=abc&state='+s.state),'google',DEPS,s.state);
  ok(r.error,'nobody signed in'); is(r.status,502);
});

/* ---------- which person ---------- */

t('the same Google account is the same person twice',async()=>{
  const env=makeEnv();
  await roundTrip(env);
  const n=env.DB.t.users.size;
  await roundTrip(env);
  is(env.DB.t.users.size,n,'a second sign-in made a second account: ');
});

t('an address already signed in by code becomes one account, not two',async()=>{
  const env=makeEnv();
  /* The person signed in with the emailed code first. */
  const first=await DEPS.userForEmail(env,'ivan@example.com');
  await roundTrip(env);
  is(env.DB.t.users.size,1,'Google made a second account for the same address: ');
  const link=[...env.DB.t.identities.values()][0];
  is(link.user_id,first.id,'and the link points at the account that already existed: ');
});

t('the link follows the subject, not the address',async()=>{
  /* Google can change the address on an account. The subject does not
     change, and it is what the link is on, so the person keeps their
     training rather than starting a new account. */
  const env=makeEnv();
  await roundTrip(env);
  const before=[...env.DB.t.users.values()][0];
  await roundTrip(env,{email:'ivan.new@example.com'});
  is(env.DB.t.users.size,1,'a changed address made a new account: ');
  const u=[...env.DB.t.users.values()][0];
  is(u.id,before.id,'same person: ');
});

t('two different Google accounts are two people',async()=>{
  const env=makeEnv();
  await roundTrip(env);
  await roundTrip(env,{email:'other@example.com'},'g-sub-2');
  is(env.DB.t.users.size,2,'two accounts were merged into one: ');
});

t('a name from Google fills an empty one and never overwrites a chosen one',async()=>{
  const env=makeEnv();
  await roundTrip(env);
  let u=[...env.DB.t.users.values()][0];
  is(u.name,'Ivan','the empty name was filled: ');
  u.name='Ваня';
  await roundTrip(env,{name:'Ivan Shvab'});
  is([...env.DB.t.users.values()][0].name,'Ваня','Google overwrote the name the person chose: ');
});

t('someone linked before they had a name gets it at the next sign-in',async()=>{
  const env=makeEnv();
  await roundTrip(env,{name:undefined});
  const u=()=>[...env.DB.t.users.values()][0];
  is(u().name,null,'no name was given: ');
  await roundTrip(env);
  is(u().name,'Ivan','a known link never got its name: ');
});

/* ---------- the trade ---------- */

t('the one-time code is traded once and then is worthless',async()=>{
  const env=makeEnv();
  const {r}=await roundTrip(env);
  const once=new URL(r.redirect).searchParams.get('signin');
  const a=await O.oauthExchange(env,once,DEPS);
  ok(!a.error&&a.user,'traded: '+a.error);
  const b=await O.oauthExchange(env,once,DEPS);
  ok(b.error,'the same code was spent twice');
  is(b.status,401);
});

t('a code nobody issued buys nothing',async()=>{
  const env=makeEnv();
  const r=await O.oauthExchange(env,'invented',DEPS);
  ok(r.error);is(r.status,401);
});

t('a code that has timed out buys nothing',async()=>{
  const env=makeEnv();
  const {r}=await roundTrip(env);
  const once=new URL(r.redirect).searchParams.get('signin');
  /* A minute later. */
  [...env.DB.t.oauth_exchange.values()].forEach(x=>{x.expires_at=Date.now()-1});
  const e=await O.oauthExchange(env,once,DEPS);
  ok(e.error,'an expired code was accepted');
});

t('a code for an account that has gone buys nothing',async()=>{
  const env=makeEnv();
  const {r}=await roundTrip(env);
  const once=new URL(r.redirect).searchParams.get('signin');
  env.DB.t.users.clear();
  const e=await O.oauthExchange(env,once,DEPS);
  ok(e.error);is(e.status,401);
});

t('only Google’s own picture host is ever asked for a photo, and a name is cut like a typed one',()=>{
  const read=over=>O.oaReadIdToken(idToken(claims(over)),CLIENT,O.PROVIDERS.google,Date.now());
  is(read({picture:'https://lh3.googleusercontent.com/a/abc-DEF_1=s96-c'}).photo,'https://lh3.googleusercontent.com/a/abc-DEF_1=s256-c');
  for(const p of ['http://lh3.googleusercontent.com/a/x','https://lh3.googleusercontent.com.evil.example/a/x','https://evil.example/lh3.googleusercontent.com/a','https://lh3.googleusercontent.com@evil.example/a','https://127.0.0.1/a',7,null])
    is(read({picture:p}).photo,null);
  is(read({name:' '+'a'.repeat(60)}).name,'a'.repeat(40));is(read({name:'  '}).name,null);
});

(async()=>{
  globalThis.fetch=fakeFetch;
  O=await import(path.join(__dirname,'..','worker','oauth.js'));
  for(const [n,f] of T){
    try{await f();console.log('PASS '+n);pass++}
    catch(e){console.log('FAIL '+n+': '+e.message);fail++}
  }
  console.log('');
  console.log(pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
