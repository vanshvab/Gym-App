/* OVERHUMAN — builds export.xlsx, a MacroFactor data export in the exact shape of a real one.
     node test/fixtures/macrofactor/make.js
   The shape is copied from a real MacroFactor export (21 Dec 2026): the seven sheet names in
   their order, every header exactly as written, the date column as Excel day numbers under the
   built-in date format (numFmt 14), numbers as number cells, an empty value as no cell at all,
   the headers as shared strings. No value and no date of that export is here: every number
   below was written by hand for the tests, so each expected value can be worked out from this
   file alone. Written with the app's own vendored SheetJS (public/js/vendor/xlsx-0.18.5.min.js). */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','..','..');
const ctx={};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT,'public/js/vendor/xlsx-0.18.5.min.js'),'utf8'),ctx);
const X=ctx.XLSX;

/* Excel's day number: days since 30 Dec 1899 */
const serial=d=>Math.round((Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))-Date.UTC(1899,11,30))/864e5);
const MICRO=['Date','Alcohol (g)','B12, Cobalamin (mcg)','B1, Thiamine (mg)','B2, Riboflavin (mg)','B3, Niacin (mg)',
  'B5, Pantothenic Acid (mg)','B6, Pyridoxine (mg)','Caffeine (mg)','Calcium (mg)','Cholesterol (mg)','Choline (mg)',
  'Copper (mg)','Cysteine (g)','Monounsaturated Fat (g)','Polyunsaturated Fat (g)','Saturated Fat (g)','Trans Fat (g)',
  'Fiber (g)','Folate (mcg)','Histidine (g)','Iron (mg)','Isoleucine (g)','Leucine (g)','Lysine (g)','Magnesium (mg)',
  'Manganese (mg)','Methionine (g)','Omega-3 ALA (g)','Omega-3 DHA (g)','Omega-3 EPA (g)','Omega-3 (g)','Omega-6 (g)',
  'Phenylalanine (g)','Phosphorus (mg)','Potassium (mg)','Selenium (mcg)','Sodium (mg)','Starch (g)','Sugars (g)',
  'Sugars Added (g)','Threonine (g)','Tryptophan (g)','Tyrosine (g)','Valine (g)','Vitamin A (mcg)','Vitamin C (mg)',
  'Vitamin D (mcg)','Vitamin E (mg)','Vitamin K (mcg)','Water (g)','Zinc (mg)'];
const BODY=['Date','Bust (cm)','Chest (cm)','Hips (cm)','Left Ankle (cm)','Left Bicep (cm)','Left Calf (cm)','Left Forearm (cm)',
  'Left Thigh (cm)','Left Wrist (cm)','Neck (cm)','Right Ankle (cm)','Right Bicep (cm)','Right Calf (cm)','Right Forearm (cm)',
  'Right Thigh (cm)','Right Wrist (cm)','Shoulders (cm)','Visual Body Fat Assessment','Waist (cm)'];
/* a row by column name; a name not given is an empty cell */
const row=(head,o)=>head.map(h=>h==='Date'?o.Date:(o[h]==null?null:o[h]));
const SHEETS=[
  ['Calories & Macros',['Date','Calories (kcal)','Fat (g)','Carbs (g)','Protein (g)'],[
    {Date:'2026-03-02','Calories (kcal)':2400,'Fat (g)':80,'Carbs (g)':250,'Protein (g)':170},
    {Date:'2026-03-03','Calories (kcal)':2210.5,'Fat (g)':70.5,'Carbs (g)':231,'Protein (g)':160},
    {Date:'2026-03-05','Calories (kcal)':2600,'Fat (g)':90,'Carbs (g)':280,'Protein (g)':175}]],
  ['Micronutrients',MICRO,[
    {Date:'2026-03-02','Fiber (g)':31,'Caffeine (mg)':160,'Sodium (mg)':2300},
    {Date:'2026-03-03','Alcohol (g)':14,'Fiber (g)':24.5,'Caffeine (mg)':80},
    {Date:'2026-03-05','Fiber (g)':35,'Water (g)':1900}]],
  ['Scale Weight',['Date','Weight (kg)','Fat Percent'],[
    {Date:'2026-03-02','Weight (kg)':82.4},
    {Date:'2026-03-04','Weight (kg)':82.1,'Fat Percent':17.5},
    {Date:'2026-03-06','Weight (kg)':81.85}]],
  ['Body Metrics',BODY,[
    {Date:'2026-03-04','Chest (cm)':104,'Waist (cm)':83.5,'Visual Body Fat Assessment':16},
    {Date:'2026-03-06','Waist (cm)':83,'Left Bicep (cm)':37.5,'Right Bicep (cm)':38,'Left Wrist (cm)':17.5,'Visual Body Fat Assessment':16}]],
  ['Weight Trend',['Date','Trend Weight (kg)'],[{Date:'2026-03-02','Trend Weight (kg)':82.5},{Date:'2026-03-04','Trend Weight (kg)':82.3}]],
  ['Expenditure',['Date','Expenditure'],[{Date:'2026-03-02','Expenditure':2650},{Date:'2026-03-04','Expenditure':2640}]],
  ['Steps',['Date','Steps'],[{Date:'2026-03-02','Steps':8000},{Date:'2026-03-04','Steps':11000},{Date:'2026-03-05','Steps':6500}]]
];

const wb=X.utils.book_new();
SHEETS.forEach(([name,head,rows])=>{
  const ws={};
  head.forEach((h,c)=>{ws[X.utils.encode_cell({r:0,c:c})]={t:'s',v:h}});
  rows.forEach((o,r)=>row(head,o).forEach((v,c)=>{
    if(v==null)return;
    ws[X.utils.encode_cell({r:r+1,c:c})]=c===0?{t:'n',v:serial(v),z:'m/d/yy'}:{t:'n',v:v};
  }));
  ws['!ref']=X.utils.encode_range({s:{r:0,c:0},e:{r:rows.length,c:head.length-1}});
  X.utils.book_append_sheet(wb,ws,name);
});
const out=X.write(wb,{type:'buffer',bookType:'xlsx',bookSST:true});
fs.writeFileSync(path.join(__dirname,'export.xlsx'),Buffer.from(out));
console.log('wrote export.xlsx');
