'use strict';
const {onCall, HttpsError} = require('firebase-functions/v2/https');
const {initializeApp} = require('firebase-admin/app');
const {getDatabase} = require('firebase-admin/database');
const {move} = require('./move');
initializeApp();

exports.cageMultiplayer = onCall(async ({auth, data}) => {
  if (!auth) throw new HttpsError('unauthenticated', 'Sign in to play.');
  if (!['secureGames','secureGamesV5'].includes(data?.roomRoot) ||
      typeof data.roomCode !== 'string' || !/^[A-Z0-9]{6}$/.test(data.roomCode))
    throw new HttpsError('invalid-argument', 'Invalid room.');
  const ref = getDatabase().ref(data.roomRoot + '/' + data.roomCode);
  // Keep the snapshot cached through transaction startup. get() alone
  // can leave the initial updater with null even for an existing room.
  const keep = () => {};
  ref.on('value', keep);
  try {
    const snapshot = await ref.once('value');
    if (!Number.isInteger(data.seat) ||
        snapshot.child('members/' + data.seat + '/uid').val() !== auth.uid)
      throw new HttpsError('permission-denied', 'Check your seat.');
    const result = await ref.transaction(room => move(room, auth.uid, data, Date.now()));
    if (!result.committed) throw new HttpsError('failed-precondition', 'Check the turn, room capacity and connection before trying again.');
    return {saved:true};
  } finally {
    ref.off('value', keep);
  }
});
