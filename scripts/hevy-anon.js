#!/usr/bin/env node
/* De-identify a Hevy export for test/fixtures/real.
     node scripts/hevy-anon.js workout_data.csv measurement_data.csv
   writes hevy-ivan-full-anon.csv and hevy-measures-anon.csv next to the other
   real fixtures. The raw files are never kept in the repo.
   Same rule as the Garmin fixture: every date moves back by the same 210 days
   (30 whole weeks, so weekdays, order and gaps stay true). Notes and
   descriptions are dropped; titles, exercises, set types, weights, reps, RPE
   and every body number are exactly as logged. */
const fs=require('fs'),path=require('path');
const OUT=path.join(__dirname,'..','test','fixtures','real'), SHIFT=210;
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function parse(text){            // RFC-4180 reader, rows of cells
  const rows=[];let row=[],cell='',q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=c}
    else if(c==='"')q=true; else if(c===','){row.push(cell);cell=''}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);cell='';if(row.length>1||row[0]!=='')rows.push(row);row=[]}
    else cell+=c}
  if(cell!==''||row.length){row.push(cell);rows.push(row)}
  return rows}
const esc=v=>/[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;
function shift(s){               // "9 Dec 2025, 20:15" -> same time, 210 days earlier
  const m=s.match(/^(\d{1,2}) (\w{3}) (\d{4}), (\d{2}:\d{2})$/);
  if(!m)throw new Error('bad date: '+s);
  const d=new Date(Date.UTC(+m[3],MON.indexOf(m[2]),+m[1]));
  d.setUTCDate(d.getUTCDate()-SHIFT);
  return d.getUTCDate()+' '+MON[d.getUTCMonth()]+' '+d.getUTCFullYear()+', '+m[4]}
function run(src,dst,fix){
  const rows=parse(fs.readFileSync(src,'utf8')), head=rows[0];
  const out=[head.map(esc).join(',')].concat(rows.slice(1).map(r=>fix(head,r.slice()).map(esc).join(',')));
  fs.writeFileSync(path.join(OUT,dst),out.join('\n')+'\n');
  return rows.length-1}
const [w,m]=process.argv.slice(2);
if(!w||!m){console.error('usage: node scripts/hevy-anon.js workout_data.csv measurement_data.csv');process.exit(1)}
console.log(run(w,'hevy-ivan-full-anon.csv',(h,r)=>{
  ['start_time','end_time'].forEach(k=>{r[h.indexOf(k)]=shift(r[h.indexOf(k)])});
  ['description','exercise_notes'].forEach(k=>{r[h.indexOf(k)]=''});return r}),'workout rows');
console.log(run(m,'hevy-measures-anon.csv',(h,r)=>{r[0]=shift(r[0]);return r}),'measurement rows');
