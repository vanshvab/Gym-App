/* OVERHUMAN — the rules for reports and what the owner may do about them
   (Ivan, 15 Dec 2026: «Мають бути репорти на людей. Якщо вони щось продають
   чи спамлять, чи пропагандою займаються, ображають інших і так далі»).

   The phone draws the report sheet from these; the Worker (worker/safety.js)
   decides with the same values, so the two cannot drift apart.

   MOD_REASONS      every reason a report can carry, in the order the sheet
                    lists them. The six from before (spam, abuse, sexual, hate,
                    violence, other) keep their values, so a stored report
                    still reads.
   MOD_URGENT       a reason that alerts the owner at once, on the first report
   MOD_HOLD_REASONS a reason that hides the thing from everyone but its author
                    on the first report, until the owner decides
   MOD_ACTIONS      what the owner may decide about a report
   MOD_HOLD_*       this many different people within this many days send the
                    owner an urgent letter; the thing stays visible to others.
                    Ivan, 15 Dec: «не може людина забанити когось просто так.
                    Лише як відгородити себе від особи. Баню повністю я» — only
                    he hides content from everyone, except for a minor's safety
                    and sexual content (the coordinator's proposal, «Це ок»).
   MOD_SUSPEND_DAYS how long a suspension lasts
   MOD_APPEAL       where a decision can be appealed (DSA Art. 17(3)(f), 20)

   Digital Services Act: Art. 16 (notice and action — anyone can report, every
   hosting service, no exemption for a small one) and Art. 17 (the person a
   decision is about is told what was decided, why, on which rule, and how to
   appeal). */

const MOD_REASONS=['spam','selling','abuse','hate','propaganda','sexual','violence','impersonation','minor','other'];
const MOD_URGENT=['minor','sexual'];
const MOD_HOLD_REASONS=['minor','sexual'];
const MOD_ACTIONS=['remove','dismiss','warn','suspend','ban'];
const MOD_HOLD_REPORTERS=3;   // @source S112 — different people, within MOD_HOLD_DAYS
const MOD_HOLD_DAYS=7;        // @source S112
const MOD_SUSPEND_DAYS=7;     // @source S112
const MOD_APPEAL='hello@overhuman.app';

/* Whether the reports about one thing are many enough for an urgent letter:
   at least MOD_HOLD_REPORTERS different people within the last MOD_HOLD_DAYS.
   It hides nothing. list = [{by, at}] (who reported, when, in ms); now in ms. */
function modMany(list,now){
  const from=now-MOD_HOLD_DAYS*864e5, who={};
  (list||[]).forEach(function(r){if(r&&r.by&&r.at>=from&&r.at<=now)who[r.by]=1});
  return Object.keys(who).length>=MOD_HOLD_REPORTERS;
}
/* Whether a report with this reason hides the thing from everyone but its
   author until the owner decides. */
function modHolds(reason){return MOD_HOLD_REASONS.indexOf(reason)>=0}

if(typeof module!=='undefined'&&module.exports)
  module.exports={MOD_REASONS,MOD_URGENT,MOD_ACTIONS,MOD_HOLD_REPORTERS,MOD_HOLD_DAYS,MOD_SUSPEND_DAYS,MOD_APPEAL,MOD_HOLD_REASONS,modMany,modHolds};
