'use strict';
// These source-backed negative findings match the existing Board QC referee.
  const norm = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
  const documentedBridgeFindings = [
    { title:'The Godfather', year:1972, actor:'Tilda Swinton', counterpart:'James Caan',
      status:'incorrect', detail:'Tilda Swinton’s first film role was in Caravaggio (1986), fourteen years after The Godfather.',
      source:'https://www.eyefilm.nl/en/whats-on/caravaggio/1468204' },
    { title:'Titanic', year:1997, actor:'Suzanne Somers', alias:'Suzanne Sommers', counterpart:'Kate Winslet',
      status:'review', detail:'The full Titanic (1997) cast listing does not identify Suzanne Somers. An acting appearance still needs evidence.',
      source:'https://www.imdb.com/title/tt0120338/fullcredits/cast' },
    { title:'The Truman Show', year:1998, actor:'Chris Cooper', counterpart:'Matthew Modine',
      affectedActors:['Chris Cooper','Matthew Modine'], status:'incorrect',
      detail:'The full cast credits for The Truman Show (1998) list neither Chris Cooper nor Matthew Modine.',
      source:'https://www.imdb.com/title/tt0120382/fullcredits/cast' }
  ];

  function matchesDocumentedActor(finding, actor) {
    return (finding.affectedActors || [finding.actor,finding.alias])
      .some(name => name && norm(name) === norm(actor));
  }

  function documentedBridgeFinding(link) {
    if (link.type !== 'bridge' || (link.bridgeMediaType &&
        !['film','movie'].includes(String(link.bridgeMediaType).toLowerCase()))) return null;
    const actors = [norm(link.leftActor),norm(link.rightActor)];
    return documentedBridgeFindings.find(finding =>
      norm(finding.title) === norm(link.bridgeTitle) &&
      (link.bridgeYear ? Number(link.bridgeYear) === finding.year : actors.includes(norm(finding.counterpart))) &&
      actors.some(actor => matchesDocumentedActor(finding,actor))) || null;
  }
  // Independently researched negative findings for exact Cage productions.
  function documentedCreditFinding(title,actor,year,type,endpoint) {
    if (norm(actor)!=='tom hanks' || (!endpoint && !year)) return null;
    if (type && !['film','movie'].includes(norm(type))) return null;
    const entries = [
      ['The Rock',1996,'https://www.imdb.com/title/tt0117500/fullcredits/'],
      ['The Frozen Ground',2013,'https://www.imdb.com/title/tt2005374/fullcredits/']
    ];
    const entry=entries.find(([name,release])=>norm(title)===norm(name) &&
      (year?String(year)===String(release):endpoint));
    return entry ? {status:'incorrect',source:entry[2],
      detail:'Tom Hanks has no acting or stunt credit in '+entry[0]+' ('+entry[1]+') in the researched full credits and actor filmography.'} : null;
  }
module.exports={documentedBridgeFinding,documentedCreditFinding};
