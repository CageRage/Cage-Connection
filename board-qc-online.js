/* Public cast research for Board QC and the background referee. */
(function () {
  'use strict';
  const api='https://en.wikipedia.org/w/api.php';
  const norm=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const pageLink=title=>'https://en.wikipedia.org/wiki/'+encodeURIComponent(title.replace(/ /g,'_'));
  async function request(params){
    const q=new URLSearchParams({action:'parse',format:'json',formatversion:'2',origin:'*',...params});
    const response=await fetch(api+'?'+q.toString(),{credentials:'omit',signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('Wikipedia HTTP '+response.status);
    const result=await response.json();
    if(result.error)throw Error(result.error.info||result.error.code);
    return result.parse;
  }
  async function searchPages(movie) {
    const q=new URLSearchParams({action:'query',list:'search',srsearch:'intitle:"'+movie+'" film',srlimit:'6',format:'json',origin:'*'});
    const response=await fetch(api+'?'+q.toString(),{credentials:'omit',signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('Wikipedia HTTP '+response.status);
    const result=await response.json();
    return result.query?.search?.map(x=>x.title)||[];
  }
  function titleMatches(movie, page){
    const m=norm(movie).replace(/^(the|a|an) /,'');
    const title=String(page||'').replace(/\s*\((?:\d{4}\s+)?(?:[\w-]+\s+)*(?:film|movie)\)\s*$/i,'');
    const p=norm(title).replace(/^(the|a|an) /,'');
    return m===p;
  }
  async function sourceFor(movie, cached) {
    const key=norm(movie);
    if(cached.has(key))return cached.get(key);
    const work=(async()=>{
      const url=typeof WIKI_URLS!=='undefined'?Object.entries(WIKI_URLS).find(([name])=>norm(name)===key)?.[1]:null;
      const knownTitle=url&&/^https:\/\/en\.wikipedia\.org\/wiki\//.test(url)
        ? decodeURIComponent(new URL(url).pathname.split('/wiki/')[1]).replace(/_/g,' ')
        :null;
      const matching=knownTitle?[knownTitle]:[...new Set(await searchPages(movie))].filter(t=>titleMatches(movie,t));
      // Never silently choose between distinct similarly named films.
      if(matching.length!==1)return {status:'unverified',reason:matching.length?'Ambiguous movie title':'No confidently matching Wikipedia film article'};
      const title=matching[0], meta=await request({page:title,prop:'sections'});
      const sections=(meta?.sections||[]).filter(s=>/^(cast|voice cast|cast and characters|cast members)$/i.test(String(s.line||'').replace(/<[^>]+>/g,'').trim()));
      if(!sections.length)return {status:'unverified',reason:'No dedicated cast section on the page',title,url:pageLink(title)};
      let portions=[];
      for(const section of sections.slice(0,2)){
        const data=await request({page:title,prop:'wikitext',section:String(section.index)});
        const w=typeof data?.wikitext==='string'?data.wikitext:(data?.wikitext?.['*']||'');
        if(w)portions.push(w);
      }
      if(!portions.length)return {status:'unverified',reason:'Cast section could not be read',title,url:pageLink(title)};
      return {status:'source',title,url:pageLink(title),cast:portions.join('\n')};
    })().catch(err=>({status:'unverified',reason:err.message||'Online lookup failed'}));
    cached.set(key,work);return work;
  }
  function hasCastCredit(source,actor){
    const name=norm(actor);
    if(!name)return false;
    // Require an explicit actor-to-role entry. Prose mentions and ambiguous
    // formats remain for review, even within a dedicated Cast section.
    return source.split(/\r?\n/).some(line=>{
      const entry=line.match(/^\s*[*#]+\s*(.*?)\s+as\s+(\S.*)$/i);
      if(!entry)return false;
      const credited=entry[1].replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g,'$1').replace(/'{2,}/g,'');
      return norm(credited)===name;
    });
  }
  // TVmaze supplies episode/series cast evidence independent of Wikipedia.
  // Require exact show title, disambiguating year when supplied, and explicit cast membership.
  const tvCache=new Map();
  const tvGuestCache=new Map();
  async function tvRequest(path){
    const response=await fetch('https://api.tvmaze.com'+path,{credentials:'omit',signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('TVmaze lookup failed');
    return response.json();
  }
  async function tvGuestEpisodes(actor){
    const name=norm(actor);
    if(!tvGuestCache.has(name))tvGuestCache.set(name,(async()=>{
      const people=await tvRequest('/search/people?q='+encodeURIComponent(actor));
      const matches=people.filter(item=>norm(item.person?.name)===name&&Number.isSafeInteger(item.person?.id));
      if(matches.length!==1)return [];
      const credits=await tvRequest('/people/'+matches[0].person.id+'/guestcastcredits?embed=episode');
      return credits.map(credit=>credit._embedded?.episode?.id).filter(Number.isSafeInteger);
    })());
    try{return await tvGuestCache.get(name);}
    catch{tvGuestCache.delete(name);return [];}
    finally{if(tvGuestCache.size>128)tvGuestCache.delete(tvGuestCache.keys().next().value);}
  }
  async function tvCredit(title,actor,year){
    const key=JSON.stringify([norm(title),year??null]);
    if(!tvCache.has(key)){
      tvCache.set(key,(async()=>{
        const response=await fetch('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(title),{credentials:'omit',signal:AbortSignal.timeout(10000)});
        if(!response.ok)return null;
        const matches=(await response.json()).map(x=>x.show).filter(x=>norm(x.name)===norm(title)&&(!year||Number(String(x.premiered||'').slice(0,4))===Number(year)));
        if(matches.length!==1)return null;
        const show=matches[0];
        const castResponse=await fetch('https://api.tvmaze.com/shows/'+Number(show.id)+'/cast',{credentials:'omit',signal:AbortSignal.timeout(10000)});
        if(!castResponse.ok)return null;
        return {id:Number(show.id),cast:await castResponse.json(),url:'https://www.tvmaze.com/shows/'+Number(show.id)+'/cast'};
      })().catch(()=>null));
    }
    const result=await tvCache.get(key);
    if(!result)tvCache.delete(key);
    if(tvCache.size>128)tvCache.delete(tvCache.keys().next().value);
    if(!result)return null;
    if(result.cast.some(x=>norm(x.person?.name)===norm(actor)))return result.url;
    const guestEpisodes=new Set(await tvGuestEpisodes(actor));
    if(!guestEpisodes.size)return null;
    try{
      const episodes=await tvRequest('/shows/'+result.id+'/episodes');
      const appearance=episodes.find(episode=>guestEpisodes.has(episode.id)&&
        /^\d{4}-\d{2}-\d{2}$/.test(episode.airdate||'')&&episode.airdate<=new Date().toISOString().slice(0,10));
      return appearance?'https://api.tvmaze.com/episodes/'+appearance.id+'/guestcast':null;
    }catch{return null;}
  }
  // Wikidata is a secondary film source, not proof that absent credits are invalid.
  // Use only a unique exact-title film with a referenced explicit cast claim.
  const wdCache=new Map();
  async function wdRequest(params){
    const q=new URLSearchParams({format:'json',origin:'*',...params});
    const response=await fetch('https://www.wikidata.org/w/api.php?'+q,{credentials:'omit',signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('Wikidata lookup failed');
    const data=await response.json();
    if(data.error)throw Error('Wikidata lookup failed');
    return data;
  }
  const wdValues=(entity,property)=>(entity?.claims?.[property]||[]).filter(c=>c.rank!=='deprecated').map(c=>c.mainsnak?.datavalue?.value);
  const wdNames=entity=>[entity?.labels?.en?.value,...(entity?.aliases?.en||[]).map(x=>x.value)].filter(Boolean);
  async function wdFilm(title,year){
    const key=JSON.stringify([norm(title),year??null]);
    if(!wdCache.has(key))wdCache.set(key,(async()=>{
      const search=await wdRequest({action:'wbsearchentities',language:'en',type:'item',search:title,limit:'20'});
      // A truncated candidate list cannot establish uniqueness.
      if(search['search-continue']!==undefined)return null;
      const ids=(search.search||[]).map(x=>x.id).filter(x=>/^Q\d+$/.test(x));
      if(!ids.length)return null;
      const data=await wdRequest({action:'wbgetentities',ids:ids.join('|'),languages:'en',props:'labels|aliases|claims'});
      const matches=Object.values(data.entities||{}).filter(e=>wdNames(e).some(n=>norm(n)===norm(title))&&
        wdValues(e,'P31').some(x=>x?.id==='Q11424')&&
        (!year||wdValues(e,'P577').some(x=>Number(String(x?.time||'').slice(1,5))===Number(year))));
      if(matches.length!==1)return null;
      return matches[0];
    })().catch(()=>null));
    const film=await wdCache.get(key);
    if(!film)wdCache.delete(key);
    if(wdCache.size>128)wdCache.delete(wdCache.keys().next().value);
    return film;
  }
  async function wdCredit(title,actor,year){
    try{
      const film=await wdFilm(title,year);
      if(!film)return null;
      const claims=(film.claims?.P161||[]).filter(c=>c.rank!=='deprecated'&&c.references?.some(r=>Object.keys(r.snaks||{}).some(p=>p==='P248'||p==='P854')));
      const ids=[...new Set(claims.map(c=>c.mainsnak?.datavalue?.value?.id).filter(x=>/^Q\d+$/.test(x)))];
      for(let i=0;i<ids.length;i+=40){
        const data=await wdRequest({action:'wbgetentities',ids:ids.slice(i,i+40).join('|'),languages:'en',props:'labels|aliases'});
        for(const person of Object.values(data.entities||{})){
          if(norm(person.labels?.en?.value)!==norm(actor))continue;
          const claim=claims.find(c=>c.mainsnak?.datavalue?.value?.id===person.id);
          if(claim?.id)return 'https://www.wikidata.org/wiki/'+film.id+'#'+encodeURIComponent(claim.id);
        }
      }
    }catch{}
    return null;
  }
  const liveSources = new Map();
  window.ccLookupLiveCastCredit = async ({title,actor,year,type}) => {
    if (!title || !actor) return null;
    if(type && ['tv','series','tv series','television','tvseries','show'].includes(String(type).toLowerCase()))return tvCredit(title,actor,year);
    if(type && !['film','movie'].includes(String(type).toLowerCase()))return null;
    const page = await sourceFor(title,liveSources);
    if (liveSources.size > 128) liveSources.delete(liveSources.keys().next().value);
    if (page.status !== 'source') liveSources.delete(norm(title));
    const dated=!year||new RegExp('\\('+Number(year)+'(?: |\\))').test(page.title||'');
    if(page.status==='source'&&dated&&hasCastCredit(page.cast,actor))return page.url;
    return wdCredit(title,actor,year);
  };

  let activeHolder=null;
  async function runOnline(button){
    if(typeof window.ccBoardQcVerifyConnections!=='function')return;
    const holder=document.getElementById('ccQcInternetResults');
    if(!holder||activeHolder===holder)return;
    activeHolder=holder;button.disabled=true;
    try{
      if(!await window.ccRefreshRoomEvidence?.()){
        holder.textContent='Room confirmations unavailable. Reopen Verify the Entire Board to retry.';
        return;
      }
      if(!holder.isConnected||activeHolder!==holder)return;
      const saveEvidence=window.ccBoardQcEvidenceWriter();
      const checks=window.ccBoardQcVerifyConnections().results
         .flatMap(r=>r.checks.filter(x=>['review','unverified'].includes(x.status)&&x.production!=='Game rule'&&x.key&&!x.documented&&!x.reviewSource)
          .map(x=>{
            const tuple=JSON.parse(x.key);
            const bridge=tuple[5]!=='shared'&&[1,2].includes(tuple[7]);
            return {key:x.key,connection:r.label,production:x.production,actor:x.actor,year:bridge?tuple[12]:undefined,type:bridge?tuple[11]:undefined};
          }));
      const unique=[...new Map(checks.map(x=>[x.key,x])).values()];
      if(!unique.length){holder.textContent='No unresolved cast appearances need online research.';return;}
      let verified=0,open=0,saved=0;
      const evidence=[];
      // Small batches protect the public API from bursts and avoid hitting rate limits.
      const batches=[];
      for(let i=0;i<unique.length;i+=8)batches.push(unique.slice(i,i+8));
      holder.replaceChildren();
      const summary=document.createElement('p');holder.appendChild(summary);
      const results=document.createElement('div');holder.appendChild(results);
      for(let bi=0;bi<batches.length;bi++){
        for(const item of batches[bi]){
          if(!holder.isConnected||activeHolder!==holder)return;
          summary.textContent='Checking public cast sources: '+(verified+open)+' of '+unique.length+' completed · '+saved+' saved…';
          const url=await window.ccLookupLiveCastCredit({title:item.production,actor:window.ccCanonicalActorName?.(item.actor)||item.actor,year:item.year,type:item.type});
          if(!holder.isConnected||activeHolder!==holder)return;
          const positive=Boolean(url);
          const source={url};
          const entry=document.createElement('p');
          const marker=document.createElement('strong');
          marker.textContent=positive?'Source match: ':'Still needs review: ';
          marker.className=positive?'ccqc-ok':'ccqc-warning';
          entry.appendChild(marker);
          entry.appendChild(document.createTextNode(item.actor+' — '+item.production+'. '));
          if(source.url){
            const a=document.createElement('a');a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Cast source';a.style.color='#f0c776';entry.appendChild(a);
          }
          if(!positive){
            const note='No matching source; the credit may still be valid.';
            entry.appendChild(document.createTextNode(' ('+note+')'));open++;
          }else {verified++;evidence.push({key:item.key,source:url});}
          results.appendChild(entry);
        }
        if(evidence.length){
          try{
            saved+=await saveEvidence(evidence.splice(0));
          }catch(error){
            summary.textContent='Cast matches found, but saving stopped: '+(error.message||error)+'. Reopen verification and retry.';
            return;
          }
        }
        if(bi<batches.length-1)await new Promise(resolve=>setTimeout(resolve,550));
      }
      const remaining=unique.length-verified;
      summary.textContent='Online check finished. '+verified+' cast credits matched; '+saved+' new confirmations saved. '+remaining+' lookups were inconclusive. Close and reopen Verify the Entire Board to refresh the counts.';
    }finally{if(activeHolder===holder)activeHolder=null;button.disabled=false;}
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest?.('#ccQcInternetButton');
    if(button)runOnline(button).catch(err=>{
      const target=document.getElementById('ccQcInternetResults');
      if(target&&button.isConnected)target.textContent='Online lookup stopped: '+(err.message||err)+'. Try again.';
      button.disabled=false;
    });
  });
})();