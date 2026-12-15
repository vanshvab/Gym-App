/* Screens do not jump: the second half of the screens, iPhone 13, Ukrainian. The check and its reasons: test/screen-stability.test.js.
   @serial: it reads frames for a second per place; under a loaded machine a late block can be missed. */
require('./screen-stability.test.js').main('screens-2');
