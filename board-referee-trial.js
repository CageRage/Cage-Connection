/* Automatic, non-blocking cast referee. No board or score writes. */
(function () {
  'use strict';

  function inspectConnection(board, link, sourceFor, documentedFinding, documentedCredit) {
    const movie = id => board.nodes.find(node => String(node.id) === String(id));
    const a = movie(link.aId), b = movie(link.bId);
    const credits = link.type === 'shared'
      ? [{title:a?.name, year:a?.year, actor:link.sharedActor}, {title:b?.name, year:b?.year, actor:link.sharedActor}]
      : [{title:a?.name, year:a?.year, actor:link.leftActor},
         {title:link.bridgeTitle, actor:link.leftActor, year:link.bridgeYear, type:link.bridgeMediaType},
         {title:link.bridgeTitle, actor:link.rightActor, year:link.bridgeYear, type:link.bridgeMediaType},
         {title:b?.name, year:b?.year, actor:link.rightActor}];
    if (credits.some(credit => String(credit.actor || '').trim().toLowerCase() === 'nicolas cage')) {
      return {status:'incorrect', reason:'Nicolas Cage cannot be the connecting actor.'};
    }
    const finding = documentedFinding?.(link);
    if (finding?.status === 'incorrect') {
      return {status:'incorrect',reason:finding.detail,source:finding.source};
    }
    for (const [slot,credit] of credits.entries()) {
      const endpoint = link.type==='shared' || slot===0 || slot===3;
      const negative = documentedCredit?.(credit.title,credit.actor,credit.year,credit.type,endpoint);
      if (negative?.status==='incorrect') return {status:'incorrect',reason:negative.detail,source:negative.source};
    }
    const verified = credits.every(credit => credit.title && credit.actor &&
      sourceFor?.(credit.title,credit.actor,credit.year,credit.type));
    return {status:verified?'confirmed':'inconclusive',credits};
  }

  function checkBeforeSave(board,link,published,documented,documentedCredit) {
    const verdict = inspectConnection(board,link,published,documented,documentedCredit);
    return verdict.status === 'incorrect' ? verdict.reason : '';
  }

  function createObserver({check, notify, defer, research, record}) {
    // A small fixed pool lets the referee backfill long boards without delaying every
    // new connection behind a single slow source lookup.
    const researchQueues = Array.from({length:3},()=>Promise.resolve());
    let nextResearchQueue = 0;
    let scope, current = new Map(), generation = 0;
    const signature = link => JSON.stringify([link.id,link.aId,link.bId,link.editVersion??0,link.type,link.bridgeTitle,link.bridgeYear,link.bridgeMediaType,link.bridgeProductionId,link.sharedActor,link.leftActor,link.rightActor]);

    return function observe(nextScope, board) {
      const next = new Map(board.connections.map(link => [link.id,link]));
      if (scope !== nextScope) {
        scope = nextScope;
        generation++;
        current = new Map();
      }
      const previous = current;
      current = next;
      const activeGeneration = generation;
      for (const [id,link] of next) {
        if (previous.has(id) && signature(previous.get(id)) === signature(link)) continue;
        defer(() => {
          if (generation !== activeGeneration || !current.has(id)) return;
          const isCurrent = () => generation === activeGeneration && current.has(id) &&
            signature(current.get(id)) === signature(link);
          if (!isCurrent()) return;
          const verdict = check(board,link);
          if (verdict.status === 'incorrect') notify(board,link,verdict);
          if (verdict.status !== 'inconclusive' || !research) return;
          const queueIndex = nextResearchQueue++ % researchQueues.length;
          researchQueues[queueIndex] = researchQueues[queueIndex].then(async () => {
            if (!isCurrent()) return;
            const results = await research(verdict.credits,isCurrent,nextScope,link);
            if (isCurrent()) record?.(nextScope,link,results);
          }).catch(() => {});
        });
      }
    };
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = {inspectConnection, createObserver, checkBeforeSave};
    return;
  }
  if (typeof getBoardData !== 'function') return;
  const menu = document.querySelector('.tools-menu-panel');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  const setting = 'cage-connection-automatic-referee-v1';
  const linkedTrial = new URLSearchParams(location.search).get('referee') === 'trial';
  let enabled = true;
  try { enabled = linkedTrial || localStorage.getItem(setting) !== 'off'; } catch {}

  let observe;
  const storageKey = 'cc-referee-evidence-v1';
  const liveResults = new Map();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(saved)) for (const entry of saved) if (Array.isArray(entry) && entry.length===2 && Array.isArray(entry[1])) liveResults.set(...entry);
  } catch {}
  const persist = () => { try {localStorage.setItem(storageKey,JSON.stringify([...liveResults]));} catch {} };
  const roomScope = () => (typeof remoteRoomCode === 'string' && remoteRoomCode) || 'local';
  const resultKey = (scope,link) => JSON.stringify([scope,link.id,link.aId,link.bId,link.editVersion??0,link.type,link.bridgeTitle,link.bridgeYear,link.bridgeMediaType,link.bridgeProductionId,link.sharedActor,link.leftActor,link.rightActor]);
  window.ccRefereeLiveCredit = (link,slot,title,actor) => {
    const result = liveResults.get(resultKey(roomScope(),link))?.[slot];
    return result?.title === title && result.actor === actor ? result : null;
  };
  const warningNodes = new Map();
  let warningScope;
  function clearWarnings() {
    for (const notice of warningNodes.values()) notice.remove();
    warningNodes.clear();
  }
  function observeBoard() {
    const scope = roomScope(), board = getBoardData();
    if (warningScope !== scope) {
      clearWarnings();
      warningScope = scope;
    }
    for (const [id,notice] of warningNodes) {
      const link = board.connections.find(candidate => String(candidate.id) === id);
      if (!link || inspectConnection(board,link,window.ccPublishedCreditSource,
          window.ccDocumentedBridgeFinding,window.ccDocumentedCreditFinding).status !== 'incorrect') {
        notice.remove();
        warningNodes.delete(id);
      }
    }
    if (observe) observe(scope,board);
  }

  function updateTrial() {
    toggle.textContent = 'Automatic Referee: '+(enabled?'On':'Off');
    toggle.setAttribute('aria-pressed',String(enabled));
    if (!enabled) {
      delete window.ccRefereeObserveBoard;
      delete window.ccRefereeCheckBeforeSave;
      observe = undefined;
      clearWarnings();
      return;
    }
    const observer = createObserver({
      check: (board,link) => inspectConnection(board,link,window.ccPublishedCreditSource,window.ccDocumentedBridgeFinding,window.ccDocumentedCreditFinding),
      defer: work => setTimeout(() => { if (observe === observer) work(); },0),
      research: async (credits,isCurrent,scope,link) => {
        const results = [];
        const saved = liveResults.get(resultKey(scope,link)) || [];
        for (const credit of credits) {
          if (observe !== observer || !isCurrent()) break;
          if(window.ccRefereeCreditNeedsReview?.(credit.title,credit.actor)){
            results.push({...credit,source:null});continue;
          }
          const shared=await Promise.resolve(window.ccRefereeReadSharedCredit?.(credit,link,results.length)).catch(()=>null);
          if(!isCurrent())break;
          // Manual testimony is scoped to this appearance and must not become automatic evidence.
          if(window.ccExactManualCredit?.(link,results.length,credit)){
            results.push({...credit,source:null});continue;
          }
          const cached = saved[results.length];
          const published = window.ccPublishedCreditSource?.(credit.title,credit.actor,credit.year,credit.type);
          const source = published ||
            shared ||
            (cached?.title===credit.title && cached.actor===credit.actor && cached.year===credit.year && cached.type===credit.type && /^https?:\/\//.test(cached.source||'') ? cached.source : null) ||
            await window.ccLookupLiveCastCredit?.({...credit,actor:window.ccCanonicalActorName?.(credit.actor)||credit.actor});
          if (!isCurrent()) break;
          results.push({...credit,source:source || null});
          if (source && !published && scope!=='local') {
            await Promise.resolve(window.ccRefereeSaveSharedCredit?.(credit,source,isCurrent,link,results.length-1)).catch(()=>false);
          }
        }
        return results;
      },
      record: (scope,link,results) => {
        if (observe !== observer) return;
        liveResults.set(resultKey(scope,link),results);
        if (liveResults.size > 1000) liveResults.delete(liveResults.keys().next().value);
        persist();
      },
      notify: (board,link,verdict) => {
        const id = String(link.id);
        warningNodes.get(id)?.remove();
        const name = id => board.nodes.find(movie => movie.id === id)?.name || 'Unknown movie';
        const notice = document.createElement('p');
        notice.setAttribute('role','status');
        notice.className = 'cc-referee-warning';
        notice.textContent = 'Automatic referee: '+name(link.aId)+' to '+name(link.bId)+'. '+verdict.reason;
        if (verdict.source) {
          const source = document.createElement('a');
          source.href = verdict.source;
          source.target = '_blank';
          source.rel = 'noopener noreferrer';
          source.textContent = 'Cast evidence';
          notice.append(' ',source);
        }
        document.getElementById('boardConnectionStatus')?.insertAdjacentElement('afterend',notice);
        warningNodes.set(id,notice);
      }
    });
    observe = observer;
    window.ccRefereeObserveBoard = observeBoard;
    // Research runs after save, not in the player's path. Only proven rule failures block.
    window.ccRefereeCheckBeforeSave = async (a,b,draft) => {
      return checkBeforeSave({nodes:[a,b]}, {...draft,aId:a.id,bId:b.id},window.ccPublishedCreditSource,window.ccDocumentedBridgeFinding,window.ccDocumentedCreditFinding);
    };
    observeBoard();
  }

  toggle.addEventListener('click',() => {
    enabled = !enabled;
    try { localStorage.setItem(setting,enabled?'on':'off'); } catch {}
    const url = new URL(location.href);
    if (!enabled && url.searchParams.has('referee')) {
      url.searchParams.delete('referee');
      history.replaceState(history.state,'',url);
    }
    updateTrial();
  });
  menu?.appendChild(toggle);
  updateTrial();
})();
