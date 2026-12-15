'use strict';
// Keep in sync with the Page of Cage picker. Do not use these fuzzy keys
// for cast verification or assignment identity.
function posterMatchKey(value) {
  return String(value || '').toLowerCase().normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]/g, '');
}

function movieCardKey(title) {
  const key = posterMatchKey(title);
  const aliases = {badleiutenant:"badlieutenantportofcallneworleans",badlieutenant:"badlieutenantportofcallneworleans",cityofangles:"cityofangels",cottonclub:"thecottonclub",frozenground:"thefrozenground",ghostrider2:"ghostriderspiritofvengeance",jiujutsiu:"jiujitsu",thegunslingers:"gunslingers",ussindianapolis:"ussindianapolismenofcourage"};
  return Object.hasOwn(aliases,key) ? aliases[key] : key;
}

function catalog(titles) {
  if (!Array.isArray(titles) || !titles.length) throw Error('Missing approved titles');
  const byKey=new Map();
  for (const title of titles) {
    if (typeof title!=='string' || !movieCardKey(title) || title.length>200)
      throw Error('Invalid catalog entry');
    const key=movieCardKey(title);
    if (!byKey.has(key)) byKey.set(key,title);
  }
  return {canonicalKey:movieCardKey, resolveTitle:title=>byKey.get(movieCardKey(title))};
}
module.exports={catalog};
