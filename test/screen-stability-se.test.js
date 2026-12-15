/* Screens do not jump: the first half of the screens and a cold start, iPhone SE, English. The check and its reasons: test/screen-stability.test.js.
   @serial: it reads frames for a second per place; under a loaded machine a late block can be missed. */
require('./screen-stability.test.js').main('se');
