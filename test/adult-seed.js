/* An account whose owner is an adult on record: the app is for 18 and over, and the Worker opens nothing without the date of
   birth (worker/age.js ageGate). For the tests that write their account into the database by themselves;
   test/worker-harness.js user() writes its own row, with {born}, {bday} or {age:false} for the tests about age. */
module.exports=(db,id)=>db.prepare('INSERT INTO account_age (user_id,decl,born,bday,at) VALUES (?,1,1990,?,1)').run(id,'1990-05-01');
