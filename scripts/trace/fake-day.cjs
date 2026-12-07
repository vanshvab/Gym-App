/* Preloaded by `run-tests.js --weekdays`: the test process believes today is
   another day of the week ($FAKE_SHIFT_DAYS days from now, same time of day).
   A test that only passes on the weekday it was written on fails here instead
   of on a Monday morning, blocking every push. */
const shift=+process.env.FAKE_SHIFT_DAYS||0;
if(shift){
  const RealDate=Date, offset=shift*864e5;
  class FakeDate extends RealDate{
    constructor(...a){if(a.length)super(...a);else super(RealDate.now()+offset)}
    static now(){return RealDate.now()+offset}
  }
  FakeDate.UTC=RealDate.UTC;FakeDate.parse=RealDate.parse;
  globalThis.Date=FakeDate;
}
