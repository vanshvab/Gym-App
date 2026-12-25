/* OVERHUMAN — room for one more of one's own things on the free plan.
   Layer rule: domain/, never touches the DOM. The door itself is ui/screen-pro.js proDoor.

   Ivan, 25 Dec: exercises, recipes and interval workouts of one's own 5 each, 2 gyms, one mesocycle at a time. The
   numbers are the server's (worker/billing.js PRO_ITEMS, read by core/pro.js proLimit); none is written here.

   Asked in one place only: before a NEW one is begun. What is already there, however many, is used, edited and deleted
   as ever, nothing is locked or hidden, and what an import, a file or the sync brings in is never asked about. While a
   workout is on there is always room: nobody is stopped between two sets. */
const OWN_HELD={
  /* made by hand; those an import brought carry `imported` (data/hevy.js, data/new-exercise.js) */
  exercises:()=>(ST.customEx||[]).filter(e=>e&&!e.imported).length,
  /* dishes; a drink of one's own is counted nowhere */
  recipes:()=>dishList().filter(x=>!x.drink).length,
  /* kept in My workouts; those from a file carry `imp` (data/import-rides.js) */
  workouts:()=>stwList().filter(w=>!w.imp).length,
  gyms:()=>gymIds().length,
  /* the program whose mesocycle runs, if it is another one than `id` */
  mesocycles:id=>{const m=mesoHolder();return m&&m.id!==id?1:0}
};
/* A mesocycle holds the place from its first workout until its last week is over, it is stopped, or its program goes on
   without one: exactly while leaving it would leave it unfinished (domain/plan-status.js planLeaveCheck). */
function mesoHolder(){return(ST.mesos||[]).find(m=>m&&m.active&&planLeaveCheck(m).kind==='stop')||null}
const ownHeld=(k,id)=>OWN_HELD[k](id);
function ownRoom(k,id){
  const n=proLimit(k);
  return n==null||!!ST.draft||ownHeld(k,id)<n;
}
