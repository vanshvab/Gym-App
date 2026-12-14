# Sharing — step 0 inventory and step 1 variants (🎨F, 14 Dec)

Brief: `claude/tasks/share-link-preview-spec.md`. Nothing is in main until Ivan picks.

## Step 0 — every share and invite moment

| # | Moment | Today in the app | Shown in it | Who sees it | Never in it |
|---|---|---|---|---|---|
| 1 | Invite a friend (`?inv=` token) | Yes. Share sheet sends a link and text, no image. The link has no preview tags (step 2). | Inviter's name and @nickname; public avatar if set | Anyone with the link | Email, any stats |
| 2 | Add me (`?add=nickname`) | Yes. Friends → "Share my link". Same gap as #1. | @nickname, name | Anyone with the link | Same |
| 3 | Share my profile | Planned (item 5) | Only what the person ticks: name, avatar, streak, PRs, programme | Anyone with the link; off by default; revocable | Weight, body, photos, cycle, health |
| 4 | Finished workout | No external share. It goes to friends' feed only. | Name of the day, sets, minutes, exercises, best set | Whoever they send it to (opt-in per share) | Bodyweight, HR, notes |
| 5 | New best (PR) | Records exist; no share | Lift, kg × reps, estimated max | Same | Bodyweight |
| 6 | Week summary | Weekly report screen exists; no share | Workouts, sets, hours, "in growth range" | Same | Weight trend, food, sleep |
| 7 | Block (mesocycle) done | No share | Weeks, workouts, sets | Same | Same |
| 8 | Streak | Profile shows streaks; no share | Weeks in a row | Same | Same |
| 9 | Group invite | Planned (item 6) | Group name, member count, inviter | Anyone with the link | Member list, messages |
| — | Progress / transformation | Body photos exist | **Proposed: never a share image or preview.** It is body data (the brief's hard rule). Photos stay private; the person can save their own photo with the system share. | — | — |

In code: `public/js/ui/share-card.js` already paints a 4:5 card from numbers (month, week, record, radar) with Share / Save. Nothing calls it yet. Step 2 will extend it for the chosen direction rather than build a second painter.

## Step 1 — four directions, the same 8 moments each

Boards are in the chat. Per direction there is one board dark/en and one light/uk. Each board holds:
- the link preview inside a Telegram chat and an iMessage bubble;
- stories (1080×1920) for invite, workout and PR;
- posts (1080×1080) for week and streak;
- the 1200×630 preview image for all 8 moments.

| Direction | Idea | Strong | Weak |
|---|---|---|---|
| **A · Monolith** | Brand first: the OH mark, one huge line and the site. Nothing personal except the first name. | Reads at thumbnail size; safest on privacy; looks like Apple | Least personal; every moment looks alike |
| **B · Personal** | The inviter's face (public avatar, initials if none), @nickname pill, one line | Best for invites and profile: "a friend asked me" | Weak for numbers moments |
| **C · Proof card** | A monochrome scoreboard of the person's real numbers, only those they opted to share | Best for workout, PR, week, block; very legible | For invites it falls back to a name line, which looks thinner |
| **D · Bento glass** (designer's pick) | iOS 26 liquid-glass tiles on a soft mono field; the bento layout carries invite, numbers or both | The current trend; one system for all moments and sizes; feels native next to iOS 26 | Small text in a link-preview thumbnail; glass needs care in light mode |

**Recommendation:**
- Link previews for invites: B, the face. It is what makes a stranger tap.
- Workout, PR and week share images: C.
- If one look must cover everything: D.
- A is the fallback card for unknown links and for the home page.

Sample data on the boards (Ivan, @ivan, Squat 140 × 3, est. max 154 from Epley) is for the picture only. Step 2 uses the person's real numbers, and only those they opt into.
