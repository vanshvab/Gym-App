/* The Norwegian (bokmål) text of the page's demos; key for key with en.js and uk.js. The page's own headings are in no/index.html.
   Terms as Norwegians use them: races from snl.no/triatlon, the label from matinformasjonsforskriften vedlegg XV, the iPhone and Chrome
   steps from Apple's and Google's Norwegian help, training words from Garmin, Strava, Runner's World Norge and Bodylab. */
const TX=(()=>{
const S='\u00a0',one=(n,a,b)=>n===1?a:b;
const sets=n=>n+S+'sett',weeks=n=>n+S+one(n,'uke','uker');
const hm=m=>Math.floor(Math.round(m)/60)+S+'t '+Math.round(m)%60+S+'min';
const D=['28. sep.','5. okt.','12. okt.','19. okt.','26. okt.','2. nov.','9. nov.','16. nov.','23. nov.','30. nov.','7. des.'];
const MO=['januar','februar','mars','april','mai','juni','juli','august','september','oktober','november','desember'];
return{dec:',',th:S,pct:S+'%',sets,hm,
g:n=>n+S+'g',min:n=>n+S+'min',less:'Mindre',more:'Mer',added:'Lagt til',
/* the first screen */
sport:[['Styrke','Appen sier hvor mye du skal løfte i\u00a0neste sett, og starter pausen for\u00a0deg.'],
['Sykling','Intervaller med mål for hvert drag. Når du løfter, vet appen at beina allerede har jobbet.'],
['Løping','Tempo for hver del av\u00a0økta, tilpasset ditt nivå og ingen andres.'],
['Svømming','Rygg, skuldre og bryst. Etter svømmingen tar appen hensyn til dem når du trener styrke.'],
['Triatlon','<span class="tag">Under arbeid</span>Svømming, sykling og løping i\u00a0én plan.']],
/* muscles and the growth zone */
m:{chest:'Bryst',fdelt:'Fremre skuldre',sdelt:'Midtre skuldre',rdelt:'Bakre skuldre',biceps:'Biceps',triceps:'Triceps',forearm:'Underarmer',abs:'Mage',quads:'Forside lår',adduct:'Innside lår',calves:'Legger',traps:'Trapezius',back:'Rygg',glutes:'Rumpe',hams:'Bakside lår'},
perWeek:()=>'sett i uka',inZone:()=>'av 10 muskler i\u00a0vekstsonen',
zNone:lo=>`Ingenting ennå denne uka. ${sets(lo)} til vekstsonen.`,zLow:n=>`${sets(n)} igjen til vekstsonen.`,zIn:n=>n?`I vekstsonen. Du har plass til opptil ${sets(n)} til.`:'I vekstsonen, helt på toppen.',zOver:'Nær taket. Ikke legg på mer: hold deg her eller trapp ned.',zAbove:'For mye: kroppen rekker ikke å hente seg inn. Trapp ned.',
/* food */
left:'kcal igjen',over:'kcal over målet',ways:['Strekkode','Etikett','Mine<s>&nbsp;oppskrifter</s>','Ferdige<s>&nbsp;oppskrifter</s>'],waysA:['Skann strekkode','Skann etikett','Mine oppskrifter','Ferdige oppskrifter'],
seeking:'Leter etter strekkode',found:'Funnet',
label:[['Energi','1567 kJ / 372 kcal','Kalorier'],['Fett','7,0 g','Fett'],['hvorav mettede fettsyrer','1,3 g'],['Karbohydrater','58,7 g','Karbohydrater'],['hvorav sukkerarter','1,1 g'],['Kostfiber','10,0 g'],['Protein','13,5 g','Protein'],['Salt','0,02 g']],
ing:[['Havregryn','Havregryn'],['Yoghurt 1,5\u00a0%','Yoghurt'],['Banan','Banan'],['Blåbær','Blåbær'],['Peanøttsmør','Peanøttsmør']],none:'ingen',
save:'Lagre i mine oppskrifter',saved:'Lagret',toDay:'Legg til i dagboka',
dish:['Shakshuka med ristet brød','Laks med potetmos','Ostelapper med bær','Kylling med ris og brokkoli','Spinatomelett'],
/* running and the calendar */
wo:['Terskel','Korte drag','Utholdenhet','Restitusjon'],step:{warm:'Oppvarming',cool:'Nedjogging',fast:'Raskt',vfast:'Veldig raskt',calm:'Rolig',even:'Jevnt',easy:'Rolig'},
pace:(n,m,r)=>`<b>${r}</b>${n}, ${m}${S}min. Tempo per km`,paceA:(n,m,r)=>`${n}, ${m} ${one(m,'minutt','minutter')}, ${r} per kilometer`,perKm:p=>p+' per kilometer',
race:'Løp',pauses:['Ingen','2 dager','3 dager','7 dager'],plan0:'Fire uker til løpet. Tallene er minutter løping.',plan:g=>`Løpsdagen står fast. ${g}${S}${one(g,'rolig økt','rolige økter')} faller bort, resten er flyttet.`,
/* the exercise card */
ex:[{n:'Benkpress',why:'Sist var det beste settet ditt på 7. Derfor er vekta den samme, med én repetisjon til.'},
{n:'Benkpress med manualer',d:'De samme musklene, men hver arm jobber for seg. Vekta gjelder én manual.',why:'Sist var det beste settet på 7. Samme vekt, én repetisjon til.'},
{n:'Brystpress i maskin',d:'Bryst og triceps, uten stang å holde. Fint når du trener uten noen som sikrer.',why:'Sist hadde du mer i reserve enn planlagt. Derfor er vekta allerede ett hakk opp.'},
{n:'Skrå benkpress',d:'Mer arbeid for øvre del av brystet og fremre skuldre.',why:'Sist var det beste settet på 7. Én repetisjon til med denne vekta.'}],
exMine:'Øvelsen fra planen din.',rest:t=>'Pause '+t,restA:', endre',swap:'Bytt',hurts:'Vondt',note:'Notat',close:'Lukk',
swapT:'Bytt til',swapP:'Styrken regnes for hver øvelse for seg, så et bytte ødelegger ikke historikken din.',
hurtT:'Vondt',hurtA:'Hva du vil gjøre med øvelsen',hurt0:'Velg hva du vil gjøre med øvelsen. Settene du har tatt, blir stående.',hurtDoc:' Er smerten sterk, eller går den ikke over, bør du kontakte lege.',hurtGo:'Vis alternativer',
hurt:[['Stopp','Resten av settene faller bort. Appen foreslår ikke øvelsen før du fjerner markeringen.'],['Bytt','En annen øvelse tar over resten av settene. Appen foreslår ikke denne før du fjerner markeringen.'],['Marker stedet','Appen utelater øvelser der dette stedet gjør hovedjobben. For benkpress er det bryst og ribbein. Øvelser der det bare hjelper til, blir stående.']],
noteT:'Notat til øvelsen',noteP:'For eksempel: benken i tredje hull',noteS:'Lagre',
of:(a,b)=>`${a} av ${b}`,goal:w=>`Mål: ${w} kg × 8 · 2 i reserve`,
adWarm:'Oppvarmingen føres for seg og teller ikke med i styrken.',ad0:'Huk av det første settet når du er ferdig.',adLeft:n=>`${sets(n)} igjen.`,
adUp:(w,r)=>`Målet er nådd. Neste gang øker vekta: ${w}${S}kg × ${r}.`,adSame:(w,r)=>`Neste gang blir det samme vekt: ${w}${S}kg × ${r}.`,adDown:(w,r)=>`Det var tyngre enn planlagt. Neste gang litt lettere: ${w}${S}kg × ${r}.`,
warmL:'O',warmN:'Oppvarming',setN:n=>'Sett '+n,toWork:'. Gjør om til arbeidssett',toWarm:'. Gjør om til oppvarming',
kgA:w=>w+' kg, endre',repA:r=>`${r} ${one(r,'repetisjon','repetisjoner')}, endre`,resA:q=>`${q} i reserve, endre`,doneA:' fullført',
kg:'kg',kgN:'vekt',rep:()=>'reps',repN:'repetisjoner',lessOf:'Mindre: ',moreOf:'Mer: ',resQ:'Hvor mange repetisjoner hadde du igjen?',resG:'Repetisjoner i reserve',del:'Slett sett',
caps:[['Ferdig program eller ditt eget','9 programmer å velge mellom. Lag ditt eget, eller hent et fra Hevy, PDF, bilde eller regneark.'],['Er apparatet opptatt?','Appen foreslår en annen øvelse for de samme musklene og forklarer hvorfor.'],['Gjør noe vondt?','Stopp øvelsen eller bytt den ut. Appen foreslår den ikke igjen før du fjerner markeringen.'],['Ingen dekning?','Settene lagres på telefonen og kommer inn på kontoen når du er på nett igjen.']],
/* cycling */
bst:{warm:'Oppvarming',fast:'Raskt',calm:'Rolig',cool:'Nedtrapping'},bNow:(a,b)=>`mål ${a}–${b}${S}W`,watts:(n,w)=>`${n}, ${w} watt`,
bseg:['Intervaller','Beste','Belastning'],bnote:['Eksempel på en økt på 47 minutter. De lyse feltene er målet, linja er en tenkt tur.','Den beste gjennomsnittseffekten for hver varighet: en spurt, en bakke, en langtur.','Én time så hardt du klarer, gir 100. Den lettere uka etter de harde er lagt inn med vilje.'],
best:{name:'Beste effekt',l:['W i 5 sekunder','W i 1 minutt','W i 5 minutter','W i 20 minutter','W i 1 time'],ax:['5 s','1 min','5 min','20 min','1 t']},
load:{name:'Belastning per uke',l:D.map(d=>'uka fra '+d),ax:['28. september','13. desember']},
/* swimming */
per100:p=>p+' per 100 meter',swim:(a,b,m)=>`Mål for hvert drag: ${a}–${b} per 100${S}m. Det blir omtrent ${m}${S}m på 5 minutter.`,
/* words on the charts themselves */
mt:'m',bl:['mål','tur'],kind:{e:'rolig',l:'lang',h:'rask'},goalR:'altså kunne du tatt 2 til',dot:'Prikk: én dag',recL:['beina hviler fortsatt','overkroppen hviler fortsatt'],
/* charts and patterns */
cseg:['Styrke','Vekt','Belastning','Søvn'],sample:' Eksempeltall.',
str:{name:'Styrke',on:'Benkpress: beregnet maks for én repetisjon',l:MO.map(m=>'kg, '+m),ax:['januar','juni','desember'],nt:'Benkpress: beregnet maks for én repetisjon. Beste resultat hver måned.'},
wt:{name:'Vekt',l:Array.from({length:13},(_,i)=>i===12?'kg denne uka':'kg, for '+weeks(12-i)+' siden'),ax:['for 12 uker siden','i dag'],nt:'Små hopp fra dag til dag betyr ingenting. Appen regner ut hvor mye vekta endrer seg i uka.'},
loadN:'Hvor mye du trente i løpet av uka: styrke, sykling, løping og svømming til sammen. Én time så hardt du klarer, gir 100.',
sleep:{name:'Søvn',l:Array.from({length:16},(_,i)=>i===15?'siste natt':'for '+(15-i)+S+one(15-i,'natt','netter')+' siden'),ax:['for 15 netter siden','siste natt'],nt:'Appen sammenligner natta med det som er vanlig for deg, og med 7 timer.'},
pt:[{n:'Søvn',up:'Høyere: mer styrke',a:'under 6 t søvn',b:'7 t søvn eller mer',t:(a,b)=>`Etter netter på 7 timer eller mer er styrken ${b} mot økta før. Etter netter på under 6 timer: ${a}.`},
{n:'Koffein',up:'Høyere: lengre søvn',a:'koffein sent på dagen',b:'andre dager',t:(a,b)=>`Når den siste koffeinen kommer under 8 timer før leggetid, sover du ${a}. Andre dager: ${b}.`},
{n:'Stress',up:'Høyere: lengre søvn',a:'stressende dag',b:'rolig dag',t:(a,b)=>`Etter dager med mye stress sover du ${a}, etter rolige dager ${b}.`}],
quiet:'For lite data til å si noe ennå.',weeksA:n=>weeks(n),
/* recovery */
rseg:['Sykkeltur 2:08','Langtur','Rolig sykkeltur','Svømming'],hoursA:h=>h+' '+one(h,'time','timer'),
recUp:h=>`<b>Overkroppen trenger ${h}${S}t hvile til.</b> I dag er det bedre å trene bein.`,recLeg:h=>`<b>Beina trenger ${h}${S}t hvile til.</b> I dag er det bedre å trene overkropp.`,recUpOk:'<b>Overkroppen er omtrent klar.</b> Du kan trene etter planen.',recLegOk:'<b>Beina er omtrent klare.</b> Du kan trene etter planen.',
/* install */
dev:['iPhone','Android','Datamaskin'],ins:[['Trykk på Del i Safari','Velg «Legg til på Hjem-skjermen»','Trykk på «Legg til» og logg inn'],['Åpne appen i Chrome','Velg «Installer» i nettlesermenyen','Logg inn på kontoen din']],
gseg:['Løping','Triatlon','Sykling']};
})();
