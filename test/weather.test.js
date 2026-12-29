/* OVERHUMAN — when it is best to go outside (domain/weather.js, core/weather-place.js; Ivan, 28 Dec: «погода клас»).
   The forecasts are real, recorded from MET Norway on 28 Dec 2026 (test/fixtures/metno/, CC BY 4.0), and read through the
   Worker's own trimming. The expected hours are worked out by hand from the recorded figures, beside each test.
     node test/weather.test.js */
const fs=require('fs'),path=require('path'),boot=require('./start-plan-boot.js');
const FX=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','metno',f+'.json'),'utf8'));
const X=boot('blank,save,wxDay,wxSun,wxLight,wxFor,wxBetter,wxMayMove,wxSetPlace,wxKeep,wxMine,wxOn,wxOff,wxSwitchOff,wxOwner,wxWipe,wxpRead,WX,WX_HAZ,calPut,calGet,calSet,calMove,calSkip,calList,planMarksEdit,addDays,FUEL');
let pass=0,fail=0;const L=[],t=(n,f)=>L.push([n,f]);
const J=JSON.stringify, is=(a,b,m)=>{if(J(a)!==J(b))throw new Error((m?m+': ':'')+'got '+J(a)+' want '+J(b))}, ok=(c,m)=>{if(!c)throw new Error(m||'not so')}, near=(a,b,e,m)=>ok(Math.abs(a-b)<=e,(m||'')+' got '+a+' want '+b);
const NOW=Date.parse('2026-12-28T14:12:00Z');
(async()=>{
  const W=await import(path.join(__dirname,'..','worker','weather.js'));
  const fc={};['oslo','stad','alice','kyiv','tromso'].forEach(f=>{const j=FX(f).body;fc[f]=Object.assign(W.wxTrim(j),{lon:j.geometry.coordinates[0],lat:j.geometry.coordinates[1]})});
  const zone=z=>{process.env.TZ=z}, hm=x=>{const d=new Date(x);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
  const day=(f,sp,d,min,now)=>X.wxDay(fc[f].rows,sp,d,min,fc[f].lat,fc[f].lon,now||NOW), win=d=>d.win&&[hm(d.win.from),hm(d.win.to)], haz=d=>d.haz.map(h=>[h.k].concat(h.spans.map(s=>s.map(hm).join('-'))));

  t('winter in Oslo, a run of an hour and a half on Tuesday: 13:00-15:00, the two warmest hours, in the light',()=>{
    /* as felt 1.4 and -0.4 against a band from 4: (2.6+4.4)/2 = 3.5; 12-14 is (5.8+2.6)/2 = 4.2, 14-16 (4.4+5.7+4 dark)/2 more */
    zone('Europe/Oslo');const d=day('oslo','run','2026-12-29',90);is(win(d),['13:00','15:00']);near(d.win.cost,3.5,1e-9);near(d.win.f,0.5,1e-9);is(haz(d),[]);is(d.kind,'hours');
  });
  t('Wednesday in Oslo: snow at ten on ground frozen to -4, so ice from 10:00, and the three hours before it for a ride',()=>{
    /* 07: 10+4 = 14 and 4 dark, 08: 15.8+4, 09: 15.2 with the sun up at 9:19: (18+19.8+15.2)/3 = 17.67. The hourly forecast ends with the hour from 18 */
    zone('Europe/Oslo');const d=day('oslo','bike','2026-12-30',180);is(haz(d),[['ice','10:00-19:00']]);is(win(d),['07:00','10:00']);near(d.win.cost,53/3,1e-9);
  });
  t('wind on the coast at Stad: no bike until the gusts fall under 13.9, a run already from 13:00',()=>{
    /* gusts on Tuesday 14.9 at 14 and 15, 13.5 at 16, 12.1, 12.2, 13.2; thunder 47 % at 7, 40 and 33 % at 20 and 21 */
    zone('Europe/Oslo');const b=day('stad','bike','2026-12-29',120), r=day('stad','run','2026-12-29',120);
    is(haz(b),[['thunder','07:00-08:00','20:00-22:00'],['wind','07:00-16:00']]);is(win(b),['17:00','19:00']);
    is(haz(r)[1],['wind','07:00-08:00','09:00-12:00']);is(win(r),['13:00','15:00']);
  });
  t('that evening every daytime hour left has a gust: no window at all, and no invented one',()=>{zone('Europe/Oslo');const d=day('stad','bike','2026-12-28',120);is(d.win,null);is(d.cost,null)});
  t('a hot day in Alice Springs: only 06:30-08:30 for two hours, nothing for three; the half-hour zone keeps its half hours',()=>{
    /* 26.3 at 06:30, 30.1 at 07:30, 34.3 at 08:30 … 34.4 at 21:30 */
    zone('Australia/Darwin');is(win(day('alice','run','2026-12-29',120)),['06:30','08:30']);is(haz(day('alice','run','2026-12-29',120)),[['heat','08:30-21:30']]);is(win(day('alice','run','2026-12-29',180)),null);
  });
  t('Kyiv: a trace of snow on a morning of frost is ice until noon, not the whole mild day after it; no gusts are made up',()=>{
    /* 0.1 mm at 23 and at 00, frost 04-10, 0.2 mm of snow at 10, 0.1 at 11: 0.5 mm in the twelve hours before 11, 0.4 before 12 */
    zone('Europe/Kyiv');const d=day('kyiv','bike','2026-12-29',180);is(haz(d),[['ice','06:00-12:00']]);is(win(d),['13:00','16:00']);is(d.win.g,null);
  });
  t('further than the hourly forecast only the day is told, never hours',()=>{zone('Europe/Oslo');const d=day('oslo','bike','2027-01-01',180);is(d.kind,'day');is(d.win,null);ok(d.cost>0&&d.p>=1.4)});
  t('the polar night: Tromsø still has a best hour, though the sun does not rise',()=>{
    zone('Europe/Oslo');const s=X.wxSun('2026-12-29',fc.tromso.lat,fc.tromso.lon);is([s.rise,s.set,s.up],[null,null,false]);ok(day('tromso','run','2026-12-29',60).win);
  });
  t('sunrise and sunset: London on 21 June 2027 04:43 and 21:21 by the almanac, within two minutes',()=>{
    zone('Europe/London');const s=X.wxSun('2027-06-21',51.5,-0.13);near(s.rise,Date.parse('2027-06-21T03:43:00Z'),12e4,'rise');near(s.set,Date.parse('2027-06-21T20:21:00Z'),12e4,'set');
  });
  t('the days the clocks change keep their own hours: six in the morning is 05:00Z before and 04:00Z after',()=>{
    /* the recorded hours moved by whole days onto the last weekend of March and of October */
    zone('Europe/Oslo');const on=(from,to,d)=>{const by=Date.parse(to)-Date.parse(from), rows=fc.oslo.rows.map(r=>Object.assign({},r,{t:r.t+by}));return X.wxDay(rows,'run',d,60,59.9,10.8,rows[0].t)};
    const a=on('2026-12-29','2027-03-27','2027-03-27'), b=on('2026-12-29','2027-03-28','2027-03-28'), c=on('2026-12-29','2027-10-31','2027-10-31');
    is([a,b,c].map(d=>[new Date(d.rows[0].t).toISOString().slice(11,16),d.rows.length]),[['05:00',16],['04:00',16],['05:00',16]]);
  });
  t('of a day already begun only the hours to come are offered',()=>{zone('Europe/Oslo');const d=day('oslo','run','2026-12-29',60,Date.parse('2026-12-29T13:10:00Z'));ok(d.win.from>=Date.parse('2026-12-29T14:00:00Z'));is(hm(d.rows[0].t),'15:00')});

  /* ---------- a better day for the long one ---------- */
  const MON='2026-12-28', TUE='2026-12-29', WED='2026-12-30';
  const start=(f)=>{zone('Europe/Oslo');X.wxWipe();X.fresh(MON);X.wxSetPlace(59.91,10.75,'Oslo');X.wxKeep(59.91,10.75,{rows:fc[f||'oslo'].rows,upd:fc.oslo.upd,exp:NOW+18e5,at:NOW})};
  const long=(d,o)=>X.calPut(Object.assign({date:d,sport:'bike',kind:'long',dur:180},o)), to=x=>(X.wxBetter(X.calGet(x.id))||{}).date||null;
  t('the long ride stands on the icy Wednesday: Tuesday is offered, and nothing moves by itself',()=>{
    /* 17.67 against 10.27 on Tuesday (12-15: 11.8, 8.6, 10.4): 7.4, more than the 4 asked when the day has a hazard */
    start();const x=long(WED), was=J(X.ST);is(to(x),TUE);is(X.calGet(x.id).date,WED);is(J(X.ST),was,'reading wrote');
  });
  t('on the good day nothing is offered, nor for a short ride on the bad one',()=>{start();is(to(long(TUE)),null);is(to(long(WED,{kind:'easy',dur:45})),null)});
  t('not beside a hard day: intervals on Monday keep the long ride off Tuesday',()=>{start();X.calPut({date:MON,sport:'run',kind:'int',dur:50});is(to(long(WED)),null)});
  t('an easy run on Monday is no reason to refuse',()=>{start();X.calPut({date:MON,sport:'run',kind:'easy',dur:40});is(to(long(WED)),TUE)});
  t('not on a day marked as rest, nor on one that has its own ride, nor the day before a race',()=>{
    start();X.planMarksEdit()[TUE]={on:false,at:1};is(to(long(WED)),null);
    start();X.calPut({date:TUE,sport:'bike',kind:'easy',dur:40});is(to(long(WED)),null);
    start();X.calPut({date:WED,sport:'run',kind:'race',dist:10});is(X.wxMayMove(long('2026-12-31'),TUE),null);
  });
  t('a race is never moved, a workout left out is not spoken of',()=>{start();is(to(X.calPut({date:WED,sport:'bike',kind:'race',dist:100})),null);const x=long(WED);X.calSkip(x.id,true);is(to(x),null)});
  t('never another week: Sunday\'s ride is not sent to the Monday after it',()=>{start();const x=long('2027-01-02'), b=X.wxBetter(X.calGet(x.id));ok(!b||b.date<='2027-01-03'&&b.date>=MON)});

  /* ---------- what is known, and when it is silence ---------- */
  t('a forecast older than 18 hours says nothing; further than five days says nothing; no place says nothing',()=>{
    start();ok(X.wxFor('run',TUE,60));is(X.wxFor('run',X.addDays(MON,6),60),null);is(X.wxFor('gym',TUE,60),null);X.at(WED);is(X.wxFor('run',WED,60),null);X.at(MON);X.wxSwitchOff();is(X.wxFor('run',TUE,60),null);
  });
  t('the place is kept to a hundredth of a degree and outside everything that is sent or saved with the account',()=>{
    start();X.wxSetPlace(59.91273,10.74609,'');is([X.wxMine().lat,X.wxMine().lon],[59.91,10.75]);ok(J(X.ST).indexOf('59.9')<0&&J(X.ST).indexOf('weather')<0,'the place is in the state');
  });
  t('switched off: the place and the forecast are deleted; a reply for a place left behind is dropped',()=>{
    start();X.wxSwitchOff();is(X.wxMine(),{on:false});ok(X.wxOff()&&!X.wxOn());is(X.wxKeep(59.91,10.75,{rows:[1]}),false);X.wxSetPlace(50.45,30.52,'Kyiv');is(X.wxKeep(59.91,10.75,{rows:[1]}),false);is(X.wxMine().fc,null);
  });
  t('the rain of the hours gone is kept for gear: the day after the Oslo forecast was issued, summed by hand off MET\'s own body',()=>{
    /* MET's next_1_hours.precipitation_amount from 14:00Z on the 28th to 24 h after the issue, by the day in Oslo; each hour once */
    zone('Europe/Oslo');X.wxWipe();X.wxSetPlace(59.91,10.75,'Oslo');const old={rows:fc.oslo.rows,upd:fc.oslo.upd,exp:NOW+18e5,at:NOW};X.wxKeep(59.91,10.75,old);
    X.at('2026-12-30');const now=Date.parse('2026-12-30T08:00:00Z');ok(now>fc.oslo.upd+24*36e5,'the clock is past the day after');
    X.wxKeep(59.91,10.75,old);X.wxKeep(59.91,10.75,{rows:[],upd:now,exp:now+18e5,at:now});   // the same forecast twice: each hour once
    const want={};FX('oslo').body.properties.timeseries.forEach(x=>{const t=Date.parse(x.time), h=x.data.next_1_hours;if(!h||t<fc.oslo.upd||t>=fc.oslo.upd+24*36e5)return;
      const d=new Date(t), k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');want[k]=want[k]||{p:0,h:0};want[k].p+=h.details.precipitation_amount;want[k].h++});
    const w=X.wxMine().wet;is(Object.keys(w).sort(),Object.keys(want).sort());Object.keys(want).forEach(k=>{near(w[k].p,want[k].p,0.051,k);is(w[k].h,want[k].h,k)});
    X.wxSetPlace(60.39,5.32,'Bergen');is(Object.keys(X.wxMine().wet).sort(),Object.keys(want).sort(),'a new place keeps the days gone');X.wxSwitchOff();is(X.wxMine().wet,undefined,'switched off: gone');
  });
  t('one owner\'s place never passes to another account; signed out into an account it goes along',()=>{
    start();X.wxOwner('','anna');is(Object.keys(X.wxpRead()),['anna']);X.wxOwner('anna','bohdan');is(Object.keys(X.wxpRead()),['anna']);X.wxWipe();is(X.wxpRead(),{});
  });
  t('ice is not claimed from frost alone, and the bounds are the registered ones',()=>{
    zone('Europe/Oslo');const d=day('oslo','bike','2026-12-30',60);ok(d.rows.filter(r=>r.t<Date.parse('2026-12-30T09:00:00Z')).every(r=>r.hz.length===0));
    is([X.WX_HAZ.GUST.bike,X.WX_HAZ.GUST.run,X.WX_HAZ.HEAT,X.WX_HAZ.COLD,X.WX_HAZ.RAIN],[13.9,17.2,32,-28,7.6]);
  });
  for(const [n,f] of L){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
