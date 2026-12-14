/* A deliberately failing test for the CI self-test (scripts/ci-run-shard.sh):
   a shard given this file must come out red. Not a *.test.js, so never in the suite. */
console.log('FAIL the gate turns red on a failing test: deliberately');
console.log('\n0 passed, 1 failed');
process.exit(1);
