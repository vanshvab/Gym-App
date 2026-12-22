---
name: overhuman-screen-check
description: Use after any OVERHUMAN change that alters what a screen, card or sheet looks like, and before showing it to the owner or merging it — to take iPhone-size screenshots in dark and light, English and Ukrainian, through test/probe.js, and review them yourself.
---

# Check a changed screen on screenshots

Look before you show. A change of look is merged only after before/after screenshots and the owner's yes.

1. Boot through `test/probe.js` — never a page opened by hand. It checks language, screen and seeded state and
   throws `ASSUMPTION BROKEN` instead of printing something that looks like evidence.
   ```js
   const {boot,must}=require('./test/probe.js');
   const P=await boot({lang:'en', seed:'lifter', clock:'2026-12-22T15:30:00',
     state:"ST.settings.theme='dark';",
     page:{viewport:{width:390,height:844}, colorScheme:'dark'}});
   if(!P) throw new Error('no browser: nothing was checked');
   await P.page.evaluate(()=>{applyTheme();render()});
   must(await P.page.evaluate(()=>document.documentElement.getAttribute('data-theme'))==='dark','theme is dark');
   // … open the screen …
   await P.shot('/tmp/oh-shots/food-dark-en.png'); await P.close();
   ```
   `lang` is `'en'` or `'uk'`; the viewport is iPhone 13 (390×844). Run with
   `NODE_PATH="$HOME/.cache/overhuman-pw/node_modules"`. A `null` from `boot` means no browser: that checked nothing.
2. Open the screen the way the app does (its `go(...)` / tab), identify it by selector, never by text.
   If a word must be matched, give both spellings.
3. Take four shots: dark and light × English and Ukrainian, with the same seed, clock and scroll.
   For a before/after pair, shoot the commit before the change and the commit with it, nothing else different.
4. Open every image and check it yourself: nothing cut off or overlapping, nothing past the edge, text fits,
   the change is where it should be and nothing else moved. Only test data from `probe.js`, never a real person's.
5. Keep the shots outside the repository. Then run the screen's own tests plus `layout-lint` and `a11y-lint`.
