---
name: overhuman-zone
description: Use at the start of any OVERHUMAN code task, before editing files, to find which zone owns the files the task touches, load that zone's brief and handoff, and keep the change inside the zone.
---

# Find your zone and stay in it

Every file has exactly one owning zone. Two agents never edit the same file at once.

1. List the files the task will touch.
2. Find each file's owner in `docs/team/owners.md`: the most specific pattern wins (more literal characters),
   so `public/js/ui/screen-food.js` beats `public/js/ui/screen-*.js`, which beats `public/js/**`.
   `any` is free for everyone (tests, docs, fixtures). `shared` files are edited one ticket at a time.
3. Set it for the checkout: `git config overhuman.zone <zone>`; `ship.sh` then warns when the work leaves it.
4. Read `.claude/agents/<zone>.md` (what the zone covers) and `docs/team/handoffs/<zone>.md` (its last state,
   decisions and open items). Check `docs/team/queue.md` and `git log` that the task is not done or claimed.
5. Work only in the zone's files. A file of another zone is touched only when the work cannot be done otherwise,
   minimally, and the commit message says why. A task that fits no zone goes to the coordinator.
6. Before you stop, update `docs/team/handoffs/<zone>.md` (state, decisions, open items, hashes) in your last PR.
