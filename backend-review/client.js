'use strict';
// Optional integration for the frontend team. No auto-initialization or DOM changes.
// Instantiate once per authenticated room. Discard the instance on exit.
function createCageRecovery({invoke,context,notify=()=>{},wait=ms=>new Promise(r=>setTimeout(r,ms))}) {
  const queue = new Map();
  const scope = c=>JSON.stringify([c.roomRoot,c.roomCode,c.uid,c.seat,c.gameId,c.turnStartedAt]);
  const transient = error=>['unavailable','deadline-exceeded','internal','network-request-failed']
    .includes(String(error?.code).split('/').pop());
  let tail = Promise.resolve();
  const current = c=>scope(c)===scope(context());
  async function send(c,operation,extra={}) {
    const {roomRoot,roomCode,seat,gameId,turnStartedAt} = c;
    const data = {clientProtocol:2,operation,roomRoot,roomCode,seat,gameId,turnStartedAt,...extra};
    for (let attempt=0;attempt<3;attempt++) {
      if (!current(c)) return {status:'stale'};
      try {
        const result = await invoke(data);
        return current(c) ? result : {status:'stale'};
      } catch (error) {
        if (!current(c)) return {status:'stale'};
        if (!transient(error) || attempt===2) throw error;
        await wait(300*2**attempt + Math.floor(Math.random()*200));
      }
    }
  }
  function enqueue(entry) {
    if (entry.task) return entry.task;
    const {c,movie,requestId} = entry;
    const task = tail.then(async()=>{
      const reply = await send(c,'appendMovie',{movie,requestId});
      if (reply.status==='saved' && reply.movieId===movie.id) {
        // Re-read from the authoritative listener, never append a replay locally.
        queue.delete(movie.id);
      }
      return reply;
    });
    tail = task.catch(()=>{});
    entry.task = task.finally(()=>{entry.task=null;});
    return entry.task;
  }
  return {
    check:()=>send({...context()},'compatibility'),
    checkSeat:()=>send({...context()},'checkSeat'),
    recoverBonus:()=>send({...context()},'recoverBonus'),
    add(movie,requestId) {
      if (queue.has(movie.id)) throw Error('Use retry for the original movie');
      const entry={c:{...context()},movie:{id:movie.id,name:movie.name,x:movie.x,y:movie.y},requestId};
      queue.set(movie.id,entry);
      notify(movie.id,'pending');
      return enqueue(entry);
    },
    retry(id) {
      const entry=queue.get(id);
      if (!entry) throw Error('Unknown pending movie');
      return enqueue(entry);
    },
    pending:()=>Array.from(queue.values()).filter(e=>current(e.c)).map(e=>({...e.movie})),
    discard(id) {
      if (queue.get(id)?.task) return false;
      return queue.delete(id);
    }
  };
}

// Preserve exact edit and slot identity. Reuse the same key for saving and research.
function manualCreditKey(link,a,b,slot,production,actor) {
  return JSON.stringify([link.id,link.aId,link.bId,a,b,link.type,link.editVersion??0,slot,
    production,actor,link.bridgeProductionId??null,link.bridgeMediaType??null,link.bridgeYear??null]);
}

// One instance per room and UID. Pull a fresh snapshot before each batch.
// Only a successful read may replace previously acknowledged evidence.
function createEvidenceCache(read,active) {
  let credits=new Map(), generation=0, ready=false;
  return {
    async refresh() {
      const id=++generation;
      ready=false;
      const next=await read();
      if (!active() || id!==generation || !(next instanceof Map)) return false;
      credits=new Map(next);
      ready=true;
      return true;
    },
    lookup(key) {
      if (!active()) return {status:'inactive'};
      const record=credits.get(key);
      if (record) return {status:'confirmed',source:record.source,stale:!ready};
      return {status:ready?'unresolved':'unavailable'};
    }
  };
}
if (typeof module!=='undefined') module.exports={createCageRecovery,manualCreditKey,createEvidenceCache};
