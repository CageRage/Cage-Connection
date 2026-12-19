const assert = require('node:assert/strict');
const {normalize, rules} = require('./game-config');
assert.deepEqual(normalize(undefined),{version:1,mode:'page',difficulty:'classic',format:'shared'});
const movieIds=Array.from({length:10},(_,i)=>'movie-'+i);
for (const difficulty of ['classic','advanced','expert']) {
 const config=normalize({version:1,mode:'gauntlet',difficulty,format:'shared',movieIds});
 assert.deepEqual(config.movieIds,movieIds);
 assert.notEqual(config.movieIds,movieIds);
}
assert.equal(rules.gauntlet.expert.goal,'loop');
assert.throws(()=>normalize({version:1,mode:'challenge-deck',difficulty:'classic',format:'shared'}));
assert.throws(()=>normalize({version:1,mode:'gauntlet',difficulty:'classic',format:'shared',movieIds:Array(10).fill('same')}));
assert.throws(()=>normalize({version:2,mode:'page',difficulty:'classic',format:'shared'}));
console.log('Game configuration foundation passed.');
