/* Versioned game configuration, shared by future browser and server validators. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CageGameConfig = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const defaultMode = Object.freeze({version:1, mode:'page', difficulty:'classic', format:'shared'});
  const rules = Object.freeze({
    page: Object.freeze({classic: Object.freeze({order:'any', goal:'loop'})}),
    gauntlet: Object.freeze({
      classic: Object.freeze({order:'any', goal:'chain', count:10}),
      advanced: Object.freeze({order:'fixed', goal:'chain', count:10}),
      expert: Object.freeze({order:'fixed', goal:'loop', count:10})
    })
  });
  function normalize(saved) {
    if (saved == null) return {...defaultMode};
    if (saved.version !== 1 || !Object.hasOwn(rules,saved.mode) ||
        !Object.hasOwn(rules[saved.mode],saved.difficulty) || saved.format !== 'shared') {
      throw new Error('Unsupported game configuration.');
    }
    const value = {version:1,mode:saved.mode,difficulty:saved.difficulty,format:saved.format};
    if (value.mode === 'gauntlet') {
      const ids = saved.movieIds;
      if (!Array.isArray(ids) || ids.length !== rules.gauntlet[value.difficulty].count ||
          ids.some(id=>typeof id !== 'string' || !id.trim()) || new Set(ids).size !== ids.length) {
        throw new Error('Gauntlet requires ten distinct assigned movies.');
      }
      value.movieIds = [...ids];
    }
    return value;
  }
  return Object.freeze({normalize,rules});
});
