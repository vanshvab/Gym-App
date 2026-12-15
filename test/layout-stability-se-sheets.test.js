/* Nothing jumps while a field is used: the sheets, iPhone SE, English.
   The check and its reasons: test/layout-stability.test.js.
   @serial: it reads the glide frame by frame; under a loaded machine frames are dropped. */
require('./layout-stability.test.js').main('se-sheets');
